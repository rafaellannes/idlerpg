import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import type { AttrKey } from '../../src/sim/state';
import { ATTR_ICON, attrIcon } from '../../src/ui/icons';

/** Todo atributo do jogo; o tipo obriga a lista a acompanhar um atributo novo. */
const ATTRS: Record<AttrKey, true> = { str: true, dex: true, int: true, vit: true };
const DIR = 'src/assets/attrs';
const files = readdirSync(DIR).filter((f) => f.endsWith('.png'));

describe('emblemas de atributo (src/assets/attrs)', () => {
  it('todo atributo tem emblema, e todo emblema é de um atributo que existe', () => {
    // Act
    const missing = Object.keys(ATTRS).filter((id) => !attrIcon(id));
    const extra = Object.keys(ATTR_ICON).filter((id) => !(id in ATTRS));

    // Assert
    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
  });

  it.each(files)('%s: quadro de 28×28 (mostrado a 56 px, o dobro exato para os quatro), fundo transparente e contorno osso como os glifos', (file) => {
    // Arrange
    const png = PNG.sync.read(readFileSync(`${DIR}/${file}`));
    const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= png.width || y >= png.height ? 0 : png.data[(y * png.width + x) * 4 + 3]!);

    // Act
    let edge = 0;
    let bone = 0;
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
      if (alpha(x, y) < 128 || (alpha(x - 1, y) >= 128 && alpha(x + 1, y) >= 128 && alpha(x, y - 1) >= 128 && alpha(x, y + 1) >= 128)) continue;
      edge++;
      const i = (y * png.width + x) * 4;
      if (png.data[i] === 0xe8 && png.data[i + 1] === 0xd8 && png.data[i + 2] === 0xbc) bone++;
    }

    // Assert
    expect([png.width, png.height]).toEqual([28, 28]);
    expect(alpha(0, 0)).toBe(0);
    expect(bone / edge).toBeGreaterThan(0.95);
  });

  it('os emblemas não repetem os glifos que já existem (fúria, força, crítico, sangue)', () => {
    // Arrange
    const glyphs = ['fury', 'power', 'crit', 'blood'].map((g) => readFileSync(`src/assets/glyphs/${g}.png`).toString('base64'));

    // Act
    const copies = files.filter((f) => glyphs.includes(readFileSync(`${DIR}/${f}`).toString('base64')));

    // Assert
    expect(copies).toEqual([]);
  });
});
