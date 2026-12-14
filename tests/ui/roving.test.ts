import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { rovingIndex } from '../../src/ui/roving';

describe('rovingIndex: teclado dos grupos de escolha', () => {
  it('setas andam e dão a volta; Home e End vão às pontas; outra tecla não faz nada', () => {
    // Arrange
    const n = 4;

    // Act
    const got = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'Enter'].map((k) => [rovingIndex(k, 3, n), rovingIndex(k, 0, n)]);

    // Assert
    expect(got).toEqual([[0, 1], [0, 1], [2, 3], [2, 3], [0, 0], [3, 3], [null, null]]);
  });

  it('o índice devolvido fica sempre dentro do grupo, e ida e volta devolve o mesmo item', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 30 }), fc.nat(), (n, raw) => {
      const i = raw % n;
      for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
        const j = rovingIndex(k, i, n)!;
        expect(j).toBeGreaterThanOrEqual(0);
        expect(j).toBeLessThan(n);
      }
      expect(rovingIndex('ArrowLeft', rovingIndex('ArrowRight', i, n)!, n)).toBe(i);
    }));
  });
});
