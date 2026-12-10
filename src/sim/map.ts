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
      waves: zone.waves ?? [0, 0], rarityMax: Math.min(zone.rarityMax ?? TOP_RARITY, TOP_RARITY), fervor: 0, xpMult: 1, extraRares: 0,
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
  for (let i = 0; i < nRooms; i++) {
    const boss = withBoss && i === nRooms - 1;
    const prefab = boss ? biome.boss : rng.pick(biome.rooms);
    const raw = DATA.rooms.prefabs[prefab];
    if (!raw) throw new Error(`Sala desconhecida ${prefab}`);
    const tiles = mirrorPrefab(raw, rng.chance(0.5), rng.chance(0.5));
    const packs = planPacks(rng, content, tiles, boss);
    const waves = boss ? [] : planWaves(rng, content);
    if (gentle) for (const p of [...packs, ...waves.flat()]) if (p.tier === 'elite' || p.tier === 'rare') { p.tier = 'normal'; p.mods = []; }
    rooms.push({ prefab, tiles, boss, packs, waves, obstacles: findObstacles(tiles) });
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
