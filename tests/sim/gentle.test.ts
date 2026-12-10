import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { buildMapPlan, contentFor } from '../../src/sim/map';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

describe('primeiros mapas sem elite nem raro (zona com gentleMaps)', () => {
  it('deve começar o Pátio com mapas só de comuns', () => {
    // Arrange
    const g = makeGame(13);

    // Act
    g.tick();

    // Assert
    expect(DATA.zoneById.get('z1')!.gentleMaps).toBe(2);
    expect(g.run!.plan.gentle).toBe(true);
    expect(tiersOf(g)).toEqual(['normal']);
  });

  it('deve voltar a ter elites e raros depois dos mapas de aprendizado', () => {
    // Arrange
    const g = makeGame(13);
    g.char!.progress.zoneMaps.z1 = DATA.zoneById.get('z1')!.gentleMaps!;

    // Act
    g.tick();

    // Assert
    expect(g.run!.plan.gentle).toBe(false);
  });

  it('nunca deve sortear elite ou raro num mapa de aprendizado, em qualquer semente', async () => {
    await fc.assert(fc.property(fc.integer(), (seed) => {
      // Arrange
      const content = contentFor('z1', 0, 0, 1);

      // Act
      const plan = buildMapPlan(content, seed, true, true);

      // Assert
      const tiers = plan.rooms.flatMap((r) => [...r.packs, ...r.waves.flat()]).map((p) => p.tier);
      expect(tiers.filter((t) => t === 'elite' || t === 'rare')).toEqual([]);
    }));
  });
});

// Helpers

function tiersOf(g: Game): string[] {
  const p = g.run!.plan;
  return [...new Set(p.rooms.filter((r) => !r.boss).flatMap((r) => [...r.packs, ...r.waves.flat()]).map((x) => x.tier))];
}
