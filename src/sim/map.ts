import { DATA } from './data';
import { Rng, hash32 } from './rng';
import type { Checks, ZoneDef } from '../data/schemas';

export type MonsterTier = 'normal' | 'elite' | 'rare' | 'boss';

/** Conteúdo jogável: zona da campanha, zona dentro de um Círculo Infernal, ou covil da Ruptura. */
export interface ContentInfo {
  key: string;
  zone: ZoneDef;
  circle: number;
  level: number;
  resPenalty: number;
  quant: number;
  rarity: number;
  packBonus: number;
  checks: Checks;
  bonus: boolean;
  lair: boolean;
  rooms: [number, number];
  packs: [number, number];
  packSize: [number, number];
  /** Ondas de reforço por sala comum (mín., máx.). */
  waves: [number, number];
  /**
   * Raridade mais alta que o conteúdo dá. O teto da zona (`zones.json → rarityMax`) é a escada do começo e vale só na
   * campanha; Círculos e Covil não têm teto. Antes o teto vinha da zona base e os Círculos sobre o Pátio nunca davam
   * Primoroso (F1, parte 9).
   */
  rarityMax: number;
  /** Fervor do mapa (0 fora dos Círculos): o que ele soma já está nos campos acima. */
  fervor: number;
  /** Multiplicador de XP por abate do conteúdo (o Fervor sobe; 1 no resto). */
  xpMult: number;
  /** Raros a mais no mapa (o Fervor soma 1 a cada `zones.json → fervor.rareEvery` pontos), em salas comuns. */
  extraRares: number;
}

/** O que um nível de Fervor soma ao Círculo (a tela mostra antes de escolher; `contentFor` aplica). */
export interface FervorEffect {
  level: number;
  /** Grupos a mais por sala comum. */
  packs: number;
  /** Tamanho dos grupos ("aumentado", fração). */
  packSize: number;
  /** Raros a mais por mapa. */
  rares: number;
  /** Ondas a mais por sala comum. */
  waves: number;
  quant: number;
  rarity: number;
  xp: number;
  /** Checks de vida e DPS ("aumentado", fração). */
  checks: { life: number; dps: number };
}

/** Nível de Fervor válido (inteiro de 0 ao máximo dos dados). */
export function clampFervor(f: number): number {
  return Math.max(0, Math.min(DATA.zones.fervor.max, Math.floor(Number.isFinite(f) ? f : 0)));
}

/** Calor da sala (0 = a cor do bioma, 1 = só brasa) num nível de Fervor: um degrau por nível, até o teto. */
export function heatLevel(level: number, cfg: { perLevel: number; max: number } = DATA.rooms.fervorHeat): number {
  return Math.max(0, Math.min(cfg.max, level * cfg.perLevel));
}

export function fervorEffect(level: number): FervorEffect {
  const F = DATA.zones.fervor;
  const f = clampFervor(level);
  return {
    level: f,
    packs: Math.floor(f * F.perPoint.packs + 1e-9),
    packSize: f * F.perPoint.packSize,
    rares: Math.floor(f / F.rareEvery),
    waves: Math.floor(f / F.waveEvery),
    quant: f * F.perPoint.quant,
    rarity: f * F.perPoint.rarity,
    xp: f * F.perPoint.xp,
    checks: { life: f * F.checks.life, dps: f * F.checks.dps },
  };
}

/** Checks do conteúdo com o Fervor (vida e DPS sobem; resistências ficam). */
function fervorChecks(ch: Checks, fx: FervorEffect): Checks {
  if (fx.level === 0) return ch;
  return {
    ...ch,
    ...(ch.life !== undefined ? { life: Math.round(ch.life * (1 + fx.checks.life)) } : {}),
    ...(ch.dps !== undefined ? { dps: Math.round(ch.dps * (1 + fx.checks.dps)) } : {}),
  };
}

/** A raridade mais alta que o sorteio de drop conhece (o tamanho de items.json → rarityWeights). */
export const TOP_RARITY = DATA.items.rarityWeights.length - 1;

/** Zona com bônus de drop nos Círculos (gira a cada período); `zones`: as zonas dos Círculos nesta versão. */
export function bonusZoneAt(tick: number, seed: number, zones: readonly string[] = DATA.zones.circleZones): string {
  const period = Math.floor(tick / (DATA.config.bonusZoneMinutes * 60 * DATA.config.tickRate));
  return zones[hash32(seed, period, 77) % zones.length] ?? zones[0] ?? 'z1';
}

/**
 * `bonusZones`: zonas dos Círculos nesta versão (a zona com bônus de drop é sorteada entre elas). `fervor`: só vale nos
 * Círculos (na campanha e no Covil é ignorado).
 */
export function contentFor(zoneId: string, circle: number, tick: number, seed: number, bonusZones: readonly string[] = DATA.zones.circleZones, fervor = 0): ContentInfo {
  if (zoneId === DATA.zones.ruptureBoss.id) {
    const z = DATA.zones.ruptureBoss;
    return {
      key: z.id, zone: z, circle: 0, level: z.level, resPenalty: z.resPenalty ?? 0, quant: 0.3, rarity: 0.5,
      packBonus: 0, checks: z.checks, bonus: false, lair: true, rooms: z.rooms, packs: z.packs, packSize: z.packSize, waves: [0, 0],
      rarityMax: TOP_RARITY, fervor: 0, xpMult: 1, extraRares: 0,
    };
  }
  const zone = DATA.zoneById.get(zoneId);
  if (!zone) throw new Error(`Zona desconhecida: ${zoneId}`);
  if (circle <= 0) {
    return {
      key: zone.id, zone, circle: 0, level: zone.level, resPenalty: 0, quant: 0, rarity: 0, packBonus: 0,
      checks: zone.checks, bonus: false, lair: false, rooms: zone.rooms, packs: zone.packs, packSize: zone.packSize,
      waves: zone.waves ?? [0, 0], rarityMax: Math.min(zone.rarityMax ?? TOP_RARITY, TOP_RARITY), fervor: 0, xpMult: zone.xpMult ?? 1, extraRares: 0,
    };
  }
  const c = DATA.zones.circles.find((x) => x.n === circle);
  if (!c) throw new Error(`Círculo desconhecido: ${circle}`);
  const bonus = bonusZoneAt(tick, seed, bonusZones) === zone.id;
  const bz = DATA.zones.bonusZone;
  const fx = fervorEffect(fervor);
  const size = (n: number): number => Math.round(n * (1 + fx.packSize));
  const waves = (c.waveBonus ?? 0) + fx.waves;
  return {
    key: `${zone.id}@${circle}`, zone, circle, level: c.level, resPenalty: c.resPenalty,
    quant: c.quant + (bonus ? bz.quant : 0) + fx.quant, rarity: c.rarity + (bonus ? bz.rarity : 0) + fx.rarity,
    packBonus: c.packBonus + fx.packs,
    checks: fervorChecks(c.checks, fx), bonus, lair: false, rooms: c.rooms, packs: c.packs,
    packSize: fx.level === 0 ? c.packSize : [size(c.packSize[0]), size(c.packSize[1])],
    waves: [(zone.waves?.[0] ?? 0) + waves, (zone.waves?.[1] ?? 0) + waves],
    rarityMax: TOP_RARITY, // Círculo segue a regra dos Círculos, não a escada da zona base
    fervor: fx.level, xpMult: 1 + fx.xp, extraRares: fx.rares,
  };
}

export interface PackPlan {
  kind: string;
  tier: MonsterTier;
  count: number;
  x: number;
  y: number;
  mods: string[];
  /** Só chefe de Círculo: piso do multiplicador de vida (zones.json → circles[].bossHp). */
  hpFloor?: number;
}

export interface RoomPlan {
  prefab: string;
  tiles: string[];
  boss: boolean;
  packs: PackPlan[];
  /** Ondas de reforço (cada uma, uma lista de pacotes que entram pelas portas). */
  waves: PackPlan[][];
  obstacles: { x: number; y: number }[];
}

export interface MapPlan {
  content: ContentInfo;
  seed: number;
  biome: string;
  rooms: RoomPlan[];
  /** Mapa de aprendizado (zona com `gentleMaps`): só monstros comuns fora do chefe, guardas de cofre inclusive. */
  gentle: boolean;
}

const WALKABLE = new Set(['.', 'c', 'g', 'r', 'x', 'l', 'k']);
const SPAWNABLE = new Set(['.', 'c', 'g', 'r', 'x']);

/** Espelha o interior da sala (linhas 2..h-2 e colunas 1..w-2), mantendo paredes, entrada e saída. */
export function mirrorPrefab(rows: readonly string[], flipX: boolean, flipY: boolean): string[] {
  const h = rows.length;
  const grid = rows.map((r) => r.split(''));
  const out = grid.map((r) => [...r]);
  for (let y = 2; y < h - 1; y++) {
    // Linhas internas 2..h-2: espelho vertical mapeia y -> h - y.
    const srcY = flipY ? h - y : y;
    const src = grid[srcY];
    const row = out[y];
    if (!src || !row) continue;
    const w = src.length;
    for (let x = 1; x < w - 1; x++) {
      const sx = flipX ? w - 1 - x : x;
      row[x] = src[sx] ?? '.';
    }
  }
  return out.map((r) => r.join(''));
}

/**
 * Sorteia as peças variáveis da sala (`rooms.json → variants`): `each` sorteia casa por casa; os outros sorteiam uma vez
 * por sala para todas as casas daquele caractere. Sorteio à parte do mapa, com semente própria por sala.
 * Um pilar sorteado nunca encosta em outro pilar (nem na diagonal): dois pilares juntos fazem um canto onde a heroína,
 * que anda em linha reta até a saída, fica presa. Nesse caso ele vira entulho, que não bloqueia.
 */
export function resolveVariants(rows: readonly string[], rng: Rng): string[] {
  const V = DATA.rooms.variants;
  const group = new Map<string, string>();
  const draw = (ch: string): string => rng.weighted(V[ch]!.pick, (p) => p[1])[0];
  const grid = rows.map((row) => row.split(''));
  const drawn: [number, number][] = [];
  grid.forEach((row, y) => row.forEach((ch, x) => {
    const v = V[ch];
    if (!v) return;
    let g = v.each ? undefined : group.get(ch);
    if (g === undefined) { g = draw(ch); if (!v.each) group.set(ch, g); }
    row[x] = g;
    drawn.push([x, y]);
  }));
  for (const [x, y] of drawn) {
    if (grid[y]![x] !== OBSTACLE) continue;
    let touches = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && grid[y + dy]?.[x + dx] === OBSTACLE) touches = true;
    if (touches) grid[y]![x] = DEBRIS;
  }
  return grid.map((row) => row.join(''));
}

/**
 * Troca a sala `i` do plano pelo desenho especial `name` (proposta de salas, 3.2: cofre, nicho, emboscada) e devolve o
 * ponto `v` (centro da casa), onde fica o baú ou o altar. A peça marcante, se estava nessa sala, vai junto.
 */
export function useSpecialPrefab(plan: MapPlan, i: number, name: string): { x: number; y: number } {
  const room = plan.rooms[i];
  const raw = DATA.rooms.specialPrefabs[name];
  if (!room || !raw) throw new Error(`Sala especial ${name} na sala ${i}`);
  let tiles = resolveVariants(raw, new Rng(hash32(plan.seed, i, 0x73706563)));
  const landmark = DATA.rooms.biomes[plan.biome]?.landmark;
  if (landmark && room.tiles.some((r) => r.includes('o'))) tiles = stampLandmark(tiles, landmark);
  room.prefab = name;
  room.tiles = tiles;
  room.obstacles = findObstacles(tiles);
  const y = tiles.findIndex((r) => r.includes('v'));
  return { x: (tiles[y]?.indexOf('v') ?? 10) + 0.5, y: Math.max(0, y) + 0.5 };
}

/** Casas que o carimbo da peça marcante pode cobrir: chão e enfeites rentes (nunca pilar, vela, muralha ou porta). */
const STAMPABLE = new Set(['.', 'x', 'g', 'c', 'r']);

/**
 * Põe o carimbo da peça marcante na sala: na janela mais perto do meio, fora das linhas das portas (a passagem da
 * heroína), cobrindo o mínimo de enfeite. Sem janela livre, a sala fica como está.
 */
export function stampLandmark(rows: readonly string[], stamp: readonly string[]): string[] {
  const H = rows.length;
  const W = rows[0]?.length ?? 0;
  const h = stamp.length;
  const w = stamp[0]?.length ?? 0;
  const doorRows = new Set<number>();
  rows.forEach((r, y) => { if (r[0] === 'E' || r[W - 1] === 'D') doorRows.add(y); });
  let best: { x: number; y: number; score: number } | null = null;
  for (let y = 2; y + h <= H - 1; y++) {
    if ([...Array(h).keys()].some((k) => doorRows.has(y + k))) continue;
    for (let x = 1; x + w <= W - 1; x++) {
      let covered = 0;
      let ok = true;
      for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) {
        const ch = rows[y + j]![x + i]!;
        if (!STAMPABLE.has(ch)) { ok = false; break; }
        if (ch !== '.') covered++;
      }
      if (!ok) continue;
      const score = covered * 4 + Math.abs(x + w / 2 - W / 2) + Math.abs(y + h / 2 - H / 2) * 0.5;
      if (!best || score < best.score) best = { x, y, score };
    }
  }
  if (!best) return [...rows];
  const at = best;
  return rows.map((row, y) => {
    if (y < at.y || y >= at.y + h) return row;
    const s = stamp[y - at.y]!;
    return row.slice(0, at.x) + s + row.slice(at.x + w);
  });
}

/** Pilar (obstáculo redondo na luta) e entulho (enfeite que não bloqueia), pela legenda de `rooms.json`. */
const OBSTACLE = 'p';
const DEBRIS = 'x';

export function isWalkable(tiles: readonly string[], x: number, y: number): boolean {
  const ch = tiles[Math.floor(y)]?.[Math.floor(x)];
  return ch !== undefined && WALKABLE.has(ch);
}

/**
 * `withBoss` falso: o mapa termina na última sala comum (zona com `bossFromMap`, antes do mapa do chefe).
 * `gentle`: mapa de aprendizado, sem elite nem raro (os sorteios acontecem igual; só o tier vira comum).
 */
export function buildMapPlan(content: ContentInfo, seed: number, withBoss = true, gentle = false): MapPlan {
  const rng = new Rng(hash32(seed, 0x6d6170));
  const zone = content.zone;
  const biome = DATA.rooms.biomes[zone.biome];
  if (!biome) throw new Error(`Bioma desconhecido ${zone.biome}`);
  const nRooms = rng.int(content.rooms[0], content.rooms[1]);
  const rooms: RoomPlan[] = [];
  // Peça marcante da zona (proposta de salas, 3.3): numa sala comum por mapa, com sorteio à parte; se a sala sorteada
  // não comporta o carimbo (pilares no caminho), vai para a próxima sala comum.
  const landmarkRoom = biome.landmark && nRooms > 1 ? new Rng(hash32(seed, 0x6c616e64)).int(0, nRooms - 2) : -1;
  let landmarkDone = false;
  for (let i = 0; i < nRooms; i++) {
    const boss = withBoss && i === nRooms - 1;
    const prefab = boss ? biome.boss : rng.pick(biome.rooms);
    const raw = DATA.rooms.prefabs[prefab];
    if (!raw) throw new Error(`Sala desconhecida ${prefab}`);
    const resolved = resolveVariants(mirrorPrefab(raw, rng.chance(0.5), rng.chance(0.5)), new Rng(hash32(seed, i, 0x76617269)));
    let tiles = resolved;
    if (biome.landmark && landmarkRoom >= 0 && i >= landmarkRoom && !landmarkDone && !boss) {
      tiles = stampLandmark(resolved, biome.landmark);
      landmarkDone = tiles !== resolved && tiles.some((row, y) => row !== resolved[y]);
    }
    const packs = planPacks(rng, content, tiles, boss);
    const waves = boss ? [] : planWaves(rng, content);
    if (gentle) for (const p of [...packs, ...waves.flat()]) if (p.tier === 'elite' || p.tier === 'rare') { p.tier = 'normal'; p.mods = []; }
    rooms.push({ prefab, tiles, boss, packs, waves, obstacles: findObstacles(tiles) });
  }
  // Nenhuma sala do sorteio em diante comportou o carimbo: tenta as de antes (o carimbo não tem pilar, então os
  // obstáculos e os grupos já sorteados não mudam).
  if (biome.landmark && landmarkRoom > 0 && !landmarkDone) {
    for (const r of rooms.slice(0, landmarkRoom)) {
      if (r.boss) continue;
      const stamped = stampLandmark(r.tiles, biome.landmark);
      if (stamped.every((row, y) => row === r.tiles[y])) continue;
      r.tiles = stamped;
      break;
    }
  }
  if (!gentle) addExtraRares(content, seed, rooms);
  return { content, seed, biome: zone.biome, rooms, gentle };
}

/** Ondas de reforço: 1 ou 2 pacotes por onda, entrando pelas portas (esquerda ou direita, no meio da altura). */
function planWaves(rng: Rng, c: ContentInfo): PackPlan[][] {
  const zone = c.zone;
  const n = rng.int(c.waves[0], c.waves[1]);
  const waves: PackPlan[][] = [];
  for (let w = 0; w < n; w++) {
    const packs: PackPlan[] = [];
    const nPacks = rng.int(1, 2);
    for (let k = 0; k < nPacks; k++) {
      const left = rng.chance(0.5);
      const roll = rng.next();
      const tier: MonsterTier = roll < zone.eliteChance ? 'elite' : 'normal';
      packs.push({ kind: rng.pick(zone.families), tier, count: rng.int(c.packSize[0], c.packSize[1]), x: left ? 1.6 : 18.4, y: 5.5 + rng.next(), mods: [] });
    }
    waves.push(packs);
  }
  return waves;
}

function findObstacles(tiles: readonly string[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  tiles.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === 'p') out.push({ x: x + 0.5, y: y + 0.5 });
  });
  return out;
}

function spawnCells(tiles: readonly string[], minX: number): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  tiles.forEach((row, y) => {
    if (y < 2 || y >= tiles.length - 1) return;
    for (let x = Math.max(1, minX); x < row.length - 1; x++) if (SPAWNABLE.has(row[x] ?? '#')) cells.push({ x: x + 0.5, y: y + 0.5 });
  });
  return cells;
}

/**
 * Raros do Fervor: cada um num grupo próprio, numa sala comum sorteada. Sorteio à parte (outra semente), para o mapa
 * sem Fervor sair igual ao de antes.
 */
function addExtraRares(content: ContentInfo, seed: number, rooms: RoomPlan[]): void {
  const normal = rooms.filter((r) => !r.boss);
  if (content.extraRares <= 0 || normal.length === 0) return;
  const rng = new Rng(hash32(seed, 0x72617265));
  for (let i = 0; i < content.extraRares; i++) {
    const room = rng.pick(normal);
    const cells = spawnCells(room.tiles, 5);
    if (cells.length === 0) continue;
    const cell = rng.pick(cells);
    room.packs.push(rarePack(rng, content.zone, cell));
  }
}

/** Grupo raro: 2–4 monstros com 1–2 modificadores de raro (a mesma ordem de sorteio de `planPacks`). */
function rarePack(rng: Rng, zone: ZoneDef, cell: { x: number; y: number }): PackPlan {
  const count = 1 + rng.int(1, 3);
  const mods: string[] = [];
  const pool = DATA.monsters.rareMods.map((m) => m.id);
  const n = rng.int(1, 2);
  for (let k = 0; k < n; k++) {
    const m = rng.pick(pool);
    if (!mods.includes(m)) mods.push(m);
  }
  return { kind: rng.pick(zone.families), tier: 'rare', count, x: cell.x, y: cell.y, mods };
}

function planPacks(rng: Rng, c: ContentInfo, tiles: readonly string[], boss: boolean): PackPlan[] {
  const zone = c.zone;
  const packs: PackPlan[] = [];
  const cells = spawnCells(tiles, boss ? 8 : 5);
  if (cells.length === 0) return packs;
  if (boss) {
    const floor = c.circle > 0 ? DATA.zones.circles.find((x) => x.n === c.circle)?.bossHp : undefined;
    packs.push({ kind: zone.boss, tier: 'boss', count: 1, x: 14.5, y: 6, mods: [], ...(floor ? { hpFloor: floor } : {}) });
    // Uma guarda pequena junto do boss.
    const cell = rng.pick(cells);
    packs.push({ kind: rng.pick(zone.families), tier: 'normal', count: rng.int(2, 3), x: cell.x, y: cell.y, mods: [] });
    return packs;
  }
  const nPacks = rng.int(c.packs[0], c.packs[1]) + c.packBonus;
  const used: { x: number; y: number }[] = [];
  for (let i = 0; i < nPacks; i++) {
    let cell = rng.pick(cells);
    for (let tries = 0; tries < 8; tries++) {
      const candidate = rng.pick(cells);
      if (used.every((u) => Math.hypot(u.x - candidate.x, u.y - candidate.y) > 3)) { cell = candidate; break; }
    }
    used.push(cell);
    const roll = rng.next();
    const tier: MonsterTier = roll < zone.rareChance ? 'rare' : roll < zone.rareChance + zone.eliteChance ? 'elite' : 'normal';
    if (tier === 'rare') {
      packs.push(rarePack(rng, zone, cell));
      continue;
    }
    const count = rng.int(c.packSize[0], c.packSize[1]);
    packs.push({ kind: rng.pick(zone.families), tier, count, x: cell.x, y: cell.y, mods: [] });
  }
  return packs;
}
