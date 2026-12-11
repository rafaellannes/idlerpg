import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Selo do estouro em massa completo (ícone da skill + "×N"): o usuário achou "um ícone de espada meio perdido na tela" (o
 * selo nascia no centro das mortes, no alto da sala, e o ícone ficava sozinho depois que o número sumia). Agora ele fica
 * preso acima da heroína, numa moldura do kit, e entra e sai inteiro. Capturas em 1440 e 360 em art/raw/fx-vitrine.
 *   npm run test:browser -- selo
 */

const OUT = '../../art/raw/fx-vitrine';
// Um remetente de sala por arena: o mesmo remetente não reenviava a sala (mesma chave) ao arena novo.
let rooms = new RoomSender();
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

for (const size of [{ name: '1440', w: 1440, h: 810 }, { name: '360', w: 360, h: 216 }]) {
  describe(`selo do estouro em ${size.name} px`, () => {
    it('fica preso acima da heroína, com moldura, mesmo com as mortes longe dela, e some inteiro', async () => {
      // Arrange
      await page.viewport(Math.max(size.w, 400), Math.max(size.h + 20, 300));
      host = document.createElement('div');
      host.style.cssText = `position:fixed;left:0;top:0;width:${size.w}px;height:${size.h}px;background:#000`;
      document.body.append(host);
      const errors: string[] = [];
      const onError = (e: ErrorEvent) => errors.push(e.message);
      addEventListener('error', onError);
      rooms = new RoomSender();
      arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
      const s = await stage();
      // Horda no alto à direita, longe da heroína: o centro das mortes fica a ~4 tiles dela.
      for (let k = 0; k < 24; k++) foe(s.run, 'skeleton', 3 + (k % 6) * 0.45, -3.4 + Math.floor(k / 6) * 0.45);
      const seen: { on: number; dx: number; dy: number; framed: number }[] = [];

      // Act
      await play(s, `selo-${size.name}`, 22, [5, 7, 10, 16, 21], (t, out) => {
        if (t === 3) out.push({ t: 'cast', skill: 'whirlwind', x: s.run.hero.x, y: s.run.hero.y, a: 0, r: 2, len: 0, w: 0 });
        if (t === 4) for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i]) s.run.kill(i);
      }, () => {
        const d = arena!.debugInfo();
        seen.push({ on: d.badgeOn ?? -1, dx: d.badgeDx ?? NaN, dy: d.badgeDy ?? NaN, framed: d.badgeFramed ?? 0 });
      });

      // Assert
      removeEventListener('error', onError);
      expect(errors).toEqual([]);
      const on = seen.filter((x) => x.on === 1);
      expect(on.length).toBeGreaterThan(3);
      for (const x of on) {
        expect(Math.abs(x.dx)).toBeLessThan(2);
        expect(x.dy).toBeLessThan(-20);
        expect(x.dy).toBeGreaterThan(-70);
        expect(x.framed).toBe(1);
      }
      expect(seen.at(-1)!.on).toBe(0);
    });
  });
}

interface Stage { g: Game; run: MapRun }

async function stage(): Promise<Stage> {
  const g = new Game(newGameState(5));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.level = 30;
  c.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
  c.mapChoice = { zone: 'z2', circle: 0 };
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.hero.x = 7; run.hero.y = 7.5;
  run.skills.length = 0;
  feed(g);
  await wait(1800);
  return { g, run };
}

function foe(run: MapRun, kind: string, dx: number, dy: number): number {
  const i = run.mon.spawn(kind, 'normal', run.level, run.hero.x + dx, run.hero.y + dy, 50 + run.mon.n, []);
  if (i >= 0) { run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 1e9; }
  return i;
}

async function play(s: Stage, name: string, ticks: number, shots: number[], each: (t: number, fx: FrameFx[]) => void,
  probe: () => void): Promise<void> {
  for (let t = 0; t < ticks; t++) {
    s.run.hero.x = 7; s.run.hero.y = 7.5;
    const extra: FrameFx[] = [];
    each(t, extra);
    s.run.hero.hp = s.run.stats.life;
    s.g.tick();
    feed(s.g, extra);
    await wait(shots.includes(t) ? 70 : 100);
    probe();
    if (!shots.includes(t)) continue;
    const ticker = (arena as unknown as { app: { ticker: { stop(): void; start(): void } } }).app.ticker;
    ticker.stop();
    try {
      await page.screenshot({ path: `${OUT}/${name}-${String(t).padStart(2, '0')}.png`, element: host! });
    } finally {
      ticker.start();
    }
    await wait(30);
  }
}

function feed(g: Game, extra: FrameFx[] = []): void {
  const f = buildFrame(g);
  if (!f) return;
  f.roomKey = `${f.roomKey}:${f.map.zone}`;
  f.fx = [...f.fx, ...extra];
  rooms.attach(f, () => roomView(g));
  arena!.onFrame(f);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
