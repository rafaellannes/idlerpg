import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';

const DIR = 'src/assets/fx';
const files = readdirSync(DIR).filter((f) => f.endsWith('.png'));

describe('texturas de efeito (src/assets/fx)', () => {
  it.each(files)('%s não tem fundo preto opaco (aparecia como caixa preta nas camadas sem soma de luz)', (file) => {
    // Arrange
    const png = PNG.sync.read(readFileSync(join(DIR, file)));

    // Act
    let opaqueBlack = 0;
    for (let i = 0; i < png.data.length; i += 4) {
      if (png.data[i + 3]! > 16 && Math.max(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!) < 8) opaqueBlack++;
    }

    // Assert
    expect(opaqueBlack).toBe(0);
  });
});
