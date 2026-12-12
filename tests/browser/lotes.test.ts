import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Chamadas de desenho numa horda: o clarão do golpe é um sprite somado (aditivo) sobre o corpo de cada monstro. Aceso ou
 * não, ele quebrava o lote duas vezes por monstro (~340 chamadas por quadro no pico, contra ~20). Apagado, fica fora.
 *   npm run test:browser -- lotes
 */
const COUNT = 80;
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;
const proto = WebGL2RenderingContext.prototype;
const drawElements = proto.drawElements;

afterEach(() => {
  proto.drawElements = drawElements;
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

describe('lotes de desenho numa horda', () => {
  it('80 monstros sem golpe cabem em poucas chamadas, e o golpe ainda acende o clarão', async () => {
    // Arrange
    let draws = 0;
    proto.drawElements = function (this: WebGL2RenderingContext, ...args) { draws++; drawElements.apply(this, args); };
    await page.viewport(1000, 600);
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:600px;background:#000';
    document.body.append(host);
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'off', testMode: false });
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.level = 30;
    g.char!.progress.cleared = ['z1'];
    g.char!.mapChoice = { zone: 'z2', circle: 0 };
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 2; run.hero.y = 2;
    run.skills.length = 0;
    await arena.loadZone('z2');
    for (let k = 0; k < COUNT; k++) run.mon.spawn(k % 2 ? 'knight' : 'skeleton', 'normal', run.level, 3 + (k % 12), 3 + Math.floor(k / 12), 50 + k, []);
    const rooms = new RoomSender();
    const frame = () => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:lotes`;
      f.fx = [];
      rooms.attach(f, () => roomView(g));
      return f;
    };
    arena.onFrame(frame());
    await frames(40); // a sala acaba de clarear

    // Act: quadros sem golpe; depois um quadro em que todos estão com o clarão (flag 4)
    draws = 0;
    await frames(10);
    const calm = draws / 10;
    const lit = frame();
    lit.mons = lit.mons.map((v, i) => (i % 9 === 6 ? v | 4 : v));
    arena.onFrame(lit);
    await frames(2);
    const flashes = () => [...(arena as unknown as { monsters: Map<number, { flash: { visible: boolean; alpha: number } }> }).monsters.values()]
      .filter((v) => v.flash.visible && v.flash.alpha > 0).length;
    const on = flashes();
    arena.onFrame(frame());
    await frames(2);

    // Assert
    expect(calm).toBeLessThan(60);
    expect([on, flashes()]).toEqual([arena.debugInfo().monsters, 0]);
  });
});

async function frames(n: number): Promise<void> {
  for (let k = 0; k < n; k++) await new Promise(requestAnimationFrame);
}
