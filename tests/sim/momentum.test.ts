import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import { buildFrame } from '../../src/sim/snapshot';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

const M = DATA.config.momentum;
const TICK = DATA.config.tickRate;

describe('MapRun: Embalo (acúmulo por abate dentro do mapa)', () => {
  it('cada N abates soma um acúmulo, com a velocidade de ataque e a área da tabela', () => {
    // Arrange
    const { run } = arena();
    const aps = run.stats.attackSpeedMult;
    const area = run.stats.areaMult;

    // Act
    killMany(run, M.killsPerStack * 2);

    // Assert
    expect(run.hero.momentum).toBe(2);
    expect(run.stats.attackSpeedMult).toBeCloseTo(aps + (2 * (M.mods.attackSpeedInc ?? 0)) / 100, 6);
    expect(run.stats.areaMult).toBeCloseTo(area + (2 * (M.mods.areaInc ?? 0)) / 100, 6);
  });

  it('nunca passa do máximo', () => {
    // Arrange
    const { run } = arena();

    // Act
    killMany(run, M.killsPerStack * (M.max + 5));

    // Assert
    expect(run.hero.momentum).toBe(M.max);
  });

  it('parada fora de combate, perde 1 acúmulo a cada intervalo da tabela', () => {
    // Arrange
    const { run } = arena();
    killMany(run, M.killsPerStack * 3);

    // Act: sala vazia, sem combate
    for (let t = 0; t < Math.round(M.decayEvery * TICK) + 1; t++) run.tick();

    // Assert
    expect(run.hero.momentum).toBe(2);
  });

  it('em combate (luta de chefe sem abates), não perde', () => {
    // Arrange
    const { run } = arena();
    killMany(run, M.killsPerStack * 3);
    const boss = run.mon.spawn('jailer', 'boss', 5, run.hero.x + 1.5, run.hero.y, 0, []);
    run.mon.aggro[boss] = 1;
    run.mon.hp[boss] = 1e9;
    run.mon.maxHp[boss] = 1e9;

    // Act
    for (let t = 0; t < Math.round(M.decayEvery * TICK) * 2; t++) { run.hero.hp = run.stats.life; run.tick(); }

    // Assert
    expect(run.hero.momentum).toBe(3);
  });

  it('o HUD recebe o Embalo na lista de efeitos da heroína', () => {
    // Arrange
    const { g, run } = arena();
    killMany(run, M.killsPerStack);

    // Act
    const f = buildFrame(g)!;

    // Assert
    expect(f.hero.buffs.find((b) => b.id === 'momentum')?.frac).toBeCloseTo(1 / M.max, 6);
  });
});

// Helpers

function arena(): { g: Game; run: MapRun } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.hero.buffs = [];
  return { g, run };
}

function killMany(run: MapRun, n: number): void {
  for (let k = 0; k < n; k++) run.kill(run.mon.spawn('skeleton', 'normal', 5, 15, 9, 0, []));
}
