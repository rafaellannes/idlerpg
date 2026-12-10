import type { AffixView, ItemView } from '../bridge/snapshots';
import { fmt, names, t, tList } from '../i18n';

/** Formas por raridade (acessibilidade: cor + forma). */
export const RARITY_SHAPE = ['■', '◆', '★'] as const;

export function itemTitle(it: Pick<ItemView, 'rarity' | 'baseId' | 'name' | 'affixes'>): string {
  const base = names.base(it.baseId);
  if (it.rarity === 2 && it.name) {
    const a = tList('exq1')[it.name[0]] ?? '';
    const b = tList('exq2')[it.name[1]] ?? '';
    return `${a} ${b}`.trim();
  }
  if (it.rarity === 1) {
    const first = it.affixes[0];
    return first ? `${base} ${t(`enchName.${first.stat}`)}` : base;
  }
  return base;
}

/** Subtítulo: a base do item (só aparece quando o título é um nome próprio). */
export function itemSubtitle(it: Pick<ItemView, 'rarity' | 'baseId'>): string | null {
  return it.rarity === 2 ? names.base(it.baseId) : null;
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');
}

export function affixText(a: AffixView): string {
  return t(`stat.${a.stat}`, { v: num(a.value) });
}

/** Efeito de 1 ponto de atributo, no mesmo texto dos afixos ("+10 de vida máxima, +2,5% de dano físico aumentado"). */
export function attrHintText(list: readonly { stat: string; v: number }[]): string {
  const exact = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
  return list.map((e) => t(`stat.${e.stat}`, { v: exact(e.v) })).join(', ');
}

export function affixRange(a: AffixView): string {
  return t('item.range', { min: num(a.min), max: num(a.max) });
}

/** Até uma casa decimal, com vírgula (stats base com Têmpera: 8,3). */
export function dec1(v: number): string {
  return String(Math.round(v * 10) / 10).replace('.', ',');
}

/** Algarismo romano (Círculos Infernais I–X, como no glossário). */
export function roman(n: number): string {
  const table: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  let v = Math.max(0, Math.floor(n));
  for (const [k, s] of table) while (v >= k) { out += s; v -= k; }
  return out;
}

export function signedPct(v: number): string {
  const p = Math.round(v * 1000) / 10;
  if (Math.abs(p) < 0.1) return '±0%';
  return `${p > 0 ? '+' : ''}${String(p).replace('.', ',')}%`;
}

export function costText(costs: readonly { kind: string; amount: number }[]): string {
  return costs.map((c) => `${fmt(c.amount)} ${names.mat(c.kind)}`).join(' + ');
}

export function seconds(s: number): string {
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}`;
}
