import { signal, effect } from '@preact/signals';
import type { Volumes } from '../audio/sfx';

/**
 * Preferências de tela e som (não são estado de jogo: ficam no localStorage, não no save).
 */
export interface UiPrefs {
  textScale: 1 | 2 | 3;
  reduceFx: boolean;
  /** Números de dano na arena: todos, só críticos (e dano recebido) ou nenhum. */
  damageNumbers: 'all' | 'crit' | 'off';
  volumes: Volumes;
}

const KEY = 'oathbrand.ui';
const DEFAULTS: UiPrefs = { textScale: 1, reduceFx: false, damageNumbers: 'all', volumes: { master: 0.7, sfx: 0.6, loot: 0.9, muted: false } };

function load(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const v = JSON.parse(raw) as Partial<UiPrefs>;
    return { ...DEFAULTS, ...v, volumes: { ...DEFAULTS.volumes, ...v.volumes } };
  } catch {
    return DEFAULTS;
  }
}

export const prefs = signal<UiPrefs>(load());

effect(() => {
  const p = prefs.value;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sem storage */ }
  document.documentElement.style.setProperty('--text-scale', String([1, 1.15, 1.3][p.textScale - 1] ?? 1));
  document.documentElement.classList.toggle('reduce-fx', p.reduceFx);
});

export function setPrefs(patch: Partial<UiPrefs>): void {
  prefs.value = { ...prefs.value, ...patch };
}
