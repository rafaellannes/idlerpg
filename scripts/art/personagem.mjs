// Monta e empacota uma personagem (monstro ou herói) num atlas para a arena, a partir de um mapa JSON:
//   node scripts/art/personagem.mjs art/prompts/monstro-esqueleto.json
// Mapa: { "saida": "src/assets/sprites/esqueleto", "tela": 160, "pe": [80, 148],
//         "cor": { "mul": [r, g, b], "desat": 0.5, "gama": 0.8 }, (opcional: escurecer, dessaturar e, com gama < 1,
//                                                                clarear as sombras sem estourar o brilho)
//         "apagar": { "cores": [[r, g, b]], "faixa": 14 },     (opcional: sombra chapada que o gerador pôs nos pés)
//         "contorno": { "cor": [r, g, b], "limite": 40 },       (opcional: contorno escuro de 1 px assado no atlas;
//                                                                ver outline())
//         "clipes": { "andar": { "south": "pasta/com/frame_NNN.png", ... }, ... } }
//   Uma direção também aceita { "pasta": "...", "quadros": [0, 0, 1, 2, ...] }: a ordem dos quadros da pasta no clipe
//   (repetir segura uma pose, pular acelera). Serve para pôr o impacto do golpe no quadro em que o jogo aplica o dano
//   (preparação do monstro × MON_FPS.ataque, em src/render/monsterAnim.ts); os pés seguem alinhados pelo quadro 0.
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
    // Com "contorno", a borda escura do quadro cru não passa pelo tom: o gama do Cavaleiro clareava o contorno junto
    // com as sombras (borda 81% escura no cru, 2% no atlas).
    if (map.contorno && l < (map.contorno.limite ?? 40) && rawEdge(png, x, y)) {
      out[d] = r; out[d + 1] = g; out[d + 2] = b; out[d + 3] = 255;
      continue;
    }
    // Buffer guarda o valor módulo 256: sem o limite, um claro multiplicado acima de 255 virava escuro.
    out[d] = tone((r + (l - r) * ds) * mr);
    out[d + 1] = tone((g + (l - g) * ds) * mg);
    out[d + 2] = tone((b + (l - b) * ds) * mb);
    out[d + 3] = 255; // sem meia transparência: pixel art
  }
  outline(out);
  glow(out);
  rim(out);
  return { width: T, height: T, data: out };
}

/** Pixel opaco com vizinho transparente (ou fora da imagem) em cruz. */
function rawEdge(png, x, y) {
  const open = (xx, yy) => xx < 0 || yy < 0 || xx >= png.width || yy >= png.height || png.data[(yy * png.width + xx) * 4 + 3] === 0;
  return open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1);
}

/**
 * "contorno": { "cor": [r, g, b], "limite": 40 } (opcional): legibilidade na horda (silhueta fechada sobre qualquer
 * chão). Onde a borda da figura já é escura (luminância < limite) nada muda; onde é clara (osso, chama, cristal, aço
 * clareado), o pixel transparente encostado em cruz vira `cor`, o escuro da família: um anel de 1 px só por fora, que
 * não apaga detalhe fino claro. Assado no atlas, nunca filtro em tempo real.
 */
function outline(out) {
  if (!map.contorno) return;
  const [cr, cg, cb] = map.contorno.cor; const lim = map.contorno.limite ?? 40;
  const light = (x, y) => {
    if (x < 0 || y < 0 || x >= T || y >= T) return false;
    const k = (y * T + x) * 4;
    return out[k + 3] !== 0 && 0.3 * out[k] + 0.59 * out[k + 1] + 0.11 * out[k + 2] >= lim;
  };
  const ring = [];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (out[(y * T + x) * 4 + 3] !== 0) continue;
    if (light(x - 1, y) || light(x + 1, y) || light(x, y - 1) || light(x, y + 1)) ring.push((y * T + x) * 4);
  }
  for (const d of ring) { out[d] = cr; out[d + 1] = cg; out[d + 2] = cb; out[d + 3] = 255; }
}

/**
 * "brilho": { "ganho": 1.2, "teto": 248, "min": 200, "halo": 0.4, "cor": [r, g, b] } (opcional): realça o magenta das
 * rachaduras e do peito de um monstro de cristal. O pixel magenta forte (canal mais alto ≥ min, verde baixo) é
 * multiplicado sem estourar (o canal mais forte para no teto, a proporção entre os canais fica); o rosa quase branco
 * do miolo não muda. Depois o pixel escuro do corpo encostado numa rachadura puxa `halo` para `cor`: a rachadura
 * fica mais larga e acesa sem virar mancha.
 */
function glow(out) {
  if (!map.brilho) return;
  const { ganho: gain = 1.2, teto: cap = 248, min = 200, halo = 0.4 } = map.brilho;
  const [hr, hg, hb] = map.brilho.cor ?? [180, 58, 211];
  const hot = new Uint8Array(T * T);
  for (let i = 0; i < T * T; i++) {
    const k = i * 4;
    if (out[k + 3] === 0) continue;
    const r = out[k]; const g = out[k + 1]; const b = out[k + 2];
    if (!(Math.max(r, b) >= min && g < 0.45 * Math.min(r, b))) continue;
    hot[i] = 1;
    const f = Math.min(gain, cap / Math.max(r, g, b));
    out[k] = Math.round(r * f); out[k + 1] = Math.round(g * f); out[k + 2] = Math.round(b * f);
  }
  if (!halo) return;
  for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) {
    const i = y * T + x; const k = i * 4;
    if (hot[i] || out[k + 3] === 0 || 0.3 * out[k] + 0.59 * out[k + 1] + 0.11 * out[k + 2] > 70) continue;
    if (!(hot[i - 1] || hot[i + 1] || hot[i - T] || hot[i + T])) continue;
    out[k] = Math.round(out[k] * (1 - halo) + hr * halo);
    out[k + 1] = Math.round(out[k + 1] * (1 - halo) + hg * halo);
    out[k + 2] = Math.round(out[k + 2] * (1 - halo) + hb * halo);
  }
}

/**
 * "borda": { "cor": [r, g, b], "forca": 0.6 } (opcional): luz de borda de cima e da esquerda (a luz do jogo), para a
 * silhueta escura ler sobre chão escuro. Só o pixel opaco com vizinho transparente acima ou à esquerda.
 */
function rim(out) {
  if (!map.borda) return;
  const [rr, rg, rb] = map.borda.cor; const k0 = map.borda.forca ?? 0.6;
  const open = (x, y) => x < 0 || y < 0 || out[(y * T + x) * 4 + 3] === 0;
  const edge = [];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    if (out[(y * T + x) * 4 + 3] && (open(x, y - 1) || open(x - 1, y))) edge.push((y * T + x) * 4);
  }
  for (const d of edge) {
    out[d] = Math.round(out[d] * (1 - k0) + rr * k0);
    out[d + 1] = Math.round(out[d + 1] * (1 - k0) + rg * k0);
    out[d + 2] = Math.round(out[d + 2] * (1 - k0) + rb * k0);
  }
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
  for (const [dir, entry] of Object.entries(dirs)) {
    const src = typeof entry === 'string' ? entry : entry.pasta;
    const names = readdirSync(src).filter((n) => /^frame_\d+\.png$/.test(n)).toSorted();
    const all = names.map((n) => erase(PNG.sync.read(readFileSync(`${src}/${n}`))));
    const order = typeof entry === 'string' ? all.map((_, i) => i) : entry.quadros;
    const bad = order.filter((i) => !Number.isInteger(i) || i < 0 || i >= all.length);
    if (bad.length) throw new Error(`${clip}/${dir}: quadros fora da pasta (${all.length}): ${bad.join(' ')}`);
    const pngs = order.map((i) => all[i]);
    const b0 = bbox(all[0]);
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
