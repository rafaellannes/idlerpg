import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { lightLevel, shadeFor, type Light } from '../../src/render/room';

const TORCH: Light = { x: 100, y: 80, r: 60, i: 0.6, color: '#ff9a3a', kind: 'torch' };

describe('lightLevel', () => {
  it('deve valer só o ambiente longe de qualquer luz', () => {
    // Arrange
    const far = { x: 300, y: 180 };

    // Act
    const L = lightLevel(far.x, far.y, 0.3, [TORCH]);

    // Assert
    expect(L).toBeCloseTo(0.3);
  });

  it('deve somar a luz inteira no centro da tocha', () => {
    // Act
    const L = lightLevel(TORCH.x, TORCH.y, 0.3, [TORCH]);

    // Assert
    expect(L).toBeCloseTo(0.9);
  });

  it('com queda quadrática deve formar poça: a meio raio vale um quarto da luz, não a metade', () => {
    // Arrange
    const poca: Light = { ...TORCH, fall: 2 };
    const meio = { x: TORCH.x + TORCH.r / 2, y: TORCH.y };

    // Act
    const linear = lightLevel(meio.x, meio.y, 0, [TORCH]);
    const quad = lightLevel(meio.x, meio.y, 0, [poca]);

    // Assert
    expect(linear).toBeCloseTo(TORCH.i / 2);
    expect(quad).toBeCloseTo(TORCH.i / 4);
  });

  it('nunca deve passar de 1 nem ficar abaixo de 0', async () => {
    await fc.assert(fc.property(fc.double({ noNaN: true, min: -1e3, max: 1e3 }), fc.double({ noNaN: true, min: -1e3, max: 1e3 }), fc.double({ noNaN: true, min: -2, max: 3 }), (x, y, ambient) => {
      // Act
      const L = lightLevel(x, y, ambient, [TORCH, { ...TORCH, x: x + 1, y }]);

      // Assert
      expect(L).toBeGreaterThanOrEqual(0);
      expect(L).toBeLessThanOrEqual(1);
    }));
  });

  it('nunca deve ficar mais claro ao se afastar da tocha', async () => {
    await fc.assert(fc.property(fc.double({ noNaN: true, min: 0, max: 200 }), fc.double({ noNaN: true, min: 0, max: 200 }), (a, b) => {
      // Arrange
      const [near, far] = a <= b ? [a, b] : [b, a];

      // Act
      const Ln = lightLevel(TORCH.x + near, TORCH.y, 0.1, [TORCH]);
      const Lf = lightLevel(TORCH.x + far, TORCH.y, 0.1, [TORCH]);

      // Assert
      expect(Lf).toBeLessThanOrEqual(Ln + 1e-12);
    }));
  });
});

describe('shadeFor', () => {
  it('deve deixar o personagem com a cor cheia na luz plena', () => {
    // Act
    const m = shadeFor(1, 0.4);

    // Assert
    expect(m).toBe(1);
  });

  it('deve respeitar o piso no escuro total, para o personagem continuar legível', () => {
    // Act
    const m = shadeFor(0, 0.8);

    // Assert
    expect(m).toBe(0.8);
  });
});
