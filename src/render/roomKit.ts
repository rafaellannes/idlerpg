/**
 * Montagem das salas com o kit de peças do PixelLab (grade dupla, "Wang de cantos").
 *
 * Cada casa da sala (os caracteres de rooms.json) vira um terreno: piso, topo da muralha ou face da muralha.
 * As peças desenhadas ficam deslocadas meia casa: a peça (i, j) cobre os cantos das casas (i-1, j-1) a (i, j) e
 * é escolhida pelo padrão 4×4 do kit (miolo 2×2 = os cantos, anel de fora = vizinhança, 255 = tanto faz).
 * Entre peças que servem, vence a mais específica (o kit tem "gêmeas" que só diferem no anel de fora).
 * Sem PixiJS e sem DOM: testável.
 */
import type { Rng } from '../sim/rng';

/** Mesma codificação do kit: piso (lower), topo da muralha (upper), face da muralha (transition). */
export const PISO = 0;
export const TOPO = 1;
export const FACE = 2;
export type Terrain = typeof PISO | typeof TOPO | typeof FACE;

/** Valor do padrão que aceita qualquer terreno. */
export const QUALQUER = 255;

export interface KitPiece {
  /** 16 valores, linha a linha (linha 0 = acima da peça; miolo 2×2 = cantos NW, NE, SW, SE). */
  readonly pattern: readonly number[];
}

/** Terreno de cada casa: '#' topo, 'w'/'t'/'b' face; o resto é chão (objetos ficam por cima). */
export function terrainOf(tiles: readonly string[]): Terrain[][] {
  const T: Terrain[][] = tiles.map((row) => [...row].map((ch): Terrain => (ch === '#' ? TOPO : ch === 'w' || ch === 't' || ch === 'b' ? FACE : PISO)));
  // Muralha com chão logo abaixo mostra a face (passagem aberta na parede lateral, por exemplo):
  // o kit só desenha a borda de baixo de uma muralha através de uma face.
  for (let y = 0; y < T.length - 1; y++) {
    const row = T[y]!;
    for (let x = 0; x < row.length; x++) if (row[x] === TOPO && T[y + 1]![x] === PISO) row[x] = FACE;
  }
  return T;
}

/** Terreno de uma casa; fora da sala é rocha (topo). */
export function terrainAt(T: readonly (readonly Terrain[])[], x: number, y: number): Terrain {
  return T[y]?.[x] ?? TOPO;
}

/** Os 16 terrenos em volta da peça (i, j): casas (i-2..i+1, j-2..j+1), lidos por `get`. */
export function sampleWith(get: (x: number, y: number) => number, i: number, j: number): number[] {
  const s: number[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) s.push(get(i - 2 + c, j - 2 + r));
  return s;
}

export function sampleAt(T: readonly (readonly Terrain[])[], i: number, j: number): number[] {
  return sampleWith((x, y) => terrainAt(T, x, y), i, j);
}

/** Índice da peça mais específica que serve na amostra, ou -1 se nenhuma serve. */
export function matchPiece(sample: readonly number[], pieces: readonly KitPiece[]): number {
  let best = -1;
  let bestScore = -1;
  pieces.forEach((p, k) => {
    let score = 0;
    for (let n = 0; n < 16; n++) {
      const v = p.pattern[n]!;
      if (v === QUALQUER) continue;
      if (v !== sample[n]) return;
      score++;
    }
    if (score > bestScore) { best = k; bestScore = score; }
  });
  return best;
}

export interface Placed { i: number; j: number; piece: number; floor: boolean }

/**
 * Peças da sala inteira: (W+1)×(H+1) posições, a peça (i, j) com o canto de cima à esquerda em
 * ((i - 0.5) × casa, (j - 0.5) × casa). `floor` marca as peças só de chão (recebem variação de laje).
 */
export function layoutPieces(T: readonly (readonly Terrain[])[], pieces: readonly KitPiece[]): Placed[] {
  const H = T.length;
  const W = T[0]?.length ?? 0;
  const out: Placed[] = [];
  for (let j = 0; j <= H; j++) {
    for (let i = 0; i <= W; i++) {
      const s = sampleAt(T, i, j);
      const floor = s[5] === PISO && s[6] === PISO && s[9] === PISO && s[10] === PISO;
      out.push({ i, j, piece: matchPiece(s, pieces), floor });
    }
  }
  return out;
}

/**
 * Bloco de rocha que se repete sem emenda: terreno n×n periódico (0 = entulho, 1 = blocos de muralha), com
 * `upper` de chance de bloco, suavizado uma vez para formar manchas em vez de ruído. Devolve a peça de cada
 * posição do bloco (a leitura dá a volta nas bordas, então o bloco fecha consigo mesmo).
 */
export function rockBlock(n: number, pieces: readonly KitPiece[], rng: Rng, upper = 0.35): number[][] {
  const raw = Array.from({ length: n }, () => Array.from({ length: n }, () => (rng.chance(upper) ? 1 : 0)));
  const at = (g: number[][], x: number, y: number) => g[((y % n) + n) % n]![((x % n) + n) % n]!;
  const V = raw.map((row, y) => row.map((_, x) => {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += at(raw, x + dx, y + dy);
    return sum >= 4 ? 1 : 0;
  }));
  return Array.from({ length: n }, (_row, j) => Array.from({ length: n }, (_col, i) => matchPiece(sampleWith((x, y) => at(V, x, y), i, j), pieces)));
}

/** Índice sorteado com peso (`r` em [0, 1)); itens de peso 0 nunca saem. */
export function pickWeighted(items: readonly { weight: number }[], r: number): number {
  const total = items.reduce((a, it) => a + Math.max(0, it.weight), 0);
  let acc = r * total;
  for (let k = 0; k < items.length; k++) {
    const w = Math.max(0, items[k]!.weight);
    if (w > 0 && acc < w) return k;
    acc -= w;
  }
  return items.findLastIndex((it) => it.weight > 0);
}

/**
 * Até `count` blocos 2×2 em posições livres (`free[j][i]`), sem sobrepor: devolve o canto de cima à esquerda de cada um.
 * As posições usadas deixam de ser livres.
 */
export function placeBlocks(free: boolean[][], count: number, rng: Rng): [number, number][] {
  const out: [number, number][] = [];
  const ok = (i: number, j: number) => !!(free[j]?.[i] && free[j]?.[i + 1] && free[j + 1]?.[i] && free[j + 1]?.[i + 1]);
  const spots: [number, number][] = [];
  for (let j = 0; j < free.length; j++) for (let i = 0; i < (free[j]?.length ?? 0); i++) if (ok(i, j)) spots.push([i, j]);
  for (let tries = 0; out.length < count && spots.length && tries < 200; tries++) {
    const [i, j] = spots[rng.int(0, spots.length - 1)]!;
    if (!ok(i, j)) continue;
    out.push([i, j]);
    for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) free[j + dj]![i + di] = false;
  }
  return out;
}

/** A peça encaixa igual espelhada na horizontal (padrão simétrico): pode ser espelhada por sorteio para quebrar a repetição. */
export function mirrorable(pattern: readonly number[]): boolean {
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) if (pattern[r * 4 + c] !== pattern[r * 4 + 3 - c]) return false;
  return true;
}
