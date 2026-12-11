import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Arena } from '../../src/render/arena';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { RoomSender } from '../../src/worker/roomSender';

/**
 * Horda legível (referência How Many Dudes?, docs/retencao.md): manchas que ficam no chão até a sala acabar, na cor do
 * monstro, com teto, metade com "Reduzir efeitos" e uma maior no estouro grande. Cenas: sala de enxame (Conjurador e
 * crias) e pico (horda frágil morrendo em levas), em 1440 e 360. Capturas em art/raw/fx-vitrine.
 *   npm run test:browser -- manchas
 */

const OUT = '../../art/raw/fx-vitrine';
let rooms = new RoomSender();
let arena: Arena | null = null;
let host: HTMLDivElement | null = null;

const decodeOriginal = HTMLImageElement.prototype.decode;
afterEach(() => {
  HTMLImageElement.prototype.decode = decodeOriginal;
  arena?.destroy(); arena = null;
  host?.remove(); host = null;
});

const SIZES = [{ name: '1440', w: 1440, h: 810 }, { name: '360', w: 360, h: 216 }] as const;

/** Máquina carregada: o kit da sala (imagem decodificada) chega `ms` depois do pedido, bem depois da primeira sala. */
function atrasarKit(ms: number): void {
  HTMLImageElement.prototype.decode = function (this: HTMLImageElement) {
    return new Promise<void>((r) => setTimeout(r, ms)).then(() => decodeOriginal.call(this));
  };
}

async function open(w: number, h: number, reduce = false): Promise<string[]> {
  await page.viewport(Math.max(w, 400), Math.max(h + 20, 300));
  host = document.createElement('div');
  host.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;background:#000`;
  document.body.append(host);
  const errors: string[] = [];
  addEventListener('error', (e) => errors.push(e.message));
  rooms = new RoomSender();
  arena = await Arena.create(host, { reduceFx: () => reduce, damageNumbers: () => 'all', testMode: false });
  return errors;
}

for (const size of SIZES) {
  describe(`manchas no chão em ${size.name} px`, () => {
    it('sala de enxame: as crias deixam icor violeta, o estouro deixa a marca maior, e tudo fica até a sala acabar', async () => {
      // Arrange
      const errors = await open(size.w, size.h);
      const s = await stage();
      const conj = foe(s.run, 'conjurer', 'elite', 3.5, -0.5);
      const cx = s.run.mon.x[conj]!; const cy = s.run.mon.y[conj]!;
      const brood: number[] = [];
      for (let k = 0; k < 26; k++) {
        const a = k * 2.399; const d = 0.6 + (k % 5) * 0.4;
        brood.push(foe(s.run, 'brood', 'normal', cx - s.run.hero.x + Math.cos(a) * d, cy - s.run.hero.y + Math.sin(a) * d * 0.8));
      }
      let mid = -1;
      const clash: string[] = [];

      // Act
      await play(s, `manchas-enxame-${size.name}`, 30, [2, 8, 14, 24, 29], (t, out) => {
        const c = comboClash(t); if (c) clash.push(c);
        if (t === 0) out.push({ t: 'event', id: 'swarm', state: 'active', x: cx, y: cy });
        if (t === 6) for (const i of brood.slice(0, 8)) if (s.run.mon.alive[i]) s.run.kill(i);
        if (t === 12) for (const i of brood.slice(8)) if (s.run.mon.alive[i]) s.run.kill(i);
        if (t === 20) { if (s.run.mon.alive[conj]) s.run.kill(conj); out.push({ t: 'event', id: 'swarm', state: 'done', x: cx, y: cy }); }
        if (t === 22) mid = arena!.debugInfo().stains ?? -1;
      });

      // Assert
      expect(errors).toEqual([]);
      const d = arena!.debugInfo();
      expect(mid).toBeGreaterThanOrEqual(26);
      expect(d.stains).toBe(mid);
      expect(d.stainsBig).toBeGreaterThan(0);
      expect(clash).toEqual([]);
      // Sala nova: o chão volta limpo.
      feed(s.g, [], true);
      await wait(150);
      expect(arena!.debugInfo().stains).toBe(0);
    });

    it.each([{ nota: '', atraso: 0 }, { nota: ' (máquina carregada: kit da sala atrasado)', atraso: 4200 }])('pico: a horda caindo em levas enche o chão até o teto de 120, sem passar$nota', async ({ atraso }) => {
      // Arrange
      const errors = await open(size.w, size.h);
      if (atraso) atrasarKit(atraso);
      const s = await stage();
      const refill = () => {
        let alive = 0;
        for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i]) alive++;
        for (let k = alive; k < 40; k++) {
          const a = (k / 40) * Math.PI * 2 + s.run.mon.n;
          const r = 1.2 + (k % 5) * 0.7;
          foe(s.run, k % 3 ? 'skeleton' : 'imp', 'normal', Math.cos(a) * r * 1.4, Math.sin(a) * r * 0.8);
        }
      };

      const clash: string[] = [];

      // Act
      await play(s, `manchas-pico-${size.name}`, 24, [3, 9, 15, 23], (t) => {
        const c = comboClash(t); if (c) clash.push(c);
        refill();
        if (t % 3 === 2) for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i]) s.run.kill(i);
      });

      // Assert
      expect(errors).toEqual([]);
      expect(arena!.debugInfo().stains).toBe(120);
      expect(clash).toEqual([]);
    });
  });
}

describe('manchas com "Reduzir efeitos"', () => {
  it('metade do teto (60)', async () => {
    // Arrange
    const errors = await open(960, 540, true);
    const s = await stage();

    // Act
    await play(s, 'manchas-calmo', 12, [], (t) => {
      for (let k = 0; k < 30; k++) foe(s.run, 'skeleton', 'normal', Math.cos(k) * 2, Math.sin(k) * 1.2);
      if (t % 2 === 1) for (let i = 0; i < s.run.mon.n; i++) if (s.run.mon.alive[i]) s.run.kill(i);
    });

    // Assert
    expect(errors).toEqual([]);
    expect(arena!.debugInfo().stains).toBe(60);
  });
});

interface Stage { g: Game; run: MapRun }

/**
 * Um "×N" por vez (revisão da coordenação, manchas-pico-1440-23: um "x40" pequeno colado em cima do selo "x40"): com o
 * selo do estouro completo à vista, nenhum "×N" solto nem o contador de abates; e nunca dois "×N" de estouro juntos.
 */
function comboClash(t: number): string | null {
  const d = arena!.debugInfo();
  if (d.badgeOn && (d.comboLabels || d.comboStreak)) return `quadro ${t}: selo e mais ${d.comboLabels} solto(s), contador ${d.comboStreak}`;
  if ((d.comboBurst ?? 0) > 1) return `quadro ${t}: ${d.comboBurst} "×N" de estouro juntos`;
  return null;
}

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
  run.hero.x = 8; run.hero.y = 7;
  run.skills.length = 0;
  feed(g);
  // A arte da zona entra antes da cena, como no jogo. O kit da sala chegando no meio dela remonta a sala (setRoom) e zera
  // as manchas e os monstros: com a máquina carregada isso acontecia depois de uma espera de parede fixa.
  await arena!.loadZone('z2');
  const t0 = arena!.debugInfo().time!;
  while (arena!.debugInfo().time! < t0 + 0.6) await new Promise(requestAnimationFrame); // a sala acaba de clarear
  return { g, run };
}

function foe(run: MapRun, kind: string, tier: 'normal' | 'elite', dx: number, dy: number): number {
  const i = run.mon.spawn(kind, tier, run.level, run.hero.x + dx, run.hero.y + dy, 50 + run.mon.n, []);
  if (i >= 0) { run.mon.maxHp[i] = 1e9; run.mon.hp[i] = 1e9; }
  return i;
}

async function play(s: Stage, name: string, ticks: number, shots: number[], each: (t: number, fx: FrameFx[]) => void): Promise<void> {
  for (let t = 0; t < ticks; t++) {
    s.run.hero.x = 8; s.run.hero.y = 7;
    const extra: FrameFx[] = [];
    each(t, extra);
    s.run.hero.hp = s.run.stats.life;
    s.g.tick();
    feed(s.g, extra);
    await wait(shots.includes(t) ? 70 : 100);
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

function feed(g: Game, extra: FrameFx[] = [], newRoom = false): void {
  const f = buildFrame(g);
  if (!f) return;
  f.roomKey = `${f.roomKey}:${f.map.zone}${newRoom ? ':nova' : ''}`;
  f.fx = [...f.fx, ...extra];
  rooms.attach(f, () => roomView(g));
  arena!.onFrame(f);
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
