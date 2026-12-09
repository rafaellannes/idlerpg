import { Texture } from 'pixi.js';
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
