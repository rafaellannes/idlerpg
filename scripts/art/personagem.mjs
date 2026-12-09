// Monta e empacota uma personagem (monstro ou herói) num atlas para a arena, a partir de um mapa JSON:
//   node scripts/art/personagem.mjs art/prompts/monstro-esqueleto.json
// Mapa: { "saida": "src/assets/sprites/esqueleto", "tela": 160, "pe": [80, 148],
//         "cor": { "mul": [r, g, b], "desat": 0.5, "gama": 0.8 }, (opcional: escurecer, dessaturar e, com gama < 1,
//                                                                clarear as sombras sem estourar o brilho)
//         "apagar": { "cores": [[r, g, b]], "faixa": 14 },     (opcional: sombra chapada que o gerador pôs nos pés)
//         "clipes": { "andar": { "south": "pasta/com/frame_NNN.png", ... }, ... } }
// Cada clipe é alinhado pelos pés do primeiro quadro (centro de baixo do que não é transparente) no ponto `pe`
// de uma tela `tela`×`tela`; depois recorta o vazio, tira quadros repetidos e grava <saida>.png (PNG com paleta)
// e <saida>.json (Spritesheet do PixiJS: quadros "<clipe>/<direção>/NNN", animações "<clipe>/<direção>",
// âncora nos pés). Só as direções desenhadas: os lados que faltam são espelhados ou trocados na arena.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, palette } from './png8.mjs';

const map = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const T = map.tela;
const [PX, PY] = map.pe;
const W = map.largura ?? 2048;

function bbox(png) {
  let x0 = png.width; let y0 = png.height; let x1 = -1; let y1 = -1;
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    if (png.data[(y * png.width + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/** Coloca o quadro na tela T×T deslocado por (dx, dy), escurecendo/dessaturando se pedido. */
function place(png, dx, dy) {
  const out = Buffer.alloc(T * T * 4);
  const [mr, mg, mb] = map.cor?.mul ?? [1, 1, 1];
  const ds = map.cor?.desat ?? 0;
  const gm = map.cor?.gama ?? 1;
  const tone = (v) => Math.min(255, Math.max(0, Math.round(255 * (Math.max(0, v) / 255) ** gm)));
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const tx = x + dx; const ty = y + dy;
    if (tx < 0 || ty < 0 || tx >= T || ty >= T) continue;
    const s = (y * png.width + x) * 4;
    if (png.data[s + 3] === 0) continue;
    const [r, g, b] = [png.data[s], png.data[s + 1], png.data[s + 2]];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const d = (ty * T + tx) * 4;
    // Buffer guarda o valor módulo 256: sem o limite, um claro multiplicado acima de 255 virava escuro.
    out[d] = tone((r + (l - r) * ds) * mr);
    out[d + 1] = tone((g + (l - g) * ds) * mg);
    out[d + 2] = tone((b + (l - b) * ds) * mb);
    out[d + 3] = 255; // sem meia transparência: pixel art
  }
  return { width: T, height: T, data: out };
}

/** Apaga as cores pedidas só na faixa de baixo do quadro (a sombra que o gerador às vezes desenha nos pés). */
function erase(png) {
  if (!map.apagar) return png;
  const b = bbox(png);
  if (!b) return png;
  const keys = new Set(map.apagar.cores.map(([r, g, bl]) => (r << 16) | (g << 8) | bl));
  for (let y = Math.max(0, b.y1 - (map.apagar.faixa ?? 14)); y <= b.y1; y++) for (let x = 0; x < png.width; x++) {
    const k = (y * png.width + x) * 4;
    if (png.data[k + 3] > 0 && keys.has((png.data[k] << 16) | (png.data[k + 1] << 8) | png.data[k + 2])) png.data[k + 3] = 0;
  }
  return png;
}

function trim(png) {
  const b = bbox(png);
  if (!b) return { x: 0, y: 0, w: 1, h: 1, px: Buffer.alloc(4) };
  const w = b.x1 - b.x0 + 1; const h = b.y1 - b.y0 + 1; const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) png.data.copy(px, y * w * 4, ((y + b.y0) * T + b.x0) * 4, ((y + b.y0) * T + b.x1 + 1) * 4);
  return { x: b.x0, y: b.y0, w, h, px };
}

const frames = [];
const byHash = new Map();
const animations = {};
const cut = [];
for (const [clip, dirs] of Object.entries(map.clipes)) {
  for (const [dir, src] of Object.entries(dirs)) {
    const names = readdirSync(src).filter((n) => /^frame_\d+\.png$/.test(n)).toSorted();
    const pngs = names.map((n) => erase(PNG.sync.read(readFileSync(`${src}/${n}`))));
    const b0 = bbox(pngs[0]);
    const dx = PX - Math.round((b0.x0 + b0.x1) / 2);
    const dy = PY - b0.y1;
    animations[`${clip}/${dir}`] = pngs.map((png, i) => {
      const b = bbox(png);
      if (b && (b.x0 + dx < 0 || b.y0 + dy < 0 || b.x1 + dx >= T || b.y1 + dy >= T)) cut.push(`${clip}/${dir}/${i}`);
      const t = trim(place(png, dx, dy));
      const key = `${t.x},${t.y},${t.w},${t.h},${t.px.toString('base64')}`;
      if (!byHash.has(key)) {
        byHash.set(key, `${clip}/${dir}/${String(i).padStart(3, '0')}`);
        frames.push({ name: byHash.get(key), ...t });
      }
      return byHash.get(key);
    });
  }
}

let x = 0; let y = 0; let rowH = 0;
for (const f of frames.toSorted((a, b) => b.h - a.h)) {
  if (x + f.w + 1 > W) { x = 0; y += rowH + 1; rowH = 0; }
  f.ax = x; f.ay = y; x += f.w + 1; rowH = Math.max(rowH, f.h);
}
const H = y + rowH;
const pal = palette(frames);
const idx = Buffer.alloc(W * H);
for (const f of frames) {
  for (let yy = 0; yy < f.h; yy++) for (let xx = 0; xx < f.w; xx++) {
    const k = (yy * f.w + xx) * 4;
    if (f.px[k + 3] === 0) continue;
    idx[(f.ay + yy) * W + f.ax + xx] = pal.index.get((f.px[k] << 16) | (f.px[k + 1] << 8) | f.px[k + 2]);
  }
}
const json = {
  frames: Object.fromEntries(frames.map((f) => [f.name, {
    frame: { x: f.ax, y: f.ay, w: f.w, h: f.h }, rotated: false, trimmed: true,
    spriteSourceSize: { x: f.x, y: f.y, w: f.w, h: f.h }, sourceSize: { w: T, h: T },
    anchor: { x: PX / T, y: PY / T },
  }])),
  animations,
  meta: { image: `${map.saida.split('/').pop()}.png`, format: 'RGBA8888', size: { w: W, h: H }, scale: '1' },
};
mkdirSync(dirname(map.saida), { recursive: true });
const png = indexedPng(W, H, idx, pal.colors);
writeFileSync(`${map.saida}.png`, png);
writeFileSync(`${map.saida}.json`, `${JSON.stringify(json)}\n`);
const total = Object.values(animations).flat().length;
console.log(`${map.saida}: ${frames.length} quadros únicos de ${total}, atlas ${W}x${H}, ${(png.length / 1024).toFixed(0)} KB, ${pal.colors.length} cores (${pal.merged} fundidas)${cut.length ? `, ${cut.length} quadros cortados pela tela (aumente "tela"): ${cut.join(' ')}` : ''}`);
