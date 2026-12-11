/// <reference lib="webworker" />
/**
 * Auditoria: simulação de verdade num worker (como no jogo), com N monstros na sala, a 10 ticks/s.
 * Cenários: 'normal' (sala comum, sem mexer), 'horda' (200 monstros vivos, duros), 'pico' (200 monstros frágeis que
 * morrem e são repostos a cada tick, Redemoinho no rank 10: o máximo de mortes, números e partículas por segundo),
 * 'regra' (o pico com a regra Inferno) e 'ruina' (o pico com o sub-ramo de explosões da árvore, o Voto Ruína em Cadeia,
 * até 8 elos sem perder chance, e as 4 Insígnias de cadeia nas duas skills: o pior caso de gatilhos da F11).
 */
import { Game, newGameState } from '../../../src/sim/game';
import { buildFrame, roomView } from '../../../src/sim/snapshot';
import { RoomSender } from '../../../src/worker/roomSender';
import type { MapRun } from '../../../src/sim/combat';
import { DATA } from '../../../src/sim/data';

const ctx = self as unknown as { postMessage(m: unknown): void; addEventListener(type: 'message', fn: (e: MessageEvent) => void): void };
const rooms = new RoomSender();
let timer: ReturnType<typeof setInterval> | null = null;
const tickMs: number[] = [];

ctx.addEventListener('message', (e: MessageEvent) => {
  const { scenario: raw, count } = e.data as { scenario: 'normal' | 'horda' | 'pico' | 'regra' | 'ruina'; count: number };
  // "regra": o pico com a regra de Círculo que mais deixa coisa no chão (Inferno: poças ao morrer), o pior caso da parte C da F4.
  const scenario = raw === 'regra' || raw === 'ruina' ? 'pico' : raw;
  if (timer) clearInterval(timer);
  tickMs.length = 0;
  const g = new Game(newGameState(5));
  g.apply({ type: 'createChar', name: 'Banco', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.level = 30;
  c.progress.cleared = ['z1', 'z2', 'z3', 'z4'];
  c.mapChoice = { zone: 'z2', circle: 0 };
  if (scenario === 'pico') { c.tree.whirlwind = 10; c.tree.cleave = 10; c.loadout = ['cleave', 'whirlwind', null, null]; }
  if (raw === 'ruina') {
    Object.assign(c.tree, { open_wounds: 5, gore: 4, corpse_burst: 1, short_fuse: 5, blast_wave: 1, cinder_bones: 5, chain_reaction: 1, vow_fuse: 1 });
    for (const id of ['fuse', 'embers', 'shatter', 'spark']) g.eco.grant(`ins:${id}`, 1, 'bench');
    c.insignias = { cleave: ['fuse', 'embers'], whirlwind: ['shatter', 'spark'] };
  }
  g.tick();
  const kinds = ['skeleton', 'knight', 'wraith'];
  const fill = (run: MapRun, fragile: boolean) => {
    let alive = 0;
    for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i]) alive++;
    for (let k = alive; k < count; k++) {
      const x = 1.5 + ((k * 37) % 170) / 10;
      const y = 1.5 + ((k * 53) % 90) / 10;
      const tier = k % 25 === 0 ? 'elite' : k % 60 === 0 ? 'rare' : 'normal';
      const i = run.mon.spawn(kinds[k % 3]!, tier, run.level, x, y, 900 + k, tier === 'rare' ? ['fast'] : []);
      if (i < 0) break;
      run.mon.maxHp[i] = fragile ? 30 : 1e9;
      run.mon.hp[i] = run.mon.maxHp[i]!;
    }
  };
  if (raw === 'regra') g.run!.setRuleForTest(DATA.circleRuleById.get('inferno') ?? null);
  if (scenario !== 'normal') { g.run!.mon.clear(); fill(g.run!, scenario === 'pico'); }
  timer = setInterval(() => {
    const run = g.run;
    if (run && scenario !== 'normal') { run.hero.hp = run.stats.life; fill(run, scenario === 'pico'); }
    const t0 = performance.now();
    g.tick();
    tickMs.push(performance.now() - t0);
    const f = buildFrame(g);
    if (!f) return;
    rooms.attach(f, () => roomView(g));
    ctx.postMessage({ type: 'frame', frame: f, mons: f.mons.length / 9, fx: f.fx.length });
  }, 100);
  setTimeout(() => {
    const s = tickMs.toSorted((a, b) => a - b);
    ctx.postMessage({ type: 'ticks', n: s.length, mean: s.reduce((a, b) => a + b, 0) / Math.max(1, s.length), p95: s[Math.floor(s.length * 0.95)] ?? 0, max: s[s.length - 1] ?? 0 });
  }, 14500);
});
