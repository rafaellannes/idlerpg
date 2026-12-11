import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { VOW, glint, heartbeat, orbitEmbers, veinPixels } from '../../src/render/vows';
import classes from '../../src/data/classes.json';

describe('heartbeat (Pacto de Sangue)', () => {
  it('deve bater duas vezes (forte e fraca) e ficar apagado no resto do ciclo de 1,4 s', () => {
    // Act
    const samples = Array.from({ length: 140 }, (_, i) => heartbeat(i / 100));
    const peaks = samples.filter((v, i) => i > 0 && i < 139 && v > samples[i - 1]! && v >= samples[i + 1]! && v > 0.3);

    // Assert
    expect(peaks).toHaveLength(2);
    expect(peaks[0]!).toBeGreaterThan(peaks[1]!);
    expect(samples.filter((v) => v === 0).length).toBeGreaterThan(70);
  });

  it('deve ficar entre 0 e 1 e repetir a cada 1,4 s', async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 1000, noNaN: true }), (t) => {
      // Act + Assert
      const v = heartbeat(t);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(heartbeat(t + 1.4)).toBeCloseTo(v, 6);
    }));
  });
});

describe('glint (Bastião)', () => {
  it('deve passar só 0,3 s a cada período', () => {
    // Act
    const on = Array.from({ length: 320 }, (_, i) => glint(i / 100)).filter((v) => v > 0).length;

    // Assert
    expect(on).toBeGreaterThan(20);
    expect(on).toBeLessThanOrEqual(31);
  });
});

describe('orbitEmbers (Pira Adormecida na heroína)', () => {
  it('deve ir de 3 brasas fracas com a pira vazia a 6 vivas com ela cheia', () => {
    // Act + Assert
    expect([orbitEmbers(0), orbitEmbers(1)]).toEqual([{ n: 3, bright: 0.35 }, { n: 6, bright: 1 }]);
  });
});

describe('ids dos Votos', () => {
  it('deve desenhar marca para todo Voto que existir nos dados (os ids da arena não podem ficar velhos)', () => {
    // Arrange: os Votos chegam pela árvore nova (F11); sem eles nos dados ainda, nada a conferir.
    const ids = new Set<string>(Object.values(VOW));
    const vows: string[] = [];
    for (const c of classes.classes) for (const n of c.nodes as { id: string; vow?: unknown }[]) if (n.vow) vows.push(n.id);

    // Act + Assert
    for (const id of vows) expect(ids.has(id), id).toBe(true);
    if (vows.length > 0) for (const id of ids) expect(vows, id).toContain(id);
  });
});

describe('veinPixels (Ruína em Cadeia)', () => {
  const px = (r: number, g: number, b: number, a: number) => [r, g, b, a];

  it('deve pôr veio na armadura escura e deixar cabelo claro e fundo transparente sem veio', () => {
    // Arrange: armadura escura, cabelo branco, fundo vazio; o padrão cobre os três
    const hero = new Uint8ClampedArray([...px(40, 40, 50, 255), ...px(235, 235, 235, 255), ...px(0, 0, 0, 0)]);
    const pattern = new Uint8ClampedArray([...px(255, 255, 255, 255), ...px(255, 255, 255, 255), ...px(255, 255, 255, 255)]);

    // Act
    veinPixels(hero, pattern);

    // Assert
    expect(hero[3]).toBe(255);
    expect(hero[7]).toBe(0);
    expect(hero[11]).toBe(0);
  });

  it('deve sair branco (a cor vem do tint) e nunca mais opaco que o padrão nem que a heroína', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 8, maxLength: 8 }), fc.uint8Array({ minLength: 8, maxLength: 8 }), (h, p) => {
        // Arrange
        const hero = new Uint8ClampedArray(h);
        const pattern = new Uint8ClampedArray(p);

        // Act
        veinPixels(hero, pattern);

        // Assert
        for (let i = 0; i < 8; i += 4) {
          expect([hero[i], hero[i + 1], hero[i + 2]]).toEqual([255, 255, 255]);
          expect(hero[i + 3]).toBeLessThanOrEqual(Math.min(h[i + 3]!, p[i + 3]!));
        }
      }),
    );
  });
});
