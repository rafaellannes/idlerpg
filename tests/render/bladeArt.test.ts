import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';

/** Lâmina das Lâminas Espectrais (src/assets/fx/blade.png, FLUX lote 22): a arena gira pelo vetor do projétil e tinge pelo elemento. */
describe('arte da lâmina espectral', () => {
  const png = PNG.sync.read(readFileSync('src/assets/fx/blade.png'));

  it('é cinza (R = G = B): o tingimento pelo elemento (frio, raio, fogo, ciano do físico) depende disso', () => {
    // Act
    let colored = 0;
    for (let i = 0; i < png.data.length; i += 4) if (png.data[i + 3]! > 0 && (png.data[i] !== png.data[i + 1] || png.data[i + 1] !== png.data[i + 2])) colored++;

    // Assert
    expect(colored).toBe(0);
  });

  it('é comprida na horizontal com a ponta à direita (a rotação usa o ângulo do vetor de velocidade)', () => {
    // Arrange
    const thickness = (x: number) => { let n = 0; for (let y = 0; y < png.height; y++) if (png.data[(y * png.width + x) * 4 + 3]! > 128) n++; return n; };
    const cols = [...Array(png.width).keys()].filter((x) => thickness(x) > 0);
    const tipX = cols.at(-1)!;

    // Assert
    expect(png.width).toBeGreaterThan(png.height * 2.5);
    expect(thickness(tipX)).toBeLessThanOrEqual(3);
    expect(Math.max(...cols.map(thickness))).toBeGreaterThanOrEqual(4);
  });

  it('não é mais a barra de 9×3 desenhada por código: tem corpo e cabe no tamanho de um projétil', () => {
    // Assert
    expect(png.width).toBeGreaterThanOrEqual(32);
    expect(png.width).toBeLessThanOrEqual(64);
    expect(png.height).toBeGreaterThanOrEqual(8);
  });
});
