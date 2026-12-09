import { describe, expect, it } from 'vitest';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame } from '../../src/sim/snapshot';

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
