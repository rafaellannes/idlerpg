import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import type { MonsterTier } from '../../src/sim/map';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

describe('MapRun.kill: cargas de poção por elite, raro e chefe', () => {
  it.each(['elite', 'rare', 'boss'] as const)('matar um %s deve devolver as cargas da tabela', (tier) => {
    // Arrange
    const { run } = firstRun();
    run.hero.potions = 0;
    const i = run.mon.spawn('skeleton', tier, 5, run.hero.x + 3, run.hero.y, 0, []);

    // Act
    run.kill(i);

    // Assert
    const want = Math.min(run.stats.potionCharges, DATA.config.potion.chargesOnKill[tier]);
    expect(want).toBeGreaterThan(0);
    expect(run.hero.potions).toBe(want);
  });

  it('matar um comum não deve dar carga extra (só a contagem de abates)', () => {
    // Arrange
    const { run } = firstRun();
    run.hero.potions = 0;
    run.hero.killCounter = 0;
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 3, run.hero.y, 0, []);

    // Act
    run.kill(i);

    // Assert
    expect(run.hero.potions).toBe(0);
  });

  it('as cargas extras nunca devem passar do máximo do herói', () => {
    // Arrange
    const { run } = firstRun();
    run.hero.potions = run.stats.potionCharges;
    const i = run.mon.spawn('skeleton', 'rare', 5, run.hero.x + 3, run.hero.y, 0, []);

    // Act
    run.kill(i);

    // Assert
    expect(run.hero.potions).toBe(run.stats.potionCharges);
  });
});

describe('Game: resumo da morte com a poção', () => {
  it('deve guardar as cargas que sobraram e o máximo', () => {
    // Arrange
    const { g, run } = firstRun();
    run.hero.potions = 0;

    // Act
    killHero(g, run);

    // Assert
    expect(g.death?.potions).toBe(0);
    expect(g.death?.potionsMax).toBe(run.stats.potionCharges);
  });

  it('com o frasco vazio, deve sugerir o cinto de poção', () => {
    // Arrange
    const { g, run } = firstRun();
    run.hero.potions = 0;

    // Act
    killHero(g, run);

    // Assert
    expect(g.death?.tips).toEqual(['death.tip.belt', 'death.tip.potionType']);
  });

  it('morrendo com carga sobrando, não deve sugerir o cinto, e sim o golpe grande', () => {
    // Arrange
    const { g, run } = firstRun();
    run.hero.potions = 2;

    // Act
    killHero(g, run);

    // Assert
    expect(g.death?.tips).not.toContain('death.tip.belt');
    expect(g.death?.tips).toContain('death.tip.burst');
  });
});

// Helpers

function firstRun(): { g: Game; run: MapRun } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  return { g, run };
}

/** Um golpe marcado de chefe que tira toda a vida; o mapa reconhece a morte no próximo passo. */
function killHero(g: Game, run: MapRun, tier: MonsterTier = 'boss'): void {
  run.heroHit(run.stats.life * 50, 'phys', 'skeleton', tier, true, -1);
  run.tick();
  void g;
}

describe('MapRun: o chefe devolve carga enquanto apanha', () => {
  it('cada degrau de vida do chefe que cai devolve as cargas da tabela, uma vez por degrau', () => {
    // Arrange
    const { run } = firstRun();
    const P = DATA.config.potion.bossSteps;
    run.hero.potions = 0;
    const i = run.mon.spawn('jailer', 'boss', 5, run.hero.x + 6, run.hero.y, 0, []);

    // Act: o chefe cai abaixo do 1º degrau, depois fica lá (o degrau não paga de novo)
    run.mon.hp[i] = run.mon.maxHp[i]! * (P.at[0]! - 0.01);
    run.tick();
    const first = run.hero.potions;
    run.tick();

    // Assert
    expect(first).toBe(Math.min(run.stats.potionCharges, P.charges));
    expect(run.hero.potions).toBe(first);
  });

  it('um golpe que atravessa vários degraus paga todos eles', () => {
    // Arrange
    const { run } = firstRun();
    const P = DATA.config.potion.bossSteps;
    run.hero.potions = 0;
    const i = run.mon.spawn('jailer', 'boss', 5, run.hero.x + 6, run.hero.y, 0, []);

    // Act
    run.mon.hp[i] = run.mon.maxHp[i]! * (P.at.at(-1)! - 0.01);
    run.tick();

    // Assert
    expect(run.hero.potions).toBe(Math.min(run.stats.potionCharges, P.charges * P.at.length));
  });

  it('monstro que não é chefe não paga degrau', () => {
    // Arrange
    const { run } = firstRun();
    run.hero.potions = 0;
    const i = run.mon.spawn('skeleton', 'rare', 5, run.hero.x + 6, run.hero.y, 0, []);

    // Act
    run.mon.hp[i] = 1;
    run.tick();

    // Assert
    expect(run.hero.potions).toBe(0);
  });
});
