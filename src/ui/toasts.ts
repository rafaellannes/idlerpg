import { signal } from '@preact/signals';
import type { Toast } from '../sim/game';
import { pushChronicle, type ChronTone } from './chronicle';

/** Avisos sobre o altar: os do worker (snapshot) e os da própria interface (comando recusado). */
export interface ShownToast extends Toast { until: number }
export const toastList = signal<ShownToast[]>([]);

/**
 * Um aviso por vez (docs/auditoria/2026-12-10-ui/UI.md, "um aviso por vez"): o mais novo toma o lugar do anterior e
 * todos vão para a Crônica, que guarda o histórico. Antes eram até 4 caixas empilhadas sobre a arena.
 */
const MAX_SHOWN = 1;

/** O frame já põe a subida de nível na Crônica ("Chegou ao nível N"): o aviso não entra de novo. */
const NOT_IN_CHRONICLE = new Set(['toast.levelUp']);

const TONE: Record<Toast['kind'], ChronTone> = { good: 'event', warn: 'boss', info: 'plain', tip: 'plain' };

/**
 * Avisos novos. Do mesmo tipo (mesma chave), o novo substitui o anterior. Uma dica na tela (com o "Entendi") só sai
 * para outra dica ou quando vence; os outros avisos que chegam enquanto ela está lá vão só para a Crônica.
 * `at`: segundos do mapa, para o carimbo de tempo da Crônica.
 */
export function pushToasts(list: readonly Toast[], at = 0): void {
  if (list.length === 0) return;
  const now = Date.now();
  let shown = toastList.value.filter((x) => x.until > now);
  for (const x of list) {
    if (!NOT_IN_CHRONICLE.has(x.key)) pushChronicle({ at, key: x.key, params: { ...x.params }, tone: TONE[x.kind] });
    const tipUp = shown.some((y) => y.kind === 'tip' && y.key !== x.key);
    if (tipUp && x.kind !== 'tip') continue;
    shown = [...shown.filter((y) => y.key !== x.key), { ...x, until: now + (x.kind === 'tip' ? 15000 : 4500) }];
  }
  toastList.value = shown.slice(-MAX_SHOWN);
}

let localId = -1;

/** Aviso nascido na interface (id negativo para não colidir com os do worker). */
export function pushLocalToast(key: string, kind: Toast['kind'] = 'warn'): void {
  pushToasts([{ id: localId--, key, kind }]);
}
