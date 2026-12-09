import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { giftInsignia, loadoutSkills, mainDps, resolveSkill } from '../../src/sim/skills';
import { computeStats, skillDef } from '../../src/sim/stats';
import { makeGame } from './helpers';

describe('giftInsignia', () => {
  it('a Insígnia de presente deve sempre aumentar o DPS da skill principal (a do Trovão diminuía)', async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (roll) => {
      // Arrange
      const g = makeGame();
      const c = g.char!;
      const stats = computeStats(c);
      const sid = c.loadout[0]!;
      const before = mainDps(stats, loadoutSkills(c)[0] ?? null);

      // Act
      const id = giftInsignia(c, stats, roll);
      const after = mainDps(stats, resolveSkill(skillDef(sid), c.tree[sid] ?? 1, [id, null]));

      // Assert
      expect(after).toBeGreaterThan(before);
    }));
  });
});
