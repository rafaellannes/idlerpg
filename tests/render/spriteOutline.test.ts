import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';

/**
 * Contorno escuro de 1 px nos comuns da horda (legibilidade em multidão, sobre qualquer chão). O contorno é assado no
 * atlas pelo `personagem.mjs` (campo "contorno"); este teste pega um atlas refeito sem ele, ou um ajuste de tom que
 * volte a clarear a borda (o gama do Cavaleiro deixava só 2% da borda escura).
 */
const HORDE = ['esqueleto', 'diabrete', 'cria', 'cavaleiro', 'espectro', 'carcereiro', 'guarda', 'conjurador'];
const DARK = 40;

interface Frame { frame: { x: number; y: number; w: number; h: number } }

function darkEdgeShare(name: string): number {
  const png = PNG.sync.read(readFileSync(`src/assets/sprites/${name}.png`));
  const atlas = JSON.parse(readFileSync(`src/assets/sprites/${name}.json`, 'utf8')) as { frames: Record<string, Frame> };
  let edge = 0;
  let dark = 0;
  for (const { frame: r } of Object.values(atlas.frames)) {
    const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= r.w || y >= r.h ? 0 : png.data[((r.y + y) * png.width + r.x + x) * 4 + 3]!);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      if (!alpha(x, y) || (alpha(x - 1, y) && alpha(x + 1, y) && alpha(x, y - 1) && alpha(x, y + 1))) continue;
      const k = ((r.y + y) * png.width + r.x + x) * 4;
      edge++;
      if (0.3 * png.data[k]! + 0.59 * png.data[k + 1]! + 0.11 * png.data[k + 2]! < DARK) dark++;
    }
  }
  return dark / edge;
}

describe('contorno dos comuns da horda e dos chefes do Pátio e do baú (src/assets/sprites)', () => {
  it.each(HORDE)('%s deve ter a silhueta inteira com borda escura', (name) => {
    // Act
    const share = darkEdgeShare(name);

    // Assert
    expect(share).toBeGreaterThanOrEqual(0.99);
  });
});
