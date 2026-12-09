/**
 * Pixel art gerada por código: templates ASCII → canvas, com contorno "sel-out" automático
 * (o contorno usa o tom mais escuro da rampa do pixel vizinho, nunca preto puro).
 * Rampas de 4–5 tons, sombra puxando para roxo/azul e luz para amarelo, como pede a direção de arte.
 */

/** Rampas de cor (escuro → claro). Cada caractere do template aponta para um tom de uma rampa. */
export const RAMPS: Record<string, string[]> = {
  hood: ['#141026', '#231d40', '#342c5e', '#4a4182'],
  scarf: ['#0f4a56', '#1d8a9a', '#38c7d6', '#9ff3ff'],
  face: ['#0a0812', '#b8fbff'],
  leather: ['#2b1d18', '#4a3328', '#6e4c38', '#916a4e'],
  metal: ['#2a2a36', '#4a4a5e', '#76768e', '#b0b0c8'],
  bone: ['#4e4638', '#8a7f68', '#c4b896', '#ece2c4'],
  imp: ['#4a0e12', '#8c1c1c', '#c8382a', '#f06a3a'],
  fire: ['#6a1a10', '#b8361a', '#f07a24', '#ffc04a', '#fff2b0'],
  ice: ['#1a2f56', '#2d5aa0', '#5a9ae0', '#a8dcff', '#eafaff'],
  violet: ['#2a0e3e', '#561c78', '#8a34b8', '#c07af0', '#f0d0ff'],
  stone: ['#24222e', '#3e3b4c', '#5e5a70', '#8a869c'],
  bolt: ['#6a5a10', '#c8b030', '#ffe866', '#fffbd0'],
  plate: ['#17151c', '#2b2834', '#45404f', '#6a6378'],
  glow: ['#7a0a0a', '#ff3a2a'],
  gold: ['#5a3a08', '#a8741a', '#e8b84a', '#fff0a8'],
  skin: ['#5a2e22', '#a35a3a', '#e0966a', '#f6c9a0'],
};

/** Caractere → [rampa, índice]. */
const CHARS: Record<string, [string, number]> = {
  a: ['hood', 0], b: ['hood', 1], c: ['hood', 2], d: ['hood', 3],
  e: ['scarf', 0], f: ['scarf', 1], g: ['scarf', 2], h: ['scarf', 3],
  i: ['face', 0], j: ['face', 1],
  k: ['leather', 0], l: ['leather', 1], m: ['leather', 2], n: ['leather', 3],
  o: ['metal', 0], p: ['metal', 1], q: ['metal', 2], r: ['metal', 3],
  s: ['bone', 0], t: ['bone', 1], u: ['bone', 2], v: ['bone', 3],
  w: ['imp', 0], x: ['imp', 1], y: ['imp', 2], z: ['imp', 3],
  A: ['fire', 0], B: ['fire', 1], C: ['fire', 2], D: ['fire', 3], E: ['fire', 4],
  F: ['ice', 0], G: ['ice', 1], H: ['ice', 2], I: ['ice', 3], J: ['ice', 4],
  K: ['violet', 0], L: ['violet', 1], M: ['violet', 2], N: ['violet', 3], O: ['violet', 4],
  P: ['stone', 0], Q: ['stone', 1], R: ['stone', 2], S: ['stone', 3],
  T: ['bolt', 0], U: ['bolt', 1], V: ['bolt', 2], W: ['bolt', 3],
  X: ['plate', 0], Y: ['plate', 1], Z: ['plate', 2], '0': ['plate', 3],
  '1': ['glow', 1], '2': ['gold', 0], '3': ['gold', 1], '4': ['gold', 2], '5': ['gold', 3],
  '6': ['skin', 0], '7': ['skin', 1], '8': ['skin', 2], '9': ['skin', 3],
};

export type Template = readonly string[];

export function templateSize(t: Template): { w: number; h: number } {
  return { w: Math.max(...t.map((r) => r.length)), h: t.length };
}

/** Troca caracteres do template (recolor por paleta: elites, chefes, variações). */
export function recolor(t: Template, map: Record<string, string>): string[] {
  return t.map((row) => row.split('').map((ch) => map[ch] ?? ch).join(''));
}

/** Rampa inteira trocada por outra (ex.: imp → fire). */
export function rampSwap(t: Template, from: string, to: string): string[] {
  const map: Record<string, string> = {};
  const fromChars = Object.entries(CHARS).filter(([, v]) => v[0] === from).toSorted((a, b) => a[1][1] - b[1][1]);
  const toChars = Object.entries(CHARS).filter(([, v]) => v[0] === to).toSorted((a, b) => a[1][1] - b[1][1]);
  fromChars.forEach(([ch], i) => {
    const target = toChars[Math.min(i, toChars.length - 1)];
    if (target) map[ch] = target[0];
  });
  return recolor(t, map);
}

function colorOf(ch: string): string | null {
  const m = CHARS[ch];
  if (!m) return null;
  return RAMPS[m[0]]?.[m[1]] ?? null;
}

function outlineOf(ch: string): string {
  const m = CHARS[ch];
  const ramp = m ? RAMPS[m[0]] : undefined;
  const base = ramp?.[0] ?? '#0a0812';
  return darken(base, 0.35);
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Escurece puxando para roxo (sombra com mudança de matiz). */
export function darken(hex: string, k: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * (1 - k) + 18 * k, g * (1 - k) + 8 * k, b * (1 - k) + 36 * k);
}

/** Clareia puxando para amarelo. */
export function lighten(hex: string, k: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * k, g + (240 - g) * k, b + (200 - b) * k);
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d');
  if (!x) throw new Error('canvas 2d indisponível');
  x.imageSmoothingEnabled = false;
  return x;
}

export interface PaintOpts { outline?: boolean; scale?: number; silhouette?: string }

/** Pinta o template num canvas (com 1 px de borda para o contorno). */
export function paint(t: Template, opts: PaintOpts = {}): HTMLCanvasElement {
  const { w, h } = templateSize(t);
  const s = opts.scale ?? 1;
  const pad = 1;
  const c = makeCanvas((w + pad * 2) * s, (h + pad * 2) * s);
  const x = ctx2d(c);
  const at = (cx: number, cy: number): string => t[cy]?.[cx] ?? '.';
  const fill = (px: number, py: number, color: string) => {
    x.fillStyle = color;
    x.fillRect((px + pad) * s, (py + pad) * s, s, s);
  };
  if (opts.outline !== false) {
    for (let py = -1; py <= h; py++) {
      for (let px = -1; px <= w; px++) {
        if (colorOf(at(px, py))) continue;
        const nb = [at(px - 1, py), at(px + 1, py), at(px, py - 1), at(px, py + 1)].find((n) => colorOf(n));
        if (nb) fill(px, py, opts.silhouette ?? outlineOf(nb));
      }
    }
  }
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const col = colorOf(at(px, py));
      if (col) fill(px, py, opts.silhouette ?? col);
    }
  }
  return c;
}

/** Espelha um canvas na horizontal. */
export function flipX(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = makeCanvas(src.width, src.height);
  const x = ctx2d(c);
  x.translate(src.width, 0);
  x.scale(-1, 1);
  x.drawImage(src, 0, 0);
  return c;
}

/** Bayer 4x4 para dithering ordenado. */
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
