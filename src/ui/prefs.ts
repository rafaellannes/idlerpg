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
  /** Atalhos de uma tecla (I, C, T...). Desligados, pedem Shift (WCAG 2.1.4: quem dita por voz abria janelas sem querer). */
  singleKey: boolean;
  /** Intensidade dos efeitos da arena (0 a 1): partículas, estouros e clarões (a arena lê em `fxIntensity`). */
  fxIntensity: number;
}

const KEY = 'oathbrand.ui';
const DEFAULTS: UiPrefs = { textScale: 1, reduceFx: false, damageNumbers: 'all', volumes: { master: 0.7, sfx: 0.6, loot: 0.9, muted: false }, singleKey: true, fxIntensity: 1 };

/**
 * Preferências ao abrir: as guardadas, ou o padrão. No primeiro uso, "Reduzir tremidas e flashes" começa ligado
 * quando o sistema pede menos movimento (achado A4); depois vale a escolha do jogador.
 */
export function initialPrefs(raw: string | null, reducedMotion: boolean): UiPrefs {
  const first: UiPrefs = { ...DEFAULTS, reduceFx: reducedMotion };
  if (!raw) return first;
  try {
    const v = JSON.parse(raw) as Partial<UiPrefs>;
    const fx = typeof v.fxIntensity === 'number' && v.fxIntensity >= 0 && v.fxIntensity <= 1 ? v.fxIntensity : DEFAULTS.fxIntensity;
    return { ...first, ...v, volumes: { ...DEFAULTS.volumes, ...v.volumes }, fxIntensity: fx };
  } catch {
    return first;
  }
}

function load(): UiPrefs {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* sem storage */ }
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return initialPrefs(raw, reduced);
}

export const prefs = signal<UiPrefs>(load());

effect(() => {
  const p = prefs.value;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sem storage */ }
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--text-scale', String([1, 1.15, 1.3][p.textScale - 1] ?? 1));
  document.documentElement.classList.toggle('reduce-fx', p.reduceFx);
});

export function setPrefs(patch: Partial<UiPrefs>): void {
  prefs.value = { ...prefs.value, ...patch };
}
