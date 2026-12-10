import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { IGNITE_FRAMES } from '../../src/render/brandMark';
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
  it('a saída começa apagada e as rachaduras acendem do anel para fora quando a sala fica limpa; a entrada já vem acesa', async () => {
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

    // Act: sala limpa (sem monstros e sem ondas por vir). Depois que a fase vira toExit a simulação para: a heroína
    // fica longe da porta e só o relógio da arena anda (o acender é da arena, ~0,5 s).
    run.waveIndex = run.room.waves.length;
    for (let t = 0; t < 30 && run.phase === 'fight'; t++) { run.mon.clear(); g.tick(); feed(g); await wait(100); }
    const frames: number[] = [];
    const t0 = performance.now();
    let early = false;
    let mid = false;
    while (performance.now() - t0 < 900) {
      const st = exitState();
      if (st) frames.push(st.frame);
      if (!early && st?.flashing && st.frame >= 1) { early = true; await page.screenshot({ path: `${OUT}/marca-1-acende.png`, element: host }); }
      else if (!mid && st?.flashing && st.frame >= 4) { mid = true; await page.screenshot({ path: `${OUT}/marca-1b-acende.png`, element: host }); }
      await wait(16);
    }
    await page.screenshot({ path: `${OUT}/marca-2-acesa.png`, element: host });

    // Assert
    expect(fighting.entrance).toEqual({ role: 'entrance', lit: true, flashing: false, frame: IGNITE_FRAMES });
    expect(fighting.exit).toEqual({ role: 'exit', lit: false, flashing: false, frame: -1 });
    expect(frames.some((f) => f >= 0 && f < IGNITE_FRAMES)).toBe(true); // passou pelos quadros do acender
    expect(frames.every((f, i) => i === 0 || f >= frames[i - 1]!)).toBe(true); // só avança, do anel para fora
    expect(exitState()).toEqual({ role: 'exit', lit: true, flashing: false, frame: IGNITE_FRAMES });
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
