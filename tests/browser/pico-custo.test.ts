import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { glyph7 } from '../../src/render/font';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Quadros lentos do pico (reauditoria de 12/12: 1% pior de 12 para 18 ms): eles gastavam em criar, no meio da luta, a
 * vista de cada monstro (barra de vida e estrelas de atordoado que a maioria nunca mostra) e uma textura por letra e cor
 * dos números de dano.
 *   npm run test:browser -- pico-custo
 */
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

interface View { root: { children: { visible: boolean }[] } }

describe('custo dos quadros do pico', () => {
  it('as letras de uma cor vêm de uma folha só, desenhada de uma vez', () => {
    // Act
    const [one, two, crit] = [glyph7('1', '#fff4e0'), glyph7('2', '#fff4e0'), glyph7('1', '#ffd84a')];

    // Assert: mesma folha na cor, recortes diferentes; outra cor, outra folha
    expect(two.source).toBe(one.source);
    expect(two.frame.x !== one.frame.x || two.frame.y !== one.frame.y).toBe(true);
    expect(crit.source).not.toBe(one.source);
  });

  it('um monstro nasce só com corpo e clarão; a barra de vida e as estrelas vêm quando aparecem', async () => {
    // Arrange: 12 monstros comuns e 1 raro, inteiros
    await page.viewport(1000, 600);
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:600px;background:#000';
    document.body.append(host);
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'off', testMode: false });
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 2; run.hero.y = 2;
    run.skills.length = 0;
    for (let k = 0; k < 12; k++) run.mon.spawn('skeleton', 'normal', run.level, 4 + (k % 6), 4 + Math.floor(k / 6), 50, []);
    run.mon.spawn('skeleton', 'rare', run.level, 11, 4, 500, []);
    const rooms = new RoomSender();
    const frame = () => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:custo`;
      f.fx = [];
      rooms.attach(f, () => roomView(g));
      return f;
    };
    const views = () => [...(arena as unknown as { monsters: Map<number, View> }).monsters.values()].map((v) => v.root.children.length);

    // Act
    arena.onFrame(frame());
    const born = views();
    const stunned = frame();
    stunned.mons = stunned.mons.map((v, i) => (i % 9 === 6 ? v | 1 : v));
    arena.onFrame(stunned);
    const dazed = views();

    // Assert: corpo e clarão (o raro, mais a barra de vida); atordoado, entram as estrelas
    expect(born.toSorted()).toEqual([...Array<number>(12).fill(2), 4]);
    expect(dazed.toSorted()).toEqual([...Array<number>(12).fill(3), 5]);
  });
});
