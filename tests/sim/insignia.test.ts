import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { loadoutSkills, resolveSkill } from '../../src/sim/skills';
import { giftInsignia, measure, referenceLife } from '../../src/sim/insigniaPreview';
import { computeStats, skillDef } from '../../src/sim/stats';
import { makeGame } from './helpers';

describe('giftInsignia', () => {
  it('a Insígnia de presente deve sempre aumentar a limpeza da skill principal (a do Trovão diminuía o dano)', async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (roll) => {
      // Arrange
      const g = makeGame();
      const c = g.char!;
      const stats = computeStats(c);
      const sid = c.loadout[0]!;
      const life = referenceLife(stats, loadoutSkills(c)[0]!);
      const before = measure(stats, loadoutSkills(c)[0]!, life).clear;

      // Act
      const id = giftInsignia(c, stats, roll);
      const after = measure(stats, resolveSkill(skillDef(sid), c.tree[sid] ?? 1, [id, null]), life).clear;

      // Assert
      expect(after).toBeGreaterThan(before);
    }));
  });
});
