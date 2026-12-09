// Põe qualquer imagem na mesma paleta fixa e na mesma grade de pixel (tira o "liso de IA").
// Uso: node scripts/art/unify.mjs --in x.png --out y.png [--palette art/palette/era-da-cinza.hex --down 1 --dither 0.3 --clean 1 --teal 0.6]
//  --down N   reduz N× (grade de pixel) e devolve ampliado N× (pixel grosso); 1 = mantém a resolução
//  --dither   força do pontilhado ordenado (0 = chapado)
//  --teal     quanto tirar do azul-petróleo antes de mapear (0 = nada, 1 = tudo vira cinza)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!a.in || !a.out) throw new Error('use --in entrada.png --out saida.png');
const DOWN = Number(a.down ?? 1), DITHER = Number(a.dither ?? 0.3), CLEAN = a.clean !== '0', TEAL = Number(a.teal ?? 0.6);
const pal = readFileSync(a.palette ?? 'art/palette/era-da-cinza.hex', 'utf8').split(/\s+/).filter(Boolean).map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function lab([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const palLab = pal.map(lab);
const nearest = (c) => { const L = lab(c); let bi = 0, bd = Infinity; for (let i = 0; i < palLab.length; i++) { const p = palLab[i], d = (L[0] - p[0]) ** 2 + (L[1] - p[1]) ** 2 + (L[2] - p[2]) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

const src = PNG.sync.read(readFileSync(a.in));
const W = Math.floor(src.width / DOWN), H = Math.floor(src.height / DOWN);
const idx = new Int16Array(W * H).fill(-1);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let r = 0, g = 0, b = 0, al = 0, n = 0;
  for (let yy = 0; yy < DOWN; yy++) for (let xx = 0; xx < DOWN; xx++) { const i = ((y * DOWN + yy) * src.width + x * DOWN + xx) * 4; r += src.data[i]; g += src.data[i + 1]; b += src.data[i + 2]; al += src.data[i + 3]; n++; }
  if (al / n < 128) continue;
  let c = [r / n, g / n, b / n];
  // tira o azul-petróleo: puxa canais onde azul e verde dominam o vermelho para um cinza levemente violeta
  const tealness = Math.max(0, Math.min(1, ((c[1] + c[2]) / 2 - c[0]) / 40)) * TEAL;
  const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  c = [c[0] + (l * 1.02 - c[0]) * tealness, c[1] + (l * 0.96 - c[1]) * tealness, c[2] + (l * 1.08 - c[2]) * tealness];
  const t = BAYER[((y & 3) << 2) + (x & 3)] * DITHER * 28;
  idx[y * W + x] = nearest(c.map((v) => v + t));
}
if (CLEAN) { // pixel solto: cercado por uma mesma cor em 3 ou 4 lados vira essa cor
  const copy = idx.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = y * W + x, v = copy[k]; if (v < 0) continue;
    const nb = [copy[k - 1], copy[k + 1], copy[k - W], copy[k + W]];
    if (nb.includes(v)) continue;
    const count = new Map(); for (const q of nb) if (q >= 0) count.set(q, (count.get(q) ?? 0) + 1);
    for (const [q, cn] of count) if (cn >= 3) idx[k] = q;
  }
}
const out = new PNG({ width: W * DOWN, height: H * DOWN });
for (let y = 0; y < H * DOWN; y++) for (let x = 0; x < W * DOWN; x++) {
  const v = idx[Math.floor(y / DOWN) * W + Math.floor(x / DOWN)], o = (y * W * DOWN + x) * 4;
  if (v < 0) continue; const c = pal[v]; out.data[o] = c[0]; out.data[o + 1] = c[1]; out.data[o + 2] = c[2]; out.data[o + 3] = 255;
}
mkdirSync(dirname(a.out), { recursive: true });
writeFileSync(a.out, PNG.sync.write(out));
console.log(`${a.out}: ${W}x${H} na grade, ${pal.length} cores`);
