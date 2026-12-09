import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { atlasCrop } from '../../src/ui/portrait';

describe('atlasCrop', () => {
  it('deve levar o recorte da tela original para a posição no atlas', () => {
    // Arrange
    const f = { frame: { x: 1363, y: 336, w: 69, h: 88 }, spriteSourceSize: { x: 62, y: 88 } };

    // Act
    const r = atlasCrop(f, { x: 66, y: 88, w: 40, h: 40 });

    // Assert
    expect(r).toEqual({ x: 1367, y: 336, w: 40, h: 40 });
  });

  it('deve deslocar o recorte no atlas exatamente como ele se desloca na tela', async () => {
    await fc.assert(fc.property(fc.nat({ max: 2000 }), fc.nat({ max: 2000 }), fc.nat({ max: 191 }), fc.nat({ max: 191 }), fc.integer({ min: -40, max: 40 }), (fx, fy, sx, sy, d) => {
      // Arrange
      const f = { frame: { x: fx, y: fy, w: 10, h: 10 }, spriteSourceSize: { x: sx, y: sy } };

      // Act
      const a = atlasCrop(f, { x: 50, y: 60, w: 8, h: 8 });
      const b = atlasCrop(f, { x: 50 + d, y: 60 + d, w: 8, h: 8 });

      // Assert
      expect(b.x - a.x).toBe(d);
      expect(b.y - a.y).toBe(d);
    }));
  });
});
