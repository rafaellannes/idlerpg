/// <reference lib="webworker" />
/**
 * Auditoria: simulação de verdade num worker (como no jogo), com N monstros na sala, a 10 ticks/s.
 * Cenários: 'normal' (sala comum, sem mexer), 'horda' (200 monstros vivos, duros), 'pico' (200 monstros frágeis que
 * morrem e são repostos a cada tick, Redemoinho no rank 10: o máximo de mortes, números e partículas por segundo),
 * 'regra' (o pico com a regra Inferno) e 'ruina' (o pico com o sub-ramo de explosões da árvore, o Voto Ruína em Cadeia,
 * até 8 elos sem perder chance, e as 4 Insígnias de cadeia nas duas skills: o pior caso de gatilhos da F11).
 * 'votos' (F3b): o pico com os 5 Votos na heroína, a Pira Adormecida guardando cada abate (até 100 brasas) e detonando a
 * cada 6 s, e os gatilhos levados até o 8º elo (Ruína em Cadeia, com um "×8" por segundo), postos no quadro pelo worker.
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
  const { scenario: raw, count } = e.data as { scenario: 'normal' | 'horda' | 'pico' | 'regra' | 'ruina' | 'votos'; count: number };
  // "regra": o pico com a regra de Círculo que mais deixa coisa no chão (Inferno: poças ao morrer), o pior caso da parte C da F4.
  const scenario = raw === 'regra' || raw === 'ruina' || raw === 'votos' ? 'pico' : raw;
  const bank: number[] = [];
  let ticks = 0;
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
    if (raw === 'votos') {
      ticks++;
      f.hero.vows = ['vow_blood_pact', 'vow_fuse', 'vow_bastion', 'vow_steady_hand', 'vow_banked_ember'];
      f.hero.bankMax = 100;
      for (const x of f.fx) {
        if (x.t === 'die' && bank.length < 200) { bank.push(x.x, x.y); }
        if (x.t === 'trig') x.d = (x.d + ticks) % 9;
        if (x.t === 'hit' && x.who === 'm' && x.d !== undefined) x.d = (x.d + ticks) % 9;
      }
      // Carga medida na cena 'ruina' da F11 (simulação real, 200 monstros, 300 ticks): até 53 gatilhos e 158 golpes de elo
      // por tick, elos até o 8º. O master ainda não tem a árvore: completa o quadro até esse pico com a mesma mistura.
      const kindsE = ['shockwave', 'shockwave', 'explode', 'shards', 'embers'] as const;
      const srcs = ['node_chain_reaction', 'node_corpse_burst', 'node_bone_shards', 'ins_fuse', 'ins_shatter', 'skill_ww_quake'];
      const nMon = f.mons.length / 9;
      let trigs = f.fx.filter((x) => x.t === 'trig').length;
      if (nMon > 0) for (let k = 0; trigs < 53; k++, trigs++) {
        const m = ((ticks * 7 + k * 13) % nMon) * 9;
        f.fx.push({ t: 'trig', e: kindsE[k % kindsE.length]!, x: f.mons[m + 3]!, y: f.mons[m + 4]!, r: 1.2, d: (k + ticks) % 9, el: 'phys', src: srcs[k % srcs.length] } as (typeof f.fx)[number]);
      }
      if (nMon > 0) for (let k = 0; k < 150; k++) {
        const m = ((ticks * 11 + k * 5) % nMon) * 9;
        f.fx.push({ t: 'hit', x: f.mons[m + 3]!, y: f.mons[m + 4]!, v: 40 + k, crit: false, dt: 'phys', who: 'm', d: 1 + (k % 8) });
      }
      if (ticks % 10 === 0) f.fx.push({ t: 'chain', x: f.hero.x + 2, y: f.hero.y, n: 8 });
      if (ticks % 60 === 0) {
        for (let i = 0; i + 1 < bank.length; i += 2) f.fx.push({ t: 'trig', e: 'pyre', x: bank[i]!, y: bank[i + 1]!, r: 1.6, d: 0, el: 'phys' });
        bank.length = 0;
      }
      f.bank = bank.slice();
    }
    ctx.postMessage({ type: 'frame', frame: f, mons: f.mons.length / 9, fx: f.fx.length });
  }, 100);
  setTimeout(() => {
    const s = tickMs.toSorted((a, b) => a - b);
    ctx.postMessage({ type: 'ticks', n: s.length, mean: s.reduce((a, b) => a + b, 0) / Math.max(1, s.length), p95: s[Math.floor(s.length * 0.95)] ?? 0, max: s[s.length - 1] ?? 0 });
  }, 14500);
});
