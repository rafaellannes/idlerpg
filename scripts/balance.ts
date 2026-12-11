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

/**
 * Metas de ritmo do design (docs/design.md → "Metas de ritmo" e "Economia"), sem folga desde 2026-12-10 (decisão do
 * usuário: "tem que balancear, está muito fácil"). Tempo para matar = do primeiro dano à morte.
 * Mortes "no tier certo" excluem tentativas de avançar.
 */
const TARGETS = {
  mapSeconds: [120, 240] as const,
  /** Comum: 0,5–1 s para alvo único e defesa; 0,35–1 s para as builds de limpeza (decisão provisória de 2026-12-11). */
  commonTtk: [0.5, 1] as const,
  commonTtkClear: [0.35, 1] as const,
  rareTtk: [5, 8] as const,
  bossTtk: [30, 60] as const,
  steadyDeathsPerHour: 1,
  totalDeathsPerHour: 4,
  goldDrain: [0.8, 0.9] as const,
  hoursToLevel30: [4, 6] as const,
};

/**
 * Builds de limpeza (a área mata o comum em ~1 acerto no teto da versão): meta própria do comum, e o ritmo aparece em
 * abates por minuto no mapa. Decisão provisória até o teste do usuário (docs/DECISOES.md, 2026-12-11).
 */
const CLEAR_BUILDS = new Set(['blood_whirl', 'thunder_hammer']);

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
  console.log(`  mapa médio ${fmt(r.avgMapSeconds)}s | sala do chefe ${fmt(r.avgBossSeconds)}s | DPS ${r.dps} | vida ${r.life}`);
  console.log(`  tempo para matar: comum ${fmt(r.ttkSeconds.normal, 2)}s (abates/min no mapa ${fmt(r.killsPerMapMinute, 0)}) | elite ${fmt(r.ttkSeconds.elite, 2)}s | raro ${fmt(r.ttkSeconds.rare, 2)}s | chefe ${fmt(r.ttkSeconds.boss)}s`);
  const f = r.firstHour;
  console.log(`  1ª hora: nível ${f.level} | mapas ${f.maps} | mapa ${fmt(f.avgMapSeconds)}s | comum ${fmt(f.ttkSeconds.normal, 2)}s | elite ${fmt(f.ttkSeconds.elite, 2)}s | raro ${fmt(f.ttkSeconds.rare, 2)}s | chefe ${fmt(f.ttkSeconds.boss)}s`);
  console.log(`  horas até nível: ${Object.entries(r.hoursToLevel).map(([l, h]) => `${l}→${fmt(h, 2)}h`).join('  ')}`);
  console.log(`  campanha concluída em: ${r.hoursToCircles === null ? 'não' : `${fmt(r.hoursToCircles, 2)}h`}`);
  console.log(`  ouro +${r.gold.gained} -${r.gold.spent} (dreno ${fmt(r.gold.drain * 100, 0)}%) | cinza +${r.ash.gained} -${r.ash.spent} | primorosos ${r.exquisiteKept}`);
  console.log(`  carteira no fim: ${Object.entries(r.wallet).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
  const u = r.uniques;
  console.log(`  Abrasados: ${u.found} achados (${fmt(u.found / hours, 2)}/h) | 1º em ${u.firstHour === null ? 'nunca' : `${fmt(u.firstHour * 60, 0)} min`} | maior intervalo ${fmt(u.maxGapHours, 2)}h | Registro ${u.registry}/${DATA.uniques.uniques.length} | equipados ${u.equipped.join(', ') || '—'}`);
}

let failures = 0;
for (const r of results) {
  const problems: string[] = [];
  if (r.avgMapSeconds < TARGETS.mapSeconds[0] || r.avgMapSeconds > TARGETS.mapSeconds[1]) problems.push(`mapa ${fmt(r.avgMapSeconds)}s fora de ${TARGETS.mapSeconds.join('–')}s`);
  const ttkChecks: [string, number, readonly [number, number]][] = [
    ['comum', r.ttkSeconds.normal, CLEAR_BUILDS.has(r.preset) ? TARGETS.commonTtkClear : TARGETS.commonTtk], ['raro', r.ttkSeconds.rare, TARGETS.rareTtk], ['chefe', r.ttkSeconds.boss, TARGETS.bossTtk],
  ];
  for (const [name, v, [lo, hi]] of ttkChecks) if (v < lo || v > hi) problems.push(`${name} morre em ${fmt(v, 2)}s, fora de ${lo}–${hi}s`);
  const l30 = r.hoursToLevel[30];
  if (l30 === undefined || l30 < TARGETS.hoursToLevel30[0] || l30 > TARGETS.hoursToLevel30[1]) problems.push(`nível 30 em ${l30 === undefined ? 'nunca' : `${fmt(l30, 2)}h`}, fora de ${TARGETS.hoursToLevel30.join('–')}h`);
  if (r.steadyDeathsPerHour > TARGETS.steadyDeathsPerHour) problems.push(`mortes no tier certo ${fmt(r.steadyDeathsPerHour, 2)}/h > ${TARGETS.steadyDeathsPerHour}`);
  if (r.deathsPerHour > TARGETS.totalDeathsPerHour) problems.push(`mortes totais ${fmt(r.deathsPerHour, 2)}/h > ${TARGETS.totalDeathsPerHour}`);
  if (r.gold.drain < TARGETS.goldDrain[0] || r.gold.drain > TARGETS.goldDrain[1]) problems.push(`dreno de ouro ${fmt(r.gold.drain * 100, 0)}% fora de ${TARGETS.goldDrain.map((x) => x * 100).join('–')}%`);
  if (problems.length) { failures++; console.log(`\n✗ ${r.preset}: ${problems.join('; ')}`); }
  else console.log(`\n✓ ${r.preset}: dentro das metas`);
}
process.exitCode = failures > 0 ? 1 : 0;
