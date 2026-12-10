import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Marca em brasa no chão (parte 3 da identidade visual) na arena de verdade: a simulação roda no Chromium, a sala fica
 * limpa e a marca da saída acende com o clarão. Capturas em art/raw/fx-vitrine/marca-*.png para a revisão visual.
 *   npm run test:browser -- brandMark
 */

const OUT = '../../art/raw/fx-vitrine';
const errors: string[] = [];
const onError = (e: ErrorEvent) => errors.push(e.message);
let arena: Arena;
let host: HTMLDivElement;
const rooms = new RoomSender();

beforeAll(async () => {
  await page.viewport(960, 560);
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:540px;background:#000';
  document.body.append(host);
  addEventListener('error', onError);
  arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
});

afterAll(() => {
  arena.destroy();
  removeEventListener('error', onError);
  host.remove();
});

describe('marca em brasa nas portas', () => {
  it('a saída começa apagada e acende com clarão quando a sala fica limpa; a entrada já vem acesa', async () => {
    // Arrange
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.level = 10;
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 9; run.hero.y = 6;
    feed(g);
    await wait(1800); // arte da zona e transição da sala
    const exitState = () => arena.markStates().find((s) => s.role === 'exit');
    const fighting = { entrance: arena.markStates().find((s) => s.role === 'entrance'), exit: exitState() };
    await page.screenshot({ path: `${OUT}/marca-0-luta.png`, element: host });

    // Act: sala limpa (sem monstros e sem ondas por vir)
    run.waveIndex = run.room.waves.length;
    let flashed = false;
    for (let t = 0; t < 30 && run.phase === 'fight'; t++) { run.mon.clear(); g.tick(); feed(g); await wait(100); }
    for (let t = 0; t < 4; t++) {
      g.tick(); feed(g); await wait(60);
      if (exitState()?.flashing) { flashed = true; await page.screenshot({ path: `${OUT}/marca-1-acende.png`, element: host }); break; }
    }
    for (let t = 0; t < 6; t++) { g.tick(); feed(g); await wait(100); }
    await page.screenshot({ path: `${OUT}/marca-2-acesa.png`, element: host });

    // Assert
    expect(fighting.entrance).toEqual({ role: 'entrance', lit: true, flashing: false });
    expect(fighting.exit).toEqual({ role: 'exit', lit: false, flashing: false });
    expect(flashed).toBe(true);
    expect(exitState()?.lit).toBe(true);
    expect(errors).toEqual([]);
  });
});

function feed(g: Game): void {
  const f = buildFrame(g);
  if (!f) return;
  rooms.attach(f, () => roomView(g));
  arena.onFrame(f);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
