// Converte uma imagem gerada em sprite de pixel art: tira o fundo, recorta, reduz, limita a paleta e contorna.
// Uso: node scripts/art/pixelate.mjs --in art/raw/x.png --out art/sprites/x.png --height 48 [--colors 24 --tol 38 --outline 1 --preview 6 --sample mode|mean --contrast 1.12 --sat 1.15 --shadow 1 --erode 2 --outline-mode dark|soft|none]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!a.in || !a.out) throw new Error('use --in entrada.png --out saida.png --height 48');
const H_OUT = Number(a.height ?? 48), K = Number(a.colors ?? 24), TOL = Number(a.tol ?? 38), OUTLINE = Number(a.outline ?? 1), PREVIEW = Number(a.preview ?? 0);
const ERODE = Number(a.erode ?? 2), OUTLINE_MODE = a['outline-mode'] ?? 'dark';
const keepBg = a.bg === 'keep', SAMPLE = a.sample ?? 'mode', CONTRAST = Number(a.contrast ?? 1.12), SAT = Number(a.sat ?? 1.15), SHADOW = a.shadow !== '0';

const src = PNG.sync.read(readFileSync(a.in));
const { width: W, height: H, data } = src;
const px = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

// 1. fundo: inunda a partir da borda tudo que for parecido com a cor da borda
const fg = new Uint8Array(W * H).fill(1);
if (!keepBg) {
  const border = [];
  for (let x = 0; x < W; x += 8) border.push(px(x, 0), px(x, H - 1));
  for (let y = 0; y < H; y += 8) border.push(px(0, y), px(W - 1, y));
  const med = [0, 1, 2].map((c) => border.map((p) => p[c]).toSorted((m, n) => m - n)[border.length >> 1]);
  const stack = [];
  const seedAt = (x, y) => { const k = y * W + x; if (fg[k] && dist(px(x, y), med) < TOL) { fg[k] = 0; stack.push(k); } };
  for (let x = 0; x < W; x++) { seedAt(x, 0); seedAt(x, H - 1); }
  for (let y = 0; y < H; y++) { seedAt(0, y); seedAt(W - 1, y); }
  while (stack.length) {
    const k = stack.pop(), x = k % W, y = (k / W) | 0;
    if (x > 0) seedAt(x - 1, y); if (x < W - 1) seedAt(x + 1, y); if (y > 0) seedAt(x, y - 1); if (y < H - 1) seedAt(x, y + 1);
  }
  // fundo preso (entre as pernas, dentro de um braço): regiões grandes da cor do fundo sem ligação com a borda
  {
    const seen = new Uint8Array(W * H);
    for (let k0 = 0; k0 < W * H; k0++) {
      if (!fg[k0] || seen[k0] || dist(px(k0 % W, (k0 / W) | 0), med) >= TOL * 0.7) continue;
      const comp = [k0]; seen[k0] = 1;
      for (let q = 0; q < comp.length; q++) {
        const k = comp[q], x = k % W;
        for (const j of [k - 1, k + 1, k - W, k + W]) {
          if (j < 0 || j >= W * H || seen[j] || !fg[j] || Math.abs((j % W) - x) > 1) continue;
          if (dist(px(j % W, (j / W) | 0), med) < TOL * 0.7) { seen[j] = 1; comp.push(j); }
        }
      }
      if (comp.length >= 60) for (const k of comp) fg[k] = 0;
    }
  }
  // sombra oval desenhada pelo modelo nos pés: cinza claro pouco saturado ligado ao fundo, só no quarto de baixo
  if (SHADOW) {
    let top = H; for (let y = 0; y < H && top === H; y++) for (let x = 0; x < W; x++) if (fg[y * W + x]) { top = y; break; }
    let bot = 0; for (let y = H - 1; y >= 0 && !bot; y--) for (let x = 0; x < W; x++) if (fg[y * W + x]) { bot = y; break; }
    const yMin = bot - (bot - top) * 0.25;
    const isShadow = (x, y) => { const p = px(x, y), mx = Math.max(...p), mn = Math.min(...p); return y >= yMin && mx - mn < 40 && mx > 95; };
    const st = [];
    for (let k = 0; k < W * H; k++) if (!fg[k]) st.push(k);
    while (st.length) {
      const k = st.pop(), x = k % W, y = (k / W) | 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx;
        if (fg[j] && isShadow(nx, ny)) { fg[j] = 0; st.push(j); }
      }
    }
  }
}
// franja: tira alguns pixels da borda (mistura de cor com o fundo, vira halo claro no jogo)
for (let e = 0; e < ERODE; e++) {
  const edge = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; if (!fg[k]) continue;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !fg[k - 1] || !fg[k + 1] || !fg[k - W] || !fg[k + W]) edge.push(k);
  }
  for (const k of edge) fg[k] = 0;
}
// 2. recorte
let x0 = W, y0 = H, x1 = -1, y1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fg[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
if (x1 < 0) throw new Error('não sobrou nada depois de tirar o fundo (ajuste --tol)');
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
// 3. redução por média de área (só pixels do personagem)
const s = H_OUT / ch, OW = Math.max(1, Math.round(cw * s)), OH = H_OUT;
const out = new Float32Array(OW * OH * 3), alpha = new Uint8Array(OW * OH);
for (let oy = 0; oy < OH; oy++) for (let ox = 0; ox < OW; ox++) {
  const sx0 = x0 + Math.floor(ox / s), sx1 = x0 + Math.min(cw, Math.ceil((ox + 1) / s)), sy0 = y0 + Math.floor(oy / s), sy1 = y0 + Math.min(ch, Math.ceil((oy + 1) / s));
  let r = 0, g = 0, b = 0, n = 0, tot = 0; const buckets = new Map();
  for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) {
    tot++; if (!fg[y * W + x]) continue; const p = px(x, y); r += p[0]; g += p[1]; b += p[2]; n++;
    if (SAMPLE === 'mode') { const key = ((p[0] >> 4) << 8) | ((p[1] >> 4) << 4) | (p[2] >> 4); const e = buckets.get(key) ?? [0, 0, 0, 0]; e[0] += p[0]; e[1] += p[1]; e[2] += p[2]; e[3]++; buckets.set(key, e); }
  }
  const k = oy * OW + ox;
  if (n / Math.max(1, tot) >= 0.45) {
    let c = [r / n, g / n, b / n];
    if (SAMPLE === 'mode') { let best = null; for (const e of buckets.values()) if (!best || e[3] > best[3]) best = e; c = [best[0] / best[3], best[1] / best[3], best[2] / best[3]]; }
    const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    c = c.map((v) => { const sv = l + (v - l) * SAT; return Math.max(0, Math.min(255, 128 + (sv - 128) * CONTRAST)); });
    alpha[k] = 1; out[k * 3] = c[0]; out[k * 3 + 1] = c[1]; out[k * 3 + 2] = c[2];
  }
}
// 4. paleta: k-means nos pixels visíveis
const pts = [];
for (let k = 0; k < OW * OH; k++) if (alpha[k]) pts.push([out[k * 3], out[k * 3 + 1], out[k * 3 + 2]]);
const lum = (p) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
const sorted = pts.toSorted((p, q) => lum(p) - lum(q));
let cent = Array.from({ length: Math.min(K, pts.length) }, (_, i) => [...sorted[Math.floor(((i + 0.5) / Math.min(K, pts.length)) * sorted.length)]]);
const near = (p) => { let bi = 0, bd = Infinity; cent.forEach((c, i) => { const d = dist(p, c); if (d < bd) { bd = d; bi = i; } }); return bi; };
for (let it = 0; it < 12; it++) {
  const acc = cent.map(() => [0, 0, 0, 0]);
  for (const p of pts) { const i = near(p); acc[i][0] += p[0]; acc[i][1] += p[1]; acc[i][2] += p[2]; acc[i][3]++; }
  cent = cent.map((c, i) => (acc[i][3] ? [acc[i][0] / acc[i][3], acc[i][1] / acc[i][3], acc[i][2] / acc[i][3]] : c));
}
// 5. contorno escuro e gravação
const pad = OUTLINE_MODE === 'none' ? 0 : OUTLINE, FW = OW + pad * 2, FH = OH + pad * 2;
const png = new PNG({ width: FW, height: FH });
const darkest = cent.toSorted((p, q) => lum(p) - lum(q))[0];
const ol = [Math.min(24, darkest[0] * 0.5), Math.min(16, darkest[1] * 0.5), Math.min(28, darkest[2] * 0.5)];
const set = (x, y, c) => { const i = (y * FW + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = 255; };
const opaque = (x, y) => x >= 0 && y >= 0 && x < OW && y < OH && alpha[y * OW + x];
for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) if (alpha[y * OW + x]) { const k = y * OW + x; set(x + pad, y + pad, cent[near([out[k * 3], out[k * 3 + 1], out[k * 3 + 2]])].map(Math.round)); }
if (pad) for (let y = -pad; y < OH + pad; y++) for (let x = -pad; x < OW + pad; x++) {
  if (opaque(x, y)) continue;
  const n = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].find(([nx, ny]) => opaque(nx, ny));
  if (!n) continue;
  if (OUTLINE_MODE === 'soft') { const i = ((n[1] + pad) * FW + n[0] + pad) * 4; set(x + pad, y + pad, [png.data[i] * 0.42, png.data[i + 1] * 0.4, png.data[i + 2] * 0.45].map(Math.round)); }
  else set(x + pad, y + pad, ol);
}
mkdirSync(dirname(a.out), { recursive: true });
writeFileSync(a.out, PNG.sync.write(png));
if (PREVIEW > 1) {
  const pv = new PNG({ width: FW * PREVIEW, height: FH * PREVIEW });
  for (let y = 0; y < FH * PREVIEW; y++) for (let x = 0; x < FW * PREVIEW; x++) {
    const si = (Math.floor(y / PREVIEW) * FW + Math.floor(x / PREVIEW)) * 4, di = (y * FW * PREVIEW + x) * 4;
    const t = png.data[si + 3] ? 1 : 0, bg = ((x >> 3) + (y >> 3)) % 2 ? 44 : 36;
    for (let c = 0; c < 3; c++) pv.data[di + c] = t ? png.data[si + c] : bg; pv.data[di + 3] = 255;
  }
  writeFileSync(a.out.replace(/\.png$/, '.preview.png'), PNG.sync.write(pv));
}
console.log(`${a.out}: ${FW}x${FH}, ${cent.length} cores`);
