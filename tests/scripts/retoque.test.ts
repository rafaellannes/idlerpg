import fc from 'fast-check';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { coresDe, retocar } from '../../scripts/art/retoque.mjs';

/** Imagem w×h com cada pixel na cor que `cor(x, y)` der (RGBA). */
function imagem(w: number, h: number, cor: (x: number, y: number) => [number, number, number, number]): PNG {
  const p = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.data.set(cor(x, y), (y * w + x) * 4);
  return p;
}
const px = (p: PNG, x: number, y: number) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];

describe('retocar (scripts/art/retoque.mjs)', () => {
  it('apagar deixa só o retângulo transparente e não mexe na imagem de entrada', () => {
    // Arrange
    const img = imagem(6, 6, () => [90, 90, 90, 255]);

    // Act
    const out = retocar(img, [{ op: 'apagar', ret: [1, 1, 2, 3] }]);

    // Assert
    expect(px(out, 1, 1)[3]).toBe(0);
    expect(px(out, 2, 3)[3]).toBe(0);
    expect(px(out, 3, 1)[3]).toBe(255);
    expect(px(img, 1, 1)[3]).toBe(255);
  });

  it('copiar põe em cada pixel o da imagem original deslocado', () => {
    fc.assert(fc.property(fc.integer({ min: -3, max: 3 }), (dx) => {
      // Arrange: cada coluna com um vermelho próprio
      const img = imagem(10, 2, (x) => [x * 20, 0, 0, 255]);

      // Act
      const out = retocar(img, [{ op: 'copiar', ret: [4, 0, 2, 2], dx }]);

      // Assert
      expect(px(out, 4, 1)[0]).toBe((4 + dx) * 20);
      expect(px(out, 5, 0)[0]).toBe((5 + dx) * 20);
      expect(px(out, 7, 0)[0]).toBe(7 * 20);
    }));
  });

  it('geada mantém o contorno de cima escuro, gela a linha de baixo e não toca no pano vermelho', () => {
    // Arrange: transparente em cima, contorno escuro, pedra cinza azulada e uma faixa de pano vermelho embaixo
    const img = imagem(4, 5, (_, y) => (y === 0 ? [0, 0, 0, 0] : y === 1 ? [20, 20, 30, 255] : y < 4 ? [90, 100, 120, 255] : [150, 30, 30, 255]));

    // Act
    const out = retocar(img, [{ op: 'geada', ret: [0, 0, 4, 5], cores: ['#b4cde0', '#dcebf5'], semente: 3, salpico: 0 }]);

    // Assert
    expect(px(out, 1, 1)).toEqual([20, 20, 30, 255]);
    expect(px(out, 1, 2)).toEqual([0xb4, 0xcd, 0xe0, 255]);
    expect(px(out, 1, 3)).toEqual([90, 100, 120, 255]);
    expect(px(out, 1, 4)).toEqual([150, 30, 30, 255]);
  });

  it('a mesma semente dá a mesma geada', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), (semente) => {
      const img = imagem(16, 16, () => [120, 130, 150, 255]);
      const op = [{ op: 'geada' as const, ret: [0, 0, 16, 16], cores: ['#b4cde0', '#dcebf5'], semente, salpico: 0.3 }];
      expect(Buffer.compare(retocar(img, op).data, retocar(img, op).data)).toBe(0);
    }));
  });

  it('paleta leva cada pixel opaco para a cor mais próxima da lista (a conta do png8) e não mexe no transparente', () => {
    const cor = fc.tuple(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }));
    fc.assert(fc.property(fc.array(cor, { minLength: 1, maxLength: 6 }), fc.array(cor, { minLength: 4, maxLength: 4 }), (cores, pixels) => {
      // Arrange: 4 pixels de cores quaisquer, o último transparente
      const img = imagem(4, 1, (x) => [...pixels[x]!, x === 3 ? 0 : 255]);
      const dist = (a: number[], b: number[]) => 2 * (a[0]! - b[0]!) ** 2 + 4 * (a[1]! - b[1]!) ** 2 + 3 * (a[2]! - b[2]!) ** 2;

      // Act
      const out = retocar(img, [{ op: 'paleta', cores }]);

      // Assert
      for (let x = 0; x < 3; x++) {
        const got = px(out, x, 0).slice(0, 3);
        expect(cores.some((c) => c.join() === got.join())).toBe(true);
        const best = Math.min(...cores.map((c) => dist(pixels[x]!, c)));
        expect(dist(pixels[x]!, got)).toBe(best);
      }
      expect(px(out, 3, 0)).toEqual(px(img, 3, 0));
    }));
  });

  it('paleta aceita cor em #rrggbb e recusa lista vazia', () => {
    // Arrange
    const img = imagem(2, 1, () => [10, 10, 12, 255]);

    // Act
    const out = retocar(img, [{ op: 'paleta', cores: ['#09080b', '#ffffff'] }]);

    // Assert
    expect(px(out, 0, 0)).toEqual([9, 8, 11, 255]);
    expect(() => retocar(img, [{ op: 'paleta', cores: [] }])).toThrow(/sem cores/);
  });

  it('fundo tira o fundo liso ligado à borda e deixa a mesma cor cercada pela peça', () => {
    // Arrange: fundo cinza; um quadrado de contorno escuro com cinza do fundo dentro (pedra da peça)
    const CINZA: [number, number, number, number] = [128, 128, 128, 255];
    const img = imagem(7, 7, (x, y) => {
      const borda = x >= 1 && x <= 5 && y >= 1 && y <= 5 && (x === 1 || x === 5 || y === 1 || y === 5);
      return borda ? [20, 20, 30, 255] : CINZA;
    });

    // Act
    const out = retocar(img, [{ op: 'fundo', tol: 6 }]);

    // Assert
    expect(px(out, 0, 0)[3]).toBe(0);
    expect(px(out, 6, 3)[3]).toBe(0);
    expect(px(out, 1, 1)).toEqual([20, 20, 30, 255]);
    expect(px(out, 3, 3)).toEqual(CINZA);
  });

  it('coresDe lista cada cor opaca uma vez e ignora as transparentes', () => {
    // Arrange: duas cores opacas repetidas e uma só em pixel transparente
    const img = imagem(4, 1, (x) => (x === 3 ? [200, 0, 0, 0] : x === 2 ? [1, 2, 3, 255] : [4, 5, 6, 255]));

    // Act
    const cores = coresDe(img).map((c) => c.join());

    // Assert
    expect(cores.toSorted()).toEqual(['1,2,3', '4,5,6']);
  });
});
