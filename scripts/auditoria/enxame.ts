/**
 * Sala de enxame: em quantas salas aparece, quantos 10+ abates em 1 s saem nela, quanto tempo leva o Conjurador a cair e
 * as mortes nela. Uso: npx tsx scripts/auditoria/enxame.ts [minutos=180] [sementes=11,12,13,14]
 */
import { SwarmEvent } from '../../src/sim/events/swarm';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

const minutes = Number(process.argv[2] ?? 180);
const seeds = (process.argv[3] ?? '11,12,13,14').split(',').map(Number);
const RATE = DATA.config.tickRate;
const kill: number[] = [];
const best: number[] = [];
let maps = 0, rooms = 0, special = 0, swarms = 0, deathsIn = 0, deathsOut = 0, unfinished = 0;

for (const seed of seeds) {
  const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Enxame', skipCampaign: false });
  let run: unknown = null;
  let cur: { start: number; dead: number; ticks: number[] } | null = null;
  let deaths = g.char!.stats.deaths;
  let kills = g.char!.stats.kills;
  const close = (t: number): void => {
    if (!cur) return;
    if (cur.dead < 0) unfinished++;
    else kill.push((cur.dead - cur.start) / RATE);
    let n = 0;
    for (let i = 0, j = 0; i < cur.ticks.length; i++) {
      while (cur.ticks[i]! - cur.ticks[j]! >= RATE) j++;
      n = Math.max(n, i - j + 1);
    }
    best.push(n);
    cur = null;
    void t;
  };
  for (let t = 0; t < minutes * 60 * RATE; t++) {
    g.tick();
    const r = g.run;
    if (!r) continue;
    if (r !== run) {
      close(t);
      run = r;
      maps++;
      rooms += r.plan.rooms.length;
      special += new Set(r.events.filter((e) => ['coffer', 'shrine', 'ambush', 'treasure', 'swarm'].includes(e.id)).map((e) => e.room)).size;
    }
    const sw = r.events.find((e) => e instanceof SwarmEvent) as SwarmEvent | undefined;
    const inside = sw !== undefined && r.roomIndex === sw.room && r.phase === 'fight';
    if (inside && !cur) { cur = { start: t, dead: -1, ticks: [] }; swarms++; }
    const k = g.char!.stats.kills;
    if (cur && inside) {
      for (let x = kills; x < k; x++) cur.ticks.push(t);
    }
    if (cur && cur.dead < 0 && sw && sw.rewards().length > 0) cur.dead = t;
    kills = k;
    const d = g.char!.stats.deaths;
    if (d > deaths) { if (inside) deathsIn += d - deaths; else deathsOut += d - deaths; }
    deaths = d;
    if (cur && !inside) close(t);
  }
  close(minutes * 60 * RATE);
}

const q = (a: number[], p: number): number => +([...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] ?? 0).toFixed(1);
console.log({
  mapas: maps, salasDeEnxame: swarms, enxamesPorMapa: +(swarms / maps).toFixed(2), salasEspeciais: +(special / rooms).toFixed(3),
  segParaMatarConjurador: { mediana: q(kill, 0.5), p90: q(kill, 0.9), max: q(kill, 1) }, semMatar: unfinished,
  maiorAbateEm1sNaSala: { mediana: q(best, 0.5), p10: q(best, 0.1), max: q(best, 1) },
  salasCom10Mais: +(best.filter((n) => n >= 10).length / Math.max(1, best.length)).toFixed(2),
  mortesPorSalaDeEnxame: +(deathsIn / Math.max(1, swarms)).toFixed(4), mortesPorSalaDasOutras: +(deathsOut / Math.max(1, rooms - swarms)).toFixed(4),
});
