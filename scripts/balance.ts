/**
 * Simulador de balanceamento sem tela.
 * Uso: npm run balance -- [horas=10] [seed=1] [preset|all] [versao]
 * `versao`: joga com o limite de zonas desta versão (flags.json), como o jogador recebe hoje; sem ele, a campanha inteira.
 * Roda os presets de build e compara com as metas de ritmo do design.
 */
import { PRESETS } from '../src/sim/bot';
import { DATA } from '../src/sim/data';
import { simulate, type SimResult } from '../src/sim/headless';

const hours = Number(process.argv[2] ?? 10);
const seed = Number(process.argv[3] ?? 1);
const which = process.argv[4] ?? 'all';
const presets = which === 'all' ? PRESETS.map((p) => p.id) : [which];
const version = process.argv[5] === 'versao';
const zoneLimit = version ? DATA.flags.content.zoneLimit : Number.POSITIVE_INFINITY;
if (version) console.log(`Modo versão: só as ${zoneLimit} primeiras zonas, Círculos nelas.`);

/** Metas de ritmo do design (seção Balanceamento). Mortes "no tier certo" excluem tentativas de avançar. */
const TARGETS = {
  mapSeconds: [80, 260] as const,
  bossSeconds: [20, 75] as const,
  steadyDeathsPerHour: 1,
  totalDeathsPerHour: 4,
  goldDrain: [0.3, 1] as const,
};

function fmt(n: number, d = 1): string { return n.toFixed(d); }

const results: SimResult[] = [];
for (const id of presets) {
  const t0 = performance.now();
  const r = simulate(id, hours, seed, (h, g) => {
    const c = g.char;
    if (c && h % 2 === 0) console.log(`  [${id}] ${h}h nível ${c.level} círculo ${c.mapChoice.circle} zona ${c.mapChoice.zone} mortes ${c.stats.deaths} ouro ${g.eco.balance('gold')}`);
  }, zoneLimit);
  results.push(r);
  console.log(`\n== ${id} (${hours}h, seed ${seed}) em ${fmt((performance.now() - t0) / 1000)}s`);
  console.log(`  nível ${r.level} | mapas ${r.maps} | kills/h ${fmt(r.killsPerHour, 0)} | mortes/h ${fmt(r.deathsPerHour, 2)} (no tier certo ${fmt(r.steadyDeathsPerHour, 2)}) | círculo ${r.circle}`);
  console.log(`  mapa médio ${fmt(r.avgMapSeconds)}s | boss médio ${fmt(r.avgBossSeconds)}s | DPS ${r.dps} | vida ${r.life}`);
  console.log(`  horas até nível: ${Object.entries(r.hoursToLevel).map(([l, h]) => `${l}→${fmt(h, 2)}h`).join('  ')}`);
  console.log(`  campanha concluída em: ${r.hoursToCircles === null ? 'não' : `${fmt(r.hoursToCircles, 2)}h`}`);
  console.log(`  ouro +${r.gold.gained} -${r.gold.spent} (dreno ${fmt(r.gold.drain * 100, 0)}%) | cinza +${r.ash.gained} -${r.ash.spent} | primorosos ${r.exquisiteKept}`);
}

let failures = 0;
for (const r of results) {
  const problems: string[] = [];
  if (r.avgMapSeconds < TARGETS.mapSeconds[0] || r.avgMapSeconds > TARGETS.mapSeconds[1]) problems.push(`mapa ${fmt(r.avgMapSeconds)}s fora de ${TARGETS.mapSeconds.join('–')}s`);
  if (r.avgBossSeconds < TARGETS.bossSeconds[0] || r.avgBossSeconds > TARGETS.bossSeconds[1]) problems.push(`boss ${fmt(r.avgBossSeconds)}s fora de ${TARGETS.bossSeconds.join('–')}s`);
  if (r.steadyDeathsPerHour > TARGETS.steadyDeathsPerHour) problems.push(`mortes no tier certo ${fmt(r.steadyDeathsPerHour, 2)}/h > ${TARGETS.steadyDeathsPerHour}`);
  if (r.deathsPerHour > TARGETS.totalDeathsPerHour) problems.push(`mortes totais ${fmt(r.deathsPerHour, 2)}/h > ${TARGETS.totalDeathsPerHour}`);
  if (r.gold.drain < TARGETS.goldDrain[0]) problems.push(`dreno de ouro ${fmt(r.gold.drain * 100, 0)}% < ${TARGETS.goldDrain[0] * 100}%`);
  if (problems.length) { failures++; console.log(`\n✗ ${r.preset}: ${problems.join('; ')}`); }
  else console.log(`\n✓ ${r.preset}: dentro das metas`);
}
process.exitCode = failures > 0 ? 1 : 0;
