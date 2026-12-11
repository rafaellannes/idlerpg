import { DATA } from './data';
import type { Rng } from './rng';
import type { ContentInfo, MonsterTier } from './map';
import type { HeroStats } from './stats';
import type { Rarity } from './state';

export const PITY_KEYS = ['ascension', 'reforge', 'exquisite'] as const;
export type PityKey = (typeof PITY_KEYS)[number];

export function pityMult(pity: Record<string, number>, key: PityKey): number {
  const P = DATA.economy.drops.pity;
  return Math.min(P.max, 1 + P.perMap * (pity[key] ?? 0));
}

export interface ItemDrop { seed: number; ilvl: number; rarity: Rarity; baseId?: string }
export interface LootRoll { items: ItemDrop[]; gold: number; materials: { kind: string; amount: number }[] }

export interface LootCtx {
  rng: Rng;
  content: ContentInfo;
  stats: HeroStats;
  pity: Record<string, number>;
}

/** Sorteia a raridade de um item. `bonus` vem de raro/boss/cofre. */
export function rollRarity(ctx: LootCtx, bonus: number): Rarity {
  const w = DATA.items.rarityWeights;
  const mf = 1 + ctx.stats.itemFind / 100 + ctx.content.rarity;
  const ench = w[1] * mf * (1 + bonus);
  const exq = w[2] * mf * (1 + bonus * 2) * pityMult(ctx.pity, 'exquisite');
  const r = ctx.rng.next() * (w[0] + ench + exq);
  const rolled: Rarity = r < w[0] ? 0 : r < w[0] + ench ? 1 : 2;
  // Escada de raridade do começo: o conteúdo diz o teto (o Pátio da campanha não dá Primoroso; os Círculos não têm teto).
  return Math.min(rolled, ctx.content.rarityMax) as Rarity;
}

function goldAmount(ctx: LootCtx, level: number, mult: number): number {
  const S = DATA.monsters.scaling;
  const base = S.goldBase * Math.pow(S.goldGrowth, level - 1) * (0.5 + ctx.rng.next());
  return Math.max(1, Math.round(base * mult * (1 + ctx.stats.goldFind / 100)));
}

/** Bônus de raridade do item que o monstro solta, pelo tier (o mesmo do sorteio de raridade e do Abrasado). */
export function tierRarityBonus(tier: MonsterTier): number {
  const D = DATA.economy.drops;
  return tier === 'boss' ? D.bossRarityBonus : tier === 'rare' ? D.rareRarityBonus : tier === 'elite' ? 0.3 : 0;
}

/** Loot de um monstro morto. Determinístico pelo rng do mapa. */
export function rollKillLoot(ctx: LootCtx, tier: MonsterTier, level: number, mult = 1): LootRoll {
  const D = DATA.economy.drops;
  const T = DATA.monsters.tiers[tier];
  const quant = 1 + ctx.content.quant;
  const out: LootRoll = { items: [], gold: 0, materials: [] };
  const ilvl = level;
  const bonus = tierRarityBonus(tier);

  let nItems = 0;
  if (tier === 'boss') nItems = ctx.rng.int(D.bossItems[0], D.bossItems[1]);
  else {
    let chance = D.itemChance * T.loot * mult * quant;
    while (chance >= 1) { nItems++; chance -= 1; }
    if (ctx.rng.chance(chance)) nItems++;
  }
  for (let i = 0; i < nItems; i++) out.items.push({ seed: ctx.rng.u32(), ilvl, rarity: rollRarity(ctx, bonus) });

  if (tier === 'boss' || ctx.rng.chance(Math.min(1, D.goldChance * T.loot * mult))) {
    out.gold = goldAmount(ctx, level, tier === 'boss' ? 12 : tier === 'rare' ? 4 : tier === 'elite' ? 2 : 1);
  }

  const lootMult = T.loot * mult * quant;
  const m = D.materials;
  const tryMat = (kind: string, p: number) => {
    if (ctx.rng.chance(Math.min(1, p))) out.materials.push({ kind, amount: 1 });
  };
  tryMat('ascension', m.ascension * lootMult * pityMult(ctx.pity, 'ascension'));
  tryMat('reforge', m.reforge * lootMult * pityMult(ctx.pity, 'reforge'));
  tryMat('polish', m.polish * lootMult);
  if (ctx.rng.chance(Math.min(1, m.insignia * lootMult))) {
    const ins = ctx.rng.pick(DATA.insignias.insignias);
    out.materials.push({ kind: `ins:${ins.id}`, amount: 1 });
  }
  return out;
}
