import { signal } from '@preact/signals';
import ptBR from './pt-BR.json';
import en from './en.json';

/** Textos de UI. PT-BR é a referência; EN cai para PT-BR no que faltar. */
export type Lang = 'pt-BR' | 'en';
type Dict = Record<string, string | string[]>;
const DICTS: Record<Lang, Dict> = { 'pt-BR': ptBR as Dict, en: en as Dict };

export const lang = signal<Lang>((typeof localStorage !== 'undefined' && (localStorage.getItem('oathbrand.lang') as Lang | null)) || 'pt-BR');

export function setLang(l: Lang): void {
  lang.value = l;
  try { localStorage.setItem('oathbrand.lang', l); } catch { /* sem storage */ }
}

function lookup(key: string): string | string[] | undefined {
  return DICTS[lang.value][key] ?? DICTS['pt-BR'][key];
}

export function t(key: string, params?: Record<string, string | number>): string {
  const raw = lookup(key);
  let s = typeof raw === 'string' ? raw : key;
  // número cru vira texto com a vírgula do idioma: `String(0.8)` dava "0.8" na dica dos talentos (tests/ui/decimais)
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(typeof v === 'number' ? decimal(v) : v);
  return s;
}

/** Número com até 2 casas e o separador decimal do idioma (PT-BR "0,8", EN "0.8"); inteiro fica como está. */
export function decimal(v: number): string {
  const s = String(Math.round(v * 100) / 100);
  return lang.value === 'en' ? s : s.replace('.', ',');
}

/**
 * Texto com plural de verdade: `<key>.zero` (se existir) para 0, `<key>.one` para 1 e `<key>.many` para o resto; `{n}`
 * recebe o número. Nada de "mapa(s)".
 */
export function tn(key: string, n: number, params?: Record<string, string | number>): string {
  const form = n === 0 && has(`${key}.zero`) ? 'zero' : n === 1 ? 'one' : 'many';
  return t(`${key}.${form}`, { n, ...params });
}

export function has(key: string): boolean {
  return lookup(key) !== undefined;
}

export function tList(key: string): string[] {
  const raw = lookup(key);
  return Array.isArray(raw) ? raw : [];
}

const nf = new Intl.NumberFormat('pt-BR');
export function fmt(n: number): string {
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',')}M`;
  if (Math.abs(n) >= 1e4) return `${(n / 1e3).toFixed(1).replace('.', ',')}k`;
  return nf.format(Math.round(n));
}

export function pct(v: number, digits = 0): string {
  const s = (v * 100).toFixed(digits).replace('.', ',');
  return `${v >= 0 ? '+' : ''}${s}%`;
}

/** Nome traduzido de coisas do jogo por id. */
export const names = {
  mon: (id: string) => t(`mon.${id}`),
  zone: (id: string) => t(`zone.${id}`),
  base: (id: string) => t(`base.${id}`),
  skill: (id: string) => t(`skill.${id}`),
  node: (id: string) => t(`node.${id}`),
  mat: (id: string) => (id.startsWith('ins:') ? t(`ins.${id.slice(4)}`) : t(`mat.${id}`)),
  ins: (id: string) => t(`ins.${id}`),
  entry: (id: string) => (has(`skill.${id}`) ? t(`skill.${id}`) : t(`node.${id}`)),
};
