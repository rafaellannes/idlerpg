import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { Game } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

/**
 * Bolsa cheia (auditoria de diversão, D4): o jogo já resolve vendendo o pior item, então avisa só na primeira vez e
 * depois mostra na bolsa quantos foram vendidos (antes eram ~1 aviso por minuto depois dos 75 min).
 */
describe('bolsa cheia', () => {
  it('deve avisar só na primeira vez que a bolsa enche', () => {
    // Arrange
    const g = fullBag();

    // Act
    for (let i = 0; i < 5; i++) g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(g.toasts.filter((x) => x.key === 'toast.invFull')).toHaveLength(1);
  });

  it('não deve avisar de novo depois de a bolsa esvaziar e encher outra vez', () => {
    // Arrange
    const g = fullBag();
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    g.char!.inventory.pop();

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(g.toasts.filter((x) => x.key === 'toast.invFull')).toHaveLength(1);
  });

  it('deve contar cada item vendido por falta de espaço e mostrar a conta na bolsa', () => {
    // Arrange
    const g = fullBag();

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0); // pior que todos: vendido na chegada
    g.receiveItem(null, makeItem({ rarity: 2, ilvl: 40 }), 0, 0); // melhor: entra e o pior sai
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(buildState(g, []).char?.bagSold).toBe(3);
  });

  it('deve recomeçar a conta quando chega um item com espaço na bolsa', () => {
    // Arrange
    const g = fullBag();
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    g.char!.inventory.splice(0, 2);

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(buildState(g, []).char?.bagSold).toBe(0);
  });

  it('não deve contar o item que o filtro já vende (a bolsa não teve nada a ver)', () => {
    // Arrange
    const g = fullBag();
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'sell' } });

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(buildState(g, []).char?.bagSold).toBe(0);
  });
});

// Helpers

/** Herói com a bolsa cheia de Comuns ruins (o filtro guarda tudo). */
function fullBag(): Game {
  const g = makeGame();
  g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'keep' } });
  for (let i = 0; i < DATA.config.inventorySize; i++) g.char!.inventory.push(makeItem({ rarity: 0, ilvl: 1 }));
  g.toasts.length = 0;
  return g;
}
