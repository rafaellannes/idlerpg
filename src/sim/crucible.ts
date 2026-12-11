/**
 * Crisol, o recombinador da forja (esqueleto aprovado em docs/auditoria/2026-12-10-ui/prototipo-crisol/README.md): 2 ou 3
 * peças do mesmo tipo, a base escolhida dá tipo, nível, raridade, Têmpera e número de afixos; os afixos marcados vêm com a
 * chance à vista (economy.json → crucible.keepChance, cai quanto mais se marca); o resto é sorteado de novo no pool da
 * peça, com peso a mais nas famílias que as peças de entrada já tinham (a mira medida em docs/analise-afixos-por-peca.md).
 * As doadoras somem; a base fica, então nunca se perde tudo. Puro: o `Game` aplica e cobra.
 */
import { DATA } from './data';
import { Rng, hash32 } from './rng';
import { maxAffixes, rollAffix, slotOf, ashCostScale } from './items';
import type { Cost } from './economy';
import type { AffixDef, SlotId, StatKey } from '../data/schemas';
import type { AffixRoll, Item } from './state';

export interface KeepRef { itemId: string; affixId: string }
export interface CrucibleSel { baseId: string | null; donorIds: string[]; keep: KeepRef[] }
/** Peça que pode entrar no Crisol: onde está (a equipada que sai como doadora deixa o espaço vazio). */
export interface CruciblePiece { item: Item; equipped: boolean }

export const EMPTY_SEL: CrucibleSel = { baseId: null, donorIds: [], keep: [] };

/** Por que a peça não entra (chave de i18n), ou null. A base pode estar travada; a doadora some, então não pode. */
export function pieceReason(it: Item, base: Item | null, asDonor: boolean): string | null {
  if (it.rarity === 3) return 'crucible.err.unique';
  if (it.rarity === 0) return 'crucible.err.common';
  if (base && it.id !== base.id && slotOf(it) !== slotOf(base)) return 'crucible.err.slot';
  if (asDonor && it.locked) return 'crucible.err.locked';
  return null;
}

/** Afixos que o resultado terá: os da base, no mínimo os marcados, no teto da raridade. */
export function resultCount(base: Item, kept: number): number {
  return Math.min(maxAffixes(base.rarity), Math.max(base.affixes.length, kept));
}

/** Chance de cada marcado vir, com `n` marcados (0 marcados: 1). */
export function keepChance(n: number): number {
  if (n <= 0) return 1;
  const t = DATA.economy.crucible.keepChance;
  return t[Math.min(n, t.length) - 1]!;
}

/** Cinza por peça que entra, pelo nível dela (como a Têmpera). */
export function crucibleCosts(pieces: readonly Item[]): Cost[] {
  const ash = pieces.reduce((s, it) => s + Math.round(DATA.economy.crucible.ashPerItem * ashCostScale(it.ilvl)), 0);
  return ash > 0 ? [{ kind: 'ash', amount: ash }] : [];
}

/** Famílias de um stat (um stat pode estar em mais de uma: o dano elemental serve aos três elementos). */
export function familiesOf(stat: StatKey): string[] {
  return Object.entries(DATA.affixes.families).filter(([, list]) => list.includes(stat)).map(([id]) => id);
}

/** Famílias que as peças de entrada têm (afixos explícitos): elas pesam `familyBias` no sorteio do resto. */
export function inputFamilies(pieces: readonly Item[]): Set<string> {
  const out = new Set<string>();
  for (const it of pieces) for (const a of it.affixes) {
    const def = DATA.affixById.get(a.id);
    if (def) for (const f of familiesOf(def.stat)) out.add(f);
  }
  return out;
}

/** Peso de um afixo no sorteio do resto: o do pool × `familyBias` se ele é de uma família das peças de entrada. */
function rerollWeight(def: AffixDef, fams: ReadonlySet<string>): number {
  return def.weight * (familiesOf(def.stat).some((f) => fams.has(f)) ? DATA.economy.crucible.familyBias : 1);
}

/** Pool do sorteio do resto: afixos da peça sem repetir afixo nem stat dos que já estão. */
function rerollPool(slot: SlotId, existing: readonly AffixRoll[]): AffixDef[] {
  const ids = new Set(existing.map((a) => a.id));
  const stats = new Set(existing.map((a) => DATA.affixById.get(a.id)?.stat));
  return DATA.affixes.affixes.filter((a) => a.slots.includes(slot) && !ids.has(a.id) && !stats.has(a.stat));
}

/**
 * De onde vem o 1º afixo sorteado, por família (somando 1), se todos os marcados vierem: a tela mostra "o resto vem de…"
 * com a mesma conta do sorteio. Um afixo de várias famílias conta para a primeira (na ordem dos dados).
 */
export function rerollFamilies(slot: SlotId, kept: readonly AffixRoll[], pieces: readonly Item[]): { family: string; chance: number }[] {
  const fams = inputFamilies(pieces);
  const pool = rerollPool(slot, kept);
  const total = pool.reduce((s, a) => s + rerollWeight(a, fams), 0);
  if (total <= 0) return [];
  const by = new Map<string, number>();
  for (const a of pool) {
    const f = familiesOf(a.stat)[0] ?? 'utility';
    by.set(f, (by.get(f) ?? 0) + rerollWeight(a, fams) / total);
  }
  return [...by].map(([family, chance]) => ({ family, chance })).toSorted((a, b) => b.chance - a.chance);
}

export interface CrucibleCheck {
  ok: boolean;
  /** Chave de i18n do primeiro problema. */
  reason: string | null;
  base: Item | null;
  donors: Item[];
  /** Afixos marcados, já resolvidos (na ordem da seleção). */
  kept: AffixRoll[];
  perAffix: number;
  all: number;
  /** Afixos sorteados se todos os marcados vierem, e se nenhum vier. */
  rolledMin: number;
  rolledMax: number;
  keepMax: number;
  costs: Cost[];
  /** Uma doadora é Primorosa ou está equipada: o comando pede confirmação. */
  needsConfirm: boolean;
}

/** Confere a seleção (o mesmo para a prévia e para o comando). `pieces`: as peças que o herói tem, por id. */
export function checkCrucible(sel: CrucibleSel, pieces: ReadonlyMap<string, CruciblePiece>): CrucibleCheck {
  const base = sel.baseId ? pieces.get(sel.baseId)?.item ?? null : null;
  const donors = sel.donorIds.map((id) => pieces.get(id)?.item).filter((it): it is Item => it !== undefined);
  const res: CrucibleCheck = {
    ok: false, reason: null, base, donors, kept: [], perAffix: keepChance(sel.keep.length), all: 0, rolledMin: 0, rolledMax: 0,
    keepMax: base ? maxAffixes(base.rarity) : 0, costs: crucibleCosts(base ? [base, ...donors] : donors), needsConfirm: false,
  };
  const fail = (reason: string): CrucibleCheck => ({ ...res, reason });
  if (!base) return fail('crucible.err.noBase');
  if (donors.length !== sel.donorIds.length) return fail('err.noItem');
  const all = [base, ...donors];
  if (new Set(all.map((i) => i.id)).size !== all.length) return fail('crucible.err.repeated');
  const baseReason = pieceReason(base, null, false);
  if (baseReason) return fail(baseReason);
  for (const d of donors) {
    const r = pieceReason(d, base, true);
    if (r) return fail(r);
  }
  res.needsConfirm = donors.some((d) => d.rarity === 2 || pieces.get(d.id)?.equipped === true);
  const stats = new Set<StatKey>();
  for (const k of sel.keep) {
    const it = all.find((i) => i.id === k.itemId);
    const a = it?.affixes.find((x) => x.id === k.affixId);
    const def = a ? DATA.affixById.get(a.id) : undefined;
    if (!a || !def) return fail('crucible.err.keep');
    if (stats.has(def.stat)) return fail('crucible.blocked.stat');
    stats.add(def.stat);
    res.kept.push(a);
  }
  if (res.kept.length > res.keepMax) return fail('crucible.blocked.max');
  const count = resultCount(base, res.kept.length);
  res.all = Math.pow(res.perAffix, res.kept.length);
  res.rolledMin = count - res.kept.length;
  res.rolledMax = count;
  if (donors.length < 1) return fail('crucible.err.noDonor');
  return { ...res, ok: true };
}

export type Fate = 'kept' | 'new' | 'lost';

export interface CrucibleResult {
  affixes: AffixRoll[];
  /** Cada afixo marcado (veio ou caiu) e cada sorteado (novo), na ordem do item novo e depois os que caíram. */
  fate: { affixId: string; outcome: Fate }[];
}

/** RNG do Crisol: semente e ações da base, mais as sementes das doadoras (o mesmo conjunto dá o mesmo resultado). */
export function crucibleRng(base: Item, donors: readonly Item[]): Rng {
  let h = hash32(base.seed, base.actions, 0xc2151);
  for (const d of donors) h = hash32(h, d.seed);
  return new Rng(h);
}

/**
 * Sorteio: cada marcado vem com `keepChance(n)` (mantém tier e valor); o resto, até o número de afixos do resultado, sai
 * do pool da peça com o peso das famílias de entrada, sem repetir afixo nem stat, no tier do nível da base.
 */
export function rollCrucible(base: Item, donors: readonly Item[], kept: readonly AffixRoll[], rng: Rng): CrucibleResult {
  const p = keepChance(kept.length);
  const out: AffixRoll[] = [];
  const lost: string[] = [];
  for (const a of kept) {
    if (p >= 1 || rng.next() < p) out.push({ ...a });
    else lost.push(a.id);
  }
  const fate: CrucibleResult['fate'] = out.map((a) => ({ affixId: a.id, outcome: 'kept' as Fate }));
  const fams = inputFamilies([base, ...donors]);
  const slot = slotOf(base);
  const count = resultCount(base, kept.length);
  while (out.length < count) {
    const pool = rerollPool(slot, out);
    if (pool.length === 0) break;
    const def = rng.weighted(pool, (a) => rerollWeight(a, fams));
    const a = rollAffix(rng, def, base.ilvl);
    out.push(a);
    fate.push({ affixId: a.id, outcome: 'new' });
  }
  for (const id of lost) fate.push({ affixId: id, outcome: 'lost' });
  return { affixes: out, fate };
}
