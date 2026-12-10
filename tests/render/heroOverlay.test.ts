import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { BUSY_FX, BUSY_MONSTERS, legibility } from '../../src/render/heroOverlay';

describe('legibility', () => {
  it('não deve desenhar nada a mais com a heroína sozinha', () => {
    // Act + Assert
    expect(legibility(0, 0)).toEqual({ ghost: 0, rim: 0 });
  });

  it('deve pôr contorno e a heroína por cima dos efeitos quando há mais de 6 efeitos nela', () => {
    // Act + Assert
    expect([legibility(BUSY_FX - 1, 0).rim, legibility(BUSY_FX, 0)]).toEqual([0, { ghost: 1, rim: 1 }]);
  });

  it('deve pôr contorno quando a horda cola nela, mesmo sem efeitos', () => {
    // Act + Assert
    expect(legibility(0, BUSY_MONSTERS)).toEqual({ ghost: 1, rim: 1 });
  });

  it('nunca deve deixar os efeitos dela com mais de 0,55 de opacidade sobre o sprite', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1 }), fc.nat(), (fx, mons) => {
      // Act
      const l = legibility(fx, mons);

      // Assert: a cópia por cima com alfa a deixa passar (1 − a) do efeito.
      expect(1 - l.ghost).toBeLessThanOrEqual(0.55);
    }));
  });
});
