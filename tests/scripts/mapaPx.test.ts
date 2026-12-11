import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { comAro, pintar, type MapaPx } from '../../scripts/art/mapa-px.mjs';

describe('comAro', () => {
  it('põe o aro nos quatro vizinhos de um pixel e cresce a tela 1 px de cada lado', () => {
    // Arrange
    const mapa = ['x'];

    // Act
    const out = comAro(mapa, 'R');

    // Assert
    expect(out).toEqual(['.R.', 'RxR', '.R.']);
  });

  it('não pinta por cima do desenho nem nas diagonais', () => {
    // Arrange
    const mapa = ['x.', '.x'];

    // Act
    const out = comAro(mapa, 'R');

    // Assert: o buraco entre os dois pixels vira aro (vizinho de ambos); os cantos de fora ficam vazios
    expect(out).toEqual(['.R..', 'RxR.', '.RxR', '..R.']);
  });
});

/** Peças à mão que saem em src/assets ou public/ (o PNG do jogo tem de ser exatamente o mapa versionado). */
const PROMPTS = 'art/prompts';
const pieces = readdirSync(PROMPTS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, cfg: JSON.parse(readFileSync(join(PROMPTS, f), 'utf8')) as Partial<MapaPx> }))
  .filter(({ cfg }) => Array.isArray(cfg.mapa) && cfg.cores)
  .flatMap(({ file, cfg }) => (cfg.saidas ?? [{ arquivo: cfg.saida ?? '', escala: 1 }])
    .filter((s) => s.arquivo.startsWith('src/assets/') || s.arquivo.startsWith('public/'))
    .map((s) => ({ file, out: s.arquivo, escala: s.escala, cfg: cfg as MapaPx })));

describe('peças desenhadas à mão (scripts/art/mapa-px.mjs)', () => {
  it('há peças à mão no jogo', () => {
    expect(pieces.length).toBeGreaterThan(0);
  });

  it.each(pieces)('$out sai do mapa de $file', ({ out, escala, cfg }) => {
    // Arrange
    const disk = PNG.sync.read(readFileSync(out));

    // Act
    const drawn = pintar(cfg, escala);

    // Assert
    expect([disk.width, disk.height]).toEqual([drawn.width, drawn.height]);
    expect(Buffer.compare(disk.data, drawn.data)).toBe(0);
  });
});
