import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { FilterRule } from '../../src/data/schemas';
import { DATA } from '../../src/sim/data';
import { deadConditions, ruleMatches } from '../../src/sim/filter';
import { slotOf } from '../../src/sim/items';
import type { Item } from '../../src/sim/state';
import { makeItem } from './helpers';

/** Condições sem efeito nas regras do Filtro (F10c): a tela marca, o worker calcula. */
describe('deadConditions', () => {
  it('a raridade que uma regra de cima já pega inteira fica morta, com o número dessa regra', () => {
    // Arrange: a regra 1 guarda todo Primoroso; a 2 desmancha Encantado e Primoroso
    const rules: FilterRule[] = [{ minRarity: 2, action: 'keep' }, { minRarity: 1, action: 'disenchant' }];

    // Act
    const dead = deadConditions({ rules, fallback: 'sell' });

    // Assert
    expect(dead).toEqual([{ rarity: [], better: false, all: false }, { rarity: [{ r: 2, why: 0 }], better: false, all: false }]);
  });

  it('uma regra de cima mais exigente (tier) não mata a de baixo; o Comum com tier pedido não tem afixo', () => {
    // Arrange
    const rules: FilterRule[] = [{ minRarity: 2, tierAtMost: 2, tierCount: 2, action: 'keep' }, { tierAtMost: 3, action: 'keep' }];

    // Act
    const dead = deadConditions({ rules, fallback: 'sell' });

    // Assert
    expect(dead[1]).toEqual({ rarity: [{ r: 0, why: 'noAffix' }], better: false, all: false });
  });

  it('"melhor que o equipado" nunca decide numa regra (a regra fixa guarda antes) e a regra toda fica morta', () => {
    expect(deadConditions({ rules: [{ better: true, action: 'keep' }], fallback: 'sell' })[0]).toEqual({ rarity: [], better: true, all: true });
  });

  it('nenhum filtro pronto nasce com condição morta', () => {
    const bad = Object.entries(DATA.filters.presets).flatMap(([id, cfg]) =>
      deadConditions(cfg).flatMap((d, i) => (d.rarity.length || d.better || d.all ? [`${id} regra ${i + 1}`] : [])));
    expect(bad).toEqual([]);
  });

  it('propriedade: todo item que casa uma condição marcada morta é pego antes pela regra apontada (ou não existe)', () => {
    // Arrange: itens de verdade, das três raridades e de vários tipos
    const items: Item[] = Array.from({ length: 90 }, (_, k) => makeItem({ rarity: (k % 3) as 0 | 1 | 2, seed: 1000 + k * 37 }));
    const slots = [...new Set(items.map(slotOf))];
    const rule = fc.record({
      minRarity: fc.option(fc.integer({ min: 0, max: 2 }), { nil: undefined }),
      maxRarity: fc.option(fc.integer({ min: 0, max: 2 }), { nil: undefined }),
      tierAtMost: fc.option(fc.integer({ min: 1, max: 3 }), { nil: undefined }),
      tierCount: fc.option(fc.integer({ min: 1, max: 3 }), { nil: undefined }),
      slots: fc.option(fc.subarray(slots, { minLength: 1 }), { nil: undefined }),
      action: fc.constantFrom('keep' as const, 'sell' as const, 'disenchant' as const),
    }, { requiredKeys: ['action'] });

    fc.assert(fc.property(fc.array(rule, { minLength: 1, maxLength: 4 }), (raw) => {
      // Act
      const rules = raw as FilterRule[];
      const dead = deadConditions({ rules, fallback: 'sell' });

      // Assert
      dead.forEach((d, i) => {
        for (const { r, why } of d.rarity) {
          for (const it of items.filter((x) => x.rarity === r && ruleMatches(rules[i]!, x, false))) {
            expect(why === 'noAffix' ? false : ruleMatches(rules[why]!, it, false)).toBe(true);
          }
        }
      });
    }), { seed: 42, numRuns: 300 });
  });
});
