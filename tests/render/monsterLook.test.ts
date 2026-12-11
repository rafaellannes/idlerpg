import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { HD_SHADE_FLOOR, SPRITE_SHADE_FLOOR, barTop, monsterTint, tierScale } from '../../src/render/monsterLook';
import { shadeFor } from '../../src/render/room';

describe('barTop (barra de vida acima da cabeça)', () => {
  it('deve acompanhar a altura que o corpo tem na tela, com a escala de elite e raro', () => {
    // Arrange
    const tiers = [{ tier: 0, size: 1 }, { tier: 1, size: 1.2 }, { tier: 2, size: 1.3 }, { tier: 3, size: 1.6 }];

    // Act
    const tops = tiers.map(({ tier, size }) => barTop(30, tier, size));

    // Assert: chefe (3) já vem no tamanho da arte
    expect(tops).toEqual([-33, -39, -42, -33]);
  });

  it('nunca fica abaixo do topo do corpo', () => {
    fc.assert(fc.property(fc.integer({ min: 4, max: 80 }), fc.integer({ min: 0, max: 3 }), fc.double({ min: 0.5, max: 3, noNaN: true }), (h, tier, size) => {
      expect(barTop(h, tier, size)).toBeLessThanOrEqual(-h * tierScale(tier, size) - 2);
    }));
  });
});

describe('monsterTint', () => {
  it('deve tingir o Conjurador só enquanto ele usa o desenho de outro monstro (é sempre elite: o tom de elite não se aplica)', () => {
    // Arrange / Act
    const borrowed = monsterTint('conjurer', 1, true);
    const own = monsterTint('conjurer', 1, false);

    // Assert
    expect(borrowed).not.toBe(0xffffff);
    expect(own).toBe(0xffffff);
  });

  it('deve dar a elite um azul leve e ao raro o dourado, sem escurecer mais de 15% em canal nenhum', () => {
    // Arrange
    const channels = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

    // Act
    const elite = monsterTint('knight', 1, false);
    const [normal, rare] = [monsterTint('knight', 0, false), monsterTint('knight', 2, false)];

    // Assert
    expect(normal).toBe(0xffffff);
    expect(Math.min(...channels(elite))).toBeGreaterThanOrEqual(0.85 * 255);
    expect(rare).not.toBe(elite);
  });
});

describe('piso de brilho dos monstros', () => {
  it('deve deixar o corpo em alta definição mais claro no escuro que o desenhado por código', () => {
    expect(shadeFor(0, HD_SHADE_FLOOR)).toBeGreaterThanOrEqual(0.75);
    expect(HD_SHADE_FLOOR).toBeGreaterThan(SPRITE_SHADE_FLOOR);
  });
});
