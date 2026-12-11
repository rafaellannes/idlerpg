import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import tamanhos from '../../src/assets/tamanhos.json';
import { dims, itemIcon, matIcon } from '../../src/ui/icons';

const ROOT = join(import.meta.dirname, '..', '..', 'src', 'assets');
const UI_FOLDERS = ['attrs', 'events', 'glyphs', 'insignias', 'items', 'materials', 'menu', 'skills', 'talents', 'ui'];

describe('tamanhos.json (caixa das <img> antes de a imagem chegar)', () => {
  it('bate com o cabeçalho de cada PNG de interface (senão: node scripts/art/tamanhos.mjs)', () => {
    // Arrange
    const real: Record<string, [number, number]> = {};
    for (const dir of UI_FOLDERS) {
      for (const f of readdirSync(join(ROOT, dir)).filter((n) => n.endsWith('.png'))) {
        const b = readFileSync(join(ROOT, dir, f));
        real[`${dir}/${f}`] = [b.readUInt32BE(16), b.readUInt32BE(20)];
      }
    }

    // Act / Assert
    expect(tamanhos).toEqual(real);
  });

  it('dims dá o tamanho nativo pelo endereço do ícone, e nada para um endereço desconhecido', () => {
    expect(dims(matIcon('gold'))).toEqual({ width: 44, height: 39 });
    expect(dims(matIcon('ash'))).toEqual({ width: 42, height: 21 });
    expect(dims(itemIcon('short_sword'))).toEqual({ width: tamanhos['items/short_sword.png'][0], height: tamanhos['items/short_sword.png'][1] });
    expect(dims('/nada.png')).toEqual({});
    expect(dims(undefined)).toEqual({});
  });
});
