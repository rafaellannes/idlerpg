import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { MapRun } from '../../src/sim/combat';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { heatLevel, type MonsterTier } from '../../src/sim/map';
import { resolveSkill } from '../../src/sim/skills';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { skillDef } from '../../src/sim/stats';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Vitrine da cor de ambiente: cada bioma desta versão, o pico e um Círculo com Fervor 0 e no máximo, em tela de
 * computador (1440) e de celular em pé (360). Capturas em art/raw/ambiente (fora do git), para comparar antes e depois.
 *   npm run test:browser -- ambiente
 */
const OUT = '../../art/raw/ambiente';
const SIZES = [{ name: '1440', w: 1440, h: 810 }, { name: '360', w: 360, h: 640 }] as const;
const SCENES = [
  { name: 'patio', zone: 'z1', circle: 0, fervor: 0, lair: false, peak: false },
  { name: 'salao', zone: 'z2', circle: 0, fervor: 0, lair: false, peak: false },
  { name: 'covil', zone: 'z1', circle: 0, fervor: 0, lair: true, peak: false },
  { name: 'pico', zone: 'z2', circle: 0, fervor: 0, lair: false, peak: true },
  { name: 'patio-fervor0-pico', zone: 'z1', circle: 1, fervor: 0, lair: false, peak: true },
  { name: 'patio-fervor-max-pico', zone: 'z1', circle: 1, fervor: DATA.zones.fervor.max, lair: false, peak: true },
  { name: 'salao-fervor0-pico', zone: 'z2', circle: 1, fervor: 0, lair: false, peak: true },
  { name: 'salao-fervor-max-pico', zone: 'z2', circle: 1, fervor: DATA.zones.fervor.max, lair: false, peak: true },
] as const;
type Scene = (typeof SCENES)[number];

const errors: string[] = [];
const originalError = console.error.bind(console);
let host: HTMLDivElement;

beforeAll(() => {
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;background:#000';
  document.body.append(host);
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); originalError(...a); };
});

afterAll(() => {
  console.error = originalError;
  host.remove();
});

describe.each(SIZES)('vitrine da cor de ambiente em $name', ({ name: size, w, h }) => {
  let arena: Arena;

  beforeAll(async () => {
    await page.viewport(w, h);
    host.style.width = `${w}px`;
    host.style.height = `${h}px`;
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
  });

  afterAll(() => arena.destroy());

  it.each(SCENES)('$name desenha sem erro', async (scene: Scene) => {
    // Arrange
    errors.length = 0;
    const s = await stage(arena, scene);
    const whirl = resolveSkill(skillDef('whirlwind'), 10, [], {});
    const target = scene.peak ? crowd(s.run, 60) : crowd(s.run, 4);

    // Act
    for (let t = 0; t < 8; t++) {
      if (scene.peak && t >= 5) s.run.cast(0, whirl, target);
      s.run.hero.hp = s.run.stats.life;
      s.g.tick();
      feed(arena, s.g);
      await wait(100);
    }
    await page.screenshot({ path: `${OUT}/${scene.name}-${size}.png`, element: host });

    s.run.mon.clear(); // sem golpes nem doenças, a tinta dela é só a da luz
    for (let t = 0; t < 8; t++) { s.run.hero.hp = s.run.stats.life; s.g.tick(); feed(arena, s.g); await wait(100); }

    // Assert
    expect(errors).toEqual([]);
    const info = arena.debugInfo();
    // A sala ganha cor (do bioma e do Fervor); a heroína só leva a cor dos próprios estados (golpe e fervor puxam para o
    // vermelho, com verde igual ao azul): nenhuma cor de ambiente tem verde igual ao azul.
    expect(info.floorTint).not.toBe(0xffffff);
    const [, g, b] = channels(info.heroTint!);
    expect(g).toBe(b);
    expect(info.heat).toBeCloseTo(heatLevel(scene.fervor), 2);
    expect(info.emberEdge! > 0).toBe(scene.fervor > 0);
    expect(s.run.plan.biome).toBe(scene.lair ? DATA.zones.ruptureBoss.biome : scene.zone === 'z1' ? 'courtyard' : 'hall');
  });
});

describe('troca de nível do Fervor', () => {
  it('a cor da sala anda aos poucos até o alvo, também com "Reduzir tremidas e flashes"', async () => {
    // Arrange
    await page.viewport(960, 540);
    host.style.width = '960px';
    host.style.height = '540px';
    const arena = await Arena.create(host, { reduceFx: () => true, damageNumbers: () => 'all', testMode: false });
    const s = await stage(arena, SCENES.find((c) => c.name === 'salao-fervor0-pico')!);
    const cold = arena.debugInfo().floorTint!;
    const warm = () => { const f = buildFrame(s.g)!; f.map.heat = DATA.rooms.fervorHeat.max; f.roomKey = `${f.roomKey}:${f.map.zone}:${scenes}`; f.room = null; arena.onFrame(f); };

    // Act
    warm();
    await wait(250);
    const mid = arena.debugInfo().heat!;
    await wait(2500);

    // Assert
    expect(mid).toBeGreaterThan(0.02);
    expect(mid).toBeLessThan(DATA.rooms.fervorHeat.max - 0.02);
    expect(arena.debugInfo().heat).toBeCloseTo(DATA.rooms.fervorHeat.max, 2);
    expect(arena.debugInfo().emberEdge).toBeCloseTo(DATA.rooms.fervorHeat.edge.alpha, 2);
    expect(arena.debugInfo().floorTint).not.toBe(cold);
    arena.destroy();
  });
});

// Helpers

function channels(c: number): number[] {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

const rooms = new RoomSender();
let scenes = 0;

interface Stage { g: Game; run: MapRun }

async function stage(arena: Arena, scene: Scene): Promise<Stage> {
  scenes++;
  const g = new Game(newGameState(5));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.level = 30;
  c.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
  if (scene.circle > 0) {
    c.progress.circles = true;
    c.fervor.auto = false;
    c.fervor.level[String(scene.circle)] = scene.fervor;
  }
  c.mapChoice = { zone: scene.zone, circle: scene.circle };
  c.autoMode = 'repeat'; // no "avançar", os Círculos seguem a zona com bônus e a cena trocaria de bioma
  if (scene.lair) g.s.pendingLair = true;
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.hero.hp = run.stats.life;
  run.hero.x = 7; run.hero.y = 6.5;
  feed(arena, g);
  await wait(2200); // arte da zona, transição da sala e da cor
  return { g, run };
}

/** Monstros em volta da heroína (com vida de sobra); devolve o primeiro. */
function crowd(run: MapRun, n: number): number {
  const kinds = ['skeleton', 'knight', 'wraith'];
  const tiers: MonsterTier[] = ['normal', 'normal', 'normal', 'elite', 'rare'];
  let first = -1;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 6;
    const r = 1.4 + (k / n) * 4;
    const i = run.mon.spawn(kinds[k % 3]!, tiers[k % tiers.length]!, run.level, run.hero.x + Math.cos(a) * r, run.hero.y + Math.sin(a) * r * 0.65, 60 + run.mon.n, []);
    run.mon.maxHp[i] = 1e9;
    run.mon.hp[i] = 1e9;
    if (first < 0) first = i;
  }
  return first;
}

function feed(arena: Arena, g: Game): void {
  const f = buildFrame(g);
  if (!f) return;
  f.roomKey = `${f.roomKey}:${f.map.zone}:${scenes}`;
  rooms.attach(f, () => roomView(g));
  arena.onFrame(f);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
