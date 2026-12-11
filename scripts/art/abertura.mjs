// Empacota a cena da abertura (src/assets/abertura) a partir da arte bruta do PixelLab em art/raw/abertura, com as
// regras de art/prompts/abertura.json:
//   - fundo: limpa os defeitos do gerador no céu, tira as fagulhas paradas e funde a borda no escuro da página
//     (pontilhado em degraus), para a cena caber em qualquer tela sem caixa;
//   - heroína: volta 1 px o tronco e a espada nos quadros que escorregavam e assa a luz do braseiro (lado do fogo
//     quente com contorno de luz, lado de lá mais escuro);
//   - braseiro: folha com os 8 quadros do fogo;
//   - placa: recortada da folha de objetos (o botão da folha ficou de fora: a abertura usa as peças de botão do kit,
//     lote C, src/assets/ui/botao*.png).
// Tudo sai em PNG com paleta (png8.mjs).
//
//   node scripts/art/abertura.mjs [--raw art/raw/abertura] [--out src/assets/abertura]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, palette } from './png8.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const RAW = arg('raw', 'art/raw/abertura');
const OUT = arg('out', 'src/assets/abertura');
const cfg = JSON.parse(readFileSync('art/prompts/abertura.json', 'utf8'));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const read = (f) => PNG.sync.read(readFileSync(join(RAW, f)));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbHex = (d, i) => [0, 1, 2].map((c) => d[i + c].toString(16).padStart(2, '0')).join('');
mkdirSync(OUT, { recursive: true });

/** Grava RGBA (com alfa 0/255) como PNG de paleta. */
function save(name, w, h, px) {
  const pal = palette([{ px }]);
  const idx = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] >= 128) idx[i] = pal.index.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]);
  writeFileSync(join(OUT, name), indexedPng(w, h, idx, pal.colors));
  console.log(`${join(OUT, name)}: ${w}×${h}, ${pal.colors.length} cores${pal.merged ? ` (${pal.merged} fundidas)` : ''}`);
}

/** Folha horizontal com os quadros (todos do mesmo tamanho). */
function sheet(frames) {
  const fw = frames[0].width;
  const fh = frames[0].height;
  const px = new Uint8Array(fw * frames.length * fh * 4);
  frames.forEach((f, k) => {
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const si = (y * fw + x) * 4;
      const di = (y * fw * frames.length + k * fw + x) * 4;
      const a = f.data[si + 3] >= 128 ? 255 : 0;
      for (let c = 0; c < 3; c++) px[di + c] = a ? f.data[si + c] : 0;
      px[di + 3] = a;
    }
  });
  return { w: fw * frames.length, h: fh, px };
}

// ── fundo ──
{
  const im = read('fundo/fundo-a.png');
  const { width: W, height: H, data } = im;
  const F = cfg.fundo;
  for (const r of F.limpar) {
    const de = r.de.slice(1);
    const para = hex(r.para);
    for (let y = r.linhas[0]; y <= r.linhas[1]; y++) for (let x = r.colunas[0]; x <= r.colunas[1]; x++) {
      const i = (y * W + x) * 4;
      if (rgbHex(data, i) === de) for (let c = 0; c < 3; c++) data[i + c] = para[c];
    }
  }
  // Fagulhas paradas no céu: ponto cor de brasa vira a cor de céu mais comum em volta.
  for (let y = 1; y < F.fagulhasParadas.ate; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (!(r > 70 && r > g * 1.35 && r > b * 1.35)) continue;
    const viz = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => ((y + dy) * W + x + dx) * 4).filter((j) => {
      const [r2, g2, b2] = [data[j], data[j + 1], data[j + 2]];
      return !(r2 > 70 && r2 > g2 * 1.35 && r2 > b2 * 1.35);
    });
    if (!viz.length) continue;
    const j = viz[0];
    for (let c = 0; c < 3; c++) data[i + c] = data[j + c];
  }
  // Borda: degraus pontilhados até a cor da página.
  const bord = hex(F.borda.cor);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = Math.min(
      y < F.borda.topo ? y / F.borda.topo : 1,
      y >= H - F.borda.base ? (H - 1 - y) / F.borda.base : 1,
      x < F.borda.lados ? x / F.borda.lados : 1,
      x >= W - F.borda.lados ? (W - 1 - x) / F.borda.lados : 1,
    );
    if (t >= 1) continue;
    const i = (y * W + x) * 4;
    const level = Math.floor(t * 4) / 4 + (t * 4 % 1 > BAYER[(y & 3) * 4 + (x & 3)] ? 0.25 : 0); // 4 degraus
    const k = Math.min(1, level);
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(bord[c] + (data[i + c] - bord[c]) * k);
    data[i + 3] = 255;
  }
  save('abertura-fundo.png', W, H, data);
}

// ── heroína ──
{
  const L = cfg.luz;
  const quente = L.quente;
  const contorno = hex(L.contorno);
  const frames = [];
  for (let k = 0; k < 8; k++) {
    const src = read(`anim-heroina/f${k}.png`);
    const W = src.width;
    const H = src.height;
    const f = new PNG({ width: W, height: H });
    src.data.copy(f.data);
    const fix = cfg.endireitar[String(k)];
    if (fix) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
        if (y < fix.corte || (fix.espada && x < 33)) {
          const si = (y * W + x + 1) * 4;
          const di = (y * W + x) * 4;
          for (let c = 0; c < 4; c++) f.data[di + c] = src.data[si + c];
        }
      }
    }
    const a = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : f.data[(y * W + x) * 4 + 3]);
    const out = Buffer.from(f.data);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (f.data[i + 3] < 128) continue;
      const w = Math.max(0, 1 - Math.hypot(x - L.fogo[0], y - L.fogo[1]) / L.alcance);
      const shade = L.sombra + (1 - L.sombra) * w;
      for (let c = 0; c < 3; c++) {
        const base = f.data[i + c] * shade;
        const warm = Math.min(255, f.data[i + c] * (quente[c] / 255) * 1.7);
        out[i + c] = Math.round(base + (warm - base) * L.forca * w);
      }
      // Contorno de luz no lado do fogo (a borda da silhueta virada para a esquerda).
      if (w > L.contornoMin && a(x - 1, y) < 128) for (let c = 0; c < 3; c++) out[i + c] = Math.round(out[i + c] * (1 - L.contornoMistura) + contorno[c] * L.contornoMistura);
    }
    out.copy(f.data);
    frames.push(f);
  }
  const s = sheet(frames);
  save('abertura-heroina.png', s.w, s.h, s.px);
}

// ── braseiro ──
{
  const s = sheet([...Array(8)].map((_, k) => read(`anim-fogo/f${k}.png`)));
  save('abertura-braseiro.png', s.w, s.h, s.px);
}

// ── placa: recorte justo da arte ──
for (const [name, idx] of [['abertura-placa.png', cfg.pixellab.objetos.escolhidos.placa]]) {
  const im = read(`objetos/frame_${idx}.png`);
  let x0 = im.width; let y0 = im.height; let x1 = -1; let y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] >= 128) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = ((y + y0) * im.width + x + x0) * 4;
    const di = (y * w + x) * 4;
    const op = im.data[si + 3] >= 128;
    for (let c = 0; c < 3; c++) px[di + c] = op ? im.data[si + c] : 0;
    px[di + 3] = op ? 255 : 0;
  }
  save(name, w, h, px);
}
