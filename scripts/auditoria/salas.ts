/**
 * Variedade de salas que quem joga vê (proposta de salas, F6; `docs/proposta-salas.md`). Sem tela: conta as salas por
 * janela de tempo, os desenhos (prefab), as repetições seguidas, os eventos de mapa por sala, as salas de chefe e com
 * ondas, e os mapas repetidos na mesma área sem avançar (o Círculo conta como uma área: a zona de bônus gira dentro dele).
 *
 * Uso: npx tsx scripts/auditoria/salas.ts [parado|ativo] [minutos=60] [sementes=11,...,18] [versao|inf]
 */
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

const persona = process.argv[2] ?? 'parado';
const minutes = Number(process.argv[3] ?? 60);
const seeds = (process.argv[4] ?? '11,12,13,14,15,16,17,18').split(',').map(Number);
const zoneLimit = (process.argv[5] ?? 'versao') === 'inf' ? Infinity : DATA.flags.content.zoneLimit;
const RATE = DATA.config.tickRate;

interface Seen { min: number; area: string; prefab: string; layout: string; landmark: boolean; boss: boolean; waves: number; events: string[]; rare: boolean }

function play(seed: number): Seen[] {
  const g = new Game(newGameState(seed), { zoneLimit });
  g.apply({ type: 'createChar', name: 'Salas', skipCampaign: false });
  const c = g.char!;
  const out: Seen[] = [];
  let lastRun: unknown = null;
  let lastRoom = -1;
  let maps = 0;
  for (let t = 1; t <= minutes * 60 * RATE; t++) {
    g.tick();
    const run = g.run;
    if (run && (run !== lastRun || run.roomIndex !== lastRoom)) {
      lastRun = run;
      lastRoom = run.roomIndex;
      const r = run.plan.rooms[run.roomIndex];
      if (r) {
        out.push({
          min: t / (60 * RATE), area: run.plan.content.circle > 0 ? `Círculo ${run.plan.content.circle}` : run.plan.content.key, prefab: r.prefab,
          layout: r.tiles.join(''), landmark: r.tiles.join('').includes('o'), boss: r.boss, waves: r.waves.length,
          events: run.events.filter((e) => e.room === run.roomIndex).map((e) => e.id),
          rare: r.packs.some((p) => p.tier === 'rare'),
        });
      }
    }
    if (persona === 'ativo' && c.stats.maps !== maps) {
      maps = c.stats.maps;
      g.apply({ type: 'equipUpgrades' });
      if (c.attrPoints > 0 || c.skillPoints > 0) g.apply({ type: 'suggest' });
    }
  }
  return out;
}

const WINDOWS: [number, number][] = [[0, 10], [10, 20], [20, 30], [30, 60], [60, 120], [120, 180]].filter(([a]) => a < minutes) as [number, number][];
const all = seeds.map((s) => ({ seed: s, rooms: play(s) }));
const avg = (f: (r: Seen[]) => number): number => all.reduce((s, x) => s + f(x.rooms), 0) / all.length;
const rows = WINDOWS.map(([a, b]) => {
  const pick = (rs: Seen[]) => rs.filter((r) => r.min >= a && r.min < Math.min(b, minutes));
  return {
    janela: `${a}-${Math.min(b, minutes)} min`,
    salas: +avg((rs) => pick(rs).length).toFixed(1),
    desenhos: +avg((rs) => new Set(pick(rs).map((r) => r.prefab)).size).toFixed(1),
    variacoes: +avg((rs) => new Set(pick(rs).map((r) => r.layout)).size).toFixed(1),
    marcante: +avg((rs) => pick(rs).filter((r) => r.landmark).length).toFixed(1),
    repetidaSeguida: +avg((rs) => { const p = pick(rs); return p.filter((r, i) => i > 0 && r.prefab === p[i - 1]!.prefab).length; }).toFixed(1),
    mesmaSalaSeguida: +avg((rs) => { const p = pick(rs); return p.filter((r, i) => i > 0 && r.layout === p[i - 1]!.layout).length; }).toFixed(1),
    comEvento: +avg((rs) => pick(rs).filter((r) => r.events.length > 0).length).toFixed(1),
    comRaro: +avg((rs) => pick(rs).filter((r) => r.rare).length).toFixed(1),
    chefe: +avg((rs) => pick(rs).filter((r) => r.boss).length).toFixed(1),
    comOndas: +avg((rs) => pick(rs).filter((r) => r.waves > 0).length).toFixed(1),
    areas: +avg((rs) => new Set(pick(rs).map((r) => r.area)).size).toFixed(1),
  };
});
console.log(`== ${persona}, ${minutes} min, sementes ${seeds.join(',')}`);
console.table(rows);
// Maior trecho seguido na mesma área (zona ou Círculo) e quantas salas sem nada de especial (sem evento, raro, chefe).
const runs = all.map(({ seed, rooms }) => {
  let best = { area: '', from: 0, to: 0, rooms: 0 };
  let start = 0;
  for (let i = 1; i <= rooms.length; i++) {
    if (i === rooms.length || rooms[i]!.area !== rooms[start]!.area) {
      const span = (rooms[i - 1]!.min - rooms[start]!.min);
      if (span > best.to - best.from) best = { area: rooms[start]!.area, from: rooms[start]!.min, to: rooms[i - 1]!.min, rooms: i - start };
      start = i;
    }
  }
  const plain = rooms.filter((r) => r.events.length === 0 && !r.rare && !r.boss).length;
  const ev: Record<string, number> = {};
  for (const r of rooms) for (const e of r.events) ev[e] = (ev[e] ?? 0) + 1;
  return `s${seed}: ${rooms.length} salas, ${plain} sem nada especial (${Math.round((plain / Math.max(1, rooms.length)) * 100)}%) | mais tempo numa área: ${best.area} ${(best.to - best.from).toFixed(0)} min, ${best.rooms} salas | eventos ${JSON.stringify(ev)}`;
});
console.log(runs.join('\n'));
const prefabs: Record<string, number> = {};
for (const x of all) for (const r of x.rooms) prefabs[r.prefab] = (prefabs[r.prefab] ?? 0) + 1;
console.log('desenhos (soma das sementes):', JSON.stringify(prefabs));
