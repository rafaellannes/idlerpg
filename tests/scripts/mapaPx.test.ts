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
  .flatMap(({ file, cfg }) => [
    ...(cfg.saidas ?? [{ arquivo: cfg.saida ?? '', escala: 1 }]).map((s) => ({ arquivo: s.arquivo, escala: s.escala, cores: cfg.cores! })),
    ...(cfg.variantes ?? []).map((v) => ({ arquivo: v.arquivo, escala: v.escala ?? 1, cores: { ...cfg.cores, ...v.cores } })),
  ]
    .filter((s) => s.arquivo.startsWith('src/assets/') || s.arquivo.startsWith('public/'))
    .map((s) => ({ file, out: s.arquivo, escala: s.escala, cfg: { ...cfg, cores: s.cores } as MapaPx })));

/** Peças em nove-fatias (com "fatia"): o CSS estica as bordas e o miolo, então cada uma tem de ser igual ao longo do esticão. */
const slices = readdirSync(PROMPTS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, cfg: JSON.parse(readFileSync(join(PROMPTS, f), 'utf8')) as Partial<MapaPx> }))
  .filter(({ cfg }) => Array.isArray(cfg.mapa) && cfg.fatia)
  .map(({ file, cfg }) => ({ file, mapa: cfg.mapa!, fatia: cfg.fatia! }));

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

describe('variantes de uma peça à mão', () => {
  it('a variante troca só as cores que diz; o resto do desenho fica igual', () => {
    // Arrange
    const cfg: MapaPx = { mapa: ['ab', 'ba'], cores: { a: '#ff0000', b: '#0000ff' } };

    // Act
    const base = pintar(cfg);
    const aceso = pintar({ ...cfg, cores: { ...cfg.cores, a: '#00ff00' } });

    // Assert
    const px = (p: PNG, i: number) => [...p.data.subarray(i * 4, i * 4 + 4)];
    expect([0, 3].map((i) => px(aceso, i))).toEqual([[0, 255, 0, 255], [0, 255, 0, 255]]);
    expect([1, 2].map((i) => px(aceso, i))).toEqual([1, 2].map((i) => px(base, i)));
  });
});

describe('nove-fatias à mão (botão e aviso do lote C)', () => {
  it('há peças em nove-fatias', () => {
    expect(slices.length).toBeGreaterThanOrEqual(2);
  });

  it.each(slices)('$file: as bordas não mudam ao longo do esticão e o miolo é de uma cor só', ({ mapa, fatia }) => {
    // Arrange
    const [top, right, bottom, left] = fatia;
    const h = mapa.length, w = mapa[0]!.length;
    const at = (x: number, y: number) => mapa[y]![x]!;
    const xs = Array.from({ length: w - left - right }, (_, i) => left + i);
    const ys = Array.from({ length: h - top - bottom }, (_, i) => top + i);
    const bad: string[] = [];

    // Act
    for (const y of [...Array(h).keys()].filter((y) => y < top || y >= h - bottom)) {
      if (new Set(xs.map((x) => at(x, y))).size > 1) bad.push(`linha ${y} da borda de cima ou de baixo`);
    }
    for (const x of [...Array(w).keys()].filter((x) => x < left || x >= w - right)) {
      if (new Set(ys.map((y) => at(x, y))).size > 1) bad.push(`coluna ${x} da borda dos lados`);
    }
    const center = new Set(ys.flatMap((y) => xs.map((x) => at(x, y))));

    // Assert
    expect(bad).toEqual([]);
    expect(center.size).toBe(1);
    expect(xs.length).toBeGreaterThan(0);
    expect(ys.length).toBeGreaterThan(0);
  });
});
