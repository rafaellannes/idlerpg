import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { EMBER_DIM, EMBER_LIT, PYRE_MAX_PILLARS, PYRE_RIPPLE, emberLook, lerpColor, pillarPicks, pyreFill, rippleDelays } from '../../src/render/pyre';

const lum = (c: number) => ((c >> 16) & 255) * 0.2126 + ((c >> 8) & 255) * 0.7152 + (c & 255) * 0.0722;

describe('pyreFill', () => {
  it('deve dar a fração da pira pelo teto e ficar entre 0 e 1', () => {
    // Act + Assert
    expect([pyreFill(0, 60), pyreFill(30, 60), pyreFill(80, 60), pyreFill(30, 100)]).toEqual([0, 0.5, 1, 0.3]);
  });

  it('deve contar 60 de teto quando o quadro não traz o teto', () => {
    // Act + Assert
    expect([pyreFill(30, undefined), pyreFill(30, 0)]).toEqual([0.5, 0.5]);
  });
});

describe('emberLook', () => {
  it('deve começar apagada e terminar viva nas cores das pontas', () => {
    // Act
    const empty = emberLook(0);
    const full = emberLook(1);

    // Assert
    expect([empty.tint, full.tint]).toEqual([EMBER_DIM, EMBER_LIT]);
    expect(full.alpha).toBeGreaterThan(empty.alpha);
  });

  it('deve acender sem nunca voltar atrás conforme a pira enche (brilho, alfa, tamanho e respiração)', async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (a, b) => {
      // Arrange
      const [lo, hi] = a <= b ? [a, b] : [b, a];

      // Act
      const x = emberLook(lo);
      const y = emberLook(hi);

      // Assert
      expect(lum(y.tint)).toBeGreaterThanOrEqual(lum(x.tint) - 1);
      expect(y.alpha).toBeGreaterThanOrEqual(x.alpha);
      expect(y.size).toBeGreaterThanOrEqual(x.size);
      expect(y.flicker).toBeGreaterThanOrEqual(x.flicker);
      expect(y.glow).toBeGreaterThanOrEqual(x.glow);
    }));
  });
});

describe('rippleDelays', () => {
  it('deve detonar do centro da pira para fora, com o mais longe no atraso máximo', () => {
    // Arrange: centro (5, 5), um ponto perto e um longe.
    const pts = [5, 5, 6, 5, 9, 5, 1, 5];

    // Act
    const d = rippleDelays(pts);

    // Assert
    expect(d).toHaveLength(4);
    expect(d[0]!).toBeLessThan(d[1]!);
    expect(Math.max(...d)).toBeCloseTo(PYRE_RIPPLE);
  });

  it('deve manter todo atraso entre 0 e o máximo, uma brasa só incluída', async () => {
    await fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 20, noNaN: true }), { minLength: 2, maxLength: 240 }), (raw) => {
      // Arrange
      const pts = raw.length % 2 ? raw.slice(1) : raw;

      // Act
      const d = rippleDelays(pts);

      // Assert
      expect(d).toHaveLength(pts.length / 2);
      for (const v of d) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(PYRE_RIPPLE + 1e-9); }
    }));
  });
});

describe('pillarPicks', () => {
  it('deve dar coluna a toda brasa até o teto e, acima dele, exatamente o teto, espalhado', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 400 }), (n) => {
      // Act
      const picks = pillarPicks(n);

      // Assert
      expect(picks).toHaveLength(n);
      expect(picks.filter(Boolean).length).toBe(Math.min(n, PYRE_MAX_PILLARS));
    }));
  });
});

describe('lerpColor', () => {
  it('deve dar as pontas em 0 e 1 e prender fora do intervalo', () => {
    // Act + Assert
    expect([lerpColor(0x000000, 0xffffff, 0), lerpColor(0x000000, 0xffffff, 1), lerpColor(0x102030, 0x405060, 2)])
      .toEqual([0x000000, 0xffffff, 0x405060]);
  });
});
