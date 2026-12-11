import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { monsterHp } from '../../src/sim/monsters';

describe('monsterHp', () => {
  it('should follow the base curve up to the late step level, so the first hour is untouched', () => {
    // Arrange
    const S = DATA.monsters.scaling;

    // Act
    const hp = monsterHp(S.hpLateFrom);

    // Assert
    expect(hp).toBeCloseTo(baseHp(S.hpLateFrom), 9);
  });

  it('should grow by the late step on top of the base curve above it', () => {
    // Arrange
    const S = DATA.monsters.scaling;
    const lvl = S.hpLateFrom + 20;

    // Act
    const ratio = monsterHp(lvl) / baseHp(lvl);

    // Assert
    expect(ratio).toBeCloseTo(Math.pow(S.hpLateGrowth, 20), 9);
  });

  it('should always rise with the area level', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 99 }), (lvl) => {
        expect(monsterHp(lvl + 1)).toBeGreaterThan(monsterHp(lvl));
      }),
    );
  });
});

// Helpers

/** A curva sem o degrau tardio (base × L^pot × cresc^L). */
function baseHp(level: number): number {
  const S = DATA.monsters.scaling;
  return S.hpBase * Math.pow(level, S.hpPow) * Math.pow(S.hpGrowth, level);
}
