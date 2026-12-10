import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { applyCraft, checkCraft, craftCosts, craftPreview, RECIPES, type RecipeId } from '../../src/sim/crafting';
import { LocalEconomy } from '../../src/sim/economy';
import { newGameState } from '../../src/sim/game';
import { DATA } from '../../src/sim/data';
import { ashCostScale, bestTierForIlvl, generateItem } from '../../src/sim/items';
import type { Item, Rarity } from '../../src/sim/state';
import { economySchema } from '../../src/data/schemas';

function richEconomy() {
  const s = newGameState(1);
  s.wallet = { gold: 10_000_000, ascension: 1000, reforge: 1000, polish: 1000, ash: 1_000_000 };
  return { s, eco: new LocalEconomy(s) };
}

const recipeArb = fc.constantFrom<RecipeId>(...RECIPES);

describe('crafting: invariantes (fast-check)', () => {
  it('nenhuma sequência de receitas quebra as regras do item', () => {
    fc.assert(fc.property(
      fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 60 }), fc.constantFrom<Rarity>(0, 1, 2),
      fc.array(recipeArb, { maxLength: 25 }),
      (seed, ilvl, rarity, seq) => {
        const { s, eco } = richEconomy();
        const it = generateItem({ id: 'x', seed, ilvl, rarity, src: 't', tick: 0, era: 1 });
        const best = bestTierForIlvl(ilvl);
        for (const r of seq) {
          const temperBefore = it.temper;
          const ashBefore = it.ashInvested;
          applyCraft(r, it, eco);
          if (r === 'reforge') {
            expect(it.temper).toBe(temperBefore);
            expect(it.ashInvested).toBe(ashBefore);
          }
          expect(it.affixes.length).toBeLessThanOrEqual(it.rarity === 2 ? 5 : it.rarity === 1 ? 3 : 0);
          for (const a of it.affixes) expect(a.tier).toBeGreaterThanOrEqual(best);
          expect(it.temper).toBeLessThanOrEqual(5);
          for (const v of Object.values(s.wallet)) expect(v).toBeGreaterThanOrEqual(0);
        }
      },
    ), { numRuns: 150 });
  });

  it('mesma seed + mesma sequência = mesmo item', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(recipeArb, { maxLength: 15 }), (seed, seq) => {
      const run = () => {
        const { eco } = richEconomy();
        const it = generateItem({ id: 'x', seed, ilvl: 35, rarity: 1, src: 't', tick: 0, era: 1 });
        for (const r of seq) applyCraft(r, it, eco);
        return it;
      };
      expect(run()).toEqual(run());
    }), { numRuns: 100 });
  });

  it('sem material/ouro a receita falha e nada é cobrado', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), recipeArb, fc.integer({ min: 0, max: 50 }), (seed, r, gold) => {
      const s = newGameState(1);
      s.wallet = { gold };
      const eco = new LocalEconomy(s);
      const it = generateItem({ id: 'x', seed, ilvl: 20, rarity: 1, src: 't', tick: 0, era: 1 });
      const before = structuredClone(it);
      const res = applyCraft(r, it, eco);
      expect(res.ok).toBe(false);
      expect(it).toEqual(before);
      expect(s.wallet.gold).toBe(gold);
    }));
  });
});

describe('crafting: regras', () => {
  it('Ascensão sobe raridade e adiciona 1 afixo; Primoroso cheio recusa', () => {
    const { eco } = richEconomy();
    const it = generateItem({ id: 'x', seed: 99, ilvl: 40, rarity: 0, src: 't', tick: 0, era: 1 });
    expect(applyCraft('ascension', it, eco).ok).toBe(true);
    expect(it.rarity).toBe(1);
    expect(it.affixes.length).toBe(1);
    applyCraft('ascension', it, eco);
    expect(it.rarity).toBe(2);
    expect(it.name).not.toBeNull();
    while (it.affixes.length < 5) expect(applyCraft('ascension', it, eco).ok).toBe(true);
    expect(checkCraft('ascension', it, eco).reason).toBe('craft.err.full');
  });

  it('Reforja só em Encantado/Primoroso, custo sobe a cada uso e o contador nunca zera', () => {
    const { eco } = richEconomy();
    const common = generateItem({ id: 'c', seed: 1, ilvl: 20, rarity: 0, src: 't', tick: 0, era: 1 });
    expect(checkCraft('reforge', common, eco).reason).toBe('craft.err.needMagic');
    const it = generateItem({ id: 'x', seed: 1, ilvl: 20, rarity: 2, src: 't', tick: 0, era: 1 });
    const g0 = craftCosts('reforge', it).find((c) => c.kind === 'gold')!.amount;
    applyCraft('reforge', it, eco);
    applyCraft('reforge', it, eco);
    expect(it.reforgeCount).toBe(2);
    const g2 = craftCosts('reforge', it).find((c) => c.kind === 'gold')!.amount;
    expect(g2).toBeGreaterThan(g0);
  });

  it('Reforja em item com Têmpera 3+ pede confirmação', () => {
    const { eco } = richEconomy();
    const it = generateItem({ id: 'x', seed: 3, ilvl: 20, rarity: 2, src: 't', tick: 0, era: 1 });
    for (let i = 0; i < 3; i++) applyCraft('temper', it, eco);
    expect(checkCraft('reforge', it, eco).needsConfirm).toBe(true);
  });

  it('Polimento mantém tipos e tiers, muda só valores', () => {
    const { eco } = richEconomy();
    const it = generateItem({ id: 'x', seed: 8, ilvl: 40, rarity: 2, src: 't', tick: 0, era: 1 });
    const before = it.affixes.map((a) => [a.id, a.tier]);
    applyCraft('polish', it, eco);
    expect(it.affixes.map((a) => [a.id, a.tier])).toEqual(before);
  });

  it('Têmpera nunca falha, para em 5 e acumula a Cinza investida', () => {
    const { eco } = richEconomy();
    const it = generateItem({ id: 'x', seed: 8, ilvl: 40, rarity: 0, src: 't', tick: 0, era: 1 });
    for (let i = 0; i < 5; i++) expect(applyCraft('temper', it, eco).ok).toBe(true);
    expect(it.temper).toBe(5);
    const perLevel = DATA.economy.recipes.temper.ashPerLevel * ashCostScale(40);
    expect(it.ashInvested).toBe([1, 2, 3, 4, 5].reduce((sum, lv) => sum + Math.round(perLevel * lv), 0));
    expect(checkCraft('temper', it, eco).reason).toBe('craft.err.maxTemper');
  });

  it('preview lista o pool com chances somando 1 e respeita o teto', () => {
    const it = generateItem({ id: 'x', seed: 8, ilvl: 20, rarity: 1, src: 't', tick: 0, era: 1 });
    const p = craftPreview('reforge', it);
    expect(p.bestTier).toBe(3);
    expect(p.pool.reduce((s, a) => s + a.chance, 0)).toBeCloseTo(1, 6);
    expect(p.tiers.every((t) => t.tier >= 3)).toBe(true);
  });

  it('golden: receitas com entrada fixa geram saída fixa', () => {
    const out: Record<string, unknown> = {};
    for (const r of RECIPES) {
      const { eco } = richEconomy();
      const it = generateItem({ id: 'g', seed: 777, ilvl: 33, rarity: 1, src: 'golden', tick: 0, era: 1 });
      applyCraft(r, it, eco, r === 'refine' ? it.affixes[0]?.id : undefined);
      out[r] = { rarity: it.rarity, affixes: it.affixes, implicits: it.implicits, temper: it.temper, actions: it.actions };
    }
    expect(out).toMatchSnapshot();
  });
});

describe('custo em Cinza pelo nível do item (F1, parte 12)', () => {
  it('Têmpera e Afinar custam mais Cinza no mesmo item quando ele é de nível alto', () => {
    // Arrange
    const low = refinable(5);
    const high = atIlvl(low, 55);
    const affix = low.affixes[0]!.id;

    // Act
    const temper = [ashOf('temper', low), ashOf('temper', high)];
    const refine = [ashOf('refine', low, affix), ashOf('refine', high, affix)];

    // Assert
    expect(temper[1]).toBeGreaterThan(temper[0]!);
    expect(refine[1]).toBeGreaterThan(refine[0]!);
  });

  it('a conta é a base dos dados × nível de Têmpera (ou passos de tier) × escala do nível do item', () => {
    // Arrange
    const it = atIlvl(refinable(5), 30);
    it.temper = 2;
    const affix = it.affixes[0]!;
    const steps = 6 - (affix.tier - 1);
    const R = DATA.economy.recipes;
    const scale = 1 + 30 / DATA.economy.ash.costIlvlDiv;

    // Act
    const temper = ashOf('temper', it);
    const refine = ashOf('refine', it, affix.id);

    // Assert
    expect(temper).toBe(Math.round(R.temper.ashPerLevel * 3 * scale));
    expect(refine).toBe(Math.round(R.refine.ashPerTier * steps * scale));
  });

  it('os dados recusam um custo que cresce mais devagar que o desmanche rende (a Cinza voltaria a empilhar)', () => {
    // Arrange
    const ash = DATA.economy.ash;
    const slower = { ...DATA.economy, ash: { ...ash, costIlvlDiv: ash.ilvlDiv + 1 } };

    // Act
    const current = economySchema.safeParse(DATA.economy);
    const rejected = economySchema.safeParse(slower);

    // Assert
    expect(current.success).toBe(true);
    expect(rejected.success).toBe(false);
  });

  it('nunca fica mais barato temperar ou afinar o mesmo item num nível mais alto', () => {
    const base = refinable(1);
    const affix = base.affixes[0]!.id;
    fc.assert(fc.property(fc.integer({ min: 1 }), fc.nat(), fc.integer({ min: 0, max: 4 }), (lo, extra, temper) => {
      // Arrange
      const a = atIlvl(base, lo);
      const b = atIlvl(base, lo + extra);
      a.temper = temper;
      b.temper = temper;

      // Act
      const costs = [ashOf('temper', a), ashOf('temper', b), ashOf('refine', a, affix), ashOf('refine', b, affix)];

      // Assert
      expect(costs[1]).toBeGreaterThanOrEqual(costs[0]!);
      expect(costs[3]).toBeGreaterThanOrEqual(costs[2]!);
    }));
  });
});

// Helpers

/** Primoroso com o primeiro afixo no pior tier (dá para afinar), no nível pedido. */
function refinable(ilvl: number): Item {
  const it = generateItem({ id: 'r', seed: 4242, ilvl, rarity: 2, src: 't', tick: 0, era: 1 });
  it.affixes[0]!.tier = 5;
  return it;
}

/** O mesmo item em outro nível (o custo em Cinza depende só do nível, da Têmpera e do tier do afixo). */
function atIlvl(it: Item, ilvl: number): Item {
  return { ...it, ilvl, affixes: it.affixes.map((a) => ({ ...a })) };
}

function ashOf(recipe: RecipeId, it: Item, target?: string): number {
  return craftCosts(recipe, it, target).find((c) => c.kind === 'ash')?.amount ?? 0;
}
