import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { discAlpha, shockAlpha } from '../../src/render/bands';

describe('faixas de alfa do disco e do anel de choque', () => {
  it('nunca clareiam de volta conforme se afastam da parte cheia', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 40, noNaN: true }), fc.double({ min: 0, max: 8, noNaN: true }), (d, more) => {
      expect(shockAlpha(d + more)).toBeLessThanOrEqual(shockAlpha(d));
      expect(discAlpha((d + more) / 32)).toBeLessThanOrEqual(discAlpha(d / 32));
    }));
  });

  it('são poucos degraus, cheios por dentro e nada fora', () => {
    // Arrange
    const ring = Array.from({ length: 33 }, (_, d) => shockAlpha(d));
    const disc = Array.from({ length: 41 }, (_, k) => discAlpha(k / 32));

    // Assert
    expect([new Set(ring).size, new Set(disc).size]).toEqual([5, 5]);
    expect([shockAlpha(0), discAlpha(0), shockAlpha(-1), shockAlpha(20), discAlpha(1.1)]).toEqual([1, 1, 0, 0, 0]);
  });
});
