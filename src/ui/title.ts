import { effect, signal, type ReadonlySignal } from '@preact/signals';
import type { StateSnapshot } from '../bridge/snapshots';

/**
 * Tela de título (a abertura com a escolha do herói) por cima do jogo: aparece ao abrir o jogo com dois heróis ou mais
 * (`titleOnLoad`) e por Opções → "Heróis da Era", como a escolha de personagem dos jogos de referência. Sem herói, a
 * abertura já é a tela (o App mostra a criação). É só navegação da tela: o herói ativo e o resto do estado mudam pelos
 * comandos ao worker (selectChar, createChar, deleteChar).
 */
export const titleOpen = signal(false);

export function openTitle(): void {
  titleOpen.value = true;
}

export function closeTitle(): void {
  titleOpen.value = false;
}

/**
 * "Entrar direto" (decisão do usuário, 2026-12-14): com um herói só, abrir o jogo leva direto à arena. A abertura fica no
 * primeiro acesso (sem herói) e com dois heróis ou mais, para escolher; o caminho de volta a ela é Opções → "Heróis da
 * Era". No modo de teste o jogo nunca abre nela: os scripts de auditoria contam com isso.
 */
export function titleOnLoad(heroes: number, testMode: boolean): boolean {
  return !testMode && heroes > 1;
}

/**
 * Decide uma vez, no primeiro estado que chega do worker (já com o save carregado). O efeito roda na hora em que o estado
 * chega, antes de o App desenhar de novo, então a tela do jogo não pisca antes da abertura.
 */
export function openTitleOnFirstState(state: ReadonlySignal<StateSnapshot | null>, testMode: boolean): void {
  let decided = false;
  const stop = effect(() => {
    const s = state.value;
    if (!s || decided) return;
    decided = true;
    if (titleOnLoad(s.characters.length, testMode)) openTitle();
    queueMicrotask(() => stop());
  });
}
