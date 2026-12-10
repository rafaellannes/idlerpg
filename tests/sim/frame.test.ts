import { describe, expect, it } from 'vitest';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame } from '../../src/sim/snapshot';
import { loadoutSkills } from '../../src/sim/skills';

describe('buildFrame map.foes', () => {
  it('deve contar os inimigos vivos e o total da sala atual, para a trilha dizer quantos faltam', () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const start = buildFrame(g)!.map!.foes;

    // Act: luta até alguém morrer na mesma sala
    let now = start;
    for (let i = 0; i < 600 && now.left === start.left && buildFrame(g)!.map!.room === 0; i++) { g.tick(); now = buildFrame(g)!.map!.foes; }

    // Assert
    expect(start.total).toBeGreaterThan(0);
    expect(start.left).toBe(start.total);
    expect(now.left).toBeLessThan(start.left);
    expect(now.total).toBe(start.total);
  });
});

describe('buildFrame cooldown das skills', () => {
  it('deve mandar os segundos que faltam e por que a skill não pode ser usada agora', () => {
    // Arrange: Redemoinho aprendido e na vaga de área
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const c = g.char!;
    c.tree.whirlwind = 1;
    c.loadout = ['cleave', 'whirlwind', null, null];
    g.tick();
    const run = g.run!;
    run.setStats(g.stats(), loadoutSkills(c), c.ai);

    // Act
    run.hero.cds[1] = 2.5;
    const cooling = buildFrame(g)!;
    run.hero.cds[1] = 0;
    run.hero.mana = 0;
    const noMana = buildFrame(g)!;

    // Assert
    expect(cooling.cdSec[1]).toBeCloseTo(2.5, 1);
    expect(cooling.block[1]).toBe('cd');
    expect(noMana.block[1]).toBe('mana');
    expect(noMana.block[0]).toBeNull();
  });
});
