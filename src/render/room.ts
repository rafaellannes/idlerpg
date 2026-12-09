import { Rng, hashStr } from '../sim/rng';
import type { RoomView } from '../bridge/snapshots';
import { BAYER4, ctx2d, darken, hexToRgb, lighten, makeCanvas } from './pixel';
import { layoutPieces, mirrorable, pickWeighted, placeBlocks, rockBlock, terrainOf, type KitPiece } from './roomKit';

/**
 * Sala pré-desenhada → canvas estático (chão, paredes, decoração) + camada de escuridão em faixas
 * com pontilhado (Bayer 4x4) + camada de brilho colorido. Cada tocha, vela, lava e runa é fonte de luz.
 */
export const TILE = 16;

interface Palette { floor: string[]; wall: string[]; accent: string[]; deco: string[] }

const PALETTES: Record<string, Palette> = {
  courtyard: { floor: ['#26252c', '#36353f', '#484654', '#5e5c6a'], wall: ['#1b1424', '#2e2440', '#4a3d5c', '#6e5f80'], accent: ['#14301f', '#1f5a2e', '#3a8a3a', '#6cbf4a'], deco: ['#4e4638', '#8a7f68', '#c4b896'] },
  hall: { floor: ['#1b1424', '#2a2140', '#3d3256', '#55486e'], wall: ['#140e1c', '#241a34', '#3a2d50', '#5a4a74'], accent: ['#4a0c14', '#7a1420', '#a8222e', '#d2463e'], deco: ['#5a3a08', '#a8741a', '#e8b84a'] },
  crypt: { floor: ['#14121a', '#211e2a', '#312d3d', '#454052'], wall: ['#0d0b12', '#1a1722', '#2a2635', '#3e384c'], accent: ['#2a2a36', '#4a4a5e', '#76768e', '#b0b0c8'], deco: ['#4e4638', '#8a7f68', '#c4b896'] },
  forge: { floor: ['#1c1214', '#2c1d1d', '#402b28', '#573c35'], wall: ['#130b0d', '#231517', '#372222', '#523434'], accent: ['#6a1a10', '#b8361a', '#f07a24', '#ffc04a'], deco: ['#2a2a36', '#4a4a5e', '#76768e'] },
  throne: { floor: ['#1b1424', '#2e2440', '#4a3d5c', '#6e5f80'], wall: ['#120c1a', '#22182f', '#382a4a', '#56446c'], accent: ['#4a0c14', '#7a1420', '#a8222e', '#d2463e'], deco: ['#5a3a08', '#a8741a', '#e8b84a'] },
  rupture: { floor: ['#140b1c', '#221336', '#331d50', '#4a2b6c'], wall: ['#0d0715', '#1a0e2a', '#2a1742', '#3e225e'], accent: ['#2a0e3e', '#561c78', '#8a34b8', '#c07af0'], deco: ['#561c78', '#8a34b8', '#c07af0'] },
};

export interface Light { x: number; y: number; r: number; i: number; color: string; kind: 'torch' | 'candle' | 'lava' | 'rune' | 'door' }

/** `hd`: pixels de arte por pixel lógico do canvas `floor` (1 nas salas desenhadas por código, 4 com kit). */
export interface BuiltRoom { floor: HTMLCanvasElement; dark: HTMLCanvasElement; glow: HTMLCanvasElement; lights: Light[]; hd: number }

const at = (tiles: readonly string[], x: number, y: number): string => tiles[y]?.[x] ?? '#';

/**
 * Rocha em volta da sala: o mesmo topo de parede ('#') da borda, num bloco que se repete sem emenda (64 px),
 * para o mundo continuar até a beira da tela em vez de virar faixa preta. Junta de tijolo a cada 4 px (linhas)
 * e 8 px (colunas, deslocada a cada linha), então o período é 16 e o bloco de 64 fecha nas bordas.
 */
export const SURROUND_SIZE = 64;

export function buildSurround(view: Pick<RoomView, 'palette' | 'seed'>): HTMLCanvasElement {
  const w = (PALETTES[view.palette] ?? PALETTES.hall!).wall;
  const c = makeCanvas(SURROUND_SIZE, SURROUND_SIZE);
  const g = ctx2d(c);
  const rng = new Rng(view.seed ^ hashStr(`${view.palette}:rocha`));
  g.fillStyle = w[1]!;
  g.fillRect(0, 0, SURROUND_SIZE, SURROUND_SIZE);
  g.fillStyle = w[0]!;
  for (let y = 0; y < SURROUND_SIZE; y += 4) {
    g.fillRect(0, y, SURROUND_SIZE, 1);
    const shift = (y / 4) % 2 ? 4 : 0;
    for (let x = shift; x < SURROUND_SIZE; x += 8) g.fillRect(x, y, 1, 4);
  }
  for (let k = 0; k < 18; k++) {
    g.fillStyle = rng.chance(0.7) ? w[2]! : w[0]!;
    g.fillRect(rng.int(0, SURROUND_SIZE - 1), rng.int(0, SURROUND_SIZE - 1), 1, 1);
  }
  return c;
}

export function buildRoom(view: RoomView): BuiltRoom {
  const pal = PALETTES[view.palette] ?? PALETTES.hall!;
  const tiles = view.tiles;
  const H = tiles.length;
  const W = tiles[0]?.length ?? 20;
  const c = makeCanvas(W * TILE, H * TILE);
  const g = ctx2d(c);
  const rng = new Rng(view.seed ^ hashStr(view.palette));
  const lights: Light[] = [];
  const px = (x: number, y: number, color: string, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

  const floorTile = (tx: number, ty: number) => {
    const ox = tx * TILE;
    const oy = ty * TILE;
    const f = pal.floor;
    px(ox, oy, f[1]!, TILE, TILE);
    const off = (ty % 2) * 4;
    for (let sy = 0; sy < 2; sy++) {
      for (let sx = -1; sx < 2; sx++) {
        const x0 = ox + sx * 8 + (sy ? off : 0);
        const y0 = oy + sy * 8;
        const tone = rng.chance(0.5) ? f[1]! : f[2]!;
        const xa = Math.max(ox, x0);
        const xb = Math.min(ox + TILE, x0 + 8);
        if (xb <= xa) continue;
        px(xa, y0, tone, xb - xa, 8);
        px(xa, y0, lighten(tone, 0.12), xb - xa, 1);
        if (x0 >= ox) px(x0, y0, lighten(tone, 0.08), 1, 8);
        px(xa, y0 + 7, f[0]!, xb - xa, 1);
        if (x0 + 7 < ox + TILE) px(x0 + 7, y0, f[0]!, 1, 8);
      }
    }
    for (let k = 0; k < 3; k++) px(ox + rng.int(0, 15), oy + rng.int(0, 15), rng.chance(0.5) ? f[0]! : f[3]!);
    if (rng.chance(0.12)) {
      let cx = ox + rng.int(2, 12);
      let cy = oy + rng.int(2, 12);
      for (let k = 0; k < 5; k++) { px(cx, cy, f[0]!); cx += rng.int(0, 1); cy += 1; }
    }
  };

  const wallTop = (tx: number, ty: number) => {
    const ox = tx * TILE;
    const oy = ty * TILE;
    const w = pal.wall;
    px(ox, oy, w[1]!, TILE, TILE);
    for (let y = 0; y < TILE; y += 4) {
      px(ox, oy + y, w[0]!, TILE, 1);
      const shift = (y / 4) % 2 ? 4 : 0;
      for (let x = shift; x < TILE; x += 8) px(ox + x, oy + y, w[0]!, 1, 4);
    }
    px(ox + rng.int(1, 14), oy + rng.int(1, 14), w[2]!);
  };

  const wallFace = (tx: number, ty: number) => {
    const ox = tx * TILE;
    const oy = ty * TILE;
    const w = pal.wall;
    px(ox, oy, w[2]!, TILE, TILE);
    for (let y = 0; y < TILE; y += 5) {
      px(ox, oy + y, w[1]!, TILE, 1);
      const shift = (y / 5) % 2 ? 5 : 0;
      for (let x = shift; x < TILE; x += 10) px(ox + x, oy + y, w[1]!, 1, 5);
      for (let x = 0; x < TILE; x++) if (rng.chance(0.06)) px(ox + x, oy + y + 2, w[3]!);
    }
    px(ox, oy, w[3]!, TILE, 1);
    px(ox, oy + TILE - 2, w[0]!, TILE, 2);
  };

  // 1) Base: chão, paredes.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = at(tiles, x, y);
      if (ch === '#') wallTop(x, y);
      else if (ch === 'w' || ch === 't' || ch === 'b') wallFace(x, y);
      else floorTile(x, y);
    }
  }
  // Sombra das paredes no chão (oclusão de ambiente).
  for (let x = 0; x < W; x++) if (at(tiles, x, 2) !== '#') { g.fillStyle = 'rgba(8,4,16,0.45)'; g.fillRect(x * TILE, 2 * TILE, TILE, 3); }
  for (let y = 2; y < H - 1; y++) {
    if (at(tiles, 1, y) !== '#') { g.fillStyle = 'rgba(8,4,16,0.35)'; g.fillRect(TILE, y * TILE, 2, TILE); }
  }

  // 2) Decoração.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = at(tiles, x, y);
      const ox = x * TILE;
      const oy = y * TILE;
      switch (ch) {
        case 'c': {
          const a = pal.accent;
          px(ox, oy, a[1]!, TILE, TILE);
          for (let k = 0; k < 6; k++) px(ox + rng.int(0, 15), oy + rng.int(0, 15), a[0]!);
          if (at(tiles, x - 1, y) !== 'c') { px(ox, oy, pal.deco[1] ?? a[2]!, 2, TILE); px(ox + 2, oy, a[0]!, 1, TILE); }
          if (at(tiles, x + 1, y) !== 'c') { px(ox + 14, oy, pal.deco[1] ?? a[2]!, 2, TILE); px(ox + 13, oy, a[0]!, 1, TILE); }
          if ((x + y) % 2 === 0) { px(ox + 7, oy + 6, a[2]!, 2, 4); px(ox + 6, oy + 7, a[2]!, 4, 2); }
          break;
        }
        case 'g': {
          const a = PALETTES.courtyard!.accent;
          for (let k = 0; k < 9; k++) {
            const gx = ox + rng.int(1, 14);
            const gy = oy + rng.int(3, 14);
            px(gx, gy, a[1]!, 1, 2);
            px(gx, gy - 1, a[2]!);
            if (rng.chance(0.4)) px(gx + 1, gy - 2, a[3]!);
          }
          break;
        }
        case 'x': {
          const d = pal.deco;
          for (let k = 0; k < 4; k++) {
            const bx = ox + rng.int(2, 12);
            const by = oy + rng.int(4, 13);
            px(bx, by, d[1]!, rng.int(2, 3), 1);
            px(bx, by + 1, d[0]!, 2, 1);
            if (rng.chance(0.5)) px(bx + 1, by - 1, d[2]!);
          }
          break;
        }
        case 'l': {
          const fire = PALETTES.forge!.accent;
          px(ox, oy, fire[0]!, TILE, TILE);
          px(ox + 1, oy + 1, fire[1]!, TILE - 2, TILE - 2);
          for (let k = 0; k < 10; k++) px(ox + rng.int(2, 13), oy + rng.int(2, 13), fire[2]!, 2, 1);
          for (let k = 0; k < 4; k++) px(ox + rng.int(3, 12), oy + rng.int(3, 12), fire[3]!);
          lights.push(lightFor(ch, ox, oy, false)!);
          break;
        }
        case 'r': {
          const v = PALETTES.rupture!.accent;
          g.strokeStyle = v[2]!;
          g.lineWidth = 1;
          g.beginPath();
          g.arc(ox + 8, oy + 8, 5.5, 0, Math.PI * 2);
          g.stroke();
          px(ox + 8, oy + 3, v[3]!, 1, 10);
          px(ox + 4, oy + 8, v[3]!, 8, 1);
          px(ox + 6, oy + 5, v[3]!);
          px(ox + 10, oy + 11, v[3]!);
          lights.push(lightFor(ch, ox, oy, false)!);
          break;
        }
        case 'p': {
          const w = pal.wall;
          g.fillStyle = 'rgba(8,4,16,0.5)';
          g.beginPath();
          g.ellipse(ox + 9, oy + 13, 7, 3, 0, 0, Math.PI * 2);
          g.fill();
          px(ox + 3, oy - 8, w[2]!, 10, 20);
          px(ox + 3, oy - 8, w[3]!, 2, 20);
          px(ox + 11, oy - 8, w[1]!, 2, 20);
          px(ox + 2, oy - 10, w[3]!, 12, 3);
          px(ox + 2, oy - 8, w[1]!, 12, 1);
          px(ox + 2, oy + 10, w[1]!, 12, 3);
          break;
        }
        case 'k': {
          for (const [dx, hgt] of [[4, 5], [8, 7], [11, 4]] as const) {
            px(ox + dx, oy + 14 - hgt, '#e8dcc0', 2, hgt);
            px(ox + dx, oy + 14 - hgt, '#fff2b0', 1, 1);
          }
          lights.push(lightFor(ch, ox, oy, false)!);
          break;
        }
        case 't': {
          px(ox + 6, oy + 7, '#4a4a5e', 4, 2);
          px(ox + 7, oy + 4, '#76768e', 2, 6);
          px(ox + 7, oy + 3, '#2a2a36', 2, 1);
          lights.push(lightFor(ch, ox, oy, false)!);
          break;
        }
        case 'b': {
          const a = PALETTES.hall!.accent;
          const gold = '#e8b84a';
          px(ox + 3, oy + 1, gold, 10, 1);
          px(ox + 4, oy + 2, a[1]!, 8, 12);
          px(ox + 4, oy + 2, a[2]!, 1, 12);
          px(ox + 11, oy + 2, a[0]!, 1, 12);
          px(ox + 7, oy + 5, gold, 2, 4);
          px(ox + 6, oy + 6, gold, 4, 1);
          px(ox + 4, oy + 14, a[1]!, 3, 2);
          px(ox + 9, oy + 14, a[1]!, 3, 2);
          break;
        }
        case 'E':
        case 'D': {
          const grad = g.createLinearGradient(ch === 'E' ? ox : ox + TILE, 0, ch === 'E' ? ox + TILE : ox, 0);
          grad.addColorStop(0, 'rgba(4,2,8,0.95)');
          grad.addColorStop(1, 'rgba(4,2,8,0)');
          g.fillStyle = grad;
          g.fillRect(ox, oy, TILE, TILE);
          break;
        }
        default:
          break;
      }
    }
  }

  const { dark, glow } = bakeLight(W * TILE, H * TILE, view.ambient, lights);
  return { floor: c, dark, glow, lights, hd: 1 };
}

interface KitRect { x: number; y: number; w: number; h: number }
/** Atlas de uma zona gerado por scripts/art/roomkit.mjs (src/assets/rooms/<zona>.json). */
export interface RoomKitData {
  tile: number;
  walls: (KitRect & KitPiece)[];
  rock: (KitRect & KitPiece)[];
  floor: (KitRect & { name: string; weight: number; cells: number })[];
  objects: Record<string, KitRect & { ax: number; ay: number }>;
  chars: Record<string, { obj?: string; floor?: string }>;
}
export interface RoomKit { data: RoomKitData; image: CanvasImageSource }

/** Luz de cada caractere da sala (a posição sai da casa); igual nas salas por código e com kit. */
function lightFor(ch: string, ox: number, oy: number, hd: boolean): Light | null {
  switch (ch) {
    case 'l': return { x: ox + 8, y: oy + 8, r: 42, i: 0.55, color: '#ff6a20', kind: 'lava' };
    case 'r': return { x: ox + 8, y: oy + 8, r: 30, i: 0.4, color: hd ? '#ff7a30' : '#b070ff', kind: 'rune' };
    case 'k': return { x: ox + 8, y: oy + 6, r: 36, i: 0.55, color: '#ffb060', kind: 'candle' };
    case 't': return { x: ox + 8, y: oy + (hd ? 6 : 12), r: 84, i: 0.95, color: '#ffa850', kind: 'torch' };
    default: return null;
  }
}

/**
 * Sala montada com o kit da zona, em alta definição (64 px de arte por casa de 16 px lógicos):
 * muralhas pelas peças de canto (roomKit.ts), chão com lajes sorteadas e alguns blocos 2×2 (cinza, fuligem,
 * mato, ossos, corrente), objetos por caractere. O miolo da muralha fica transparente: a rocha aparece por trás.
 */
export function buildRoomHD(view: RoomView, kit: RoomKit): BuiltRoom {
  const { data, image } = kit;
  const S = data.tile;
  const hd = S / TILE;
  const tiles = view.tiles;
  const H = tiles.length;
  const W = tiles[0]?.length ?? 20;
  const c = makeCanvas(W * S, H * S);
  const g = ctx2d(c);
  g.imageSmoothingEnabled = false;
  const rng = new Rng(view.seed ^ hashStr(`${view.palette}:kit`));
  const blit = (r: KitRect, dx: number, dy: number, flip = false) => {
    if (!flip) { g.drawImage(image, r.x, r.y, r.w, r.h, Math.round(dx), Math.round(dy), r.w, r.h); return; }
    g.save();
    g.translate(Math.round(dx) + r.w, Math.round(dy));
    g.scale(-1, 1);
    g.drawImage(image, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    g.restore();
  };
  const singles = data.floor.filter((f) => f.cells === 1);
  const blocks = data.floor.filter((f) => f.cells === 2);

  // 1) Muralhas e lajes, na grade deslocada meia casa.
  const placed = layoutPieces(terrainOf(tiles), data.walls);
  const free: boolean[][] = Array.from({ length: H + 1 }, () => Array.from({ length: W + 1 }, () => false));
  for (const p of placed) {
    const dx = (p.i - 0.5) * S;
    const dy = (p.j - 0.5) * S;
    if (p.floor) {
      blit(singles[pickWeighted(singles, rng.next())]!, dx, dy);
      free[p.j]![p.i] = true;
    } else if (p.piece >= 0) {
      // Trechos retos repetem a mesma peça: espelhar por sorteio quebra o ritmo sem mudar o encaixe.
      const piece = data.walls[p.piece]!;
      blit(piece, dx, dy, mirrorable(piece.pattern) && rng.chance(0.5));
    }
  }
  // Casas com decoração não recebem bloco 2×2 por baixo (cada casa toca 4 peças da grade deslocada).
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(tiles, x, y) === '.') continue;
    for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) if (free[y + dj]) free[y + dj]![x + di] = false;
  }
  // 2) Blocos 2×2 espalhados (2 a 4 por sala).
  for (const [i, j] of placeBlocks(free, rng.int(2, 4), rng)) blit(blocks[pickWeighted(blocks, rng.next())]!, (i - 0.5) * S, (j - 0.5) * S);

  // 3) Chão especial por caractere (alinhado à casa: as juntas das lajes têm período de meia peça).
  const lights: Light[] = [];
  const objs: { y: number; draw: () => void }[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = at(tiles, x, y);
      const light = lightFor(ch, x * TILE, y * TILE, true);
      if (light) lights.push(light);
      const m = data.chars[ch];
      if (!m) continue;
      const floorTile = m.floor ? data.floor.find((f) => f.name === m.floor) : undefined;
      if (floorTile) blit(floorTile, x * S, y * S);
      const o = m.obj ? data.objects[m.obj] : undefined;
      if (!o) continue;
      // Objetos em pé com os pés perto da base da casa; os de parede e os rentes ao chão, no centro.
      const standing = o.ay > o.h * 0.75;
      const px = (x + 0.5) * S;
      const py = standing ? (y + 0.9) * S : (y + 0.5) * S;
      objs.push({ y: py, draw: () => blit(o, px - o.ax, py - o.ay) });
    }
  }
  // 4) Objetos de cima para baixo (o de baixo cobre o de cima).
  for (const o of objs.toSorted((a, b) => a.y - b.y)) o.draw();

  const { dark, glow } = bakeLight(W * TILE, H * TILE, view.ambient, lights, true);
  return { floor: c, dark, glow, lights, hd };
}

/** Rocha em alta definição que se repete sem emenda (bloco de 16×16 peças), para o entorno e o miolo da muralha. */
export function buildSurroundHD(kit: RoomKit, seed: number): HTMLCanvasElement {
  const { data, image } = kit;
  const S = data.tile;
  const N = 16;
  const block = rockBlock(N, data.rock, new Rng(seed ^ 0x51ab));
  const c = makeCanvas(N * S, N * S);
  const g = ctx2d(c);
  g.imageSmoothingEnabled = false;
  block.forEach((row, j) => row.forEach((k, i) => {
    const r = data.rock[k];
    if (r) g.drawImage(image, r.x, r.y, r.w, r.h, i * S, j * S, S, S);
  }));
  return c;
}

/**
 * Luz da sala num ponto (pixels lógicos), contínua e sem faixas: a mesma soma de `bakeLight`
 * (ambiente + cada luz caindo linearmente até o raio). Usada para tingir os personagens, que ficam
 * acima da camada de escuridão pontilhada (o pontilhado de 1 px lógico estraga sprites em alta definição).
 */
export function lightLevel(x: number, y: number, ambient: number, lights: readonly Light[]): number {
  let L = ambient;
  for (const l of lights) {
    const d = Math.hypot(x - l.x, (y - l.y) * 1.15);
    if (d < l.r) L += (1 - d / l.r) * l.i;
  }
  return Math.max(0, Math.min(1, L));
}

/** Multiplicador de brilho de um personagem na luz `level` (0..1), com piso para continuar legível. */
export function shadeFor(level: number, floor: number): number {
  return Math.max(floor, 1 - (1 - level) * 0.86);
}

/** Escuridão em faixas com pontilhado + brilho colorido aditivo. */
export function bakeLight(w: number, h: number, ambient: number, lights: Light[], smooth = false): { dark: HTMLCanvasElement; glow: HTMLCanvasElement } {
  const dark = makeCanvas(w, h);
  const glow = makeCanvas(w, h);
  const dx = ctx2d(dark);
  const gx = ctx2d(glow);
  const di = dx.createImageData(w, h);
  const gi = gx.createImageData(w, h);
  const BANDS = 5;
  const rgb = lights.map((l) => hexToRgb(l.color));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let L = ambient;
      let gr = 0;
      let gg = 0;
      let gb = 0;
      for (let k = 0; k < lights.length; k++) {
        const l = lights[k]!;
        const ddx = x - l.x;
        const ddy = (y - l.y) * 1.15;
        const d = Math.sqrt(ddx * ddx + ddy * ddy);
        if (d >= l.r) continue;
        const f = (1 - d / l.r) * l.i;
        L += f;
        const c = rgb[k]!;
        gr += c[0] * f; gg += c[1] * f; gb += c[2] * f;
      }
      const thr = BAYER4[(y & 3) * 4 + (x & 3)]!;
      // Quantiza em faixas, usando o Bayer para decidir a faixa nas transições.
      const lv = Math.min(1, L) * (BANDS - 1);
      const band = Math.floor(lv) + (lv - Math.floor(lv) > thr ? 1 : 0);
      // Sala com kit HD: luz contínua (o pontilhado de 1 px lógico vira xadrez sobre a arte de 4 px por px).
      const lit = smooth ? Math.min(1, L) : band / (BANDS - 1);
      const idx = (y * w + x) * 4;
      di.data[idx] = 6; di.data[idx + 1] = 2; di.data[idx + 2] = 14;
      // Arte do kit já vem pintada escura: escuridão máxima mais leve, para o chão continuar legível.
      di.data[idx + 3] = Math.round((1 - lit) * (smooth ? 0.7 : 0.86) * 255);
      const gl = Math.min(1, (gr + gg + gb) / 765);
      const gband = smooth ? gl : Math.floor(gl * 4 + (thr - 0.5) * 0.9) / 4;
      if (gband > 0) {
        const n = Math.max(1, gr + gg + gb) / 3;
        gi.data[idx] = Math.min(255, (gr / n) * 120);
        gi.data[idx + 1] = Math.min(255, (gg / n) * 120);
        gi.data[idx + 2] = Math.min(255, (gb / n) * 120);
        gi.data[idx + 3] = Math.round(Math.max(0, gband) * 0.45 * 255);
      }
    }
  }
  dx.putImageData(di, 0, 0);
  gx.putImageData(gi, 0, 0);
  return { dark, glow };
}

export const ELEMENT_COLOR: Record<string, number> = { phys: 0xf2ead8, fire: 0xff8a3a, cold: 0x7ad8ff, light: 0xffe866 };
export const RARITY_COLOR = [0xe8e8e8, 0x5a8cff, 0xffd84a];

export function hexNum(hex: string): number {
  return parseInt(hex.slice(1), 16);
}

export { darken, lighten };
