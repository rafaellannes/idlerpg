// Empacota o kit de uma zona (peças de muralha, rocha, lajes, blocos 2×2 e objetos) num atlas para a arena.
// Uso: node scripts/art/roomkit.mjs art/prompts/sala-patio.json
// A configuração diz de onde vem cada peça (art/raw, fora do git) e grava <out>.png (PNG com paleta) e <out>.json
// com a posição de cada peça no atlas e os padrões 4×4 das peças de canto (ver src/render/roomKit.ts).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, palette } from './png8.mjs';

const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const T = cfg.tile;
const read = (p) => PNG.sync.read(readFileSync(p));

function crop(png, x, y, w, h) {
  const px = new Uint8Array(w * h * 4);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const s = ((y + yy) * png.width + x + xx) * 4;
    const d = (yy * w + xx) * 4;
    px[d] = png.data[s]; px[d + 1] = png.data[s + 1]; px[d + 2] = png.data[s + 2];
    px[d + 3] = png.colorType === 2 ? 255 : png.data[s + 3];
  }
  return { w, h, px };
}

/** Preto puro ligado à borda da peça vira transparente (o miolo da muralha, onde entra a rocha). */
function voidToAlpha(img) {
  const { w, h, px } = img;
  const black = (k) => px[k * 4] === 0 && px[k * 4 + 1] === 0 && px[k * 4 + 2] === 0 && px[k * 4 + 3] > 0;
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const k = stack.pop();
    if (!black(k)) continue;
    px[k * 4 + 3] = 0;
    const x = k % w; const y = (k - x) / w;
    if (x > 0) stack.push(k - 1);
    if (x < w - 1) stack.push(k + 1);
    if (y > 0) stack.push(k - w);
    if (y < h - 1) stack.push(k + w);
  }
  return img;
}

/** Multiplica a cor (escurecer) e puxa para o cinza (dessaturar), para objetos que saíram claros ou vivos demais. */
function adjust(img, mul = [1, 1, 1], desat = 0) {
  for (let k = 0; k < img.px.length; k += 4) {
    const [r, g, b] = [img.px[k], img.px[k + 1], img.px[k + 2]];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    img.px[k] = Math.round((r + (l - r) * desat) * mul[0]);
    img.px[k + 1] = Math.round((g + (l - g) * desat) * mul[1]);
    img.px[k + 2] = Math.round((b + (l - b) * desat) * mul[2]);
  }
  return img;
}

/** Recorta o vazio em volta (objetos), devolvendo o deslocamento. */
function trim(img) {
  const { w, h, px } = img;
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 0) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const out = crop({ width: w, height: h, colorType: 6, data: px }, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  return { ...out, ox: x0, oy: y0, sw: w, sh: h };
}

const items = [];
const add = (name, img, extra = {}) => { items.push({ name, img, ...extra }); return name; };

// Peças de muralha (Wang de cantos com face): padrões do kit, miolo preto → transparente.
const wallSheet = read(cfg.walls.sheet);
const wallMeta = JSON.parse(readFileSync(cfg.walls.meta, 'utf8')).tileset_data.tiles;
const walls = wallMeta.map((t) => {
  const b = t.bounding_box;
  return { name: add(`muralha/${t.id}`, voidToAlpha(crop(wallSheet, b.x, b.y, T, T))), pattern: Object.values(t.pattern_4x4).flat() };
});

// Rocha (Wang de cantos, dois terrenos) para o entorno e o miolo da muralha; `mul`/`desat` opcionais a recuam.
const rockMeta = JSON.parse(readFileSync(`${cfg.rock.dir}/tileset.json`, 'utf8')).tiles;
const rock = rockMeta.map((t) => ({
  name: add(`rocha/${t.id}`, adjust(crop(read(`${cfg.rock.dir}/${t.id}.png`), 0, 0, T, T), cfg.rock.mul, cfg.rock.desat)),
  pattern: Object.values(t.pattern_4x4).flat(),
}));

// Portão da muralha do fundo (duas peças altas, esquerda e direita, que trocam topo + face da muralha).
const gate = cfg.gate ? (() => {
  const sheet = read(cfg.gate.sheet);
  const meta = JSON.parse(readFileSync(cfg.gate.meta, 'utf8')).door_tiles.tiles;
  return meta.map((t) => ({ name: add(`portao/${t.part}`, crop(sheet, t.x, t.y, t.width, t.height)), part: t.part }));
})() : [];

// Lajes (1×1) e blocos de chão (2×2), cada um com peso no sorteio.
const floor = cfg.floor.map((f) => {
  const src = read(f.src);
  const [x, y, w, h] = f.crop ?? [0, 0, src.width, src.height];
  return { name: add(`chao/${f.name}`, adjust(crop(src, x, y, w, h), f.mul, f.desat)), weight: f.weight, size: Math.round(w / T) };
});

// Objetos: em pé (âncora nos pés) ou rentes ao chão (âncora no centro).
const objects = Object.fromEntries(Object.entries(cfg.objects).map(([name, o]) => {
  const img = trim(adjust(crop(read(o.src), 0, 0, ...(() => { const p = read(o.src); return [p.width, p.height]; })()), o.mul, o.desat));
  // âncora em px do recorte: pés = centro de baixo da imagem original; chão/parede = centro da imagem original
  const ax = img.sw / 2 - img.ox;
  const ay = (o.anchor === 'pes' ? img.sh - 2 : img.sh / 2) - img.oy;
  add(`obj/${name}`, img);
  return [name, { name: `obj/${name}`, ax, ay }];
}));

// Empacota em prateleiras.
const W = cfg.width ?? 1024;
let x = 0; let y = 0; let rowH = 0;
for (const it of items.toSorted((a, b) => b.img.h - a.img.h)) {
  if (x + it.img.w > W) { x = 0; y += rowH + 1; rowH = 0; }
  it.ax = x; it.ay = y;
  x += it.img.w + 1; rowH = Math.max(rowH, it.img.h);
}
const H = y + rowH;
const frames = items.map((it) => ({ px: it.img.px }));
const pal = palette(frames);
const idx = Buffer.alloc(W * H);
for (const it of items) {
  const { w, h, px } = it.img;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const k = (yy * w + xx) * 4;
    if (px[k + 3] === 0) continue;
    idx[(it.ay + yy) * W + it.ax + xx] = pal.index.get((px[k] << 16) | (px[k + 1] << 8) | px[k + 2]);
  }
}
const rect = (name) => { const it = items.find((i) => i.name === name); return { x: it.ax, y: it.ay, w: it.img.w, h: it.img.h }; };
const json = {
  tile: T,
  image: `${cfg.out.split('/').pop()}.png`,
  size: { w: W, h: H },
  walls: walls.map((p) => ({ ...rect(p.name), pattern: p.pattern })),
  rock: rock.map((p) => ({ ...rect(p.name), pattern: p.pattern })),
  floor: floor.map((f) => ({ name: f.name.slice(5), ...rect(f.name), weight: f.weight, cells: f.size })),
  objects: Object.fromEntries(Object.entries(objects).map(([k, o]) => [k, { ...rect(o.name), ax: o.ax, ay: o.ay }])),
  gate: gate.map((g) => ({ ...rect(g.name), part: g.part })),
  chars: cfg.chars,
};
mkdirSync(dirname(cfg.out), { recursive: true });
const png = indexedPng(W, H, idx, pal.colors);
writeFileSync(`${cfg.out}.png`, png);
writeFileSync(`${cfg.out}.json`, `${JSON.stringify(json)}\n`);
console.log(`${cfg.out}: ${items.length} peças, atlas ${W}x${H}, ${(png.length / 1024).toFixed(0)} KB, ${pal.colors.length} cores (${pal.merged} fundidas)`);
