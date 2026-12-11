import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { STAIN_CAP, STAIN_CAP_CALM, STAIN_COLOR, StainRing } from '../../src/render/stains';

const lum = (c: number) => ((c >> 16) & 255) * 0.2126 + ((c >> 8) & 255) * 0.7152 + (c & 255) * 0.0722;

describe('StainRing (manchas no chão)', () => {
  it('nunca passa do teto, com qualquer sequência de mortes, trocas de teto e salas novas', () => {
    fc.assert(fc.property(fc.array(fc.oneof(fc.constant('clear' as const), fc.boolean()), { maxLength: 600 }), (ops) => {
      const r = new StainRing();
      for (const op of ops) {
        if (op === 'clear') { r.clear(); expect(r.used).toBe(0); continue; }
        const cap = op ? STAIN_CAP_CALM : STAIN_CAP;
        const i = r.take(cap);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(cap);
        expect(r.used).toBeLessThanOrEqual(STAIN_CAP);
      }
    }));
  });

  it('cheio, reaproveita a mais velha primeiro', () => {
    const r = new StainRing();
    const first = Array.from({ length: STAIN_CAP }, () => r.take(STAIN_CAP));
    expect(new Set(first).size).toBe(STAIN_CAP);
    expect(r.take(STAIN_CAP)).toBe(first[0]);
    expect(r.take(STAIN_CAP)).toBe(first[1]);
  });

  it('com "Reduzir efeitos", metade do teto', () => {
    expect(STAIN_CAP_CALM * 2).toBe(STAIN_CAP);
  });
});

describe('STAIN_COLOR', () => {
  it('toda mancha é de tom médio: lê no piso escuro sem brilhar como efeito', () => {
    for (const c of Object.values(STAIN_COLOR)) {
      expect(lum(c)).toBeGreaterThan(40);
      expect(lum(c)).toBeLessThan(160);
    }
  });
});
