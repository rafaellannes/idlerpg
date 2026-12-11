import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Morte do chefe com clipe: o corpo cai à vista; a coluna de luz e o drop só entram quando o clipe acaba. Capturas em
 * art/raw/chefe (fora do git), em 1440 e 360.
 *   npm run test:browser -- chefe
 */
const OUT = '../../art/raw/chefe';
const errors: string[] = [];
const originalError = console.error.bind(console);
let host: HTMLDivElement;
let arena: Arena | undefined;

beforeAll(() => {
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;background:#000';
  document.body.append(host);
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); originalError(...a); };
});

afterEach(() => {
  arena?.destroy();
  arena = undefined;
});

afterAll(() => {
  console.error = originalError;
  host.remove();
});

const CASES = [
  { size: '1440', w: 1440, h: 810, boss: 'rupture_herald', zone: 'z1', lair: true, rarity: 2 },
  { size: '360', w: 360, h: 640, boss: 'rupture_herald', zone: 'z1', lair: true, rarity: 2 },
  { size: '1440', w: 1440, h: 810, boss: 'jailer', zone: 'z1', lair: false, rarity: 3 },
] as const;

describe('morte do chefe', () => {
  it.each(CASES)('$boss em $size: a luz e o drop esperam o clipe', async ({ size, w, h, boss, zone, lair, rarity }) => {
    // Arrange
    errors.length = 0;
    await page.viewport(w, h);
    host.style.width = `${w}px`;
    host.style.height = `${h}px`;
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.level = 30;
    g.char!.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
    g.char!.mapChoice = { zone, circle: 0 };
    g.char!.autoMode = 'repeat';
    if (lair) g.s.pendingLair = true;
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 6; run.hero.y = 7;
    const rooms = new RoomSender();
    const feed = (extra: ReturnType<typeof buildFrame> extends infer F ? F extends { fx: (infer E)[] } ? E[] : never : never = [], without = -1) => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:${size}:${boss}`;
      rooms.attach(f, () => roomView(g));
      if (without >= 0) f.mons = f.mons.filter((_, k) => f.mons[Math.floor(k / 9) * 9] !== without);
      f.fx.push(...extra);
      arena!.onFrame(f);
    };
    feed();
    await wait(2200);
    const i = run.mon.spawn(boss, 'boss', run.level, 10, 6, 61, []);
    run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 1e9;
    for (let t = 0; t < 4; t++) {
      run.hero.hp = run.stats.life;
      run.mon.x[i] = 10; run.mon.y[i] = 6;
      g.tick();
      run.mon.x[i] = 10; run.mon.y[i] = 6;
      feed();
      await wait(100);
    }
    // A arte da zona chega em segundo plano: sem o atlas o chefe sai desenhado por código, sem clipe de morte.
    await until(() => (arena!.debugInfo().monstersHd ?? 0) > 0, () => feed());
    expect(arena.debugInfo().monstersHd).toBeGreaterThan(0);
    const id = buildFrame(g)!.mons[0]!;

    // Act: o chefe sai do quadro com o "die" e o drop dele no mesmo instante
    feed([
      { t: 'drop', x: 10, y: 6, r: rarity, label: 'sword', better: true },
      { t: 'die', x: 10, y: 6, kind: boss, tier: 3 },
    ], id);
    // Lido na hora: sob carga, a captura sozinha pode durar mais que o clipe.
    const during = arena.debugInfo();
    // O facho dura pouco; amostrar em paralelo às capturas, para um quadro lento não o perder.
    let beamSeen = false;
    const sampler = setInterval(() => { beamSeen ||= arena!.debugInfo().beams! > 0; }, 30);
    await wait(150);
    await page.screenshot({ path: `${OUT}/${boss}-${size}-a.png`, element: host });
    await wait(250);
    await page.screenshot({ path: `${OUT}/${boss}-${size}-b.png`, element: host });
    await wait(1100);
    await page.screenshot({ path: `${OUT}/${boss}-${size}-c.png`, element: host });
    await until(() => beamSeen);
    clearInterval(sampler);

    // Assert
    expect(errors).toEqual([]);
    expect(during.bossDying).toBeGreaterThan(0);
    expect(during.beams).toBe(0);
    expect(beamSeen).toBe(true);
  });
});

async function until(done: () => boolean, each: () => void = () => undefined): Promise<void> {
  for (let k = 0; k < 80 && !done(); k++) { each(); await wait(100); }
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
