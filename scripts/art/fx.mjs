// Efeitos visuais (somam luz na arena) a partir das imagens geradas no FLUX local: recorta pela luz (pixels acima de
// um limiar), deixa uma margem, reduz para pixel art com paleta curta e, no fim, passa a luz para a transparência
// (lightAlpha.mjs): o preto vira transparente com a cor compensada, igual no modo "add" e sem caixa preta nas camadas
// normais (projéteis, aviso no chão).
//
//   node scripts/art/fx.mjs --in art/raw/lote15-efeitos/vfx_slash_b.png --out src/assets/fx/slash.png --height 160 [--colors 20 --lim 24 --gray 1]
// --gray 1: passa para tons de cinza (efeito tingido pelo jogo, ex.: estrela de impacto na cor do elemento).
// --smooth 1: redução por média, sem limitar a paleta (luz com degradê, ex.: coluna do drop; a paleta curta a
//   transformava num retângulo duro).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { PNG } from 'pngjs';
import { lightToAlpha } from './lightAlpha.mjs';

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!a.in || !a.out) throw new Error('uso: --in <png> --out <png> --height N');
const LIM = Number(a.lim ?? 24);
const src = PNG.sync.read(readFileSync(a.in));
const { width: W, height: H, data } = src;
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
writeFileSync(a.out, PNG.sync.write(out));
console.log(`${a.out}: ${out.width}×${out.height} (recorte ${crop.width}×${crop.height})`);
