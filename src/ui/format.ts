import type { AffixView, ItemView } from '../bridge/snapshots';
import { decimal, fmt, names, t, tList } from '../i18n';

/** Formas por raridade (acessibilidade: cor + forma). O Abrasado é o escudete (provisório até a arte da F5). */
export const RARITY_SHAPE = ['■', '◆', '★', '⬟'] as const;

type TitleItem = Pick<ItemView, 'rarity' | 'baseId' | 'name' | 'affixes'> & { unique?: { id: string; level: number } | null };

export function itemTitle(it: TitleItem): string {
  const base = names.base(it.baseId);
  if (it.rarity === 3 && it.unique) {
    const name = t(`unique.${it.unique.id}.name`);
    // Desperto no nível 3, concordando com a peça (o gênero é do idioma: unique.<id>.gender).
    return it.unique.level >= 3 ? `${name} ${t(`unique.awakened.${t(`unique.${it.unique.id}.gender`)}`)}` : name;
  }
  if (it.rarity === 2 && it.name) {
    // o segundo nome concorda com o gênero do primeiro (Clausura Eterna, Presságio Eterno)
    const a = tList('exq1')[it.name[0]] ?? '';
    const fem = tList('exq1.gender')[it.name[0]] === 'f';
    const b = (fem ? tList('exq2.f') : tList('exq2'))[it.name[1]] ?? '';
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
  return it.rarity >= 2 ? names.base(it.baseId) : null;
}

/** Etiqueta da raridade, concordando com a peça no Abrasado (Abrasado, Abrasada, Abrasadas). */
export function rarityLabel(it: { rarity: number; unique?: { id: string } | null }): string {
  if (it.rarity === 3 && it.unique) {
    const g = t(`unique.${it.unique.id}.gender`);
    return g === 'm' ? t('rarity.3') : t(`rarity.3.${g}`);
  }
  return t(`rarity.${it.rarity}`);
}

/** O número de um afixo como a carta mostra (inteiro, ou uma casa com vírgula). */
export function affixNum(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');
}
const num = affixNum;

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

/**
 * Números dos dados (raio, tempo, recarga de um gatilho) prontos para o texto: até 2 casas com a vírgula do idioma
 * ("atordoa por 0,8 s, num raio de 1,4 m"; tests/ui/decimais).
 */
export function numParams(params: Readonly<Record<string, number | string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) out[k] = typeof v === 'number' ? decimal(v) : v;
  return out;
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
