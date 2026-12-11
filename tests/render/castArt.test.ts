import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { CAST_ART_SPAN, CODE_TEX, castArtScale, stunOrbit, type CastArt } from '../../src/render/castArt';

/**
 * Vão medido no PNG: fração do lado ocupada pelo efeito. Aro (onda, aura): diâmetro do anel mais claro. Cheio (clarão,
 * grito, libertar): diâmetro do círculo que guarda 85% da luz (alfa × brilho).
 */
function measuredSpan(kind: CastArt): number {
  const p = PNG.sync.read(readFileSync(`src/assets/fx/${kind}.png`));
  const cx = p.width / 2;
  const cy = p.height / 2;
  const R = Math.ceil(Math.hypot(cx, cy));
  const bins: number[] = Array.from({ length: R }, () => 0);
  const cnt: number[] = Array.from({ length: R }, () => 0);
  let total = 0;
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4;
      const l = (p.data[i + 3]! / 255) * (Math.max(p.data[i]!, p.data[i + 1]!, p.data[i + 2]!) / 255);
      const r = Math.floor(Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
      bins[r]! += l;
      cnt[r]!++;
      total += l;
    }
  }
  if (kind === 'onda' || kind === 'aura') {
    const avg = bins.map((b, i) => (cnt[i] ? b / cnt[i]! : 0));
    const peak = avg.indexOf(Math.max(...avg));
    return (2 * peak) / p.width;
  }
  let acc = 0;
  for (let i = 0; i < R; i++) {
    acc += bins[i]!;
    if (acc >= total * 0.85) return (2 * (i + 1)) / p.width;
  }
  return 1;
}

describe('castArtScale', () => {
  it('não muda nada para a textura de 64 px que vai até a borda', () => {
    expect(castArtScale(CODE_TEX, 1)).toBe(1);
  });

  it('a textura desenhada fica com o mesmo tamanho na sala que a de 64 px (propriedade)', () => {
    fc.assert(fc.property(fc.integer({ min: 16, max: 512 }), fc.double({ min: 0.2, max: 1, noNaN: true }), (width, span) => {
      // o efeito desenhado (width × span px) vezes o fator dá os 64 px que a conta da arena supõe
      expect(width * span * castArtScale(width, span)).toBeCloseTo(CODE_TEX, 6);
    }));
  });
});

describe('CAST_ART_SPAN (vão dos desenhos do lote26-casts)', () => {
  it.each(Object.keys(CAST_ART_SPAN) as CastArt[])('%s: o vão declarado é o medido no PNG (±0,05)', (kind) => {
    // Act
    const span = measuredSpan(kind);

    // Assert
    expect(Math.abs(span - CAST_ART_SPAN[kind])).toBeLessThanOrEqual(0.05);
  });
});

describe('stunOrbit', () => {
  it('as estrelas ficam na elipse, em pixels inteiros, e passam pela frente e por trás', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1000, noNaN: true }), fc.integer({ min: 1, max: 6 }), (t, n) => {
      // Act
      const pts = stunOrbit(t, n, 5, 2);

      // Assert
      expect(pts).toHaveLength(n);
      for (const p of pts) {
        expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(5);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(2);
      }
    }));
  });

  it('três estrelas ficam espaçadas: nunca as três do mesmo lado (frente ou trás)', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1000, noNaN: true }), (t) => {
      const fronts = stunOrbit(t, 3, 5, 2).map((p) => p.front);
      expect(fronts.some(Boolean) && fronts.some((f) => !f)).toBe(true);
    }));
  });

  it('é a mesma conta no mesmo instante (sem sorteio)', () => {
    expect(stunOrbit(1.25, 3, 5, 2)).toEqual(stunOrbit(1.25, 3, 5, 2));
  });
});
