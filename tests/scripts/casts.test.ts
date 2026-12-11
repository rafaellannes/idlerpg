import fc from 'fast-check';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { degrade, radial, redondo } from '../../scripts/art/casts.mjs';

describe('passos do lote26-casts (scripts/art/casts.mjs)', () => {
  it('redondo: inteiro até o início, zero na borda e fora, sem subir no caminho', () => {
    fc.assert(fc.property(fc.double({ min: 0.1, max: 0.9, noNaN: true }), fc.double({ min: 0, max: 2, noNaN: true }), fc.double({ min: 0, max: 2, noNaN: true }), (ini, a, b) => {
      const [near, far] = a <= b ? [a, b] : [b, a];
      expect(redondo(Math.min(near, ini), ini)).toBe(1);
      expect(redondo(Math.max(1, far), ini)).toBe(0);
      expect(redondo(far, ini)).toBeLessThanOrEqual(redondo(near, ini));
    }));
  });

  it('degrade: 1 no centro e o valor da borda na borda', () => {
    expect(degrade(0, 0.25)).toBe(1);
    expect(degrade(1, 0.25)).toBeCloseTo(0.25, 10);
    expect(degrade(3, 0.25)).toBeCloseTo(0.25, 10);
  });

  it('radial apaga o canto e guarda o centro de uma imagem branca', () => {
    // Arrange
    const png = new PNG({ width: 8, height: 8 });
    png.data.fill(255);

    // Act
    radial(png, (d) => redondo(d, 0.5));

    // Assert: o canto (fora do círculo) fica preto; o pixel junto do centro, inteiro
    expect(png.data[0]).toBe(0);
    expect(png.data[(3 * 8 + 3) * 4]).toBe(255);
    expect(png.data[3]).toBe(255); // o alfa não muda
  });
});
