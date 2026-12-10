import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import { buildMapPlan, contentFor } from '../../src/sim/map';
import { movesFor } from '../../src/sim/monsters';
import { makeGame } from './helpers';

describe('movesFor (golpes por dificuldade)', () => {
  it('elite e raro ganham os golpes da espécie; o comum só a partir do nível mínimo', () => {
    // Arrange
    const skeleton = DATA.monsterById.get('skeleton')!;
    const minNormal = Math.min(...(skeleton.moves ?? []).map((mv) => mv.minLevel ?? 99));

    // Act
    const normalLow = movesFor(skeleton, 'normal', 1);
    const eliteLow = movesFor(skeleton, 'elite', 1);
    const normalHigh = movesFor(skeleton, 'normal', minNormal);

    // Assert
    expect(normalLow).toEqual([]);
    expect(eliteLow.length).toBeGreaterThan(0);
    expect(normalHigh.length).toBeGreaterThan(0);
  });

  it('toda espécie das zonas 1 e 2 tem pelo menos um golpe especial', () => {
    for (const id of ['skeleton', 'imp', 'knight', 'wraith']) {
      // Act + Assert
      expect(DATA.monsterById.get(id)?.moves?.length ?? 0, id).toBeGreaterThan(0);
    }
  });
});

describe('golpes no combate', () => {
  it('investida: avisa no chão, depois o monstro avança até o ponto e acerta quem está lá', () => {
    // Arrange
    const run = arena();
    const i = run.mon.spawn('skeleton', 'elite', 5, run.hero.x + 4, run.hero.y, 0, []);
    run.mon.aggro[i] = 1;
    const hp = run.hero.hp;

    // Act: força o golpe e passa o tempo do aviso
    run.useMove(i, { type: 'charge', cooldown: 6, minTier: 'elite', mult: 1.5, delay: 0.5 });
    const warned = run.telegraphs.length;
    for (let k = 0; k < 8; k++) run.tickTelegraphsForTest();

    // Assert
    expect(warned).toBe(1);
    expect(Math.hypot(run.mon.x[i] - run.hero.x, run.mon.y[i] - run.hero.y)).toBeLessThan(1);
    expect(run.hero.hp).toBeLessThan(hp);
  });

  it('rajada: solta vários projéteis de uma vez', () => {
    // Arrange
    const run = arena();
    const i = run.mon.spawn('imp', 'elite', 5, run.hero.x + 4, run.hero.y, 0, []);

    // Act
    run.useMove(i, { type: 'volley', cooldown: 5, minTier: 'elite', mult: 1, count: 3, spread: 30 });

    // Assert
    expect(run.mproj.length).toBe(3);
  });

  it('explosão: aviso em volta do próprio monstro', () => {
    // Arrange
    const run = arena();
    const i = run.mon.spawn('wraith', 'elite', 5, run.hero.x + 1, run.hero.y, 0, []);

    // Act
    run.useMove(i, { type: 'nova', cooldown: 6, minTier: 'elite', mult: 1.2, radius: 2, delay: 0.8, dmgType: 'cold' });

    // Assert
    expect(run.telegraphs[0]).toMatchObject({ x: run.mon.x[i], y: run.mon.y[i], r: 2, type: 'cold' });
  });
});

describe('ondas', () => {
  it('as salas comuns trazem ondas de reforço conforme a zona; a do chefe não', () => {
    // Arrange
    const z2 = DATA.zoneById.get('z2')!;

    // Act
    const plan = buildMapPlan(contentFor('z2', 0, 0, 7), 7);

    // Assert
    for (const r of plan.rooms) {
      if (r.boss) expect(r.waves).toEqual([]);
      else { expect(r.waves.length).toBeGreaterThanOrEqual(z2.waves![0]); expect(r.waves.length).toBeLessThanOrEqual(z2.waves![1]); }
    }
  });

  it('a próxima onda entra quando a sala está quase limpa, e a sala só termina depois da última', () => {
    // Arrange
    const run = arena();
    run.mon.clear();
    run.loadWavesForTest([[{ kind: 'skeleton', tier: 'normal', count: 3, x: 2, y: 6, mods: [] }]]);
    const a = run.mon.spawn('skeleton', 'normal', 5, 10, 6, 0, []);

    // Act
    run.kill(a);
    run.stepWaves();

    // Assert
    expect(run.wave).toEqual({ n: 2, of: 2 });
    expect(run.mon.aliveCount()).toBe(3);
  });
});

// Helpers

function arena(): MapRun {
  const g = makeGame();
  g.tick();
  return g.run!;
}
