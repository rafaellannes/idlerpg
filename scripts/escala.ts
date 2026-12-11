/**
 * Curva de poder por hora de jogo (frente F11, medida permanente): para cada build dos presets e cada semente, no fim de
 * cada hora, o DPS da skill principal, a vida efetiva contra o conteúdo em que está, os abates por minuto da hora, o
 * maior estouro (mortes em 1 s) por mapa, a profundidade das cadeias e quanto da árvore foi comprado. O "poder" usa a
 * vida efetiva contra uma referência fixa (REF_LEVEL), não a do conteúdo, que endurece com o Fervor.
 *
 * Joga como o simulador de balanceamento (`botStep`, veterano, sem a primeira hora guiada). Metas (docs/analise-teste-
 * 2026-12-10.md, item 4): crescer mais rápido entre 1 h e 3 h do que depois, e as 3 builds com curvas parecidas.
 *
 * Uso: npx tsx scripts/escala.ts [horas=10] [sementes=1,3] [presets=all] [versao|inf] [rotulo=atual]
 * `presets` aceita também as builds só de medida de `scripts/escala-builds.json` (ruina, pira); `all` = os 3 do jogo.
 * Saída: tabela no console e `docs/escala/<rotulo>.json` (para comparar a árvore de hoje com a proposta).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA } from '../src/sim/data';
import { botStep, PRESETS, presetById, type BuildPreset } from '../src/sim/bot';
import { Game, newGameState } from '../src/sim/game';
import { loadoutSkills, mainDps } from '../src/sim/skills';
import { classOf, computeEhp } from '../src/sim/stats';
import { compareSheets, sheetOf, type Sheet } from '../src/sim/treeWhatIf';
import { bursts } from './auditoria/bursts';
import { HourAcc, hourlyRate, powerOf, spreadAt, type HourRow } from './escalaCurve';

const hours = Number(process.argv[2] ?? 10);
const seeds = (process.argv[3] ?? '1,3').split(',').map(Number);
const presetArg = process.argv[4] ?? 'all';
const zoneLimit = (process.argv[5] ?? 'versao') === 'inf' ? Number.POSITIVE_INFINITY : DATA.flags.content.zoneLimit;
const label = process.argv[6] ?? 'atual';
const presets = presetArg === 'all' ? PRESETS.map((p) => p.id) : presetArg.split(',');
const RATE = DATA.config.tickRate;
/** Referência fixa da vida efetiva do "poder": monstro deste nível, sem penalidade de resistência. Fixa para que o
 * Fervor (que sobe quando a build fica forte) não faça a build parecer mais fraca. */
const REF_LEVEL = 30;

/** Builds só de medida (não aparecem no jogo): a barra e as Insígnias vêm do preset `base`, a prioridade é a delas. */
const EXTRA = (JSON.parse(readFileSync('scripts/escala-builds.json', 'utf8')) as { builds: { id: string; base: string; priority: string[] }[] }).builds;

function buildOf(id: string): { preset: BuildPreset; base: string } {
  const extra = EXTRA.find((b) => b.id === id);
  if (!extra) return { preset: presetById(id), base: id };
  return { preset: { ...presetById(extra.base), id, priority: extra.priority }, base: extra.base };
}

function curve(presetId: string, seed: number): HourRow[] {
  const { preset, base } = buildOf(presetId);
  const g = new Game(newGameState(seed), { zoneLimit });
  g.apply({ type: 'createChar', name: 'Escala', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoForge: false } });
  g.apply({ type: 'setFilter', preset: 'balanced' });
  g.apply({ type: 'setPreset', presetId: base });
  const c = g.char;
  if (!c) throw new Error('Falha ao criar personagem');
  botStep(g, preset);
  const ticksPerHour = 3600 * RATE;
  const rows: HourRow[] = [];
  let acc = new HourAcc();
  let killTicks: number[] = [];
  let maps = c.stats.maps;
  let deaths = c.stats.deaths;
  let kills = c.stats.kills;
  let lastRun = g.run;
  for (let t = 1; t <= hours * ticksPerHour; t++) {
    g.tick();
    const run = g.run;
    if (run && run !== lastRun) {
      acc.chainDepth = Math.max(acc.chainDepth, lastRun?.trig.stats.maxDepth ?? 0);
      lastRun = run;
    }
    if (run) {
      for (const f of run.fx) if (f.t === 'die') killTicks.push(t);
      run.fx = [];
    }
    if (c.stats.maps !== maps) {
      maps = c.stats.maps;
      acc.addMap(bursts(killTicks, RATE).maxBurst);
      killTicks = [];
      botStep(g, preset);
    }
    if (c.stats.deaths !== deaths) {
      deaths = c.stats.deaths;
      acc.deaths++;
      botStep(g, preset);
    }
    if (t % ticksPerHour === 0) {
      acc.kills = c.stats.kills - kills;
      kills = c.stats.kills;
      acc.chainDepth = Math.max(acc.chainDepth, run?.trig.stats.maxDepth ?? 0);
      const st = g.stats();
      const content = g.currentContent();
      const dps = mainDps(st, loadoutSkills(c)[0] ?? null);
      const ehp = computeEhp(st, content.level, content.resPenalty).total;
      const ehpRef = computeEhp(st, REF_LEVEL, 0).total;
      const nodes = classOf(c).nodes;
      const vow = vowGain(g, REF_LEVEL);
      rows.push({
        hour: t / ticksPerHour, level: c.level, where: `${c.mapChoice.zone}@${c.mapChoice.circle}`, fervor: content.fervor,
        dps: Math.round(dps), ehp: Math.round(ehp), ehpRef: Math.round(ehpRef), power: Math.round(powerOf(dps, ehpRef)),
        ...acc.close(60),
        treeSpent: nodes.reduce((n, nd) => n + (c.tree[nd.id] ?? 0), 0),
        notables: nodes.filter((nd) => nd.notable && (c.tree[nd.id] ?? 0) > 0).length,
        unspent: c.skillPoints,
        vowDps: vow.dps, vowEhp: vow.ehp,
      });
      acc = new HourAcc();
    }
    if (g.toasts.length > 10) g.toasts.length = 0;
  }
  return rows;
}

/**
 * "E se" do Voto na mesma heroína: DPS e vida efetiva (referência fixa, com o sustento de uma luta, a medida da regra dos
 * Votos) com os Votos comprados ÷ sem eles (1 sem Voto). Compara a mesma ficha, sem o ruído de duas corridas que
 * divergem nos drops.
 */
function vowGain(g: Game, refLevel: number): { dps: number; ehp: number } {
  const c = g.char!;
  const vows = classOf(c).nodes.filter((n) => n.vow && (c.tree[n.id] ?? 0) > 0);
  if (vows.length === 0) return { dps: 1, ehp: 1 };
  const at = { level: refLevel, resPenalty: 0 };
  const on: Sheet = sheetOf(c, at);
  const off: Sheet = sheetOf({ ...c, tree: { ...c.tree, ...Object.fromEntries(vows.map((n) => [n.id, 0])) } }, at);
  const w = compareSheets(off, on);
  return { dps: 1 + w.dps, ehp: 1 + w.ehp };
}

const pad = (v: string | number, n: number): string => String(v).padStart(n);
const fmt = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : '—');

const out: Record<string, Record<number, HourRow[]>> = {};
const started = Date.now();
for (const pid of presets) {
  out[pid] = {};
  for (const seed of seeds) {
    const rows = curve(pid, seed);
    out[pid]![seed] = rows;
    console.log(`\n${pid} · semente ${seed} · ${Number.isFinite(zoneLimit) ? `zonas até ${zoneLimit}` : 'campanha inteira'}`);
    console.log(' h  nív  onde     Fv    DPS   vidaEf  vEfRef   poder  abt/min mapas mortes estouro p90 cadeia árvore not. parados votoDPS votoVida');
    for (const r of rows) {
      console.log(`${pad(r.hour, 2)} ${pad(r.level, 4)}  ${r.where.padEnd(7)} ${pad(r.fervor, 2)} ${pad(r.dps, 6)} ${pad(r.ehp, 8)} ${pad(r.ehpRef, 7)} ${pad(r.power, 7)} ${pad(r.killsPerMin.toFixed(1), 8)} ${pad(r.maps, 5)} ${pad(r.deaths, 6)} ${pad(r.maxBurst, 7)} ${pad(r.p90Burst, 3)} ${pad(r.chainDepth, 6)} ${pad(r.treeSpent, 6)} ${pad(r.notables, 4)} ${pad(r.unspent, 7)} ${pad(r.vowDps.toFixed(2), 7)} ${pad(r.vowEhp.toFixed(2), 8)}`);
    }
    const last = rows.at(-1)?.hour ?? hours;
    console.log(`  crescimento por hora · 1→3 h: DPS ${fmt(hourlyRate(rows, 'dps', 1, 3))}, poder ${fmt(hourlyRate(rows, 'power', 1, 3))}, abates ${fmt(hourlyRate(rows, 'killsPerMin', 1, 3))}` +
      ` · 3→${last} h: DPS ${fmt(hourlyRate(rows, 'dps', 3, last))}, poder ${fmt(hourlyRate(rows, 'power', 3, last))}, abates ${fmt(hourlyRate(rows, 'killsPerMin', 3, last))}`);
  }
}

console.log('\nDiferença entre as builds (maior ÷ menor, por semente)');
for (const seed of seeds) {
  const curves = presets.map((p) => out[p]![seed]!);
  const hs = [1, 3, 6, hours].filter((h, i, a) => h <= hours && a.indexOf(h) === i);
  console.log(`  semente ${seed}: ` + hs.map((h) => `${h} h poder ${fmt(spreadAt(curves, 'power', h))} abates ${fmt(spreadAt(curves, 'killsPerMin', h))}`).join(' · '));
}
console.log(`\n${((Date.now() - started) / 1000).toFixed(0)} s`);

const dir = join('docs', 'escala');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, `${label}.json`), JSON.stringify({ hours, seeds, zoneLimit: Number.isFinite(zoneLimit) ? zoneLimit : 'inf', curves: out }, null, 1));
console.log(`Gravado em ${join(dir, `${label}.json`)}`);
