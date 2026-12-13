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
    // Arrange
    const { feed, overlaps, shown, measure } = await scene();
    const at = { x: 8, y: 7 };
    const block: FrameFx = { t: 'miss', kind: 'block', ...at };
    const taken: FrameFx = { t: 'hit', v: 132, dt: 'phys', crit: false, who: 'h', ...at };
    const heal: FrameFx = { t: 'heal', v: 45, ...at };
    feed([]);
    await frames(60);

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
    await page.screenshot({ element: host!, path: '../../art/raw/numeros-heroina/juntos.png' });

    // Assert
    expect(counts).toEqual([3, 3, 3]);
    expect(overlaps).toEqual([]);
  });

  it('duas curas seguidas viram um número só, com a soma', async () => {
    // Arrange
    const { feed, shown } = await scene();
    const heal: FrameFx = { t: 'heal', v: 555, x: 8, y: 7 };
    feed([]);
    await frames(60);

    // Act
    feed([heal]);
    await frames(8);
    feed([heal]);
    await frames(2);

    // Assert: "+1110"
    expect(shown().map((c) => c.children.length)).toEqual([5]);
  });

  it('a cura e o dano nos monstros ao lado dela não se cobrem, chegue quem chegar primeiro', async () => {
    // Arrange: golpes em monstros logo à direita, onde a cura nasce
    const { feed, watch, overlaps } = await scene();
    const heal: FrameFx = { t: 'heal', v: 555, x: 8, y: 7 };
    const hits: FrameFx[] = [
      { t: 'hit', v: 11000, dt: 'phys', crit: false, who: 'm', x: 9.3, y: 6.8 },
      { t: 'hit', v: 1012, dt: 'phys', crit: true, who: 'm', x: 10.2, y: 6.8 },
    ];
    feed([]);
    await frames(60);

    // Act
    feed(hits);
    await frames(6);
    feed([heal]);
    await watch('dano antes');
    await frames(60);
    feed([heal]);
    await frames(6);
    feed(hits);
    await watch('cura antes');

    // Assert
    expect(overlaps).toEqual([]);
  });

  it('BLQ, ESQ, cura e dano não cobrem o contador de abates', async () => {
    // Arrange: 14 abates longe dela acendem o contador "x14"
    const { feed, watch, overlaps, counter } = await scene();
    const at = { x: 8, y: 7 };
    feed([]);
    await frames(60);
    for (let k = 0; k < 14; k++) { feed([{ t: 'die', kind: 'skeleton', tier: 0, x: 14, y: 4 }]); await frames(1); }
    await frames(4);
    const lit = counter().children.length;

    // Act
    feed([{ t: 'miss', kind: 'block', ...at }, { t: 'hit', v: 32, dt: 'phys', crit: false, who: 'h', ...at }, { t: 'heal', v: 54, ...at }]);
    await watch('bloqueio');
    feed([{ t: 'miss', kind: 'evade', x: 8.2, y: 7 }, { t: 'heal', v: 54, ...at }]);
    await watch('esquiva');

    // Assert
    expect(lit).toBeGreaterThan(0);
    expect(overlaps).toEqual([]);
  });
});

/** F8 (nota f8-borrao-numeros-alvo): número novo nascendo em cima de outro ainda na tela, quando a horda aperta. */
describe('números de dano na horda', () => {
  const hit = (v: number, x: number, y: number, crit = false, who: 'h' | 'm' = 'm'): FrameFx => ({ t: 'hit', v, dt: 'phys', crit, who, x, y });

  /** Mede quadro a quadro, com `gap` px de tela de folga mínima. */
  async function everyFrame(s: Awaited<ReturnType<typeof scene>>, label: string, n: number, gap = 0) {
    let k = 0;
    await frames(n, () => s.measure(`${label} quadro ${k++}`, gap));
  }

  it('golpes seguidos no mesmo alvo não nascem sobre o anterior que ainda está sumindo', async () => {
    // Arrange
    const s = await scene();
    s.feed([]);
    await frames(60);

    // Act: depois da janela de soma, com o primeiro número ainda na tela (monstro, crítico, e dano nela andando)
    for (const [label, crit, who, x] of [['monstro', false, 'm', 12], ['chefe', true, 'm', 12], ['nela', false, 'h', 8]] as const) {
      for (const wait of [21, 30]) {
        s.feed([hit(4179, x, 5, crit, who)]);
        await everyFrame(s, `${label} ${wait} a`, wait);
        s.feed([hit(1567, x + 0.3, 5, crit, who)]);
        await everyFrame(s, `${label} ${wait} b`, 30);
        await frames(60);
      }
    }

    // Assert
    expect(s.overlaps).toEqual([]);
  });

  it('críticos de alvos vizinhos ficam com folga entre eles', async () => {
    // Arrange
    const s = await scene();
    s.feed([]);
    await frames(60);

    // Act
    s.feed([hit(1893, 12, 5, true), hit(586, 13.3, 5, true)]);
    await everyFrame(s, 'par', 40, 2);

    // Assert
    expect(s.shown().length).toBeLessThanOrEqual(2);
    expect(s.overlaps).toEqual([]);
  });

  it('o crítico, maior ao surgir, não cobre o número vizinho', async () => {
    // Arrange
    const s = await scene();
    s.feed([]);
    await frames(60);

    // Act: o vizinho em várias distâncias e alturas (em algumas o lugar só serve depois que o crítico encolhe)
    for (const [dx, dy] of [[1.4, 0], [1.7, 0], [2, 0], [2.3, 0], [2.6, 0], [0, 0.9], [1, 0.7], [-2, 0]] as const) {
      s.feed([hit(7412, 12, 5)]);
      await frames(8);
      s.feed([hit(2937, 12 + dx, 5 + dy, true)]);
      await everyFrame(s, `surgindo ${dx},${dy}`, 14);
      await frames(60);
    }

    // Assert
    expect(s.overlaps).toEqual([]);
  });
});

/** Arena de verdade com a sala sem monstros e a heroína parada; `measure` anota os pares de textos que se cruzam. */
async function scene() {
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
  const inside = () => arena as unknown as { numbers: Container; streakLabel: Container };
  const shown = () => inside().numbers.children.filter((c) => c.visible);
  const overlaps: string[] = [];
  const measure = (label: string, gap = 0) => {
    const counter = inside().streakLabel;
    // o número quase apagado (últimos décimos da vida) não conta
    const boxes = [...shown().filter((c) => c.alpha >= 0.25), ...(counter.children.length && counter.alpha > 0 ? [counter] : [])].map((c) => c.getBounds());
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!;
        if (a.minX < b.maxX + gap && b.minX < a.maxX + gap && a.minY < b.maxY + gap && b.minY < a.maxY + gap) overlaps.push(`${label}: ${i} e ${j}`);
      }
    }
  };
  /** Mede várias vezes enquanto os textos sobem. */
  const watch = async (label: string) => { for (let k = 0; k < 8; k++) { await frames(3); measure(`${label} ${k}`); } };
  return { feed, shown, measure, watch, overlaps, counter: () => inside().streakLabel };
}

/**
 * Espera `n` sessenta avos de segundo do relógio da arena (o que os números usam para subir e sumir), chamando `each` a
 * cada quadro desenhado. Contar quadros não serve: o requestAnimationFrame do Chromium segue o monitor (144 Hz em uma
 * máquina, 60 em outra), e 60 quadros a 144 Hz não dão nem a vida de um número.
 */
async function frames(n: number, each?: () => void): Promise<void> {
  const clock = arena as unknown as { time: number };
  const until = clock.time + n / 60 - 1e-6;
  do {
    await new Promise(requestAnimationFrame);
    each?.();
  } while (clock.time < until);
}
