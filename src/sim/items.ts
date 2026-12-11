import { DATA } from './data';
import { Rng, hash32 } from './rng';
import type { AffixDef, BaseDef, SlotId, StatKey } from '../data/schemas';
import type { AffixRoll, EquipSlot, Item, Rarity } from './state';

/** Melhor tier (1 = melhor) liberado pelo item level. */
export function bestTierForIlvl(ilvl: number): number {
  const t = DATA.affixes.tierIlvl;
  let idx = 0;
  for (let i = 0; i < t.length; i++) if ((t[i] ?? Infinity) <= ilvl) idx = i;
  return 5 - idx;
}

/** Peso de sorteio de um tier (tiers melhores são mais raros). Índice 0 = T5. */
const TIER_WEIGHTS = [10, 8, 6, 4, 2];

export function tierChances(ilvl: number): { tier: number; chance: number }[] {
  const best = bestTierForIlvl(ilvl);
  const allowed: { tier: number; w: number }[] = [];
  for (let tier = 5; tier >= best; tier--) allowed.push({ tier, w: TIER_WEIGHTS[5 - tier] ?? 1 });
  const total = allowed.reduce((s, a) => s + a.w, 0);
  return allowed.map((a) => ({ tier: a.tier, chance: a.w / total }));
}

export function baseOf(item: Item): BaseDef {
  const b = DATA.baseById.get(item.baseId);
  if (!b) throw new Error(`Base desconhecida: ${item.baseId}`);
  return b;
}

export function slotOf(item: Item): SlotId {
  return baseOf(item).slot;
}

export function equipSlotsFor(slot: SlotId): EquipSlot[] {
  return slot === 'ring' ? ['ring1', 'ring2'] : [slot];
}

/** Modificador que não é afixo sorteado: implícito fixo de base especial (`fx`) ou modificador fixo do Abrasado (`uq`). */
export function isFixedMod(id: string): boolean {
  return id.startsWith('fx') || id.startsWith('uq');
}

/**
 * Definição de um afixo/implícito, incluindo implícitos fixos de bases especiais (`fx0`, `fx1`...) e os modificadores
 * fixos do Abrasado (`uq0`, `uq1`..., lidos de `uniques.json → mods`: o item guarda só o percentil, e mudar a faixa nos
 * dados muda o valor de todo item já achado).
 */
export function resolveAffix(roll: AffixRoll, item: Item): { stat: StatKey; range: [number, number]; int: boolean } {
  if (roll.id.startsWith('uq')) {
    const mod = item.unique ? DATA.uniqueById.get(item.unique.id)?.mods[Number(roll.id.slice(2))] : undefined;
    if (!mod) throw new Error(`Modificador de Abrasado inválido ${roll.id} em ${item.unique?.id ?? item.baseId}`);
    return { stat: mod.stat, range: mod.range, int: mod.int };
  }
  if (roll.id.startsWith('fx')) {
    const idx = Number(roll.id.slice(2));
    const fx = baseOf(item).fixedImplicits[idx];
    if (!fx) throw new Error(`Implícito fixo inválido ${roll.id} em ${item.baseId}`);
    return { stat: fx.stat, range: fx.range, int: true };
  }
  const def = DATA.affixById.get(roll.id);
  if (!def) throw new Error(`Afixo desconhecido: ${roll.id}`);
  const r = def.tiers[5 - roll.tier];
  if (!r) throw new Error(`Tier inválido ${roll.tier} em ${roll.id}`);
  return { stat: def.stat, range: r, int: def.int ?? false };
}

export function affixValue(roll: AffixRoll, item: Item): number {
  const { range, int } = resolveAffix(roll, item);
  const v = range[0] + roll.roll * (range[1] - range[0]);
  return int ? Math.round(v) : Math.round(v * 10) / 10;
}

function rollTier(rng: Rng, ilvl: number): number {
  const ch = tierChances(ilvl);
  return rng.weighted(ch, (c) => c.chance).tier;
}

export function rollAffix(rng: Rng, def: AffixDef, ilvl: number): AffixRoll {
  return { id: def.id, tier: rollTier(rng, ilvl), roll: Math.round(rng.next() * 1000) / 1000 };
}

/** Sorteia `count` afixos novos para o slot, sem repetir afixo nem stat já presentes. */
export function pickAffixes(rng: Rng, slot: SlotId, count: number, ilvl: number, existing: readonly AffixRoll[], pool: readonly AffixDef[] = DATA.affixes.affixes): AffixRoll[] {
  const out: AffixRoll[] = [];
  const usedStats = new Set<StatKey>();
  const usedIds = new Set<string>();
  for (const e of existing) {
    usedIds.add(e.id);
    const d = DATA.affixById.get(e.id);
    if (d) usedStats.add(d.stat);
  }
  for (let i = 0; i < count; i++) {
    const options = pool.filter((a) => a.slots.includes(slot) && !usedIds.has(a.id) && !usedStats.has(a.stat));
    if (options.length === 0) break;
    const def = rng.weighted(options, (a) => a.weight);
    usedIds.add(def.id);
    usedStats.add(def.stat);
    out.push(rollAffix(rng, def, ilvl));
  }
  return out;
}

export function affixPoolFor(slot: SlotId, existing: readonly AffixRoll[]): AffixDef[] {
  const usedStats = new Set<StatKey>();
  const usedIds = new Set(existing.map((e) => e.id));
  for (const e of existing) {
    const d = DATA.affixById.get(e.id);
    if (d) usedStats.add(d.stat);
  }
  return DATA.affixes.affixes.filter((a) => a.slots.includes(slot) && !usedIds.has(a.id) && !usedStats.has(a.stat));
}

export function maxAffixes(rarity: Rarity): number {
  return DATA.items.maxAffixes[rarity];
}

export function affixCountFor(rng: Rng, rarity: Rarity): number {
  if (rarity === 3) return 0; // o Abrasado nasce pelos modificadores fixos (generateUnique), nunca por sorteio
  const c = DATA.items.affixCount;
  const r = rarity === 0 ? c.common : rarity === 1 ? c.enchanted : c.exquisite;
  return rng.int(r[0], r[1]);
}

export function rollName(rng: Rng): [number, number] {
  const [a, b] = DATA.items.exquisiteNameCount;
  return [rng.int(0, a - 1), rng.int(0, b - 1)];
}

function pickBase(rng: Rng, ilvl: number, slot?: SlotId): BaseDef {
  const s: SlotId = slot ?? rng.weighted(Object.keys(DATA.items.slotWeights) as SlotId[], (k) => DATA.items.slotWeights[k]);
  const bases = DATA.items.bases.filter((b) => b.slot === s && b.dl <= ilvl && !b.special);
  if (bases.length === 0) throw new Error(`Sem base para ${s} em ilvl ${ilvl}`);
  // Bases mais novas são mais prováveis (peso cresce com a posição).
  return rng.weighted(bases, (b) => 1 + bases.indexOf(b) * 1.5);
}

export interface GenerateOpts {
  id: string;
  seed: number;
  ilvl: number;
  rarity: Rarity;
  slot?: SlotId;
  baseId?: string;
  src: string;
  tick: number;
  era: number;
}

/** Geração reproduzível: mesmo (seed, ilvl, raridade, slot/base) = mesmo item. */
export function generateItem(o: GenerateOpts): Item {
  const rng = new Rng(o.seed);
  const base = o.baseId ? DATA.baseById.get(o.baseId) : pickBase(rng, o.ilvl, o.slot);
  if (!base) throw new Error(`Base desconhecida: ${o.baseId}`);
  const ilvl = Math.max(1, Math.floor(o.ilvl));
  const heat = heatFor(o.seed, o.rarity, ilvl);
  // Implícito da base (identidade fixa, items.json → fixedImplicits): só o percentil é sorteado.
  const implicits: AffixRoll[] = baseImplicits(base, rng);
  const affixes = pickAffixes(rng, base.slot, affixCountFor(rng, o.rarity), ilvl, []);
  return {
    id: o.id,
    baseId: base.id,
    rarity: o.rarity,
    ilvl,
    seed: o.seed >>> 0,
    actions: 0,
    origin: { src: o.src, tick: o.tick },
    era: o.era,
    tradable: true,
    implicits,
    affixes,
    temper: 0,
    reforgeCount: 0,
    ashInvested: 0,
    locked: false,
    name: o.rarity === 2 ? rollName(rng) : null,
    kindled: 0,
    heat,
    heatMax: heat,
    clamp: null,
    unique: null,
  };
}

/** Base do Abrasado no nível da área: a de maior `dl` ≤ nível (a 1ª da lista se nenhuma couber, ou se `first`). */
export function uniqueBase(uniqueId: string, level: number, first = false): string {
  const def = DATA.uniqueById.get(uniqueId);
  if (!def) throw new Error(`Abrasado desconhecido: ${uniqueId}`);
  if (first) return def.bases[0]!;
  let best = def.bases[0]!;
  for (const b of def.bases) if ((DATA.baseById.get(b)?.dl ?? Infinity) <= level) best = b;
  return best;
}

export interface UniqueOpts { id: string; uniqueId: string; seed: number; level: number; src: string; tick: number; era: number; first?: boolean }

/**
 * Abrasado reproduzível (especificação 2.4): base pelo nível da área, percentis dos modificadores fixos sorteados pela
 * semente, travado, sem Calor (o Afinar e o Grampo recusam) e com o despertar zerado.
 */
export function generateUnique(o: UniqueOpts): Item {
  const def = DATA.uniqueById.get(o.uniqueId);
  if (!def) throw new Error(`Abrasado desconhecido: ${o.uniqueId}`);
  const rng = new Rng(hash32(o.seed, 0x75716e71));
  const ilvl = Math.max(1, Math.floor(o.level));
  return {
    id: o.id,
    baseId: uniqueBase(o.uniqueId, ilvl, o.first),
    rarity: 3,
    ilvl,
    seed: o.seed >>> 0,
    actions: 0,
    origin: { src: o.src, tick: o.tick },
    era: o.era,
    tradable: true,
    implicits: [],
    affixes: def.mods.map((_, i) => ({ id: `uq${i}`, tier: 1, roll: Math.round(rng.next() * 1000) / 1000 })),
    temper: 0,
    reforgeCount: 0,
    ashInvested: 0,
    locked: true,
    name: null,
    kindled: 0,
    heat: 0,
    heatMax: 0,
    clamp: null,
    unique: { id: o.uniqueId, kills: 0 },
  };
}

/**
 * Calor do item ao nascer: base da raridade + nível do item, com variação ± spread. Usa um sorteio próprio da semente
 * (não mexe na sequência que escolhe base e afixos: itens antigos continuam iguais).
 */
export function heatFor(seed: number, rarity: Rarity, ilvl: number): number {
  const H = DATA.items.heat;
  const u = new Rng(hash32(seed, 0x68656174)).next();
  return Math.max(1, Math.round((H.rarity[rarity] ?? 0) * (1 + H.spread * (u * 2 - 1)) + ilvl * H.perIlvl));
}

/** Implícitos da base com os percentis sorteados (`fx0`, `fx1`...), na ordem dos dados. */
export function baseImplicits(base: BaseDef, rng: Rng): AffixRoll[] {
  return base.fixedImplicits.map((_, i) => ({ id: `fx${i}`, tier: 1, roll: Math.round(rng.next() * 1000) / 1000 }));
}

/** Multiplicador da Têmpera sobre stats base (+4% por nível). */
export function temperMult(item: Item): number {
  return 1 + (item.temper * DATA.items.temper.basePctPerLevel) / 100;
}

export interface BaseStats { dmg?: [number, number]; aps?: number; crit?: number; armor?: number; block?: number; life?: number }

export function baseStats(item: Item): BaseStats {
  const b = baseOf(item);
  const m = temperMult(item);
  const out: BaseStats = {};
  // Uma casa decimal: com arredondamento inteiro, a Têmpera em arma de dano baixo não mudava nada (8 × 1,04 = 8).
  const r1 = (v: number) => Math.round(v * 10) / 10;
  if (b.dmg) out.dmg = [r1(b.dmg[0] * m), r1(b.dmg[1] * m)];
  if (b.aps !== undefined) out.aps = b.aps;
  if (b.crit !== undefined) out.crit = b.crit;
  if (b.armor !== undefined) out.armor = r1(b.armor * m);
  if (b.block !== undefined) out.block = b.block;
  if (b.life !== undefined) out.life = r1(b.life * m);
  return out;
}

export function sellPrice(item: Item): number {
  const s = DATA.economy.sell;
  const v = (s.rarityBase[item.rarity] ?? 1) * (1 + item.ilvl * s.ilvlFactor) * (1 + item.temper * s.temperFactor);
  return Math.max(1, Math.round(v));
}

export function ashValue(item: Item): number {
  const a = DATA.economy.ash;
  const v = (a.rarityBase[item.rarity] ?? 1) * (1 + item.ilvl / a.ilvlDiv) + item.ashInvested * a.temperRefund;
  return Math.max(1, Math.round(v));
}

/**
 * Quanto o custo em Cinza Arcana (Têmpera e Afinar) cresce com o nível do item (economy.json → ash.costIlvlDiv). O
 * desmanche já rendia mais em item de nível alto e o custo era fixo, então a Cinza empilhava aos milhares quando os
 * equipados chegavam à Têmpera 5 e ao teto do Afinar (auditoria de diversão 2, 2026-12-10). Nível 0 custa a base dos dados.
 */
export function ashCostScale(ilvl: number): number {
  return 1 + ilvl / DATA.economy.ash.costIlvlDiv;
}

/** Quantos afixos estão em tier <= `tier` (T1 é o melhor). */
export function countTierAtMost(item: Item, tier: number): number {
  return item.affixes.filter((a) => a.tier <= tier && !isFixedMod(a.id)).length;
}
