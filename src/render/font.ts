import { Texture, Rectangle } from 'pixi.js';
import { ctx2d, darken, makeCanvas } from './pixel';

/** Fonte pixel 3x5 (números de dano, rótulos curtos) com contorno no tom escuro da própria cor. */
const GLYPHS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '!': ['010', '010', '010', '000', '010'],
  x: ['000', '101', '010', '101', '000'],
  k: ['100', '101', '110', '101', '101'],
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  L: ['100', '100', '100', '100', '111'],
  N: ['101', '111', '111', '111', '101'],
  O: ['010', '101', '101', '101', '010'],
  Q: ['010', '101', '101', '011', '001'],
  S: ['011', '100', '010', '001', '110'],
  V: ['101', '101', '101', '101', '010'],
};

const cache = new Map<string, Texture>();

export function glyph(ch: string, color: string): Texture {
  const key = `${ch}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = GLYPHS[ch] ?? GLYPHS['-']!;
  const c = makeCanvas(5, 7);
  const x = ctx2d(c);
  const on = (gx: number, gy: number) => rows[gy]?.[gx] === '1';
  x.fillStyle = darken(color, 0.75);
  for (let gy = -1; gy <= 5; gy++) {
    for (let gx = -1; gx <= 3; gx++) {
      if (on(gx, gy)) continue;
      if (on(gx - 1, gy) || on(gx + 1, gy) || on(gx, gy - 1) || on(gx, gy + 1)) x.fillRect(gx + 1, gy + 1, 1, 1);
    }
  }
  x.fillStyle = color;
  for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (on(gx, gy)) x.fillRect(gx + 1, gy + 1, 1, 1);
  const t = Texture.from(c);
  cache.set(key, t);
  return t;
}

/** Abrevia números grandes para caber na arena (12.3k). */
export function shortNumber(v: number): string {
  if (v >= 10000) return `${Math.round(v / 1000)}k`;
  return String(Math.max(0, Math.round(v)));
}

export const GLYPH_ADVANCE = 4;

/**
 * Fonte 5×7 dos números de dano (render/numbers.ts): mais legível que a 3×5 e com contorno escuro fixo (o contorno no
 * tom da própria cor deixava os números acinzentados). Desenhada em pixel lógico; a arena escala por glyphScale.
 */
const GLYPHS7: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  'k': ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  'x': ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
};
export const GLYPH7_ADVANCE = 6;
export const GLYPH7_HEIGHT = 9;
const cache7 = new Map<string, Map<string, Texture>>();
/** Célula de uma letra na folha: 7×10 mais 1 px de folga, para a vizinha não vazar na borda. */
const CELL7 = 8;

/**
 * Letra da fonte 5×7 numa cor. A folha da cor é desenhada de uma vez, com todas as letras numa textura só: uma textura
 * por letra, criada no meio da luta, pesava nos quadros lentos do pico e quebrava o lote a cada número.
 */
export function glyph7(ch: string, color: string): Texture {
  let sheet = cache7.get(color);
  if (!sheet) { sheet = sheet7(color); cache7.set(color, sheet); }
  return sheet.get(ch) ?? sheet.get('-')!;
}

function sheet7(color: string): Map<string, Texture> {
  const chars = Object.keys(GLYPHS7);
  const c = makeCanvas(chars.length * CELL7, 10);
  const x = ctx2d(c);
  chars.forEach((ch, i) => drawGlyph7(x, i * CELL7, GLYPHS7[ch]!, color));
  const source = Texture.from(c).source;
  source.scaleMode = 'nearest';
  return new Map(chars.map((ch, i) => [ch, new Texture({ source, frame: new Rectangle(i * CELL7, 0, 7, 10) })]));
}

/** Uma letra (contorno, sombra e brilho) com o canto em `left`. */
function drawGlyph7(x: CanvasRenderingContext2D, left: number, rows: string[], color: string): void {
  const on = (gx: number, gy: number) => rows[gy]?.[gx] === '1';
  const ring = (gx: number, gy: number) => !on(gx, gy) &&
    (on(gx - 1, gy) || on(gx + 1, gy) || on(gx, gy - 1) || on(gx, gy + 1) || on(gx - 1, gy - 1) || on(gx + 1, gy + 1) || on(gx - 1, gy + 1) || on(gx + 1, gy - 1));
  // Sombra de 1 pixel embaixo do contorno: o número "flutua" sobre o chão claro (gelo) e escuro (pedra).
  x.fillStyle = 'rgba(0, 0, 0, 0.6)';
  for (let gy = -1; gy <= 7; gy++) {
    for (let gx = -1; gx <= 5; gx++) {
      const here = on(gx, gy) || ring(gx, gy);
      const below = on(gx, gy + 1) || ring(gx, gy + 1);
      if (here && !below) x.fillRect(left + gx + 1, gy + 2, 1, 1);
    }
  }
  x.fillStyle = '#140a08';
  for (let gy = -1; gy <= 7; gy++) {
    for (let gx = -1; gx <= 5; gx++) if (ring(gx, gy)) x.fillRect(left + gx + 1, gy + 1, 1, 1);
  }
  x.fillStyle = color;
  for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) if (on(gx, gy)) x.fillRect(left + gx + 1, gy + 1, 1, 1);
  // Brilho de pixel no topo de cada traço (leitura de "metal" sem gradiente).
  x.fillStyle = '#ffffff55';
  for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 7; gy++) if (on(gx, gy) && !on(gx, gy - 1)) x.fillRect(left + gx + 1, gy + 1, 1, 1);
}
