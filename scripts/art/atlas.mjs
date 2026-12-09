// Empacota os quadros de uma personagem (montados por art/raw/montar-personagem.py) num atlas para a arena.
// Uso: node scripts/art/atlas.mjs --in art/raw/pl/heroi-final --out src/assets/sprites/heroi [--width 2048]
// Lê <in>/<anim>/<dir>/frame_NNN.png (tela quadrada, pés no mesmo ponto), recorta o vazio, remove quadros
// repetidos e grava <out>.png (PNG com paleta, até 255 cores + transparente) e <out>.json (formato Spritesheet
// do PixiJS, com anchor nos pés). Só as direções únicas: oeste, sudoeste e noroeste são espelhos na arena.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, palette } from './png8.mjs';

const ANIMS = ['parada', 'andar', 'ataque', 'dano', 'morte'];
const DIRS = ['south', 'south-east', 'east', 'north-east', 'north'];

function args(argv) {
  const o = {};
  for (let i = 2; i < argv.length; i += 2) o[argv[i].replace(/^--/, '')] = argv[i + 1];
  if (!o.in || !o.out) throw new Error('use --in pasta --out caminho/sem-extensao [--width 2048 --foot 96,176]');
  return o;
}

function trim(png) {
  let x0 = png.width, y0 = png.height, x1 = -1, y1 = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      if (png.data[(y * png.width + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w: 1, h: 1, px: Buffer.alloc(4) };
  const w = x1 - x0 + 1, h = y1 - y0 + 1, px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) png.data.copy(px, y * w * 4, ((y + y0) * png.width + x0) * 4, ((y + y0) * png.width + x1 + 1) * 4);
  return { x: x0, y: y0, w, h, px };
}

// Paleta: as 255 cores mais usadas; as raras vão para a mais próxima. Índice 0 = transparente.
const o = args(process.argv);
const W = Number(o.width ?? 2048);
const [footX, footY] = (o.foot ?? '96,176').split(',').map(Number);
const frames = [];
const byHash = new Map();
const animations = {};
let size = 0;
for (const an of ANIMS) {
  for (const dir of DIRS) {
    const d = `${o.in}/${an}/${dir}`;
    if (!existsSync(d)) throw new Error(`falta ${d}`);
    const names = readdirSync(d).filter((n) => /^frame_\d+\.png$/.test(n)).toSorted();
    animations[`${an}/${dir}`] = names.map((n) => {
      const png = PNG.sync.read(readFileSync(`${d}/${n}`));
      size = png.width;
      const t = trim(png);
      const key = `${t.x},${t.y},${t.w},${t.h},${t.px.toString('base64')}`;
      if (!byHash.has(key)) { byHash.set(key, `${an}/${dir}/${n.slice(6, 9)}`); frames.push({ name: byHash.get(key), ...t }); }
      return byHash.get(key);
    });
  }
}

// Empacotamento em prateleiras, das mais altas para as mais baixas (1 px de folga contra vazamento).
let x = 0, y = 0, rowH = 0;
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
    spriteSourceSize: { x: f.x, y: f.y, w: f.w, h: f.h }, sourceSize: { w: size, h: size },
    anchor: { x: footX / size, y: footY / size },
  }])),
  animations,
  meta: { image: `${o.out.split('/').pop()}.png`, format: 'RGBA8888', size: { w: W, h: H }, scale: '1' },
};
mkdirSync(dirname(o.out), { recursive: true });
const png = indexedPng(W, H, idx, pal.colors);
writeFileSync(`${o.out}.png`, png);
writeFileSync(`${o.out}.json`, `${JSON.stringify(json)}\n`);
console.log(`${o.out}: ${frames.length} quadros únicos de ${Object.values(animations).flat().length}, atlas ${W}x${H}, ${(png.length / 1024).toFixed(0)} KB, ${pal.colors.length} cores (${pal.merged} fundidas)`);
