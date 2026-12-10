import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { applyCraft, checkCraft, craftCosts, craftPreview, RECIPES, type RecipeId } from '../../src/sim/crafting';
import { LocalEconomy } from '../../src/sim/economy';
import { newGameState } from '../../src/sim/game';
import { bestTierForIlvl, generateItem } from '../../src/sim/items';
import type { Rarity } from '../../src/sim/state';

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
    expect(it.ashInvested).toBe(10 * (1 + 2 + 3 + 4 + 5));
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
