/**
 * Mortes e sustos por tipo de sala (proposta de salas, F6): sala comum, do chefe, cofre, nicho e emboscada. Serve para
 * conferir que as salas especiais não matam muito mais que a sala comum (revisão: o cofre estava em 2,1% por sala).
 *
 * Uso: npx tsx scripts/auditoria/salas-mortes.ts [minutos=360] [sementes=11,12,13,14]
 * Persona parada (nunca dá comando), no limite de zonas desta versão. Susto = vida abaixo de 35% na sala.
 */
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

const minutes = Number(process.argv[2] ?? 360);
const seeds = (process.argv[3] ?? '11,12,13,14').split(',').map(Number);
const RATE = DATA.config.tickRate;
const SPECIAL = new Set(Object.keys(DATA.rooms.specialPrefabs));

interface Acc { rooms: number; deaths: number; scares: number; secs: number }
const tot = new Map<string, Acc>();
const acc = (k: string): Acc => {
  let a = tot.get(k);
  if (!a) { a = { rooms: 0, deaths: 0, scares: 0, secs: 0 }; tot.set(k, a); }
  return a;
};

for (const seed of seeds) {
  const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Salas', skipCampaign: false });
  const c = g.char!;
  let kind = '';
  let id = '';
  let minHp = 1;
  let start = 0;
  let deaths = c.stats.deaths;
  const close = (t: number): void => {
    if (!kind) return;
    const a = acc(kind);
    a.rooms++;
    a.secs += (t - start) / RATE;
    if (minHp < 0.35) a.scares++;
  };
  for (let t = 1; t <= minutes * 60 * RATE; t++) {
    g.tick();
    const run = g.run;
    if (!run) continue;
    const room = run.plan.rooms[run.roomIndex]!;
    const here = `${run.plan.seed}:${run.roomIndex}`;
    if (here !== id) {
      close(t);
      id = here;
      kind = room.boss ? 'chefe' : SPECIAL.has(room.prefab) ? room.prefab : 'comum';
      minHp = 1;
      start = t;
    }
    minHp = Math.min(minHp, run.hero.hp / Math.max(1, run.stats.life));
    if (c.stats.deaths !== deaths) {
      deaths = c.stats.deaths;
      acc(kind).deaths++;
    }
  }
}

console.log(`== mortes por tipo de sala (parado, ${minutes} min, sementes ${seeds.join(',')})`);
console.table([...tot].map(([k, a]) => ({
  sala: k, salas: a.rooms, mortes: a.deaths, mortesPorSala: `${((a.deaths / Math.max(1, a.rooms)) * 100).toFixed(2)}%`,
  sustos: `${((a.scares / Math.max(1, a.rooms)) * 100).toFixed(1)}%`, segPorSala: +(a.secs / Math.max(1, a.rooms)).toFixed(1),
})));
