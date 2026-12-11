import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Drop por raridade: os quatro caem juntos, lado a lado, para comparar feixe, forma e antecipação. Capturas em
 * art/raw/drop (fora do git): a = juntando a luz, b = tudo revelado, c = meio segundo depois.
 *   npm run test:browser -- drop
 */
const OUT = '../../art/raw/drop';
let host: HTMLDivElement | undefined;
let arena: Arena | undefined;

afterEach(() => {
  arena?.destroy();
  host?.remove();
});

describe('drop por raridade', () => {
  it.each([{ size: '1440', w: 1440, h: 810 }, { size: '360', w: 360, h: 640 }])('em $size', async ({ size, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    host = document.createElement('div');
    host.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;background:#000`;
    document.body.append(host);
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.progress.cleared = ['z1'];
    g.char!.mapChoice = { zone: 'z2', circle: 0 };
    g.char!.autoMode = 'repeat';
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 10; run.hero.y = 9.5;
    const rooms = new RoomSender();
    const feed = (drops: number[] = []) => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:drop:${size}`;
      rooms.attach(f, () => roomView(g));
      f.fx.length = 0;
      for (const r of drops) f.fx.push({ t: 'drop', x: 7 + r * 2, y: 6, r, label: 'sword', better: r === 2 });
      arena!.onFrame(f);
    };
    feed();
    await wait(2200);

    // Act
    feed([0, 1, 2, 3]);
    const gathering = arena.debugInfo().beams;
    await page.screenshot({ path: `${OUT}/${size}-a.png`, element: host });
    for (let k = 0; k < 40 && arena.debugInfo().beams! < 4; k++) await wait(30);
    const revealed = arena.debugInfo().beams;
    await page.screenshot({ path: `${OUT}/${size}-b.png`, element: host });

    await wait(500);
    await page.screenshot({ path: `${OUT}/${size}-c.png`, element: host });

    // Assert: Comum e Encantado aparecem na hora; Primoroso e Abrasado só depois da luz juntar
    expect([gathering, revealed]).toEqual([2, 4]);
  });
});

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
