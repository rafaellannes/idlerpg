import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { MapRun } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import type { MonsterTier } from '../../src/sim/map';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Vitrine dos monstros no escuro: elites, raro e Conjurador longe da luz da heroína, machucados (barra de vida à vista),
 * com a sala de enxame abrindo e uma conjuração. Em 1440 e 360; capturas em art/raw/monstros (fora do git).
 *   npm run test:browser -- monstros
 */
const OUT = '../../art/raw/monstros';
const SIZES = [{ name: '1440', w: 1440, h: 810 }, { name: '360', w: 360, h: 640 }] as const;
const CAST: readonly (readonly [string, MonsterTier, number, number])[] = [
  ['conjurer', 'elite', 15, 9.2], ['knight', 'elite', 12.6, 9.6], ['knight', 'normal', 10.8, 9.8],
  ['wraith', 'elite', 17.6, 8.8], ['skeleton', 'rare', 9, 9.4], ['skeleton', 'normal', 7.6, 9.8], ['knight', 'elite', 5, 4.2],
];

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

describe.each(SIZES)('monstros no escuro em $name', ({ name: size, w, h }) => {
  it.each([{ zone: 'z1' }, { zone: 'z2' }])('elites, raro e Conjurador em $zone', async ({ zone }) => {
    // Arrange
    errors.length = 0;
    await page.viewport(w, h);
    host.style.width = `${w}px`;
    host.style.height = `${h}px`;
    const arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    scenes++;
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.level = 30;
    g.char!.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
    g.char!.mapChoice = { zone, circle: 0 };
    g.char!.autoMode = 'repeat';
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 3.5; run.hero.y = 4;
    feed(arena, g, zone);
    await wait(2200);
    const ids = CAST.map(([kind, tier, x, y]) => run.mon.spawn(kind, tier, run.level, x, y, 60 + run.mon.n, []));
    const conjurer: [number, number] = [CAST[0]![2], CAST[0]![3]];

    // Act
    for (let t = 0; t < 14; t++) {
      pin(run, ids);
      g.tick();
      pin(run, ids);
      feed(arena, g, zone, t === 2 ? [{ t: 'event', id: 'swarm', state: 'active', x: conjurer[0], y: conjurer[1] }, { t: 'conjure', x: conjurer[0], y: conjurer[1], wind: 1 }] : []);
      await wait(100);
      if (t === 7) await page.screenshot({ path: `${OUT}/${zone}-conjura-${size}.png`, element: host });
    }
    await wait(1200);
    await page.screenshot({ path: `${OUT}/${zone}-parado-${size}.png`, element: host });

    // Assert
    expect(errors).toEqual([]);
    arena.destroy();
  });
});

// Helpers

const rooms = new RoomSender();
let scenes = 0;

/** Heroína e monstros no lugar, machucados (a barra de vida só aparece assim) e ela sem morrer. */
function pin(run: MapRun, ids: number[]): void {
  run.hero.x = 3.5; run.hero.y = 4;
  run.hero.hp = run.stats.life;
  for (const [k, i] of ids.entries()) {
    run.mon.x[i] = CAST[k]![2]; run.mon.y[i] = CAST[k]![3];
    run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 6e8;
  }
}

function feed(arena: Arena, g: Game, zone: string, extra: readonly object[] = []): void {
  const f = buildFrame(g);
  if (!f) return;

  f.roomKey = `${f.roomKey}:${zone}:${scenes}`;
  rooms.attach(f, () => roomView(g));
  f.fx.push(...(extra as typeof f.fx)); // os eventos da sala de enxame, que a cena não roda de verdade
  arena.onFrame(f);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
