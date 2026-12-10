// Emblemas de atributo (Força, Destreza, Inteligência, Vitalidade) a partir dos candidatos do PixelLab escolhidos em
// art/prompts/emblemas-atributos.json:
//   - acento no matiz do atributo (pixels saturados mudam de matiz e puxam a saturação para a da cor pedida; a
//     claridade fica, então o sombreado do desenho continua; `claridade` no emblema multiplica a dos tons saturados);
//   - contorno de 1 px na cor osso por fora, como os glifos de src/assets/glyphs;
//   - centrado num quadro de 28×28 (a tela mostra todos a 56 px de altura: com o quadro igual, a escala é 2 exato
//     para os quatro, sem borrar) e PNG com paleta.
//
//   node scripts/art/emblemas.mjs [--out src/assets/attrs]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, palette } from './png8.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('out', 'src/assets/attrs');
const cfg = JSON.parse(readFileSync('art/prompts/emblemas-atributos.json', 'utf8'));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
mkdirSync(OUT, { recursive: true });

function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function toRgb(h, s, l) {
  if (s === 0) return [l, l, l].map((v) => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
}

const rim = hex(cfg.contorno);
for (const [id, e] of Object.entries(cfg.emblemas)) {
  const src = PNG.sync.read(readFileSync(cfg.pixellab.candidatos.replace('<i>', String(e.candidato))));
  const W = src.width; const H = src.height;
  const [th, ts] = toHsl(...hex(e.cor));
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src.data[(y * W + x) * 4 + 3] >= 128;
  // Recorte com 1 px de folga para o contorno.
  let x0 = W; let y0 = H; let x1 = -1; let y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const ow = x1 - x0 + 3; const oh = y1 - y0 + 3;
  const px = new Uint8Array(ow * oh * 4);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const sx = x + x0 - 1; const sy = y + y0 - 1; const o = (y * ow + x) * 4;
    if (on(sx, sy)) {
      const i = (sy * W + sx) * 4;
      let [r, g, b] = [src.data[i], src.data[i + 1], src.data[i + 2]];
      const [, s, l] = toHsl(r, g, b);
      if (s > 0.25 && l > 0.08) [r, g, b] = toRgb(th, Math.min(1, s * 0.5 + ts * 0.5), Math.min(0.85, l * (e.claridade ?? 1)));
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
    } else if (on(sx - 1, sy) || on(sx + 1, sy) || on(sx, sy - 1) || on(sx, sy + 1)) {
      px[o] = rim[0]; px[o + 1] = rim[1]; px[o + 2] = rim[2]; px[o + 3] = 255;
    }
  }
  if (ow > 28 || oh > 28) throw new Error(`${id}: ${ow}×${oh} passa de 28 px`);
  const S = 28;
  const dx = Math.floor((S - ow) / 2); const dy = Math.floor((S - oh) / 2);
  const sq = new Uint8Array(S * S * 4);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) for (let c = 0; c < 4; c++) sq[((y + dy) * S + x + dx) * 4 + c] = px[(y * ow + x) * 4 + c];
  const pal = palette([{ px: sq }]);
  const idx = Buffer.alloc(S * S);
  for (let i = 0; i < S * S; i++) if (sq[i * 4 + 3]) idx[i] = pal.index.get((sq[i * 4] << 16) | (sq[i * 4 + 1] << 8) | sq[i * 4 + 2]);
  writeFileSync(join(OUT, `${id}.png`), indexedPng(S, S, idx, pal.colors));
  console.log(`${join(OUT, `${id}.png`)}: ${S}×${S} (desenho ${ow}×${oh}), ${pal.colors.length} cores (candidato ${e.candidato})`);
}
