import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import { deathTips, type Game } from '../../src/sim/game';
import { HERO_AILMENTS, ailBuff, heroAilmentsFrom } from '../../src/sim/heroAilments';
import { computeStats } from '../../src/sim/stats';
import type { AiConfig, PotionSlotConfig } from '../../src/sim/state';
import { makeGame, makeItem } from './helpers';

const A = DATA.config.heroAilments;
const DT = 1 / DATA.config.tickRate;
const always = (): number => 0;
const never = (): number => 0.999999;
const circleLevel = A.minLevel + 4;

describe('heroAilmentsFrom', () => {
  it('should set the heroine on fire from a fire hit in a Circle', () => {
    // Arrange
    const hit = { type: 'fire' as const, tier: 'normal' as const, dmg: 40, life: 1000, level: circleLevel };

    // Act
    const out = heroAilmentsFrom(hit, always);

    // Assert
    expect(out).toEqual([{ id: 'ignite', seconds: A.ignite.seconds, dps: 40 * A.ignite.dpsOfHit, mods: {} }]);
  });

  it('should leave the campaign without ailments (below the minimum level)', () => {
    // Arrange
    const hit = { type: 'fire' as const, tier: 'boss' as const, dmg: 40, life: 1000, level: A.minLevel - 1 };

    // Act
    const out = heroAilmentsFrom(hit, always);

    // Assert
    expect(out).toEqual([]);
  });

  it('should not apply an ailment when the roll misses', () => {
    // Arrange
    const hit = { type: 'light' as const, tier: 'rare' as const, dmg: 40, life: 1000, level: circleLevel };

    // Act
    const out = heroAilmentsFrom(hit, never);

    // Assert
    expect(out).toEqual([]);
  });

  it('should make only elites, rares and bosses bleed the heroine', () => {
    // Arrange
    const base = { type: 'phys' as const, dmg: 40, life: 1000, level: circleLevel };

    // Act
    const normal = heroAilmentsFrom({ ...base, tier: 'normal' }, always);
    const elite = heroAilmentsFrom({ ...base, tier: 'elite' }, always);

    // Assert
    expect(normal).toEqual([]);
    expect(elite.map((a) => a.id)).toEqual(['bleed']);
  });

  it('should freeze the heroine only when the cold hit is big next to her life', () => {
    // Arrange
    const life = 1000;
    const small = { type: 'cold' as const, tier: 'normal' as const, dmg: life * A.freeze.hitFrac * 0.5, life, level: circleLevel };
    const big = { ...small, dmg: life * A.freeze.hitFrac };

    // Act
    const fromSmall = heroAilmentsFrom(small, always).map((a) => a.id);
    const fromBig = heroAilmentsFrom(big, always).map((a) => a.id);

    // Assert
    expect(fromSmall).toEqual(['chill']);
    expect(fromBig).toEqual(['chill', 'freeze']);
  });

  it('should slow the heroine while chilled and raise the damage she takes while shocked', () => {
    // Arrange
    const cold = { type: 'cold' as const, tier: 'normal' as const, dmg: 1, life: 1000, level: circleLevel };
    const light = { ...cold, type: 'light' as const };

    // Act
    const chill = heroAilmentsFrom(cold, always)[0]!;
    const shock = heroAilmentsFrom(light, always)[0]!;

    // Assert
    expect(chill.mods).toEqual({ attackSpeedInc: -A.chill.slow, castSpeedInc: -A.chill.slow, moveSpeedInc: -A.chill.slow });
    expect(shock.mods).toEqual({ damageTakenRed: -A.shock.takenInc });
  });

  it('should never give damage over time bigger than the hit times the data factor', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('phys', 'fire', 'cold', 'light'),
        fc.constantFrom('normal', 'elite', 'rare', 'boss'),
        fc.double({ min: 0, max: 1e6, noNaN: true }),
        fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
        (type, tier, dmg, r) => {
          // Act
          const out = heroAilmentsFrom({ type, tier, dmg, life: 1000, level: circleLevel }, () => r);

          // Assert
          for (const a of out) {
            expect(a.dps).toBeGreaterThanOrEqual(0);
            expect(a.dps).toBeLessThanOrEqual(dmg * Math.max(A.ignite.dpsOfHit, A.bleed.dpsOfHit) + 1e-9);
            expect(a.seconds).toBeGreaterThan(0);
          }
        },
      ),
    );
  });
});

describe('MapRun: doenças na heroína', () => {
  let saved: string;
  beforeEach(() => {
    saved = JSON.stringify(A.chance);
    for (const k of Object.keys(A.chance) as (keyof typeof A.chance)[]) A.chance[k] = A.chance[k].map(() => 1);
  });
  afterEach(() => {
    Object.assign(A.chance, JSON.parse(saved) as typeof A.chance);
  });

  it('should keep burning the heroine after the fire hit', () => {
    // Arrange
    const { run } = circleRun();
    run.heroHit(60, 'fire', 'imp', 'normal', true, -1);
    const after = run.hero.hp;

    // Act
    for (let t = 0; t < DATA.config.tickRate; t++) run.tick();

    // Assert
    expect(run.hasBuff(ailBuff('ignite'))).toBe(true);
    expect(run.hero.hp).toBeLessThan(after);
  });

  it('should stop the burn when the ailment ends', () => {
    // Arrange
    const { run } = circleRun();
    run.heroHit(60, 'fire', 'imp', 'normal', true, -1);

    // Act
    for (let t = 0; t <= Math.ceil(A.ignite.seconds / DT) + 1; t++) run.tick();
    const end = run.hero.hp;
    for (let t = 0; t < DATA.config.tickRate; t++) run.tick();

    // Assert
    expect(run.hasBuff(ailBuff('ignite'))).toBe(false);
    expect(run.hero.hp).toBeGreaterThanOrEqual(end);
  });

  it('should keep a frozen heroine from acting until the freeze ends', () => {
    // Arrange
    const { run } = circleRun();
    const i = run.mon.spawn('skeleton', 'normal', circleLevel, run.hero.x + 1, run.hero.y, 0, []);
    run.heroHit(run.stats.life * A.freeze.hitFrac * 2, 'cold', 'wraith', 'normal', true, -1);
    const hp = run.mon.hp[i]!;

    // Act
    for (let t = 0; t < Math.floor(A.freeze.seconds / DT) - 1; t++) run.tick();

    // Assert
    expect(run.hasBuff(ailBuff('freeze'))).toBe(true);
    expect(run.mon.hp[i]).toBe(hp);
    expect(run.hero.castSkill).toBeNull();
  });

  it('should drink the Antidote when burning, clear the burn and block new ailments while it lasts', () => {
    // Arrange
    const { run } = circleRun([{ type: 'antidote', trigger: 'burning', at: 0.6 }]);
    run.heroHit(60, 'fire', 'imp', 'normal', true, -1);

    // Act
    run.tick();
    run.heroHit(60, 'fire', 'imp', 'normal', true, -1);

    // Assert
    expect(run.fx.some((f) => f.t === 'potion' && f.kind === 'antidote')).toBe(true);
    expect(HERO_AILMENTS.some((a) => run.hasBuff(ailBuff(a)))).toBe(false);
  });

  it('should tell the death came from the burn and suggest the Antidote', () => {
    // Arrange
    const { g, run } = circleRun();
    run.heroHit(60, 'fire', 'imp', 'normal', true, -1);
    run.hero.hp = 0.01;

    // Act
    for (let t = 0; t < 3 && g.death === null; t++) g.tick();

    // Assert
    expect(g.death?.ailment).toBe('ignite');
    expect(g.death?.tips).toContain('death.tip.antidote');
  });
});

describe('deathTips', () => {
  it('should suggest the Antidote when the heroine died with an ailment', () => {
    // Act
    const tips = deathTips(2, 'bleed');

    // Assert
    expect(tips).toContain('death.tip.antidote');
  });
});

// Helpers

/** Mapa de Círculo (nível acima do mínimo das doenças), sem monstros, com as vagas do cinto pedidas. */
function circleRun(slots: PotionSlotConfig[] = []): { g: Game; run: MapRun } {
  const g = makeGame();
  const c = g.char!;
  c.equipment.belt = makeItem({ baseId: 'plate_belt', rarity: 0, ilvl: 30 });
  const ai: AiConfig = { ...c.ai, potions: slots };
  c.ai = ai;
  g.touch();
  g.tick();
  const run = g.run!;
  run.plan.content.level = circleLevel;
  run.mon.clear();
  run.setStats(computeStats(c), run.skills, ai);
  run.hero.hp = run.stats.life;
  run.hero.leap = null;
  run.hero.buffs = [];
  run.fx = [];
  return { g, run };
}
