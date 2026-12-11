import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA, checkBaseImplicits } from '../../src/sim/data';
import { generateItem, resolveAffix } from '../../src/sim/items';
import { ruleMatches } from '../../src/sim/filter';
import type { Rarity } from '../../src/sim/state';

/**
 * Implícito por base (análise do teste de 2026-12-10, item 2: "vi uma arma com resistência a fogo"). Antes o implícito
 * vinha de um sorteio por espaço e 55% das armas nasciam com uma resistência; agora é a identidade da base.
 */
const BASES = DATA.items.bases.filter((b) => !b.special);

describe('implícito por base', () => {
  it('nenhum item gerado tem stat fora da lista da peça, implícito incluído (qualquer base, nível, raridade e semente)', () => {
    fc.assert(fc.property(
      fc.constantFrom(...BASES), fc.integer({ min: 1, max: 60 }), fc.constantFrom<Rarity>(0, 1, 2), fc.integer(),
      (base, ilvl, rarity, seed) => {
        // Act
        const it = generateItem({ id: 'x', seed, ilvl: Math.max(ilvl, base.dl), rarity, baseId: base.id, src: 'teste', tick: 0, era: 1 });

        // Assert
        const allowed = DATA.slotStats.get(base.slot)!;
        for (const a of [...it.implicits, ...it.affixes]) expect(allowed.has(resolveAffix(a, it).stat), `${base.id}: ${resolveAffix(a, it).stat}`).toBe(true);
      },
    ), { numRuns: 1500 });
  });

  it('a arma nunca tem resistência, nem no implícito nem nos afixos', () => {
    // Assert
    const weapon = DATA.slotStats.get('weapon')!;
    expect([...weapon].filter((st) => st.startsWith('res'))).toEqual([]);
    for (const b of BASES.filter((x) => x.slot === 'weapon')) expect(b.fixedImplicits.every((fx) => !fx.stat.startsWith('res'))).toBe(true);
  });

  it.each(BASES.map((b) => [b.id, b] as const))('%s nasce com o implícito da própria base, com o valor dentro da faixa', (_id, base) => {
    // Act
    const it = generateItem({ id: 'x', seed: 77, ilvl: Math.max(base.dl, 20), rarity: 1, baseId: base.id, src: 'teste', tick: 0, era: 1 });

    // Assert
    expect(it.implicits.map((a) => resolveAffix(a, it).stat)).toEqual(base.fixedImplicits.map((fx) => fx.stat));
    for (const [i, a] of it.implicits.entries()) {
      const [lo, hi] = base.fixedImplicits[i]!.range;
      const v = resolveAffix(a, it);
      expect(v.range).toEqual([lo, hi]);
    }
  });

  it('os dados recusam base com implícito fora da lista da peça (a arma com resistência não passa)', () => {
    // Arrange
    const sword = { ...BASES.find((b) => b.slot === 'weapon')!, fixedImplicits: [{ stat: 'resFire' as const, range: [5, 9] as [number, number] }] };

    // Assert
    expect(() => checkBaseImplicits([sword], DATA.slotStats)).toThrow(/resFire fora da lista da peça weapon/);
    expect(() => checkBaseImplicits(DATA.items.bases, DATA.slotStats)).not.toThrow();
  });

  it('a regra de stats do filtro olha só os afixos: o peitoral não casa com "resistência a fogo" só pelo implícito da base', () => {
    // Arrange: peitoral Comum (sem afixos), que tem resistência a fogo no implícito
    const chest = generateItem({ id: 'x', seed: 5, ilvl: 10, rarity: 0, baseId: 'chainmail', src: 'teste', tick: 0, era: 1 });
    expect(chest.implicits.map((a) => resolveAffix(a, chest).stat)).toContain('resFire');

    // Assert
    expect(ruleMatches({ action: 'keep', stats: ['resFire'] }, chest, false)).toBe(false);
  });

  it('o mesmo item sai igual pela mesma semente (o implícito também)', () => {
    fc.assert(fc.property(fc.constantFrom(...BASES), fc.integer(), (base, seed) => {
      const make = () => generateItem({ id: 'x', seed, ilvl: 44, rarity: 2, baseId: base.id, src: 'teste', tick: 0, era: 1 });
      expect(make()).toEqual(make());
    }), { numRuns: 200 });
  });
});
