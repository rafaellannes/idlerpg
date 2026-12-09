import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { buildState } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

describe('upgradePlan', () => {
  it('deve listar uma peça por espaço, mesmo com várias melhores para o mesmo espaço', () => {
    // Arrange: três peitos melhores que o atual e uma arma
    const g = makeGame();
    const c = g.char!;
    c.inventory.push(...[20, 25, 30].map((ilvl) => makeItem({ baseId: 'cuirass', rarity: 2, ilvl })), makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 30 }));

    // Act
    const plan = g.upgradePlan();

    // Assert
    expect(plan.map((p) => p.slot).toSorted()).toEqual(['chest', 'weapon']);
  });

  it('"Equipar melhorias" deve fazer exatamente o plano mostrado e depois não sobrar melhoria', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }), makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 30 }));
    const plan = g.upgradePlan();

    // Act
    const n = g.equipUpgrades();

    // Assert
    expect(n).toBe(plan.length);
    for (const p of plan) expect(c.equipment[p.slot]?.id).toBe(p.itemId);
    expect(g.upgradePlan()).toEqual([]);
  });

  it('o número do botão deve contar espaços que vão mudar, não itens com seta de melhor', () => {
    // Arrange
    const g = makeGame();
    g.char!.inventory.push(...[20, 25, 30].map((ilvl) => makeItem({ baseId: 'cuirass', rarity: 2, ilvl })));

    // Act
    const s = buildState(g, []);

    // Assert
    expect(s.inventory.filter((i) => i.cmp?.better).length).toBe(3);
    expect(s.upgrades).toBe(1);
    expect(s.upgradePlan.map((p) => p.slot)).toEqual(['chest']);
  });

  it('depois de equipar o plano, o plano deve ficar sempre vazio (o botão não promete o que não faz)', async () => {
    await fc.assert(fc.property(fc.array(fc.record({ baseId: fc.constantFrom('cuirass', 'broadsword', 'iron_helm', 'iron_ring', 'gold_ring', 'onyx_amulet', 'greaves', 'buckler'), rarity: fc.constantFrom(0 as const, 1 as const, 2 as const), ilvl: fc.integer({ min: 1, max: 40 }) }), { maxLength: 8 }), (items) => {
      // Arrange
      const g = makeGame();
      g.char!.inventory.push(...items.map((x) => makeItem(x)));

      // Act
      g.equipUpgrades();

      // Assert
      expect(g.upgradePlan()).toEqual([]);
    }), { numRuns: 30 });
  });
});
