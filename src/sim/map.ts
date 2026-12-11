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
  /** A segunda regra do Círculo já vale (mapas concluídos nele). Quem monta é o jogo, que tem o contador. */
  late?: boolean;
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
  /** Obstáculos redondos (centro em casas): pilar com o raio padrão, peça marcante com o raio do bioma. */
  obstacles: Obstacle[];
}

export interface Obstacle { x: number; y: number; r?: number }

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
  const B = DATA.rooms.biomes[plan.biome];
  if (B?.landmark && room.tiles.some((r) => r.includes('o'))) tiles = stampLandmark(tiles, B.landmark, B.landmarkAbove);
  room.prefab = name;
  room.tiles = tiles;
  room.obstacles = findObstacles(tiles, DATA.rooms.biomes[plan.biome]?.landmarkBlock);
  const y = tiles.findIndex((r) => r.includes('v'));
  return { x: (tiles[y]?.indexOf('v') ?? 10) + 0.5, y: Math.max(0, y) + 0.5 };
}

/** Casas que o carimbo da peça marcante pode cobrir: chão e enfeites rentes (nunca pilar, vela, muralha ou porta). */
const STAMPABLE = new Set(['.', 'x', 'g', 'c', 'r']);

/**
 * Põe o carimbo da peça marcante na sala: na janela mais perto do meio, fora das linhas das portas (a passagem da
 * heroína), cobrindo o mínimo de enfeite. Sem janela livre, a sala fica como está.
 * `above`: só acima da passagem (o trono fica de costas para a muralha do fundo, nunca para a câmera).
 */
export function stampLandmark(rows: readonly string[], stamp: readonly string[], above = false): string[] {
  const H = rows.length;
  const W = rows[0]?.length ?? 0;
  const h = stamp.length;
  const w = stamp[0]?.length ?? 0;
  const doorRows = new Set<number>();
  rows.forEach((r, y) => { if (r[0] === 'E' || r[W - 1] === 'D') doorRows.add(y); });
  const firstDoor = Math.min(H, ...doorRows);
  let best: { x: number; y: number; score: number } | null = null;
  for (let y = 2; y + h <= H - 1; y++) {
    if ([...Array(h).keys()].some((k) => doorRows.has(y + k))) continue;
    if (above && y + h > firstDoor) continue;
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
      tiles = stampLandmark(resolved, biome.landmark, biome.landmarkAbove);
      landmarkDone = tiles !== resolved && tiles.some((row, y) => row !== resolved[y]);
    }
    const packs = planPacks(rng, content, tiles, boss);
    const waves = boss ? [] : planWaves(rng, content);
    if (gentle) for (const p of [...packs, ...waves.flat()]) if (p.tier === 'elite' || p.tier === 'rare') { p.tier = 'normal'; p.mods = []; }
    rooms.push({ prefab, tiles, boss, packs, waves, obstacles: findObstacles(tiles, biome.landmarkBlock) });
  }
  // Nenhuma sala do sorteio em diante comportou o carimbo: tenta as de antes (o carimbo não tem pilar, então os
  // obstáculos e os grupos já sorteados não mudam).
  if (biome.landmark && landmarkRoom > 0 && !landmarkDone) {
    for (const r of rooms.slice(0, landmarkRoom)) {
      if (r.boss) continue;
      const stamped = stampLandmark(r.tiles, biome.landmark, biome.landmarkAbove);
      if (stamped.every((row, y) => row === r.tiles[y])) continue;
      r.tiles = stamped;
      r.obstacles = findObstacles(stamped, biome.landmarkBlock);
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

/** Raio de um pilar (obstáculo sem raio próprio), em casas. */
const PILLAR_R = 0.55;

/**
 * Pilares e a peça marcante (`o`, poço ou trono). Sem a peça aqui, a heroína e os monstros andavam por cima dela e atrás
 * do encosto do trono, que fica desenhado no chão. `block` (rooms.json, bioma) dá o raio e o deslocamento do centro.
 */
function findObstacles(tiles: readonly string[], block?: { r: number; dy: number }): Obstacle[] {
  const out: Obstacle[] = [];
  tiles.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === 'p') out.push({ x: x + 0.5, y: y + 0.5 });
      else if (row[x] === 'o' && block) out.push({ x: x + 0.5, y: y + 0.5 + block.dy, r: block.r });
    }
  });
  return out;
}

/** Miolo da sala onde a heroína anda (o mesmo limite da fuga de perigo em combat.ts). */
const INNER = { x0: 1.5, x1: 18.5, y0: 2.6, y1: 10.4 } as const;

/**
 * Ponto de um evento sorteado na sala (Mercador, santuário, cofre, Ruptura) fora dos pilares e da peça marcante, com folga
 * para a heroína chegar nele. Sem isso o Mercador surgia em cima do trono, e o ponto dentro do obstáculo prendia a
 * heroína na sala limpa, andando contra ele (até 8 min numa sala, na medição de 2026-12-11). Ponto já livre fica igual.
 */
export function clearSpot(plan: MapPlan, room: number, x: number, y: number): { x: number; y: number } {
  const obs = plan.rooms[room]?.obstacles ?? [];
  const gap = DATA.config.heroRadius * 2;
  const free = (px: number, py: number) => obs.every((o) => Math.hypot(px - o.x, py - o.y) >= (o.r ?? PILLAR_R) + gap - 1e-9);
  const inner = (px: number, py: number) => ({
    x: Math.min(INNER.x1, Math.max(INNER.x0, px)),
    y: Math.min(INNER.y1, Math.max(INNER.y0, py)),
  });
  if (free(x, y)) return { x, y };
  const p = { x, y };
  for (let k = 0; k < 4 && !free(p.x, p.y); k++) {
    pushOutOf(p, obs, gap);
    Object.assign(p, inner(p.x, p.y));
  }
  if (free(p.x, p.y)) return p;
  // Empurrado contra a parede ou entre dois obstáculos: o ponto livre mais perto, em anéis em volta do sorteado.
  for (const step of [0.5, 1, 1.5, 2, 3, 4, 6]) {
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const q = inner(x + Math.cos(a) * step, y + Math.sin(a) * step);
      const d = Math.hypot(q.x - x, q.y - y);
      if (free(q.x, q.y) && d < bestD) { bestD = d; best = q; }
    }
    if (best) return best;
  }
  return p;
}

/** Onde fica o centro de quem anda na sala (os mesmos limites de moveHero e dos monstros em combat.ts). */
const WALK = { x0: 1.3, x1: 18.7, y0: 2.4, y1: 10.6 } as const;

/**
 * Para onde andar agora para chegar a `to` sem atravessar um obstáculo. Se a linha reta corta um obstáculo, devolve um
 * ponto ao lado dele, do lado que cabe na sala e dá o caminho mais curto. Recalculado a cada passo, isso contorna o
 * obstáculo. Sem isso, quem estava na quina entre o trono e o limite de cima da sala ficava preso andando contra os
 * dois (11 min numa sala, na medição de 2026-12-11). Linha livre: devolve `to`.
 */
export function steerAround(from: { x: number; y: number }, to: { x: number; y: number }, obstacles: readonly Obstacle[], radius: number): { x: number; y: number } {
  // Alvo encostado no obstáculo (o monstro tem raio menor): mira o ponto alcançável mais perto dele, do lado dele.
  const goal = { x: to.x, y: to.y };
  pushOutOf(goal, obstacles, radius);
  const dx = goal.x - from.x;
  const dy = goal.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: to.x, y: to.y };
  const ux = dx / len;
  const uy = dy / len;
  let hit: Obstacle | null = null;
  let hitT = Infinity;
  let hitR = 0;
  for (const o of obstacles) {
    const R = (o.r ?? PILLAR_R) + radius;
    const t = (o.x - from.x) * ux + (o.y - from.y) * uy;
    if (t <= 0 || t >= len) continue;
    const px = from.x + ux * t - o.x;
    const py = from.y + uy * t - o.y;
    if (px * px + py * py >= R * R || t >= hitT) continue;
    hit = o;
    hitT = t;
    hitR = R;
  }
  if (!hit) return { x: to.x, y: to.y };
  const m = hitR + 0.15;
  const a = { x: hit.x - uy * m, y: hit.y + ux * m };
  const b = { x: hit.x + uy * m, y: hit.y - ux * m };
  const fora = (p: { x: number; y: number }) => Math.max(0, WALK.x0 - p.x, p.x - WALK.x1) + Math.max(0, WALK.y0 - p.y, p.y - WALK.y1);
  // Lado fechado por outro obstáculo (o poço a duas casas de um pilar): conta como fora da sala.
  const fechado = (p: { x: number; y: number }) => obstacles.reduce((s, o) => s + Math.max(0, (o.r ?? PILLAR_R) + radius - Math.hypot(p.x - o.x, p.y - o.y)), 0);
  const custo = (p: { x: number; y: number }) => (fora(p) + fechado(p)) * 100 + Math.hypot(p.x - from.x, p.y - from.y) + Math.hypot(to.x - p.x, to.y - p.y);
  return custo(a) <= custo(b) ? a : b;
}

/** Empurra o ponto (de raio `radius`) para fora de cada obstáculo, na direção do centro do obstáculo para o ponto. */
export function pushOutOf(p: { x: number; y: number }, obstacles: readonly Obstacle[], radius: number): void {
  for (const o of obstacles) {
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.hypot(dx, dy);
    const min = (o.r ?? PILLAR_R) + radius;
    if (d < min && d > 0.0001) {
      p.x = o.x + (dx / d) * min;
      p.y = o.y + (dy / d) * min;
    }
  }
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
