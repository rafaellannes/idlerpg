// Marca em brasa no chão (parte 3 de docs/identidade-visual.md): o mesmo símbolo em 3 estados, a partir de uma
// imagem do FLUX local (anel de brasa com a gota embaixo, sobre preto; prompt em art/prompts/lote22-lamina.json,
// item vfx_marca). Regras em art/prompts/marca.json.
//   - acesa: a arte reduzida por fx.mjs (cor da brasa; o preto vira transparência, serve para somar luz);
//   - brilho: a mesma, mais quente e clara (o instante em que acende, quando a sala fica limpa);
//   - apagada: só o anel e a gota (sem as chamas soltas), como sulco carbonizado na pedra, com restos de brasa onde a
//     acesa era mais quente. Opaca, para desenhar por cima do chão.
// Os três têm exatamente a mesma forma e o mesmo tamanho, para trocar de estado sem pular.
//
//   node scripts/art/marca.mjs [--out src/assets/marca]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, palette } from './png8.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('out', 'src/assets/marca');
const cfg = JSON.parse(readFileSync('art/prompts/marca.json', 'utf8'));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
mkdirSync(OUT, { recursive: true });
mkdirSync('art/raw/marca', { recursive: true });

/** Grava RGBA como PNG de paleta; alfa parcial (luz) vira 16 níveis em PNG comum, que o png8 não guarda. */
function save(name, img, opaque) {
  if (!opaque) { writeFileSync(join(OUT, name), PNG.sync.write(img)); console.log(`${join(OUT, name)}: ${img.width}×${img.height} (luz, RGBA)`); return; }
  const px = img.data;
  const pal = palette([{ px }]);
  const idx = Buffer.alloc(img.width * img.height);
  for (let i = 0; i < img.width * img.height; i++) if (px[i * 4 + 3] >= 128) idx[i] = pal.index.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]);
  writeFileSync(join(OUT, name), indexedPng(img.width, img.height, idx, pal.colors));
  console.log(`${join(OUT, name)}: ${img.width}×${img.height}, ${pal.colors.length} cores`);
}

for (const size of cfg.tamanhos) {
  const tmp = `art/raw/marca/acesa-${size}.png`;
  execFileSync(process.execPath, ['scripts/art/fx.mjs', '--in', cfg.fonte, '--out', tmp, '--height', String(size), '--colors', String(cfg.cores), '--lim', '40'], { stdio: 'pipe' });
  const lit = PNG.sync.read(readFileSync(tmp));
  const { width: W, height: H } = lit;
  // Alfa em degraus (pixel art): a luz somada fica em poucos níveis, como as poças de luz das salas.
  for (let i = 3; i < lit.data.length; i += 4) lit.data[i] = Math.round(lit.data[i] / 51) * 51;
  save(`marca-acesa-${size}.png`, lit, false);

  // Brilho: mais quente e claro, alfa mais forte.
  const glow = new PNG({ width: W, height: H });
  lit.data.copy(glow.data);
  for (let i = 0; i < glow.data.length; i += 4) {
    if (!glow.data[i + 3]) continue;
    glow.data[i + 1] = Math.round(glow.data[i + 1] + (255 - glow.data[i + 1]) * cfg.brilho.verde);
    glow.data[i + 2] = Math.round(glow.data[i + 2] + (255 - glow.data[i + 2]) * cfg.brilho.azul);
    glow.data[i] = Math.min(255, Math.round(glow.data[i] * 1.1 + 20));
    glow.data[i + 3] = Math.min(255, Math.round(glow.data[i + 3] * cfg.brilho.alfa / 51) * 51);
  }
  save(`marca-brilho-${size}.png`, glow, false);

  // Apagada: forma do anel sem as chamas finas (abertura morfológica), mais a gota embaixo.
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && lit.data[(y * W + x) * 4 + 3] >= cfg.apagada.alfaMin;
  const r = cfg.apagada.raio;
  const erode = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let all = true;
    for (let dy = -r; dy <= r && all; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r && !on(x + dx, y + dy)) { all = false; break; }
    erode[y * W + x] = all ? 1 : 0;
  }
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!on(x, y)) continue;
    let hit = false;
    for (let dy = -r; dy <= r && !hit; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx; const yy = y + dy;
      if (dx * dx + dy * dy <= r * r && xx >= 0 && yy >= 0 && xx < W && yy < H && erode[yy * W + xx]) { hit = true; break; }
    }
    // A gota é fina demais para sobreviver à erosão: guarda o que estiver no pé do símbolo, perto do meio.
    if (!hit && y >= H * (1 - cfg.apagada.gota) && Math.abs(x + 0.5 - W / 2) <= cfg.apagada.gotaLargura) hit = true;
    mask[y * W + x] = hit ? 1 : 0;
  }
  const out = new PNG({ width: W, height: H });
  const [fundo, borda, resto] = [hex(cfg.apagada.fundo), hex(cfg.apagada.borda), hex(cfg.apagada.resto)];
  const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m(x, y)) continue;
    const i = (y * W + x) * 4;
    const edge = !m(x - 1, y) || !m(x + 1, y) || !m(x, y - 1) || !m(x, y + 1);
    // Resto de brasa onde a acesa era mais quente (verde alto = amarelo), pontilhado.
    const hot = lit.data[i + 1] > 170 && (BAYER[(y & 3) * 4 + (x & 3)] ?? 1) < cfg.apagada.restoDensidade;
    const c = hot ? resto : edge ? borda : fundo;
    out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255;
  }
  save(`marca-apagada-${size}.png`, out, true);
}
