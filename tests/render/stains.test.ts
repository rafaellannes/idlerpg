import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Texture } from 'pixi.js';
import { STAIN_ALPHA, STAIN_ALPHA_SCORCH, STAIN_CAP, STAIN_CAP_CALM, STAIN_COLOR, STAIN_DEFAULT, STAIN_SCORCH, STAIN_CELL, STAIN_PER_CELL, StainField, StainGrid, StainRing, stainPose } from '../../src/render/stains';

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

const chroma = (c: number) => {
  const r = (c >> 16) & 255; const g = (c >> 8) & 255; const b = c & 255;
  return Math.max(r, g, b) - Math.min(r, g, b);
};

describe('STAIN_COLOR (rastro da batalha, não efeito)', () => {
  // Revisão da coordenação: em tom médio e alfa 0,85, o acúmulo no enxame virou nuvem laranja e magenta que lia como aura.
  // Causa: a mancha ficava embaixo da luz da sala (somada depois), então o chão escurecido ficava só com o laranja da luz.
  // Agora ela multiplica o chão já iluminado, e a cor é um fator de escurecimento: tom médio, quase sem matiz.
  it('toda mancha escurece o chão sem pintar: tom médio e pouca saturação', () => {
    for (const c of [...Object.values(STAIN_COLOR), STAIN_DEFAULT, STAIN_SCORCH]) {
      expect(lum(c)).toBeGreaterThan(40);
      expect(lum(c)).toBeLessThan(150);
      expect(chroma(c)).toBeLessThanOrEqual(40);
    }
    expect(lum(STAIN_SCORCH)).toBeLessThan(Math.min(...Object.values(STAIN_COLOR).map(lum)));
  });

  it('a mancha multiplica (só escurece, nunca soma luz) e usa o alfa baixo; a queimada, o forte', () => {
    const f = new StainField(Texture.WHITE, () => false);
    f.add(10, 10, STAIN_COLOR.brood!, 1, 0.3);
    f.add(10, 10, STAIN_SCORCH, 4, 0.7, true);
    const [a, b] = f.layer.children;
    expect(a!.blendMode).toBe('multiply');
    expect(b!.blendMode).toBe('multiply');
    expect(a!.alpha).toBe(STAIN_ALPHA);
    expect(b!.alpha).toBe(STAIN_ALPHA_SCORCH);
    f.destroy();
  });

  it('alfa baixo na comum; só a marca queimada do estouro grande é mais forte', () => {
    expect(STAIN_ALPHA).toBeGreaterThanOrEqual(0.25);
    expect(STAIN_ALPHA).toBeLessThanOrEqual(0.35);
    expect(STAIN_ALPHA_SCORCH).toBeGreaterThan(STAIN_ALPHA);
    expect(STAIN_ALPHA_SCORCH).toBeLessThanOrEqual(0.7);
  });
});

describe('stainPose (variação de forma sem sair do pixel)', () => {
  it('gira só em quartos de volta, varia pouco o tamanho e desloca no máximo 3 px', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (r) => {
      const p = stainPose(r);
      expect(Math.round(p.rot / (Math.PI / 2)) * (Math.PI / 2)).toBeCloseTo(p.rot, 9);
      expect(p.scale).toBeGreaterThanOrEqual(0.8);
      expect(p.scale).toBeLessThanOrEqual(1.25);
      expect(Math.abs(p.dx)).toBeLessThanOrEqual(3);
      expect(Math.abs(p.dy)).toBeLessThanOrEqual(3);
      expect(Number.isInteger(p.dx) && Number.isInteger(p.dy)).toBe(true);
    }));
  });

  it('mortes seguidas no mesmo lugar não empilham a mesma mancha: as 8 poses aparecem', () => {
    const poses = new Set(Array.from({ length: 64 }, (_, i) => { const p = stainPose((i + 0.5) / 64); return `${p.rot}:${p.flip}`; }));
    expect(poses.size).toBe(8);
  });
});

describe('StainGrid (a poça cresce para fora em vez de escurecer)', () => {
  // Captura do enxame: 28 mortes no mesmo ponto, em multiplicação, viravam um borrão preto.
  it('mortes no mesmo ponto nunca passam de STAIN_PER_CELL por casa, e o desvio fica curto', () => {
    fc.assert(fc.property(
      fc.integer({ min: 1, max: STAIN_CAP }),
      fc.integer({ min: 0, max: 600 }), fc.integer({ min: 0, max: 400 }),
      fc.array(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), { minLength: STAIN_CAP, maxLength: STAIN_CAP }),
      (n, x, y, rs) => {
        const g = new StainGrid();
        const per = new Map<string, number>();
        for (let i = 0; i < n; i++) {
          const p = g.place(x, y, rs[i]!);
          per.set(p.key, (per.get(p.key) ?? 0) + 1);
          expect(Math.hypot(p.x - x, p.y - y)).toBeLessThanOrEqual(STAIN_CELL * 6);
        }
        expect(Math.max(...per.values())).toBeLessThanOrEqual(STAIN_PER_CELL);
      },
    ));
  });

  it('a vaga reaproveitada libera a casa, e a sala nova esvazia tudo', () => {
    const g = new StainGrid();
    const a = g.place(100, 100, 0.1);
    g.place(100, 100, 0.2);
    expect(g.place(100, 100, 0.3).key).not.toBe(a.key);
    g.remove(a.key);
    expect(g.place(100, 100, 0.4).key).toBe(a.key);
    g.clear();
    expect(g.place(100, 100, 0.5).key).toBe(a.key);
  });
});
