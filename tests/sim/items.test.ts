import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import {
  baseStats,
  affixValue, ashValue, bestTierForIlvl, generateItem, resolveAffix, sellPrice, tierChances,
} from '../../src/sim/items';
import type { Rarity } from '../../src/sim/state';
import { makeItem } from './helpers';

const rarityArb = fc.constantFrom<Rarity>(0, 1, 2);

describe('geração de itens', () => {
  it('é reproduzível pela seed (mesma seed + params = mesmo item)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 60 }), rarityArb, (seed, ilvl, rarity) => {
      const a = generateItem({ id: 'a', seed, ilvl, rarity, src: 't', tick: 0, era: 1 });
      const b = generateItem({ id: 'a', seed, ilvl, rarity, src: 't', tick: 0, era: 1 });
      expect(b).toEqual(a);
    }));
  });

  it('nenhum afixo passa do teto de tier do item level', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 60 }), rarityArb, (seed, ilvl, rarity) => {
      const it = generateItem({ id: 'a', seed, ilvl, rarity, src: 't', tick: 0, era: 1 });
      const best = bestTierForIlvl(ilvl);
      for (const a of [...it.affixes, ...it.implicits]) if (!a.id.startsWith('fx')) expect(a.tier).toBeGreaterThanOrEqual(best);
    }));
  });

  it('respeita a contagem de afixos por raridade e 1–2 implícitos fora do limite', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), rarityArb, (seed, rarity) => {
      const it = generateItem({ id: 'a', seed, ilvl: 40, rarity, src: 't', tick: 0, era: 1 });
      expect(it.affixes.length).toBeLessThanOrEqual(DATA.items.maxAffixes[rarity]);
      if (rarity === 0) expect(it.affixes.length).toBe(0);
      if (rarity === 2) expect(it.affixes.length).toBeGreaterThanOrEqual(3);
      expect(it.implicits.length).toBeGreaterThanOrEqual(1);
      expect(it.implicits.length).toBeLessThanOrEqual(2);
    }));
  });

  it('não repete o mesmo stat entre afixos', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
      const it = generateItem({ id: 'a', seed, ilvl: 50, rarity: 2, src: 't', tick: 0, era: 1 });
      const stats = it.affixes.map((a) => resolveAffix(a, it).stat);
      expect(new Set(stats).size).toBe(stats.length);
    }));
  });

  it('valor do afixo fica dentro da faixa do tier', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
      const it = generateItem({ id: 'a', seed, ilvl: 50, rarity: 2, src: 't', tick: 0, era: 1 });
      for (const a of it.affixes) {
        const { range } = resolveAffix(a, it);
        const v = affixValue(a, it);
        expect(v).toBeGreaterThanOrEqual(Math.floor(range[0]) - 0.05);
        expect(v).toBeLessThanOrEqual(Math.ceil(range[1]) + 0.05);
      }
    }));
  });

  it('T1 só a partir do item level 44 e chances de tier somam 1', () => {
    expect(bestTierForIlvl(1)).toBe(5);
    expect(bestTierForIlvl(43)).toBe(2);
    expect(bestTierForIlvl(44)).toBe(1);
    for (const ilvl of [1, 10, 25, 44]) {
      const sum = tierChances(ilvl).reduce((s, t) => s + t.chance, 0);
      expect(sum).toBeCloseTo(1, 6);
    }
  });

  it('Anel da Ruptura tem implícitos fixos', () => {
    const ring = makeItem({ baseId: 'rupture_ring', rarity: 1, ilvl: 20 });
    expect(ring.implicits.map((i) => i.id)).toEqual(['fx0', 'fx1']);
    expect(resolveAffix(ring.implicits[0]!, ring).stat).toBe('damageInc');
  });

  it('preço e Cinza crescem com raridade e item level', () => {
    const c = makeItem({ rarity: 0, ilvl: 10, seed: 5 });
    const e = makeItem({ rarity: 2, ilvl: 10, seed: 5 });
    const e40 = makeItem({ rarity: 2, ilvl: 40, seed: 5 });
    expect(sellPrice(e)).toBeGreaterThan(sellPrice(c));
    expect(sellPrice(e40)).toBeGreaterThan(sellPrice(e));
    expect(ashValue(e40)).toBeGreaterThan(ashValue(c));
  });

  it('golden: item fixo pela seed', () => {
    const it = generateItem({ id: 'g', seed: 123456, ilvl: 30, rarity: 2, src: 'golden', tick: 0, era: 1 });
    expect({ base: it.baseId, implicits: it.implicits, affixes: it.affixes, name: it.name }).toMatchSnapshot();
  });
});

describe('baseStats com Têmpera', () => {
  it('cada nível de Têmpera aumenta o dano base mesmo em arma de dano baixo (antes o arredondamento engolia o +4%)', () => {
    // Arrange
    const it0 = makeItem({ rarity: 0, baseId: 'short_sword', ilvl: 1 });
    const tempered = { ...it0, temper: 1 };

    // Act
    const a = baseStats(it0).dmg!;
    const b = baseStats(tempered).dmg!;

    // Assert
    expect(b[0]).toBeGreaterThan(a[0]);
    expect(b[1]).toBeGreaterThan(a[1]);
  });
});
