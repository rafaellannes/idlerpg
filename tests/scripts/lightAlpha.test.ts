import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { lightToAlpha } from '../../scripts/art/lightAlpha.mjs';

describe('lightToAlpha', () => {
  it('deve deixar o fundo preto transparente', () => {
    // Arrange
    const px = new Uint8Array([0, 0, 0, 255]);

    // Act
    lightToAlpha(px);

    // Assert
    expect([...px]).toEqual([0, 0, 0, 0]);
  });

  it('deve manter a luz mais forte opaca e com a mesma cor', () => {
    // Arrange
    const px = new Uint8Array([255, 120, 40, 255]);

    // Act
    lightToAlpha(px);

    // Assert
    expect([...px]).toEqual([255, 120, 40, 255]);
  });

  it('deve sempre somar a mesma luz no modo "add" (cor × alfa igual à cor de antes)', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), (r, g, b) => {
      // Arrange
      const px = new Uint8Array([r, g, b, 255]);

      // Act
      lightToAlpha(px);

      // Assert
      const a = px[3]! / 255;
      expect(Math.abs(px[0]! * a - r)).toBeLessThanOrEqual(1);
      expect(Math.abs(px[1]! * a - g)).toBeLessThanOrEqual(1);
      expect(Math.abs(px[2]! * a - b)).toBeLessThanOrEqual(1);
    }));
  });
});
