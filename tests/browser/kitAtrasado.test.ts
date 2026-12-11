import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { MapRun } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Kit da sala que chega tarde (máquina carregada, rede lenta): a arte da sala sobe para HD sem refazer a sala viva.
 * Antes, o kit chegando remontava a sala (setRoom) e apagava os monstros, os corpos e as manchas no meio do combate.
 * A cena é a do jogo: a simulação de verdade, a sala pelo RoomSender e a arena recebendo os quadros como o worker manda.
 *   npm run test:browser -- kitAtrasado
 */
const OUT = '../../art/raw/kit-atrasado';
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;
const decodeOriginal = HTMLImageElement.prototype.decode;

afterEach(() => {
  HTMLImageElement.prototype.decode = decodeOriginal;
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

describe('kit da sala atrasado', () => {
  it('troca só a arte: monstros, manchas e o resto da sala viva ficam como estavam', async () => {
    // Arrange: a zona 2 pede o kit "hall" no primeiro quadro; o decode dele só termina depois de a luta começar
    await page.viewport(1000, 600);
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:600px;background:#000';
    document.body.append(host);
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    let release = (): void => undefined;
    const late = new Promise<void>((r) => { release = r; });
    HTMLImageElement.prototype.decode = function (this: HTMLImageElement) {
      return late.then(() => decodeOriginal.call(this));
    };
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.level = 30;
    g.char!.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
    g.char!.mapChoice = { zone: 'z2', circle: 0 };
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 8; run.hero.y = 7;
    run.skills.length = 0;
    const rooms = new RoomSender();
    const feed = () => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:kit`;
      f.fx = [...f.fx];
      rooms.attach(f, () => roomView(g));
      arena!.onFrame(f);
    };
    feed();
    const bare = arena.debugInfo().roomHd!;
    const alive: number[] = [];
    for (let k = 0; k < 10; k++) alive.push(foe(run, k % 2 ? 'imp' : 'skeleton', Math.cos(k) * 2, Math.sin(k) * 1.2));
    g.tick(); feed();
    for (const i of alive.slice(0, 4)) run.kill(i);
    g.tick(); feed();
    await frames(8);
    const before = arena.debugInfo();
    await page.screenshot({ path: `${OUT}/a-sem-kit.png`, element: host });
    expect([before.monsters, before.stains]).toEqual([6, 4]);
    const wipe = (d: Record<string, number>) => ({ monsters: d.monsters, stains: d.stains, corpses: d.corpses });

    // Act: o kit chega no meio da luta e o quadro seguinte da simulação vem normal
    release();
    await arena.loadZone('z2');
    g.tick(); feed();
    await frames(4);

    // Assert
    const after = arena.debugInfo();
    await page.screenshot({ path: `${OUT}/b-com-kit.png`, element: host });
    expect(after.roomHd).toBeGreaterThan(bare);
    expect(wipe(after)).toEqual(wipe(before));
  });
});

function foe(run: MapRun, kind: string, dx: number, dy: number): number {
  const i = run.mon.spawn(kind, 'normal', run.level, run.hero.x + dx, run.hero.y + dy, 50 + run.mon.n, []);
  if (i >= 0) { run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 1e9; }
  return i;
}

async function frames(n: number): Promise<void> {
  for (let k = 0; k < n; k++) await new Promise(requestAnimationFrame);
}

