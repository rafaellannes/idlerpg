import { signal } from '@preact/signals';

/**
 * Tela de título (a abertura com a escolha do herói) por cima do jogo: aparece ao abrir o jogo com heróis (fora do modo
 * de teste) e por Opções → "Heróis da Era", como a escolha de personagem dos jogos de referência. É só navegação da
 * tela: o herói ativo e o resto do estado mudam pelos comandos ao worker (selectChar, createChar, deleteChar).
 */
export const titleOpen = signal(false);

export function openTitle(): void {
  titleOpen.value = true;
}

export function closeTitle(): void {
  titleOpen.value = false;
}
