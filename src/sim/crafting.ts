import { DATA } from './data';
import { Rng, hash32 } from './rng';
import type { Cost, EconomyService } from './economy';
import {
  affixCountFor, affixPoolFor, ashValue, bestTierForIlvl, maxAffixes, pickAffixes, rollName, slotOf, tierChances,
} from './items';
import type { Item, Rarity } from './state';

export const RECIPES = ['ascension', 'reforge', 'polish', 'temper'] as const;
export type RecipeId = (typeof RECIPES)[number];

export interface CraftCheck {
  ok: boolean;
  reason?: string;
  costs: Cost[];
  needsConfirm: boolean;
}

function ilvlMult(item: Item): number {
  return 1 + item.ilvl * DATA.economy.ilvlCostFactor;
}

export function craftCosts(recipe: RecipeId, item: Item): Cost[] {
  const R = DATA.economy.recipes;
  switch (recipe) {
    case 'ascension':
      return [{ kind: R.ascension.material, amount: 1 }, { kind: 'gold', amount: Math.round(R.ascension.gold * ilvlMult(item)) }];
    case 'reforge':
      return [
        { kind: R.reforge.material, amount: 1 },
        { kind: 'gold', amount: Math.round(R.reforge.gold * ilvlMult(item) * (1 + R.reforge.growth * item.reforgeCount)) },
      ];
    case 'polish':
      return [{ kind: R.polish.material, amount: 1 }, { kind: 'gold', amount: Math.round(R.polish.gold * ilvlMult(item)) }];
    case 'temper': {
      const target = item.temper + 1;
      return [
        { kind: 'ash', amount: R.temper.ashPerLevel * target },
        { kind: 'gold', amount: Math.round(R.temper.goldPerLevel * target * ilvlMult(item)) },
      ];
    }
  }
}

/** Valida a receita sem aplicar. `reason` é uma chave de i18n. */
export function checkCraft(recipe: RecipeId, item: Item, eco: EconomyService): CraftCheck {
  const costs = craftCosts(recipe, item);
  const fail = (reason: string): CraftCheck => ({ ok: false, reason, costs, needsConfirm: false });
  switch (recipe) {
    case 'ascension':
      if (item.rarity === 2 && item.affixes.length >= maxAffixes(2)) return fail('craft.err.full');
      if (affixPoolFor(slotOf(item), item.affixes).length === 0) return fail('craft.err.noPool');
      break;
    case 'reforge':
      if (item.rarity === 0) return fail('craft.err.needMagic');
      break;
    case 'polish':
      if (item.affixes.length + item.implicits.length === 0) return fail('craft.err.noAffix');
      break;
    case 'temper':
      if (item.temper >= DATA.items.temper.max) return fail('craft.err.maxTemper');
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
export function applyCraft(recipe: RecipeId, item: Item, eco: EconomyService): CraftCheck {
  const chk = checkCraft(recipe, item, eco);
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
      const n = affixCountFor(rng, item.rarity);
      item.affixes = pickAffixes(rng, slot, Math.min(n, maxAffixes(item.rarity)), item.ilvl, []);
      item.reforgeCount += 1;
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
