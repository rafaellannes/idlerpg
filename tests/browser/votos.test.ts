import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { FrameSnapshot } from '../../src/bridge/snapshots';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import type { MonsterTier } from '../../src/sim/map';
import { resolveSkill } from '../../src/sim/skills';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { skillDef } from '../../src/sim/stats';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Vitrine dos Votos e dos notáveis da árvore nova (frente F3b): Pira Adormecida (brasas que acumulam e detonam juntas),
 * Ruína em Cadeia (cadeias até 8 elos), a marca de cada Voto na heroína, o bloqueio do Bastião, o golpe da Mão Firme e o
 * efeito de cada notável com gatilho. A simulação da árvore (F11) ainda não está no master: as cenas injetam no quadro o
 * que ela vai mandar (`hero.vows`, `hero.bankMax`, `bank`, `trig` com `e: 'bank' | 'pyre'` e `src`). Capturas em
 * art/raw/fx-vitrine (fora do git).
 *   npm run test:browser -- votos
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

const ALL_VOWS = ['vow_blood_pact', 'vow_fuse', 'vow_bastion', 'vow_steady_hand', 'vow_banked_ember'];

/** Fx de gatilho como a F11 vai mandar (`src` = id do gatilho; o tipo do sim ainda não tem o campo). */
function trig(e: string, x: number, y: number, r: number, d: number, el: 'phys' | 'fire' | 'cold' | 'light', src?: string, pts?: number[]): FrameFx {
  return { t: 'trig', e, x, y, r, d, el, ...(src ? { src } : {}), ...(pts ? { pts } : {}) } as FrameFx;
}

describe('vitrine da Pira Adormecida (Voto: acumular e liberar)', () => {
  it('brasas apagadas acendem conforme a pira enche (até 60, com 150 monstros) e a suprema detona todas num estouro só', async () => {
    // Arrange: 150 monstros espalhados pela sala; a cada tick 2 abates viram brasa no chão.
    const s = await stage('z2');
    for (let k = 0; k < 150; k++) {
      const x = 1.5 + ((k * 7.31) % 17);
      const y = 1.6 + ((k * 3.77) % 9);
      foe(s.run, k % 9 === 0 ? 'imp' : 'skeleton', k % 40 === 0 ? 'elite' : 'normal', x - s.run.hero.x, y - s.run.hero.y);
    }
    const bank: number[] = [];
    const ult = resolveSkill(skillDef('unleash'), 10, [], {});
    let bankPeak = 0;
    let pyre = 0;

    // Act
    await play(s, 'pira', 40, [5, 15, 29, 30, 31, 32, 34, 37], (t, fx) => {
      if (t < 30 && bank.length < 120) {
        for (let j = 0; j < 2; j++) {
          const k = bank.length / 2;
          // Sequência R2 (espalha por igual, sem fileiras), como abates pela sala.
          const x = 2 + ((k * 0.7548777 + 0.3) % 1) * 16;
          const y = 2 + ((k * 0.5698403 + 0.6) % 1) * 8.5;
          bank.push(x, y);
          fx.push(trig('bank', x, y, 0.4, 0, 'fire'));
        }
      }
      if (t === 30) {
        // A suprema: a pira detona (as 60 brasas) e mata quem está perto delas.
        const target = s.run.mon.alive.findIndex((a) => a === 1);
        s.run.cast(0, ult, target);
        for (let i = 0; i + 1 < bank.length; i += 2) fx.push(trig('pyre', bank[i]!, bank[i + 1]!, 1.6, 0, 'phys'));
        let killed = 0;
        for (let i = 0; i < s.run.mon.n && killed < 45; i++) {
          if (!s.run.mon.alive[i]) continue;
          s.run.kill(i);
          killed++;
        }
        bank.length = 0;
      }
    }, (f) => {
      f.hero.vows = ['vow_banked_ember'];
      f.hero.bankMax = 60;
      f.bank = bank.slice();
      const info = arena.debugInfo();
      bankPeak = Math.max(bankPeak, info.bank ?? 0);
      pyre = Math.max(pyre, info.pyre ?? 0);
    });

    // Assert
    expect(errors).toEqual([]);
    expect(bankPeak).toBe(60);
    expect(pyre).toBe(1);
    expect(arena.debugInfo().bank ?? 0).toBe(0);
  });
});

describe('vitrine da Ruína em Cadeia (até 8 elos)', () => {
  it('explosões, números e contador esquentam do 1º ao 8º elo sem virar sopa', async () => {
    // Arrange
    const s = await stage('z2');
    const ids = Array.from({ length: 8 }, (_, d) => foe(s.run, 'skeleton', 'normal', -6 + d * 1.7, -2.6));

    // Act: uma fileira de explosões d = 1..8 com o número de cada elo embaixo, e o "×8" no fim.
    await play(s, 'ruina-elos', 10, [1, 2, 3, 5], (t, fx) => {
      if (t === 0 || t === 4) {
        for (let d = 1; d <= 8; d++) {
          const x = s.run.hero.x - 6 + (d - 1) * 1.7;
          fx.push(trig(t === 0 ? 'explode' : 'shockwave', x, s.run.hero.y - 2.6, 1.1, d, 'phys', 'node_corpse_burst'));
          fx.push({ t: 'hit', x, y: s.run.hero.y + 1.6, v: 40 * 1.15 ** d, crit: false, dt: 'phys', who: 'm', d });
        }
        fx.push({ t: 'chain', x: s.run.hero.x + 5.9, y: s.run.hero.y - 2.6, n: 8 });
      }
    }, undefined, ids);

    // Assert
    expect(errors).toEqual([]);
  });

  it('pico: 40 elos de profundidade 0 a 8 espalhados pela horda no mesmo quadro', async () => {
    // Arrange
    const s = await stage('z2');
    for (let k = 0; k < 40; k++) foe(s.run, 'skeleton', 'normal', Math.cos(k * 2.399) * (1 + (k % 6) * 0.9) * 1.4, Math.sin(k * 2.399) * (1 + (k % 6) * 0.9) * 0.8);

    // Act
    await play(s, 'ruina-pico', 8, [1, 2, 4], (t, fx) => {
      if (t !== 0) return;
      for (let k = 0; k < 48; k++) {
        const a = k * 2.399;
        const r = 1.2 + (k % 7) * 0.6;
        const x = s.run.hero.x + Math.cos(a) * r * 1.4;
        const y = s.run.hero.y + Math.sin(a) * r * 0.8;
        fx.push(trig(k % 3 ? 'explode' : 'shockwave', x, y, 1.1, k % 9, 'phys', 'node_chain_reaction'));
        fx.push({ t: 'hit', x, y, v: 30 + k, crit: false, dt: 'phys', who: 'm', d: k % 9 });
      }
      fx.push({ t: 'chain', x: s.run.hero.x + 3, y: s.run.hero.y + 1, n: 8 });
    });

    // Assert
    expect(errors).toEqual([]);
    expect(arena.debugInfo().trigDrawn ?? 0).toBeLessThanOrEqual(24);
  });
});

describe('vitrine dos Votos na heroína', () => {
  it.each([
    { name: 'pacto', vows: ['vow_blood_pact'] }, { name: 'bastiao', vows: ['vow_bastion'] },
    { name: 'mao-firme', vows: ['vow_steady_hand'] }, { name: 'ruina', vows: ['vow_fuse'] },
    { name: 'pira', vows: ['vow_banked_ember'] }, { name: 'todos', vows: ALL_VOWS },
  ])('marca do Voto $name: permanente, discreta e sem cobrir o corpo', async ({ name, vows }) => {
    // Arrange
    const s = await stage('z2');
    // Monstros longe (presos): ela não apanha (o tom de dano esconderia a marca).
    const ids = [foe(s.run, 'skeleton', 'normal', 6, 0.4), foe(s.run, 'imp', 'normal', -6.5, -0.6)];
    let marks = 0;

    // Act
    await play(s, `voto-${name}`, 14, [4, 9, 13], undefined, (f) => {
      f.hero.vows = vows;
      f.hero.bankMax = vows.includes('vow_banked_ember') ? 60 : 0;
      f.bank = vows.includes('vow_banked_ember') ? [5, 8, 9, 5, 10.5, 8.2] : [];
      marks = Math.max(marks, arena.debugInfo().vowMarks ?? 0);
    }, ids);

    // Assert
    expect(errors).toEqual([]);
    expect(marks).toBe(vows.length);
  });
});

describe('vitrine do Bastião e da Mão Firme no golpe', () => {
  it('Bastião: bloqueio de 75% com arco de escudo do lado de quem bateu', async () => {
    // Arrange: 6 monstros em volta batendo; 3 de cada 4 golpes são bloqueados.
    const s = await stage('z2');
    // Fora do alcance do golpe dela (presos): só o bloqueio na cena, sem o golpe dela por cima.
    const ids = Array.from({ length: 6 }, (_, k) => foe(s.run, 'skeleton', 'normal', Math.cos(k * 1.047) * 3.2, Math.sin(k * 1.047) * 2.2));
    let blocks = 0;

    // Act
    await play(s, 'bastiao-bloqueio', 16, [1, 2, 5, 6, 9], (t, fx) => {
      const k = t % 6;
      const i = ids[k]!;
      const mx = s.run.mon.x[i]!; const my = s.run.mon.y[i]!;
      fx.push({ t: 'matk', x: mx, y: my, a: Math.atan2(s.run.hero.y - my, s.run.hero.x - mx), kind: 'skeleton' });
      if (t % 4 !== 3) fx.push({ t: 'miss', x: s.run.hero.x, y: s.run.hero.y, kind: 'block' });
      else fx.push({ t: 'hit', x: s.run.hero.x, y: s.run.hero.y, v: 12, crit: false, dt: 'phys', who: 'h' });
    }, (f) => {
      f.hero.vows = ['vow_bastion'];
      blocks = Math.max(blocks, arena.debugInfo().blocks ?? 0);
    }, ids);

    // Assert
    expect(errors).toEqual([]);
    expect(blocks).toBeGreaterThan(0);
  });

  it('Mão Firme: golpe firme, sem estrela nem pausa de crítico', async () => {
    // Arrange
    const s = await stage('z2');
    s.run.stats.critChance = 0;
    const target = foe(s.run, 'skeleton', 'normal', 1.3, 0);
    const ids = [target, foe(s.run, 'skeleton', 'normal', 1.0, 1.1), foe(s.run, 'skeleton', 'normal', 1.4, -1.0)];
    const cleave = resolveSkill(skillDef('cleave'), 10, [], {});
    const before = arena.debugInfo().kicked ?? 0;

    // Act
    await play(s, 'mao-firme-golpe', 12, [1, 2, 6, 7], (t) => { if (t % 5 === 0) s.run.cast(0, cleave, target); },
      (f) => { f.hero.vows = ['vow_steady_hand']; }, ids);

    // Assert: nada de tremida de crítico (o golpe forte da cadeia ou do estouro não aparece nesta cena).
    expect(errors).toEqual([]);
    expect(arena.debugInfo().kicked ?? 0).toBe(before);
  });
});

describe('vitrine dos notáveis com gatilho (árvore nova)', () => {
  // Cada grupo dispara junto, em pontos fixos da sala; um quadro por grupo.
  const groups: { name: string; fx: (hx: number, hy: number) => FrameFx[] }[] = [
    { name: 'carnica', fx: (hx, hy) => [
      trig('explode', hx - 4.5, hy - 1.5, 1.4, 1, 'phys', 'node_corpse_burst'),
      trig('explode', hx - 1.5, hy - 1.5, 1.6, 0, 'phys', 'node_hemorrhage'),
      trig('shards', hx + 1.5, hy - 1.5, 4, 1, 'phys', 'node_bone_shards'),
      trig('shockwave', hx + 4.5, hy - 1.5, 1.8, 2, 'phys', 'node_chain_reaction'),
    ] },
    { name: 'abalo', fx: (hx, hy) => [
      trig('shockwave', hx - 4.5, hy - 1.5, 1.4, 0, 'phys', 'node_concussion'),
      trig('shockwave', hx - 0.5, hy - 1.5, 1.6, 0, 'phys', 'node_quake_step'),
      trig('shockwave', hx + 4, hy - 1, 2.2, 0, 'phys', 'node_aftershock'),
    ] },
    { name: 'revide', fx: (hx, hy) => [
      trig('shockwave', hx, hy, 1.6, 0, 'phys', 'node_retaliate'),
      trig('shards', hx, hy, 4, 0, 'phys', 'node_vengeance_barbs'),
    ] },
    { name: 'critico', fx: (hx, hy) => [
      trig('shards', hx - 3, hy - 1.5, 4, 0, 'phys', 'node_killer_shards'),
      trig('explode', hx + 3, hy - 1.5, 0.8, 0, 'phys', 'node_keen_bleed'),
    ] },
    { name: 'tempestade', fx: (hx, hy) => [
      trig('arc', hx + 1, hy, 2.5, 0, 'light', 'node_conduit_arc', [hx + 1, hy, hx + 2.6, hy - 1.4, hx + 4, hy - 0.2]),
      trig('arc', hx - 1, hy, 2.5, 1, 'light', 'node_tempest_arc', [hx - 1, hy, hx - 2.4, hy + 1, hx - 4.1, hy + 0.3, hx - 5, hy - 1]),
      trig('embers', hx - 2, hy - 2.4, 1.2, 1, 'fire', 'node_tempest_embers'),
    ] },
  ];

  it.each(groups)('$name: cada notável com efeito próprio', async ({ name, fx: make }) => {
    // Arrange
    const s = await stage('z2');
    const ids = [foe(s.run, 'skeleton', 'normal', -4.5, -1.5), foe(s.run, 'skeleton', 'normal', -1.5, -1.5),
      foe(s.run, 'skeleton', 'normal', 1.5, -1.5), foe(s.run, 'skeleton', 'normal', 4.5, -1.5), foe(s.run, 'skeleton', 'normal', 1, 1)];

    // Act
    await play(s, `notavel-${name}`, 8, [0, 1, 3], (t, fx) => { if (t === 0) fx.push(...make(s.run.hero.x, s.run.hero.y)); },
      undefined, ids);

    // Assert
    expect(errors).toEqual([]);
  });
});

// Helpers (os mesmos da vitrine de efeitos, com o quadro ajustável)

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
  // Sem as skills dela na barra: a IA não lança nada sozinha (a Febre cobria as cenas); as cenas lançam o que precisam.
  run.skills.length = 0;
  feed(g);
  await wait(1800);
  return { g, run };
}

function foe(run: MapRun, kind: string, tier: MonsterTier, dx: number, dy: number): number {
  const i = run.mon.spawn(kind, tier, run.level, run.hero.x + dx, run.hero.y + dy, 50 + run.mon.n, []);
  if (i >= 0) { run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 1e9; }
  return i;
}

/**
 * Roda a cena: um tick por quadro (100 ms reais) e captura nos quadros pedidos. `each` pode pôr fx extras no quadro
 * (`fx`), `patch` ajusta o quadro antes da arena (campos que a F11 vai mandar) e `pinned` prende esses monstros no lugar.
 */
async function play(s: Stage, name: string, ticks: number, shots: number[], each?: (t: number, fx: FrameFx[]) => void,
  patch?: (f: FrameSnapshot) => void, pinned: number[] = []): Promise<void> {
  const at = pinned.map((i) => [s.run.mon.x[i]!, s.run.mon.y[i]!] as const);
  for (let t = 0; t < ticks; t++) {
    s.run.hero.x = 9.5; s.run.hero.y = 6.2;
    pinned.forEach((i, k) => { s.run.mon.x[i] = at[k]![0]; s.run.mon.y[i] = at[k]![1]; });
    const extra: FrameFx[] = [];
    each?.(t, extra);
    s.run.hero.hp = s.run.stats.life;
    s.g.tick();
    feed(s.g, extra, patch);
    if (!shots.includes(t)) { await wait(100); continue; }
    // Captura com o relógio da arena parado 70 ms depois do quadro: o screenshot leva mais que a vida dos efeitos curtos
    // (lascas, respingo, raio), que sumiam antes de a imagem sair.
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
