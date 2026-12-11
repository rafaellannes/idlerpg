// Logotipo da abertura (src/assets/abertura/logo.png), sem IA: as letras "athbrand" vêm do desenho da fonte do jogo
// (Jacquard 12, OFL), amostrado célula a célula e guardado em art/prompts/logo-oathbrand.json; o "O" é a marca em brasa
// do peito da heroína (anel com uma gota embaixo). Sombreado em faixas (osso no alto, bronze embaixo), contorno escuro
// (vermelho escuro em volta do anel). Sai em PNG com paleta.
//
//   node scripts/art/logo.mjs [--in art/prompts/logo-oathbrand.json] [--out src/assets/abertura/logo.png]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { indexedPng, palette } from './png8.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const cfg = JSON.parse(readFileSync(arg('in', 'art/prompts/logo-oathbrand.json'), 'utf8'));
const out = arg('out', 'src/assets/abertura/logo.png');
const k = cfg.escala;
const ring = cfg.anel;
const rows = cfg.letras;
const lw = rows[0].length * k;
const lh = rows.length * k;
const M = 3; // margem para contorno e brilho
const ox = M;
const lx = ox + ring.largura + ring.espaco; // início das letras
const W = lx + lw + M;
const H = Math.max(lh, ring.altura + ring.gota.length) + 2 * M;
const top = M;

// 0 vazio, 1 letra, 2 anel (corpo), 3 gota
const kind = new Uint8Array(W * H);
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : kind[y * W + x]);
rows.forEach((r, gy) => [...r].forEach((ch, gx) => {
  if (ch !== '#') return;
  for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) kind[(top + gy * k + yy) * W + lx + gx * k + xx] = 1;
}));
// Anel: elipse com furo, da altura das letras altas (até a linha de base).
const baseY = top + (cfg.linhaDeBase + 1) * k; // primeira linha abaixo da base
const rx = ring.largura / 2;
const ry = ring.altura / 2;
const cx = ox + rx;
const cy = baseY - ry;
const inside = (x, y, a, b) => ((x + 0.5 - cx) / a) ** 2 + ((y + 0.5 - cy) / b) ** 2 <= 1;
const hole = (x, y) => inside(x, y, rx - ring.espessura, ry - ring.espessura);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(x, y, rx, ry) && !hole(x, y)) kind[y * W + x] = 2;
ring.gota.forEach((w, i) => {
  const y = baseY + i;
  for (let x = Math.round(cx - w / 2); x < Math.round(cx + w / 2); x++) if (y < H) kind[y * W + x] = 3;
});

const C = cfg.cores;
const px = new Uint8Array(W * H * 4);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const put = (x, y, h) => { const [r, g, b] = hex(h); const i = (y * W + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; };
const filled = (x, y) => at(x, y) !== 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const t = at(x, y);
  if (t === 1) {
    const band = Math.min(C.letras.length - 1, Math.floor(((y - top) / lh) * C.letras.length));
    let c = C.letras[band];
    if (!filled(x, y - 1)) c = C.letraTopo;
    else if (!filled(x, y + 1)) c = C.letraBase;
    put(x, y, c);
  } else if (t === 2 || t === 3) {
    const nearHole = t === 2 && (hole(x - 1, y) || hole(x + 1, y) || hole(x, y - 1) || hole(x, y + 1));
    const outer = !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1);
    let c = C.anel.corpo;
    if (nearHole) c = y < cy && x < cx + 2 ? C.anel.quente : C.anel.dentro;
    else if (outer) c = C.anel.borda;
    else if (t === 3 && Math.abs(x + 0.5 - cx) < 1) c = C.anel.dentro;
    put(x, y, c);
  }
}
// Contorno: todo vazio vizinho (8 direções) de algo desenhado; em volta do anel, vermelho escuro (a brasa esquenta a
// borda em vez de um traço preto).
const shape = Uint8Array.from(kind);
const near = (x, y, pred) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && pred(x + dx, y + dy)) return true; return false; };
const isShape = (x, y) => x >= 0 && y >= 0 && x < W && y < H && shape[y * W + x] !== 0;
const isRing = (x, y) => x >= 0 && y >= 0 && x < W && y < H && shape[y * W + x] >= 2;
const outline = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!shape[y * W + x] && near(x, y, isShape)) {
  outline[y * W + x] = 1;
  put(x, y, near(x, y, isRing) ? C.contornoAnel : C.contorno);
}
const pal = palette([{ px }]);
const idx = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) if (px[i * 4 + 3]) idx[i] = pal.index.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, indexedPng(W, H, idx, pal.colors));
console.log(`${out}: ${W}×${H}, ${pal.colors.length} cores`);
