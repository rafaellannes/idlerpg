import type { Container } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import { glyph7 } from '../../src/render/font';
import type { FrameFx } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Textos sobre a heroína (README, quadro da cadeia): o "32" de dano nascia em cima do "BLQ" de outro golpe e os dois
 * viravam um borrão que parecia letra faltando. Numa horda, um monstro é bloqueado enquanto outro acerta.
 *   npm run test:browser -- numeros-heroina
 */
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

describe('números e palavras sobre a heroína', () => {
  it('todo caractere que os números usam existe na folha de letras', () => {
    // Arrange: algarismos, "12k", crítico "!", cura "+", "×N" (x), bloqueio e esquiva
    const used = [...'0123456789k!+xBLQESNV'];

    // Act
    const missing = used.filter((ch) => ch !== '-' && glyph7(ch, '#fff4e0') === glyph7('-', '#fff4e0'));

    // Assert
    expect(missing).toEqual([]);
  });

  it('bloqueio, dano recebido e cura não se cobrem, em qualquer ordem de chegada', async () => {
    // Arrange: sala sem monstros, a heroína parada
    await page.viewport(1000, 600);
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:600px;background:#000';
    document.body.append(host);
    arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    const g = new Game(newGameState(5));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.tick();
    const run = g.run!;
    run.mon.clear();
    run.hero.x = 8; run.hero.y = 7;
    run.skills.length = 0;
    const rooms = new RoomSender();
    const feed = (fx: FrameFx[]) => {
      const f = buildFrame(g)!;
      f.roomKey = `${f.roomKey}:heroina`;
      f.fx = fx;
      rooms.attach(f, () => roomView(g));
      arena!.onFrame(f);
    };
    const at = { x: 8, y: 7 };
    const block: FrameFx = { t: 'miss', kind: 'block', ...at };
    const taken: FrameFx = { t: 'hit', v: 132, dt: 'phys', crit: false, who: 'h', ...at };
    const heal: FrameFx = { t: 'heal', v: 45, ...at };
    feed([]);
    await frames(60);

    const overlaps: string[] = [];
    const shown = () => (arena as unknown as { numbers: Container }).numbers.children.filter((c) => c.visible);
    const measure = (label: string) => {
      const boxes = shown().map((c) => c.getBounds());
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!, b = boxes[j]!;
          if (a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY) overlaps.push(`${label}: ${i} e ${j}`);
        }
      }
    };

    // Act: juntos; o dano antes do bloqueio; o bloqueio antes do dano (medindo enquanto sobem)
    const counts: number[] = [];
    for (const [label, first, second] of [['juntos', [block, taken, heal], []], ['dano antes', [taken, heal], [block]], ['bloqueio antes', [block], [taken, heal]]] as const) {
      feed([...first]);
      await frames(20);
      if (second.length) feed([...second]);
      counts.push(shown().length);
      for (let k = 0; k < 6; k++) { await frames(3); measure(`${label} ${k}`); }
      await frames(60);
    }

    // a mesma cena com um crítico e um elo de cadeia num monstro ao lado, para olhar
    const near = { x: 9.5, y: 7 };
    feed([block, taken, heal, { t: 'hit', v: 456, dt: 'phys', crit: true, who: 'm', ...near },
      { t: 'hit', v: 78, dt: 'fire', crit: false, who: 'm', d: 2, x: 6.5, y: 7 } as FrameFx]);
    await frames(12);
    await page.screenshot({ element: host, path: '../../art/raw/numeros-heroina/juntos.png' });

    // Assert
    expect(counts).toEqual([3, 3, 3]);
    expect(overlaps).toEqual([]);
  });
});

async function frames(n: number): Promise<void> {
  for (let k = 0; k < n; k++) await new Promise(requestAnimationFrame);
}
