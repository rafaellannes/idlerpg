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
 * Toda espera é pelo relógio da arena, nunca de parede: com a máquina carregada há menos quadros no mesmo tempo, e cada
 * quadro anda no máximo 0,1 s de arena. Para as capturas o ticker para, e o relógio não corre enquanto elas saem.
 */
const OUT = '../../art/raw/drop';
let host: HTMLDivElement | undefined;
let arena: Arena | undefined;

afterEach(() => {
  arena?.destroy();
  host?.remove();
});

describe('drop por raridade', () => {
  it.each([
    { size: '1440', w: 1440, h: 810, fps: 0, nota: '' },
    { size: '360', w: 360, h: 640, fps: 0, nota: '' },
    // Máquina carregada: a arena desenha a 4 quadros por segundo (cada um anda no máximo 0,1 s de arena).
    { size: '360', w: 360, h: 640, fps: 4, nota: ' (máquina carregada, 4 fps)' },
  ])('em $size px$nota', async ({ size, w, h, fps }) => {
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
    const a = arena;
    const ticker = (a as unknown as { app: { ticker: { maxFPS: number; start(): void; stop(): void } } }).app.ticker;
    const clock = () => a.debugInfo().time!;
    const shot = async (name: string) => {
      ticker.stop();
      await page.screenshot({ path: `${OUT}/${size}${fps ? '-lenta' : ''}-${name}.png`, element: host! });
      ticker.start();
    };
    const feed = (drops: number[] = []) => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:drop:${size}`;
      rooms.attach(f, () => roomView(g));
      f.fx.length = 0;
      for (const r of drops) f.fx.push({ t: 'drop', x: 7 + r * 2, y: 6, r, label: 'sword', better: r === 2 });
      arena!.onFrame(f);
    };
    // A arte da zona entra antes da cena, como no jogo; o kit chegando depois remontaria a sala no meio da captura.
    await a.loadZone('z2');
    feed();
    await arenaAte(clock, clock() + 0.5); // a sala acaba de clarear

    // Act
    if (fps) ticker.maxFPS = fps;
    const t0 = clock();
    feed([0, 1, 2, 3]);
    const gathering = a.debugInfo().beams;
    await arenaAte(clock, t0);
    await shot('a');
    // Até os quatro feixes, ou até 1,5 s de arena: o Abrasado revela aos 0,9 s e o feixe do Comum dura 1,6 s.
    await framesUntil(() => a.debugInfo().beams! >= 4 || clock() >= t0 + 1.5);
    const revealed = a.debugInfo().beams;
    await shot('b');
    await arenaAte(clock, clock() + 0.5);
    await shot('c');

    // Assert: Comum e Encantado aparecem na hora; Primoroso e Abrasado só depois da luz juntar
    expect([gathering, revealed]).toEqual([2, 4]);
  }, 30_000);
});

async function framesUntil(done: () => boolean): Promise<void> {
  while (!done()) await new Promise(requestAnimationFrame);
}

/** Espera o relógio da arena passar de `t`. */
function arenaAte(clock: () => number, t: number): Promise<void> {
  return framesUntil(() => clock() > t);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

describe('seta "melhor que o equipado"', () => {
  it('deve usar nearest só quando a resolução é múltipla de 4, como os sprites, também ao redimensionar', async () => {
    // Arrange
    await page.viewport(1440, 810);
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:1440px;height:810px;background:#000';
    document.body.append(host);
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    const inside = arena as unknown as { res: number; fxArt: { better: { source: { scaleMode: string } } } };
    const read = () => [inside.res % 4, inside.fxArt.better.source.scaleMode];

    // Act: escala 4× (1440) e depois uma janela que cai em 3×
    const at4 = read();
    await page.viewport(1000, 600);
    host.style.width = '1000px';
    host.style.height = '600px';
    for (let k = 0; k < 40 && inside.res % 4 === 0; k++) await wait(50);
    const at3 = read();

    // Assert
    expect([at4, at3]).toEqual([[0, 'nearest'], [inside.res % 4, 'linear']]);
    expect(inside.res % 4).not.toBe(0);
  });
});
