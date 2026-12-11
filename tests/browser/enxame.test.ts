import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { FrameSnapshot } from '../../src/bridge/snapshots';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Vitrine da sala de enxame (F6) e da escala dos estouros (frente F3b). A F6 ainda não está no master: o Elite Conjurador
 * é uma Aparição elite e as crias são Crias da Ruptura, relidas no quadro como `conjurer` e `brood` (os tipos que a F6
 * manda), e os eventos `conjure`, `brood` e `event` swarm entram no quadro como ela vai mandar. Capturas em
 * art/raw/fx-vitrine (fora do git).
 *   npm run test:browser -- enxame
 */

const OUT = '../../art/raw/fx-vitrine';
const errors: string[] = [];
let arena: Arena;
let host: HTMLDivElement;
const originalError = console.error.bind(console);
const onError = (e: ErrorEvent) => errors.push(e.message);
const onRejection = (e: PromiseRejectionEvent) => errors.push(String(e.reason));

beforeAll(async () => {
  await page.viewport(960, 560);
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:540px;background:#000';
  document.body.append(host);
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); originalError(...a); };
  addEventListener('error', onError);
  addEventListener('unhandledrejection', onRejection);
  arena = await Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
});

beforeEach(() => { errors.length = 0; });

afterAll(() => {
  arena.destroy();
  console.error = originalError;
  removeEventListener('error', onError);
  removeEventListener('unhandledrejection', onRejection);
  host.remove();
});

/** Os tipos da F6 na lista de tipos da arena (o quadro manda o índice); devolve os índices de `conjurer` e `brood`. */
function f6Kinds(): { conjurer: number; brood: number } {
  const kinds = (arena as unknown as { kinds: string[] }).kinds;
  for (const k of ['conjurer', 'brood']) if (!kinds.includes(k)) kinds.push(k);
  return { conjurer: kinds.indexOf('conjurer'), brood: kinds.indexOf('brood') };
}

describe('vitrine da sala de enxame (F6): Elite Conjurador, ondas de crias e o estouro agrupado', () => {
  it('lê a sala antes da luta, avisa a conjuração, mostra as crias surgindo, um estouro só e a morte maior do Conjurador', async () => {
    // Arrange
    const s = await stage('z2');
    const conj = foe(s.run, 'wraith', 'elite', 4, -0.5);
    const cx = s.run.mon.x[conj]!;
    const cy = s.run.mon.y[conj]!;
    const conjId = s.run.mon.id[conj]!;
    const brood = new Set<number>();
    const spawnBrood = (n: number, seed: number) => {
      for (let k = 0; k < n; k++) {
        const a = ((k * 137.5 + seed * 40) * Math.PI) / 180;
        const d = 0.6 + ((k * 0.61803 + seed * 0.3) % 1) * 2.2;
        const i = foe(s.run, 'rupture_spawn', 'normal', cx - s.run.hero.x + Math.cos(a) * d, cy - s.run.hero.y + Math.sin(a) * d * 0.8);
        if (i >= 0) { s.run.mon.maxHp[i] = 1e9; s.run.mon.hp[i] = 1e9; brood.add(s.run.mon.id[i]!); }
      }
    };
    const idx = f6Kinds();
    let killedBrood = 0;
    let corpsesAfter = -1;
    let killedAt = 0;
    const patch = (f: FrameSnapshot) => {
      for (let i = 0; i + 8 < f.mons.length + 1; i += 9) {
        if (f.mons[i] === conjId) f.mons[i + 1] = idx.conjurer;
        else if (brood.has(f.mons[i]!)) f.mons[i + 1] = idx.brood;
      }
      for (const e of f.fx) if (e.t === 'die') e.kind = e.kind === 'wraith' ? 'conjurer' : e.kind === 'rupture_spawn' ? 'brood' : e.kind;
    };
    const fx = (e: unknown) => e as FrameFx;

    // Act
    await play(s, 'enxame', 36, [1, 4, 9, 12, 16, 17, 22, 23, 25, 30, 31, 33], async (t, out) => {
      if (t === 0) { spawnBrood(20, 0); out.push({ t: 'event', id: 'swarm', state: 'active', x: cx, y: cy }, fx({ t: 'brood', x: cx, y: cy, n: 20 })); }
      if (t === 8) out.push(fx({ t: 'conjure', x: cx, y: cy, wind: 0.8 }));
      if (t === 16) { spawnBrood(8, 3); out.push(fx({ t: 'brood', x: cx, y: cy, n: 8 })); }
      if (t === 22) {
        for (let i = 0; i < s.run.mon.n; i++) {
          if (s.run.mon.alive[i] && brood.has(s.run.mon.id[i]!)) { s.run.kill(i); killedBrood++; }
        }
        killedAt = arenaTime();
      }
      // 0,7 s depois do estouro, no relógio da arena: os corpos das crias já sumiram (não escondem a heroína atrás de uma
      // pilha). O relógio da arena anda com os quadros (no máximo 0,1 s por quadro): com a máquina carregada ele fica
      // atrás do relógio de parede, e ler numa espera fixa achava os 28 corpos ainda lá (falhava nas integrações).
      if (t === 29) {
        await arenaClock(killedAt + 0.7);
        corpsesAfter = arena.debugInfo().corpses;
      }
      if (t === 30) {
        for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i] && s.run.mon.id[i] === conjId) s.run.kill(i);
        out.push({ t: 'event', id: 'swarm', state: 'done', x: cx, y: cy });
      }
    }, patch, [conj]);

    // Assert
    expect(killedBrood).toBe(28);
    expect(corpsesAfter).toBeGreaterThanOrEqual(0);
    expect(corpsesAfter).toBeLessThan(5);
    const info = arena.debugInfo();
    expect(info.burstFull + info.burstMedium).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

describe('corpos das crias com a máquina carregada (teste intermitente nas integrações)', () => {
  it('somem 0,7 s depois do estouro no relógio da arena, mesmo com os quadros a 6 fps', async () => {
    // Arrange
    const s = await stage('z2');
    const ids: number[] = [];
    for (let k = 0; k < 28; k++) {
      const a = (k * 137.5 * Math.PI) / 180;
      ids.push(foe(s.run, 'rupture_spawn', 'normal', 3 + Math.cos(a) * (0.6 + (k % 5) * 0.4), Math.sin(a) * 1.2));
    }
    await play(s, 'enxame-lento', 2, []);
    const before = arena.debugInfo().monsters;
    slowTicker(true);
    try {
      // Act
      let killedAt = 0;
      await play(s, 'enxame-lento', 1, [], () => {
        for (const i of ids) if (s.run.mon.alive[i]) s.run.kill(i);
      });
      killedAt = arenaTime();
      await wait(700);
      await arenaClock(killedAt + 0.7);

      // Assert
      expect(before).toBeGreaterThanOrEqual(28);
      expect(arena.debugInfo().corpses).toBeLessThan(5);
      expect(errors).toEqual([]);
    } finally {
      slowTicker(false);
    }
  });
});

describe('vitrine da escala dos estouros: comum < cadeia < Voto', () => {
  it('estouro de cadáver (gatilho cedo) ao lado do fim de cadeia de 3 e de 8 elos', async () => {
    // Arrange
    const s = await stage('z1');
    const hx = s.run.hero.x;
    const hy = s.run.hero.y;

    // Act
    await play(s, 'escala', 6, [1, 2, 3], (t, out) => {
      if (t !== 0) return;
      out.push({ t: 'trig', e: 'explode', x: hx - 5, y: hy - 1, r: 1.4, d: 0, el: 'phys', src: 'node_corpse_burst' } as FrameFx);
      out.push({ t: 'trig', e: 'explode', x: hx, y: hy - 1, r: 1.4, d: 2, el: 'phys' }, { t: 'chain', x: hx, y: hy - 1, n: 3 });
      out.push({ t: 'trig', e: 'explode', x: hx + 5, y: hy - 1, r: 1.4, d: 7, el: 'phys' }, { t: 'chain', x: hx + 5, y: hy - 1, n: 8 });
    });

    // Assert
    expect(errors).toEqual([]);
  });
});

describe('vitrine das Insígnias (F13): assinatura de cada uma no golpe da skill', () => {
  type Hit = Extract<FrameFx, { t: 'hit' }>;
  type Cast = Extract<FrameFx, { t: 'cast' }>;
  const cast = (s: Stage, skill: string, r: number, extra: Partial<Cast>): Cast =>
    ({ t: 'cast', skill, x: s.run.hero.x, y: s.run.hero.y, a: 0, r, len: 0, w: 0, ...extra });
  const hitAt = (s: Stage, i: number, extra: Partial<Hit>): Hit =>
    ({ t: 'hit', x: s.run.mon.x[i]!, y: s.run.mon.y[i]!, v: 120, crit: false, dt: 'phys', who: 'm', ...extra });
  const scenes: { name: string; run: (s: Stage, foes: number[], t: number, out: FrameFx[]) => void }[] = [
    { name: 'forca', run: (s, f, t, out) => {
      if (t !== 0) return;
      out.push(cast(s, 'cleave', 1.6, { ins: ['brutality', 'bleed', 'vamp'] }));
      for (const i of f.slice(0, 3)) out.push(hitAt(s, i, { ins: ['brutality', 'bleed', 'vamp'] }));
    } },
    { name: 'area-pressa', run: (s, _f, t, out) => { if (t === 0) out.push(cast(s, 'whirlwind', 2.4, { ins: ['wide', 'haste'] })); } },
    { name: 'carrasco', run: (s, f, t, out) => {
      if (t === 0) { for (const i of f) s.run.mon.hp[i] = s.run.mon.maxHp[i]! * 0.2; out.push(cast(s, 'cleave', 1.6, { ins: ['execute'] })); }
      if (t === 2) out.push(hitAt(s, f[0]!, { ins: ['execute'], exec: true }));
    } },
    { name: 'corrente-impacto', run: (s, f, t, out) => {
      if (t === 0) out.push(cast(s, 'cleave', 1.6, { ins: ['chain', 'stun'] }));
      if (t === 1) { out.push(hitAt(s, f[0]!, { ins: ['chain', 'stun'] }), hitAt(s, f[3]!, { ins: ['chain', 'stun'], extra: true })); s.run.mon.stun[f[1]!] = 1; }
    } },
    { name: 'encaixe', run: (s, _f, t, out) => { if (t === 0) out.push(cast(s, 'cleave', 1.6, { ins: ['brutality'], fresh: true })); } },
  ];

  it.each(scenes)('$name', async ({ name, run }) => {
    // Arrange
    const s = await stage('z1');
    const foes = [foe(s.run, 'skeleton', 'normal', 1.4, 0), foe(s.run, 'skeleton', 'normal', 1.1, 1.2),
      foe(s.run, 'skeleton', 'normal', 1.5, -1.1), foe(s.run, 'skeleton', 'normal', 3.4, 0.4)];

    // Act
    await play(s, `insignia-${name}`, 5, [0, 1, 2, 3], (t, out) => run(s, foes, t, out), undefined, foes);

    // Assert
    expect(errors).toEqual([]);
  });
});

// Helpers (os mesmos da vitrine dos Votos)

const rooms = new RoomSender();

interface Stage { g: Game; run: MapRun }

async function stage(zone: string): Promise<Stage> {
  const g = new Game(newGameState(5));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.level = 30;
  c.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
  c.mapChoice = { zone, circle: 0 };
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.hero.x = 9.5; run.hero.y = 6.2;
  run.skills.length = 0;
  feed(g);
  await wait(1800);
  return { g, run };
}

function foe(run: MapRun, kind: string, tier: 'normal' | 'elite', dx: number, dy: number): number {
  const i = run.mon.spawn(kind, tier, run.level, run.hero.x + dx, run.hero.y + dy, 50 + run.mon.n, []);
  if (i >= 0) { run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 1e9; }
  return i;
}

async function play(s: Stage, name: string, ticks: number, shots: number[], each?: (t: number, fx: FrameFx[]) => void | Promise<void>,
  patch?: (f: FrameSnapshot) => void, pinned: number[] = []): Promise<void> {
  const at = pinned.map((i) => [s.run.mon.x[i]!, s.run.mon.y[i]!] as const);
  for (let t = 0; t < ticks; t++) {
    s.run.hero.x = 9.5; s.run.hero.y = 6.2;
    pinned.forEach((i, k) => { if (s.run.mon.alive[i]) { s.run.mon.x[i] = at[k]![0]; s.run.mon.y[i] = at[k]![1]; } });
    const extra: FrameFx[] = [];
    await each?.(t, extra);
    s.run.hero.hp = s.run.stats.life;
    s.g.tick();
    feed(s.g, extra, patch);
    if (!shots.includes(t)) { await wait(100); continue; }
    await wait(70);
    const ticker = (arena as unknown as { app: { ticker: { stop(): void; start(): void } } }).app.ticker;
    ticker.stop();
    try {
      await page.screenshot({ path: `${OUT}/${name}-${String(t).padStart(2, '0')}.png`, element: host });
    } finally {
      ticker.start();
    }
    await wait(30);
  }
}

function feed(g: Game, extra: FrameFx[] = [], patch?: (f: FrameSnapshot) => void): void {
  const f = buildFrame(g);
  if (!f) return;
  f.roomKey = `${f.roomKey}:${f.map.zone}`;
  f.fx = [...f.fx, ...extra];
  rooms.attach(f, () => roomView(g));
  patch?.(f);
  arena.onFrame(f);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Tempo da arena (s): anda com os quadros, não com o relógio de parede. */
function arenaTime(): number {
  return arena.debugInfo().time ?? 0;
}

/**
 * Espera o relógio da arena chegar a `at` (por condição, não por tempo fixo). O teto só existe para o teste acabar com
 * uma mensagem clara se a arena parar de desenhar.
 */
async function arenaClock(at: number): Promise<void> {
  const limit = performance.now() + 20000;
  while (arenaTime() < at) {
    if (performance.now() > limit) throw new Error(`a arena parou: relógio em ${arenaTime().toFixed(2)} s, esperado ${at.toFixed(2)} s`);
    await wait(20);
  }
}

/** Simula a máquina carregada: quadros espaçados (a 6 fps cada quadro passa de 0,1 s e o relógio da arena atrasa). */
function slowTicker(on: boolean): void {
  (arena as unknown as { app: { ticker: { maxFPS: number } } }).app.ticker.maxFPS = on ? 6 : 0;
}
