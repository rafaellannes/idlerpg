import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { fitViewport, roomRect } from '../../src/render/viewport';

describe('fitViewport', () => {
  it('deve usar escala 5 e centralizar a sala numa tela 1920×1080', () => {
    // Act
    const v = fitViewport(1920, 1080, 320, 192);

    // Assert
    expect(v.scale).toBe(5);
    expect([v.logicalW, v.logicalH]).toEqual([384, 216]);
    expect([v.offsetX, v.offsetY]).toEqual([32, 12]);
  });

  it('deve cobrir a janela alta inteira em vez de deixar faixas pretas', () => {
    // Act
    const v = fitViewport(1179, 1264, 320, 192);

    // Assert
    expect(v.scale).toBe(3);
    expect(v.logicalW * v.scale).toBe(1179);
    expect(v.logicalH * v.scale).toBe(1264);
  });

  it('deve sempre mostrar a sala inteira, em escala inteira, dentro do canvas', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 8000 }), fc.integer({ min: 1, max: 8000 }), (w, h) => {
      // Act
      const v = fitViewport(w, h, 320, 192);

      // Assert
      expect(Number.isInteger(v.scale)).toBe(true);
      expect(v.scale).toBeGreaterThanOrEqual(1);
      if (w >= 320 && h >= 192) {
        expect(v.offsetX + 320).toBeLessThanOrEqual(Math.ceil(v.logicalW));
        expect(v.offsetY + 192).toBeLessThanOrEqual(Math.ceil(v.logicalH));
      }
    }));
  });
});

describe('roomRect', () => {
  it('deve dar a sala em pixels da janela, centrada', () => {
    // Arrange
    const v = fitViewport(1179, 1264, 320, 192);

    // Act
    const r = roomRect(v, 320, 192);

    // Assert
    expect(r).toEqual({ x: 111, y: 345, w: 960, h: 576 });
  });

  it('deve ficar sempre dentro da janela', async () => {
    await fc.assert(fc.property(fc.integer({ min: 320, max: 8000 }), fc.integer({ min: 192, max: 8000 }), (w, h) => {
      // Arrange
      const v = fitViewport(w, h, 320, 192);

      // Act
      const r = roomRect(v, 320, 192);

      // Assert
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(w + v.scale);
      expect(r.y + r.h).toBeLessThanOrEqual(h + v.scale);
    }));
  });
});
