import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import type { AbilityDef } from '../../src/data/schemas';
import type { MapRun } from '../../src/sim/combat';
import { makeGame } from './helpers';

const DT = 1 / DATA.config.tickRate;

describe('MapRun.useBossAbility: golpes próprios de chefe', () => {
  it('should send the chain as a line of warnings from the boss toward the heroine, each a bit later', () => {
    // Arrange
    const { run, boss } = bossArena();
    const ab: AbilityDef = { type: 'line', cooldown: 9, count: 5, dist: 1.1, radius: 0.8, delay: 0.9, stagger: 0.12, mult: 1.5 };

    // Act
    run.useBossAbility(boss, ab);

    // Assert
    const t = run.telegraphs;
    expect(t).toHaveLength(5);
    const dir = Math.atan2(run.hero.y - run.mon.y[boss]!, run.hero.x - run.mon.x[boss]!);
    for (let k = 0; k < 5; k++) {
      const a = Math.atan2(t[k]!.y - run.mon.y[boss]!, t[k]!.x - run.mon.x[boss]!);
      expect(Math.abs(a - dir)).toBeLessThan(0.2);
      expect(t[k]!.max).toBeCloseTo(0.9 + 0.12 * k);
    }
  });

  it('should place the crown as a ring of warnings around the boss', () => {
    // Arrange
    const { run, boss } = bossArena();
    const ab: AbilityDef = { type: 'ring', cooldown: 10, count: 8, dist: 2.6, radius: 1, delay: 1.1, mult: 1.4, dmgType: 'cold' };

    // Act
    run.useBossAbility(boss, ab);

    // Assert
    expect(run.telegraphs).toHaveLength(8);
    for (const w of run.telegraphs) {
      expect(Math.hypot(w.x - run.mon.x[boss]!, w.y - run.mon.y[boss]!)).toBeCloseTo(2.6, 0);
      expect(w.type).toBe('cold');
    }
  });

  it('should drop the rain around the heroine', () => {
    // Arrange
    const { run, boss } = bossArena();
    const ab: AbilityDef = { type: 'rain', cooldown: 9, count: 5, dist: 2.5, radius: 1, delay: 1, stagger: 0.25, mult: 1.3, dmgType: 'light' };

    // Act
    run.useBossAbility(boss, ab);

    // Assert
    expect(run.telegraphs).toHaveLength(5);
    for (const w of run.telegraphs) expect(Math.hypot(w.x - run.hero.x, w.y - run.hero.y)).toBeLessThanOrEqual(2.5 + 1e-6);
  });

  it('should leave a fire pool that burns the heroine while she stands in it and then goes away', () => {
    // Arrange
    const { run, boss } = bossArena();
    const ab: AbilityDef = { type: 'pools', cooldown: 10, count: 1, dist: 0, radius: 1.1, delay: 0.5, duration: 2, mult: 0.5, dmgType: 'fire' };
    run.useBossAbility(boss, ab);
    run.hero.x = run.telegraphs[0]!.x;
    run.hero.y = run.telegraphs[0]!.y;

    // Act
    for (let k = 0; k <= Math.ceil(0.5 / DT); k++) run.tickTelegraphsForTest();
    const before = run.hero.hp;
    for (let k = 0; k < Math.ceil(1 / DT); k++) run.tickHazardsForTest();
    const burnt = run.hero.hp;
    for (let k = 0; k < Math.ceil(1.5 / DT); k++) run.tickHazardsForTest();

    // Assert
    expect(burnt).toBeLessThan(before);
    expect(run.hazards).toHaveLength(0);
  });

  it('should walk the heroine out of a pool on her own', () => {
    // Arrange
    const { run } = bossArena();
    run.hazards.push({ x: run.hero.x, y: run.hero.y, r: 1.2, t: 5, dps: 1, type: 'fire', kind: 'forge_master', tier: 'boss', next: 0 });

    // Act
    for (let k = 0; k < Math.ceil(1.5 / DT); k++) run.tick();

    // Assert
    const h = run.hazards[0];
    expect(h === undefined || Math.hypot(run.hero.x - h.x, run.hero.y - h.y) > h.r).toBe(true);
  });

  // "Tempo de sobra": o golpe da heroína (até ~0,9 s) + o tempo de reação + a corrida; no meio do golpe ela não esquiva (regra antiga).
  it('should always get out of the chain line without being hit when there is time', async () => {
    await fc.assert(
      fc.property(fc.double({ min: 1.2, max: 4.5, noNaN: true }), fc.double({ min: 0, max: 2 * Math.PI, maxExcluded: true, noNaN: true }), (d, a) => {
        // Arrange: a heroína a `d` do chefe, em qualquer direção; o chefe parado, sem golpe comum nem outro golpe
        const { run, boss } = bossArena();
        run.mon.x[boss] = 10;
        run.mon.y[boss] = 6.5;
        run.hero.x = 10 + Math.cos(a) * d;
        run.hero.y = Math.min(10.4, Math.max(2.6, 6.5 + Math.sin(a) * d));
        run.mon.aggro[boss] = 0;
        run.mon.speed[boss] = 0;
        run.mon.atkCd[boss] = 999;
        run.mon.ab0[boss] = 999;
        run.mon.ab1[boss] = 999;
        run.mon.ab2[boss] = 999;
        const ab: AbilityDef = { type: 'line', cooldown: 99, count: 5, dist: 1.1, radius: 0.8, delay: 2.2, stagger: 0.12, mult: 1.6 };
        run.useBossAbility(boss, ab);
        const hp = run.hero.hp;

        // Act: até o último aviso disparar
        for (let k = 0; k < Math.ceil((2.2 + 0.12 * 4) / DT) + 1; k++) run.tick();

        // Assert
        expect(run.hero.hp).toBe(hp);
      }),
      { numRuns: 40 },
    );
  });
});

describe('dados dos chefes', () => {
  it('should give every boss at least one move of its own besides the slam and the summon', () => {
    for (const b of DATA.monsters.bosses) {
      // Act
      const own = (b.abilities ?? []).filter((ab) => ab.type !== 'slam' && ab.type !== 'summon');

      // Assert
      expect(own.length, b.id).toBeGreaterThan(0);
    }
  });
});

// Helpers

/** Sala sem monstros com um chefe (Carcereiro) a 3 casas da heroína. */
function bossArena(): { run: MapRun; boss: number } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.telegraphs = [];
  run.hazards = [];
  run.hero.x = 8;
  run.hero.y = 6.5;
  run.hero.hp = run.stats.life;
  const boss = run.mon.spawn('jailer', 'boss', 10, 11, 6.5, 0, []);
  return { run, boss };
}
