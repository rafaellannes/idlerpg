// Efeitos visuais (somam luz na arena) a partir das imagens geradas no FLUX local: recorta pela luz (pixels acima de
// um limiar), deixa uma margem, reduz para pixel art com paleta curta e, no fim, passa a luz para a transparência
// (lightAlpha.mjs): o preto vira transparente com a cor compensada, igual no modo "add" e sem caixa preta nas camadas
// normais (projéteis, aviso no chão).
//
//   node scripts/art/fx.mjs --in art/raw/lote15-efeitos/vfx_slash_b.png --out src/assets/fx/slash.png --height 160 [--colors 20 --lim 24 --gray 1]
// --gray 1: passa para tons de cinza (efeito tingido pelo jogo, ex.: estrela de impacto na cor do elemento).
// --smooth 1: redução por média, sem limitar a paleta (luz com degradê, ex.: coluna do drop; a paleta curta a
//   transformava num retângulo duro).
// Para projétil comprido (lâmina das Lâminas Espectrais), antes de recortar:
// --level 1: gira até o efeito ficar na horizontal (reta pelos pontos mais claros de cada coluna), ponta à direita;
// --band N: guarda só a faixa das linhas mais claras, com N pixels de folga (tira fumaça solta acima e abaixo);
// --squash K: encurta na horizontal (K < 1) com média: lâmina longa e fina vira uma barra de 2 px no tamanho do jogo.
// --tip N: depois de reduzir, afina as últimas N colunas até uma ponta na linha mais forte (encurtar deixa a ponta
//   rombuda, como uma cunha).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { PNG } from 'pngjs';
import { lightToAlpha } from './lightAlpha.mjs';

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!a.in || !a.out) throw new Error('uso: --in <png> --out <png> --height N');
const LIM = Number(a.lim ?? 24);
const src = prepare(PNG.sync.read(readFileSync(a.in)));
const { width: W, height: H, data } = src;

/** --level, --band e --squash (ver o topo). Devolve a imagem pronta para o recorte pela luz. */
function prepare(img) {
  const lum = (im, x, y) => { const i = (y * im.width + x) * 4; return im.data[i] + im.data[i + 1] + im.data[i + 2]; };
  let out = img;
  if (a.level === '1') {
    let sx = 0; let sy = 0; let sxx = 0; let sxy = 0; let n = 0;
    for (let x = 0; x < out.width; x++) {
      let by = 0; let bv = 0;
      for (let y = 0; y < out.height; y++) { const v = lum(out, x, y); if (v > bv) { bv = v; by = y; } }
      if (bv > 600) { sx += x; sy += by; sxx += x * x; sxy += x * by; n++; }
    }
    const th = Math.atan((n * sxy - sx * sy) / (n * sxx - sx * sx));
    const r = new PNG({ width: out.width, height: out.height });
    const cx = out.width / 2; const cy = out.height / 2; const c = Math.cos(th); const s = Math.sin(th);
    for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
      const ox = cx + (x - cx) * c - (y - cy) * s; const oy = cy + (x - cx) * s + (y - cy) * c;
      const x0 = Math.floor(ox); const y0 = Math.floor(oy); const fx = ox - x0; const fy = oy - y0; const o = (y * r.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        let v = 0;
        for (const [xx, yy, w] of [[x0, y0, (1 - fx) * (1 - fy)], [x0 + 1, y0, fx * (1 - fy)], [x0, y0 + 1, (1 - fx) * fy], [x0 + 1, y0 + 1, fx * fy]]) {
          if (xx >= 0 && yy >= 0 && xx < out.width && yy < out.height) v += out.data[(yy * out.width + xx) * 4 + ch] * w;
        }
        r.data[o + ch] = Math.round(v);
      }
      r.data[o + 3] = 255;
    }
    console.log(`nivelado: ${(th * 180 / Math.PI).toFixed(1)}°`);
    out = r;
  }
  if (a.band) {
    const pad = Number(a.band);
    const rows = [];
    for (let y = 0; y < out.height; y++) { let c = 0; for (let x = 0; x < out.width; x++) if (lum(out, x, y) > 450) c++; if (c > 40) rows.push(y); }
    if (rows.length) {
      const y0 = rows[0] - pad; const y1 = rows.at(-1) + pad;
      for (let y = 0; y < out.height; y++) if (y < y0 || y > y1) for (let x = 0; x < out.width; x++) { const i = (y * out.width + x) * 4; out.data[i] = 0; out.data[i + 1] = 0; out.data[i + 2] = 0; }
    }
  }
  if (a.squash) {
    const k = Number(a.squash);
    const r = new PNG({ width: Math.max(1, Math.round(out.width * k)), height: out.height });
    for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
      const acc = [0, 0, 0]; let n = 0;
      for (let xx = Math.floor(x / k); xx < Math.min(out.width, Math.ceil((x + 1) / k)); xx++) { const i = (y * out.width + xx) * 4; for (let ch = 0; ch < 3; ch++) acc[ch] += out.data[i + ch]; n++; }
      const o = (y * r.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) r.data[o + ch] = Math.round(acc[ch] / Math.max(1, n));
      r.data[o + 3] = 255;
    }
    out = r;
  }
  return out;
}
let x0 = W; let y0 = H; let x1 = -1; let y1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4;
  if (Math.max(data[i], data[i + 1], data[i + 2]) > LIM) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
}
if (x1 < 0) throw new Error('imagem sem luz acima do limiar');
const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
const crop = new PNG({ width: x1 - x0 + 1, height: y1 - y0 + 1 });
PNG.bitblt(src, crop, x0, y0, crop.width, crop.height, 0, 0);
if (a.gray === '1') {
  for (let i = 0; i < crop.data.length; i += 4) {
    const l = Math.round(0.3 * crop.data[i] + 0.59 * crop.data[i + 1] + 0.11 * crop.data[i + 2]);
    // Clareia: o branco do tingimento precisa do pico em 255.
    const v = Math.min(255, Math.round(l * 1.25));
    crop.data[i] = v; crop.data[i + 1] = v; crop.data[i + 2] = v;
  }
}
const tmpDir = 'art/raw/fx-px';
mkdirSync(tmpDir, { recursive: true });
const tmp = join(tmpDir, `recorte-${basename(a.out)}`);
writeFileSync(tmp, PNG.sync.write(crop));
mkdirSync(dirname(a.out), { recursive: true });
if (a.smooth === '1') {
  const h = Number(a.height ?? 128);
  const w = Math.max(1, Math.round((crop.width * h) / crop.height));
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx0 = Math.floor((x * crop.width) / w); const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * crop.width) / w));
    const sy0 = Math.floor((y * crop.height) / h); const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * crop.height) / h));
    const acc = [0, 0, 0]; let n = 0;
    for (let yy = sy0; yy < sy1; yy++) for (let xx = sx0; xx < sx1; xx++) {
      const i = (yy * crop.width + xx) * 4;
      acc[0] += crop.data[i]; acc[1] += crop.data[i + 1]; acc[2] += crop.data[i + 2]; n++;
    }
    const o = (y * w + x) * 4;
    out.data[o] = Math.round(acc[0] / n); out.data[o + 1] = Math.round(acc[1] / n); out.data[o + 2] = Math.round(acc[2] / n); out.data[o + 3] = 255;
  }
  lightToAlpha(out.data);
  writeFileSync(a.out, PNG.sync.write(out));
  console.log(`${a.out}: ${w}×${h} (recorte ${crop.width}×${crop.height}, suave)`);
  process.exit(0);
}
execFileSync(process.execPath, ['scripts/art/pixelate.mjs', '--in', tmp, '--out', a.out, '--height', String(a.height ?? 128),
  '--colors', String(a.colors ?? 20), '--bg', 'keep', '--outline', '0', '--shadow', '0'], { stdio: 'pipe' });
const out = PNG.sync.read(readFileSync(a.out));
lightToAlpha(out.data);
if (a.tip) {
  // Ponta: acha a última coluna cheia; N colunas antes dela, o meio da faixa cheia é o eixo; dali até a borda a meia
  // altura permitida cai até zero (triângulo), e o que passa dela some.
  const N = Number(a.tip);
  const alpha = (x, y) => out.data[(y * out.width + x) * 4 + 3];
  let last = out.width - 1;
  while (last > 0 && ![...Array(out.height).keys()].some((y) => alpha(last, y) > 128)) last--;
  const x0 = Math.max(0, last - N);
  const solid = [...Array(out.height).keys()].filter((y) => alpha(x0, y) > 128);
  const axis = solid.length ? (solid[0] + solid.at(-1)) / 2 : out.height / 2;
  const half = solid.length / 2;
  for (let x = x0; x < out.width; x++) {
    const h = x > last ? -1 : half * (1 - (x - x0) / Math.max(1, last - x0 + 1));
    for (let y = 0; y < out.height; y++) if (Math.abs(y - axis) > h + 0.5) out.data[(y * out.width + x) * 4 + 3] = 0;
  }
}
writeFileSync(a.out, PNG.sync.write(out));
console.log(`${a.out}: ${out.width}×${out.height} (recorte ${crop.width}×${crop.height})`);
