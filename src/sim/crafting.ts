import { DATA } from './data';
import { Rng, hash32 } from './rng';
import type { Cost, EconomyService } from './economy';
import {
  affixCountFor, affixPoolFor, ashCostScale, ashValue, bestTierForIlvl, maxAffixes, pickAffixes, rollName, slotOf, tierChances,
} from './items';
import type { Item, Rarity } from './state';

export const RECIPES = ['ascension', 'reforge', 'polish', 'temper', 'refine', 'kindle'] as const;
export type RecipeId = (typeof RECIPES)[number];

/** Receitas que o Abrasado recusa (ele nasce com Calor 0 e com os modificadores fixos). */
const UNIQUE_REFUSES: ReadonlySet<RecipeId> = new Set(['ascension', 'reforge', 'refine', 'kindle']);

export interface CraftCheck {
  ok: boolean;
  reason?: string;
  costs: Cost[];
  needsConfirm: boolean;
}

function ilvlMult(item: Item): number {
  return 1 + item.ilvl * DATA.economy.ilvlCostFactor;
}

/** Tier novo do Afinar (1 melhor que o atual), ou null se o afixo não existe. */
function refineTarget(item: Item, target: string | undefined): { to: number } | null {
  const a = target ? item.affixes.find((x) => x.id === target) : undefined;
  return a ? { to: a.tier - 1 } : null;
}

/** Calor gasto pela ação (faixa dos dados): Afinar sempre; Reforja só com Grampo. */
export function heatRange(recipe: RecipeId, item: Item): [number, number] | null {
  const R = DATA.economy.recipes;
  if (recipe === 'refine') return R.refine.heat;
  if (recipe === 'reforge' && item.clamp) return R.clamp.heat;
  return null;
}

/** `target`: id do afixo escolhido (Afinar). */
export function craftCosts(recipe: RecipeId, item: Item, target?: string): Cost[] {
  const R = DATA.economy.recipes;
  switch (recipe) {
    case 'ascension':
      return [{ kind: R.ascension.material, amount: 1 }, { kind: 'gold', amount: Math.round(R.ascension.gold * ilvlMult(item)) }];
    case 'reforge': {
      const gold = Math.round(R.reforge.gold * ilvlMult(item) * (1 + R.reforge.growth * item.reforgeCount));
      return [
        { kind: R.reforge.material, amount: 1 },
        { kind: 'gold', amount: item.clamp ? Math.round(gold * R.clamp.goldMult) : gold },
      ];
    }
    case 'refine': {
      // Quanto melhor o tier novo, mais caro: T4 custa 2 passos, T1 custa 5.
      const steps = 6 - (refineTarget(item, target)?.to ?? 5);
      return [
        { kind: 'ash', amount: Math.round(R.refine.ashPerTier * steps * ashCostScale(item.ilvl)) },
        { kind: 'gold', amount: Math.round(R.refine.gold * ilvlMult(item) * steps) },
      ];
    }
    case 'polish':
      return [{ kind: R.polish.material, amount: 1 }, { kind: 'gold', amount: Math.round(R.polish.gold * ilvlMult(item)) }];
    case 'kindle':
      return [{ kind: 'gold', amount: Math.round(R.kindle.gold * ilvlMult(item) * Math.pow(R.kindle.growth, item.kindled)) }];
    case 'temper': {
      const nextLevel = item.temper + 1;
      return [
        { kind: 'ash', amount: Math.round(R.temper.ashPerLevel * nextLevel * ashCostScale(item.ilvl)) },
        { kind: 'gold', amount: Math.round(R.temper.goldPerLevel * nextLevel * ilvlMult(item)) },
      ];
    }
  }
}

/** Valida a receita sem aplicar. `reason` é uma chave de i18n. */
export function checkCraft(recipe: RecipeId, item: Item, eco: EconomyService, target?: string): CraftCheck {
  const costs = craftCosts(recipe, item, target);
  const fail = (reason: string): CraftCheck => ({ ok: false, reason, costs, needsConfirm: false });
  // Abrasado (especificação 2.3): só Têmpera e Polimento; Ascensão, Reforja, Afinar e Avivar o Calor recusam com motivo.
  if (item.rarity === 3 && UNIQUE_REFUSES.has(recipe)) return fail('craft.err.unique');
  switch (recipe) {
    case 'ascension':
      if (item.rarity === 2 && item.affixes.length >= maxAffixes(2)) return fail('craft.err.full');
      if (affixPoolFor(slotOf(item), item.affixes).length === 0) return fail('craft.err.noPool');
      break;
    case 'reforge':
      if (item.rarity === 0) return fail('craft.err.needMagic');
      if (item.clamp && item.heat < DATA.economy.recipes.clamp.heat[0]) return fail('craft.err.cold');
      break;
    case 'refine': {
      const t = refineTarget(item, target);
      if (!t) return fail('craft.err.noTarget');
      if (t.to < bestTierForIlvl(item.ilvl)) return fail('craft.err.tierCap');
      if (item.heat < DATA.economy.recipes.refine.heat[0]) return fail('craft.err.cold');
      break;
    }
    case 'polish':
      if (item.affixes.length + item.implicits.length === 0) return fail('craft.err.noAffix');
      break;
    case 'temper':
      if (item.temper >= DATA.items.temper.max) return fail('craft.err.maxTemper');
      break;
    case 'kindle':
      if (item.rarity === 0) return fail('craft.err.needMagic');
      if (item.heat >= item.heatMax) return fail('craft.err.heatFull');
      break;
  }
  if (!eco.canAfford(costs)) return fail('craft.err.cost');
  return { ok: true, costs, needsConfirm: recipe === 'reforge' && item.temper >= 3 };
}

/** RNG da ação: seed do item + contador de ações (o servidor consegue refazer a sequência). */
export function actionRng(item: Item): Rng {
  return new Rng(hash32(item.seed, item.actions, 0xc4af7));
}

/** Aplica a receita no item (muta) e cobra. Retorna a checagem usada. */
export function applyCraft(recipe: RecipeId, item: Item, eco: EconomyService, target?: string): CraftCheck {
  const chk = checkCraft(recipe, item, eco, target);
  if (!chk.ok) return chk;
  if (!eco.spend(chk.costs, `craft:${recipe}`)) return { ...chk, ok: false, reason: 'craft.err.cost' };
  const rng = actionRng(item);
  const slot = slotOf(item);
  switch (recipe) {
    case 'ascension': {
      if (item.rarity < 2) {
        item.rarity = (item.rarity + 1) as Rarity;
        if (item.rarity === 2 && !item.name) item.name = rollName(rng);
      }
      item.affixes.push(...pickAffixes(rng, slot, 1, item.ilvl, item.affixes));
      break;
    }
    case 'reforge': {
      const n = Math.min(affixCountFor(rng, item.rarity), maxAffixes(item.rarity));
      const kept = item.clamp ? item.affixes.find((a) => a.id === item.clamp) : undefined;
      // Grampo: o afixo preso fica igual (tipo, tier e valor); os outros saem e entram novos, sem repetir o preso.
      item.affixes = kept ? [kept, ...pickAffixes(rng, slot, Math.max(0, n - 1), item.ilvl, [kept])] : pickAffixes(rng, slot, n, item.ilvl, []);
      if (kept) item.heat = Math.max(0, item.heat - rng.int(...DATA.economy.recipes.clamp.heat));
      item.reforgeCount += 1;
      break;
    }
    case 'refine': {
      const a = item.affixes.find((x) => x.id === target)!;
      a.tier -= 1; // o valor segue o mesmo percentil, agora na faixa do tier melhor
      item.heat = Math.max(0, item.heat - rng.int(...DATA.economy.recipes.refine.heat));
      break;
    }
    case 'polish': {
      for (const a of [...item.implicits, ...item.affixes]) a.roll = Math.round(rng.next() * 1000) / 1000;
      break;
    }
    case 'temper': {
      const ash = chk.costs.find((c) => c.kind === 'ash')?.amount ?? 0;
      item.temper += 1;
      item.ashInvested += ash;
      break;
    }
    case 'kindle': {
      item.heat = item.heatMax;
      item.kindled += 1;
      break;
    }
  }
  item.actions += 1;
  return chk;
}

export interface CraftPreview {
  bestTier: number;
  tiers: { tier: number; chance: number }[];
  pool: { id: string; chance: number }[];
}

/** Preview: pool de afixos possíveis com chance, chance por tier e o teto imposto pelo item level. */
export function craftPreview(recipe: RecipeId, item: Item): CraftPreview {
  const slot = slotOf(item);
  const existing = recipe === 'reforge' ? [] : item.affixes;
  const pool = affixPoolFor(slot, existing);
  const total = pool.reduce((s, a) => s + a.weight, 0) || 1;
  return {
    bestTier: bestTierForIlvl(item.ilvl),
    tiers: tierChances(item.ilvl),
    pool: recipe === 'ascension' || recipe === 'reforge'
      ? pool.map((a) => ({ id: a.id, chance: a.weight / total })).toSorted((a, b) => b.chance - a.chance)
      : [],
  };
}

export function disenchantValue(item: Item): number {
  return ashValue(item);
}
