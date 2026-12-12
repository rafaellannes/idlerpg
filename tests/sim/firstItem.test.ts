import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

/**
 * 1º item cedo (reauditoria de 12/12, N3). O drop sorteado sozinho passa de 40 s em 4 de cada 5 sementes (desde a
 * "Horda maior" o comum solta 60% do loot), e a peça garantida do Pátio só vem no fim do mapa: a primeira peça no chão
 * passava de 2 min. Na zona com `firstItem`, o herói novo recebe uma peça no abate marcado.
 */
describe('primeiro item', () => {
  const seeds = [12345, ...Array.from({ length: 30 }, (_, i) => i + 1)];

  it.each(seeds)('deve cair no chão, à vista, nos primeiros 40 s (semente %i)', (seed) => {
    // Arrange
    const g = hero(seed);

    // Act: até o primeiro efeito de drop de item (o que a tela desenha)
    let ticks = 0;
    let seen = false;
    while (!seen && ticks < 40 * DATA.config.tickRate) {
      g.tick();
      ticks++;
      seen = g.run?.fx.some((f) => f.t === 'drop' && f.r >= 0) ?? false;
    }

    // Assert
    expect(seen).toBe(true);
  });

  it('deve dar a peça garantida uma vez só, para um espaço que estava vazio', () => {
    // Arrange
    const g = hero(7);
    const got: { src: string; slot: string }[] = [];
    const recv = g.receiveItem.bind(g);
    g.receiveItem = (run, item, x, y) => {
      got.push({ src: item.origin.src, slot: item.baseId });
      return recv(run, item, x, y);
    };
    const worn = Object.values(g.char!.equipment).map((i) => i!.baseId);

    // Act: três mapas
    let guard = 0;
    while (g.char!.stats.maps < 3 && guard++ < 40000) g.tick();

    // Assert
    const first = got.filter((i) => i.src === 'z1:first');
    expect(first).toHaveLength(1);
    expect(worn).not.toContain(first[0]!.slot);
  });
});

// Helpers

function hero(seed: number): Game {
  const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  return g;
}
