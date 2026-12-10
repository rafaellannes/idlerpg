import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { computeEhp, computeStats, potionPool } from '../../src/sim/stats';
import type { Item } from '../../src/sim/state';
import { makeGame, makeItem } from './helpers';

describe('computeEhp com a poção', () => {
  it('deve somar a cura esperada da poção à vida (cargas × cura × fator de uso)', () => {
    // Arrange
    const g = makeGame();
    const st = g.stats();
    const P = DATA.config.potion;

    // Act
    const ehp = computeEhp(st, 10, 0);
    const semPocao = computeEhp({ ...st, potionCharges: 0 }, 10, 0);

    // Assert (a vida efetiva é arredondada: a razão fica perto, o volume da poção é exato)
    expect(ehp.total / semPocao.total).toBeCloseTo(1 + P.maxCharges * P.healPct * P.useFactor, 1);
    expect(potionPool(st)).toBeCloseTo(st.life * P.maxCharges * P.healPct * P.useFactor, 6);
  });

  it('deve subir com mais cargas e com mais cura, sempre', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 6 }), fc.integer({ min: 0, max: 200 }), (extraCharges, healInc) => {
      // Arrange
      const g = makeGame();
      const base = g.stats();
      const more = computeStats(g.char!, { extraMods: { potionCharges: extraCharges + 1, potionHealInc: healInc } });

      // Act
      const a = computeEhp(base, 10, 0).total;
      const b = computeEhp(more, 10, 0).total;

      // Assert
      expect(b).toBeGreaterThan(a);
    }), { numRuns: 30 });
  });
});

describe('Game.compare com afixo de poção', () => {
  it('um cinto com cargas de poção deve ganhar de um igual sem elas', () => {
    // Arrange: cinto equipado e uma cópia dele com +1 carga
    const g = makeGame();
    const c = g.char!;
    const belt = makeItem({ baseId: 'leather_belt', rarity: 1, ilvl: 20 });
    belt.affixes = belt.affixes.filter((a) => a.id !== 'potionCharges' && a.id !== 'potionHeal');
    c.equipment.belt = belt;
    g.touch();
    const better: Item = { ...belt, id: `${belt.id}-pocao`, affixes: [...belt.affixes, { id: 'potionCharges', tier: 1, roll: 0 }] };
    c.inventory.push(better);

    // Act
    const cmp = g.compare(better);

    // Assert
    expect(cmp.ehp).toBeGreaterThan(0);
    expect(g.upgradePlan().map((p) => p.itemId)).toContain(better.id);
  });

  it('um cinto com mais cura de poção deve ganhar de um igual sem ela', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    const belt = makeItem({ baseId: 'leather_belt', rarity: 1, ilvl: 20 });
    belt.affixes = belt.affixes.filter((a) => a.id !== 'potionCharges' && a.id !== 'potionHeal');
    c.equipment.belt = belt;
    g.touch();
    const better: Item = { ...belt, id: `${belt.id}-cura`, affixes: [...belt.affixes, { id: 'potionHeal', tier: 3, roll: 0.5 }] };

    // Act
    const cmp = g.compare(better);

    // Assert
    expect(cmp.ehp).toBeGreaterThan(0);
  });
});
