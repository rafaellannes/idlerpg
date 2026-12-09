import { signal } from '@preact/signals';
import type { Toast } from '../sim/game';

/** Avisos no canto: os do worker (snapshot) e os da própria interface (comando recusado). */
export interface ShownToast extends Toast { until: number }
export const toastList = signal<ShownToast[]>([]);

/** No máximo 4 na tela (o teste jogando mostrou 6 empilhados cobrindo a arena). */
const MAX_SHOWN = 4;

/** Aviso novo do mesmo tipo (mesma chave) substitui o anterior: três subidas de nível viram só a última. */
export function pushToasts(list: readonly Toast[]): void {
  if (list.length === 0) return;
  const now = Date.now();
  let shown = toastList.value.filter((x) => x.until > now);
  for (const x of list) {
    shown = [...shown.filter((y) => y.key !== x.key), { ...x, until: now + (x.kind === 'tip' ? 15000 : 4500) }];
  }
  toastList.value = shown.slice(-MAX_SHOWN);
}

let localId = -1;

/** Aviso nascido na interface (id negativo para não colidir com os do worker). */
export function pushLocalToast(key: string, kind: Toast['kind'] = 'warn'): void {
  pushToasts([{ id: localId--, key, kind }]);
}
