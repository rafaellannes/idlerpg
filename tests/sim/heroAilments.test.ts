import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import type { MonsterTier } from '../../src/sim/map';
import { buildFrame } from '../../src/sim/snapshot';
import { computeStats } from '../../src/sim/stats';
import type { Game } from '../../src/sim/game';
import type { PotionSlotConfig } from '../../src/sim/state';
import { makeGame, makeItem } from './helpers';

const A = DATA.progression.heroAilments;
const DT = 1 / DATA.config.tickRate;

describe('MapRun.heroHit: doenças na heroína', () => {
  it('golpes de fogo acabam fazendo a heroína queimar, e a queimadura tira vida com o tempo', () => {
    // Arrange
    const { run } = arena();

    // Act
    hitUntil(run, 'fire', 'normal', () => run.hero.burnT > 0);
    run.mon.clear();
    run.hero.hp = run.stats.life * 0.5; // abaixo do teto (a regeneração não esconde a queimadura) e acima da Cura
    const hp = run.hero.hp;
    run.tick();

    // Assert
    expect(run.hero.burnT).toBeGreaterThan(0);
    expect(run.hero.hp).toBeLessThan(hp + run.stats.lifeRegen * DT);
  });

  it('golpes de frio deixam a heroína lenta', () => {
    // Arrange
    const { run } = arena();

    // Act
    hitUntil(run, 'cold', 'normal', () => run.hero.chillT > 0);

    // Assert
    expect(run.hero.chillT).toBeCloseTo(A.chill.duration, 6);
  });

  it('congelada, a heroína não age (não lança skill)', () => {
    // Arrange
    const { run } = arena();
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 1, run.hero.y, 0, []);
    run.mon.aggro[i] = 1;
    run.hero.freezeT = 1;

    // Act
    run.tick();

    // Assert
    expect(run.hero.castSkill).toBeNull();
    expect(run.mon.hp[i]).toBe(run.mon.maxHp[i]);
  });

  it('golpe físico de comum nunca faz sangrar; de elite, raro ou chefe, sim', () => {
    // Arrange
    const normal = arena().run;
    const elite = arena().run;

    // Act
    for (let k = 0; k < 200; k++) { normal.hero.hp = normal.stats.life; normal.heroHit(1, 'phys', 'skeleton', 'normal', true, -1); }
    hitUntil(elite, 'phys', 'elite', () => elite.hero.bleedT > 0);

    // Assert
    expect(A.bleed.tiers).not.toContain('normal');
    expect(normal.hero.bleedT).toBe(0);
    expect(elite.hero.bleedT).toBeGreaterThan(0);
  });

  it('o gatilho "pegar fogo" bebe o Antídoto, que apaga a queimadura e protege de doença nova', () => {
    // Arrange
    const { run } = arena([{ type: 'antidote', trigger: 'burning', at: 0.5 }]);
    hitUntil(run, 'fire', 'normal', () => run.hero.burnT > 0);

    // Act
    run.tick();
    for (let k = 0; k < 200; k++) { run.hero.hp = run.stats.life; run.heroHit(1, 'fire', 'imp', 'normal', true, -1); }

    // Assert: a heroína seguiu viva (os golpes chegaram) e nada pegou enquanto o Antídoto agia
    expect(run.fx.some((f) => f.t === 'potion' && f.kind === 'antidote')).toBe(true);
    expect(run.hero.hp).toBeGreaterThan(0);
    expect(run.hero.burnT).toBe(0);
  });

  it('o HUD recebe as doenças como efeitos na lista da heroína', () => {
    // Arrange
    const { g, run } = arena();
    run.hero.burnT = 1;
    run.hero.bleedT = 2;

    // Act
    const f = buildFrame(g)!;

    // Assert
    expect(f.hero.buffs.map((b) => b.id)).toEqual(expect.arrayContaining(['ail_burn', 'ail_bleed']));
  });
});

// Helpers

function arena(potions: PotionSlotConfig[] = []): { g: Game; run: MapRun } {
  const g = makeGame();
  const c = g.char!;
  c.equipment.belt = makeItem({ baseId: 'leather_belt', rarity: 0, ilvl: 30 });
  c.ai = { ...c.ai, potions };
  g.touch();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.setStats(computeStats(c), run.skills, c.ai);
  run.hero.hp = run.stats.life;
  run.hero.leap = null;
  run.hero.buffs = [];
  run.fx = [];
  return { g, run };
}

/** Golpes marcados de 1 de dano (não esquiva) até a condição valer; falha se não acontecer em 300 golpes. */
function hitUntil(run: MapRun, type: 'fire' | 'cold' | 'phys', tier: MonsterTier, done: () => boolean): void {
  for (let k = 0; k < 300 && !done(); k++) {
    run.hero.hp = run.stats.life;
    run.heroHit(1, type, 'skeleton', tier, true, -1);
  }
  if (!done()) throw new Error(`a doença de ${type} não veio em 300 golpes`);
}
