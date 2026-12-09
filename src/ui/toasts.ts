import { signal } from '@preact/signals';
import type { Toast } from '../sim/game';

/** Avisos no canto: os do worker (snapshot) e os da própria interface (comando recusado). */
export interface ShownToast extends Toast { until: number }
export const toastList = signal<ShownToast[]>([]);

export function pushToasts(list: readonly Toast[]): void {
  if (list.length === 0) return;
  const now = Date.now();
  const add = list.map((x) => ({ ...x, until: now + (x.kind === 'tip' ? 15000 : 4500) }));
  toastList.value = [...toastList.value.filter((x) => x.until > now), ...add].slice(-6);
}

let localId = -1;

/** Aviso nascido na interface (id negativo para não colidir com os do worker). */
export function pushLocalToast(key: string, kind: Toast['kind'] = 'warn'): void {
  pushToasts([{ id: localId--, key, kind }]);
}
