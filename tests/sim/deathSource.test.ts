import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import { killSource } from '../../src/sim/combat';
import type { Game } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { loadoutSkills } from '../../src/sim/skills';
import { computeStats } from '../../src/sim/stats';
import { resolveTriggers } from '../../src/sim/triggers';
import { makeGame } from './helpers';

const RATE = DATA.config.tickRate;

describe('killSource', () => {
  it.each([
    ['ins:fuse@cleave', 'ins:fuse'],
    ['skill:bloodfever@5', 'skill:bloodfever'],
    ['node:raised_guard', 'node:raised_guard'],
    ['u:charon_toll', 'u:charon_toll'],
  ])('should turn the trigger key %s into the death source %s', (key, by) => {
    // Act + Assert
    expect(killSource(key)).toBe(by);
  });
});

describe('MapRun: quem matou', () => {
  it('should credit the skill that landed the killing hit', () => {
    // Arrange
    const { run } = arena();
    const i = foe(run);
    const s = run.skills[0]!;

    // Act
    run.mon.hp[i] = 0.01;
    run.hitMonster(i, { phys: 10, fire: 0, cold: 0, light: 0 }, s, false);

    // Assert
    expect(deaths(run)).toEqual([`skill:${s.def.id}`]);
  });

  it('should credit the thorns when they kill', () => {
    // Arrange
    const { run } = arena();
    const i = foe(run);

    // Act
    run.mon.hp[i] = 0.01;
    run.hitMonster(i, { phys: 10, fire: 0, cold: 0, light: 0 }, null, false, 'thorns');

    // Assert
    expect(deaths(run)).toEqual(['thorns']);
  });

  it('should credit the ailment when bleeding finishes the monster', () => {
    // Arrange
    const { run } = arena();
    const i = foe(run);
    run.mon.hp[i] = 0.01;
    run.mon.bleedT[i] = 3;
    run.mon.bleedDps[i] = 50;

    // Act
    run.tick();

    // Assert
    expect(deaths(run)).toContain('dot');
  });

  it('should credit the link that killed (the Insígnia that exploded), not the root of the chain', () => {
    // Arrange: Estopim encaixado na principal, chance forçada a 1
    const { g, run } = arena();
    const c = g.char!;
    const main = c.loadout[0]!;
    c.insignias[main] = ['fuse', null];
    const def = DATA.triggerById.get('ins_fuse')!;
    const saved = { chance: def.chance };
    def.chance = 1;
    run.trig.setTriggers(resolveTriggers(c, loadoutSkills(c)));
    const dead = foe(run, 9, 6.5);
    const near = foe(run, 9.4, 6.5);
    run.mon.hp[near] = 0.01;

    // Act: a skill principal mata (o Estopim só vale nos eventos que nascem da skill onde está encaixado)
    run.mon.hp[dead] = 0.01;
    run.hitMonster(dead, { phys: 10, fire: 0, cold: 0, light: 0 }, run.skills[0]!, false);
    run.tick();
    def.chance = saved.chance;

    // Assert: a 1ª morte é da skill (a raiz); a do vizinho, do Estopim (o elo que matou)
    expect(deaths(run)).toEqual([`skill:${main}`, 'ins:fuse']);
  });
});

describe('MapRun: recorde de estouro da Era', () => {
  it('should raise the record and say so when more monsters die in one second than ever', () => {
    // Arrange
    const { g, run } = arena();
    run.burstRecord = 10;

    // Act: 12 mortes no mesmo tick
    for (let k = 0; k < 12; k++) run.kill(foe(run, 6 + k * 0.2, 6));
    run.tick();

    // Assert
    expect(records(run).at(-1)).toMatchObject({ n: 12, first20: false });
    expect(g.s.era.burst.record).toBe(12);
  });

  it('should put the record at the centre of the deaths in the burst, not at the last one', () => {
    // Arrange: 12 mortes numa fila de x = 6 a 8,2 (y = 6); a última fica na ponta
    const { run } = arena();
    run.burstRecord = 10;
    const xs = Array.from({ length: 12 }, (_, k) => 6 + k * 0.2);

    // Act
    for (const x of xs) run.kill(foe(run, x, 6));
    run.tick();

    // Assert
    const r = records(run).at(-1)!;
    expect(r.x).toBeCloseTo(xs.reduce((a, b) => a + b, 0) / xs.length);
    expect(r.y).toBeCloseTo(6);
  });

  it('should not count kills more than a second apart as the same burst', () => {
    // Arrange
    const { g, run } = arena();
    run.burstRecord = 10;

    // Act: 8 mortes, um segundo e meio de pausa, mais 8
    for (let k = 0; k < 8; k++) run.kill(foe(run, 6 + k * 0.2, 6));
    for (let t = 0; t < RATE * 1.5; t++) run.tick();
    for (let k = 0; k < 8; k++) run.kill(foe(run, 6 + k * 0.2, 7));
    run.tick();

    // Assert
    expect(records(run)).toEqual([]);
    expect(g.s.era.burst.record).toBe(0);
  });

  it('should mark the first 20+ burst of the Era only once', () => {
    // Arrange
    const { g, run } = arena();
    run.burstRecord = 15;

    // Act: 22 mortes, pausa, depois 25
    for (let k = 0; k < 22; k++) run.kill(foe(run, 3 + (k % 11) * 0.8, 5 + Math.floor(k / 11)));
    run.tick();
    for (let t = 0; t < RATE * 2; t++) run.tick();
    for (let k = 0; k < 25; k++) run.kill(foe(run, 3 + (k % 12) * 0.8, 7 + Math.floor(k / 12)));
    run.tick();

    // Assert
    expect(records(run).filter((r) => r.first20)).toHaveLength(1);
    expect(g.s.era.burst.first20Tick).not.toBeNull();
    expect(g.s.era.burst.record).toBe(25);
  });

  it('should send the record of the Era in the state snapshot', () => {
    // Arrange
    const { g, run } = arena();
    run.burstRecord = 0;
    for (let k = 0; k < 21; k++) run.kill(foe(run, 3 + (k % 11) * 0.8, 5 + Math.floor(k / 11)));
    run.tick();

    // Act
    const s = buildState(g, []);

    // Assert
    expect(s.burst).toEqual({ record: 21, first20: true });
  });
});

// Helpers

/** Sala sem monstros, heroína no meio, stats e gatilhos do personagem. */
function arena(): { g: Game; run: MapRun } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  const c = g.char!;
  run.setStats(computeStats(c), loadoutSkills(c), c.ai);
  run.mon.clear();
  run.hero.x = 2;
  run.hero.y = 3;
  run.fx = [];
  return { g, run };
}

function foe(run: MapRun, x = 10, y = 6.5): number {
  const i = run.mon.spawn('skeleton', 'normal', 5, x, y, 0, []);
  run.mon.aggro[i] = 0;
  return i;
}

function deaths(run: MapRun): (string | undefined)[] {
  return run.fx.flatMap((f) => (f.t === 'die' && f.tier >= 0 ? [f.by] : []));
}

function records(run: MapRun): Extract<FrameFx, { t: 'record' }>[] {
  return run.fx.flatMap((f) => (f.t === 'record' ? [f] : []));
}
