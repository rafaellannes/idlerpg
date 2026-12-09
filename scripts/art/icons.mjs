// Ícones de item e de habilidade a partir das imagens geradas (lote de ícones do FLUX):
//   item  → tira o fundo e reduz a pixel art (pixelate.mjs), sem sobras soltas, cabendo em MAX×MAX px;
//           o que vier deitado (espada na horizontal) é girado para a diagonal antes, como nos jogos de referência.
//   skill → quadro inteiro reduzido para 48×48, igual aos ícones de habilidade que já existem.
// Saída com o id do dado: src/assets/items/<base>.png e src/assets/skills/<id>.png (o Vite junta por pasta).
//
//   node scripts/art/icons.mjs --src art/raw/lote9-icones [--ids short_sword,buckler] [--max 44] [--skip war_mace]
//   Ícones de menu: --dest src/assets/menu --rename menu_inventory_a:inventory,... --rotate 0 (sem girar, nome do id da aba).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { PNG } from 'pngjs';

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const SRC = a.src ?? 'art/raw/lote9-icones';
const MAX = Number(a.max ?? 44);
const TMP = 'art/raw/icones-px';
const DEST = a.dest ?? 'src/assets/items';
const ROTATE = a.rotate !== '0';
const RENAME = Object.fromEntries((a.rename ?? '').split(',').filter(Boolean).map((p) => p.split(':')));
const skip = new Set((a.skip ?? '').split(',').filter(Boolean));
const ids = (a.ids ? a.ids.split(',') : readdirSync(SRC).filter((f) => f.endsWith('.png')).map((f) => basename(f, '.png')))
  .filter((id) => !skip.has(id));
mkdirSync(TMP, { recursive: true });

const read = (p) => PNG.sync.read(readFileSync(p));
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

function borderColor(png) {
  const { width: W, height: H, data } = png;
  const at = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const ps = [];
  for (let x = 0; x < W; x += 8) ps.push(at(x, 0), at(x, H - 1));
  for (let y = 0; y < H; y += 8) ps.push(at(0, y), at(W - 1, y));
  return [0, 1, 2].map((c) => ps.map((p) => p[c]).toSorted((m, n) => m - n)[ps.length >> 1]);
}

/** Caixa do que não é fundo (tolerância folgada: só serve para saber se o objeto está deitado). */
function bbox(png, bg) {
  const { width: W, height: H, data } = png;
  let x0 = W; let y0 = H; let x1 = -1; let y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (dist([data[i], data[i + 1], data[i + 2]], bg) > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return { w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Gira em torno do centro (bilinear), preenchendo com a cor do fundo; canvas cresce para caber. */
function rotate(png, deg, bg) {
  const { width: W, height: H, data } = png;
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r); const s = Math.sin(r);
  const N = Math.ceil(Math.abs(W * c) + Math.abs(H * s));
  const out = new PNG({ width: N, height: N });
  const cx = W / 2; const cy = H / 2; const ox = N / 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // ponto de origem (rotação inversa; ângulo positivo gira no sentido anti-horário na tela)
    const dx = x - ox; const dy = y - ox;
    const sx = c * dx - s * dy + cx; const sy = s * dx + c * dy + cy;
    const di = (y * N + x) * 4;
    const x0 = Math.floor(sx); const y0 = Math.floor(sy);
    if (x0 < 0 || y0 < 0 || x0 + 1 >= W || y0 + 1 >= H) { out.data.set([...bg, 255], di); continue; }
    const fx = sx - x0; const fy = sy - y0;
    for (let k = 0; k < 3; k++) {
      const p = (xx, yy) => data[(yy * W + xx) * 4 + k];
      out.data[di + k] = Math.round(p(x0, y0) * (1 - fx) * (1 - fy) + p(x0 + 1, y0) * fx * (1 - fy) + p(x0, y0 + 1) * (1 - fx) * fy + p(x0 + 1, y0 + 1) * fx * fy);
    }
    out.data[di + 3] = 255;
  }
  return out;
}

/** Mantém só a maior mancha opaca (e as que tenham ao menos 15% dela) e recorta justo. */
function clean(png) {
  const { width: W, height: H, data } = png;
  const lab = new Int32Array(W * H).fill(-1);
  const sizes = [];
  for (let k = 0; k < W * H; k++) {
    if (data[k * 4 + 3] === 0 || lab[k] >= 0) continue;
    const id = sizes.length; let n = 0; const st = [k]; lab[k] = id;
    while (st.length) {
      const q = st.pop(); n++;
      const x = q % W; const y = (q - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nk = ny * W + nx;
        if (lab[nk] < 0 && data[nk * 4 + 3] > 0) { lab[nk] = id; st.push(nk); }
      }
    }
    sizes.push(n);
  }
  const big = Math.max(...sizes);
  const keep = new Set(sizes.flatMap((n, i) => (n >= big * 0.15 ? [i] : [])));
  let x0 = W; let y0 = H; let x1 = -1; let y1 = -1;
  for (let k = 0; k < W * H; k++) {
    if (lab[k] < 0) continue;
    if (!keep.has(lab[k])) { data[k * 4 + 3] = 0; continue; }
    const x = k % W; const y = (k - x) / W;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const out = new PNG({ width: x1 - x0 + 1, height: y1 - y0 + 1 });
  PNG.bitblt(png, out, x0, y0, out.width, out.height, 0, 0);
  return out;
}

function pixelate(input, output, height, extra = []) {
  execFileSync(process.execPath, ['scripts/art/pixelate.mjs', '--in', input, '--out', output, '--height', String(height), '--colors', '20', ...extra], { stdio: 'pipe' });
  return read(output);
}

for (const id of ids) {
  const file = join(SRC, `${id}.png`);
  if (!existsSync(file)) { console.log(`${id}: sem imagem ainda`); continue; }
  if (id.startsWith('skill-')) {
    const outFile = join('src/assets/skills', `${id.slice(6)}.png`);
    mkdirSync('src/assets/skills', { recursive: true });
    pixelate(file, outFile, 48, ['--bg', 'keep', '--outline', '0']);
    console.log(`${outFile} (habilidade)`);
    continue;
  }
  let src = file;
  const png = read(file);
  const bg = borderColor(png);
  const b = bbox(png, bg);
  if (ROTATE && b.w > b.h * 1.8) {
    src = join(TMP, `${id}-rot.png`);
    writeFileSync(src, PNG.sync.write(rotate(png, 40, bg)));
  }
  const tmp = join(TMP, `${id}.png`);
  let h = MAX + 2;
  let out = clean(pixelate(src, tmp, h));
  for (let i = 0; i < 4 && Math.max(out.width, out.height) > MAX; i++) {
    h = Math.max(12, Math.floor(h * MAX / Math.max(out.width, out.height)));
    out = clean(pixelate(src, tmp, h));
  }
  const outFile = join(DEST, `${RENAME[id] ?? id}.png`);
  mkdirSync(DEST, { recursive: true });
  writeFileSync(outFile, PNG.sync.write(out));
  console.log(`${outFile}: ${out.width}×${out.height}${src !== file ? ' (girado)' : ''}`);
}
