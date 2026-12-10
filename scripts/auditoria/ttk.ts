/**
 * Simulador da auditoria (não altera o jogo; só importa src/ e chama a API pública do Game).
 * Mede o que o `scripts/balance.ts` não mede: tempo para matar por tipo (comum, elite, raro, chefe),
 * distribuição da duração dos mapas, tempo até os níveis 10/30/60, marcos da primeira sessão e drenos.
 *
 * Uso: npx tsx scripts/auditoria/ttk.ts <persona> <horas> <seed> <zoneLimit|inf> [preset]
 *   persona: bot     = veterano (sem guia, bot gasta pontos e equipa a cada mapa; igual ao scripts/balance.ts)
 *            ativo   = jogador novo com o guia ligado que faz o check-in a cada mapa (botStep), sem pular o guia
 *            ocioso  = jogador novo que não clica em nada (guia ligado, automações travadas)
 * Saída: JSON em <AUDIT_OUT>/sim-out/<persona>-<preset>-<zoneLimit>-s<seed>.json e resumo no console.
 */
import { writeFileSync } from 'node:fs';
import { outDir } from './out';
import { DATA } from '../../src/sim/data';
import { botStep, presetById } from '../../src/sim/bot';
import { ledgerTotals } from '../../src/sim/economy';
import { Game, newGameState } from '../../src/sim/game';
import { TIER_CODES } from '../../src/sim/monsters';
import { loadoutSkills, mainDps } from '../../src/sim/skills';

const persona = (process.argv[2] ?? 'bot') as 'bot' | 'ativo' | 'ocioso';
const hours = Number(process.argv[3] ?? 10);
const seed = Number(process.argv[4] ?? 1);
const zoneArg = process.argv[5] ?? 'inf';
const zoneLimit = zoneArg === 'inf' ? Number.POSITIVE_INFINITY : Number(zoneArg);
const presetId = process.argv[6] ?? 'blood_whirl';

const TPS = DATA.config.tickRate;
const game = new Game(newGameState(seed), { zoneLimit });
game.apply({ type: 'createChar', name: 'Auditoria', skipCampaign: false });
if (persona === 'bot') {
  game.apply({ type: 'skipOnboarding' });
  game.apply({ type: 'setFilter', preset: 'balanced' });
}
if (persona !== 'ocioso') game.apply({ type: 'setPreset', presetId });
const c = game.char!;
const preset = presetById(presetId);
if (persona !== 'ocioso') botStep(game, preset);

const total = Math.round(hours * 3600 * TPS);
const started = new Map<number, { tick: number; tier: number }>();
const ttk: Record<string, number[]> = { normal: [], elite: [], rare: [], boss: [] };
const mapSecs: number[] = [];
const milestones: Record<string, number | null> = {
  firstDrop: null, firstGold: null, firstEquipChange: null, firstLevelUp: null, firstBossKill: null, firstUnlock: null,
  firstDeath: null, zone2: null, campaignSliceDone: null,
};
const levelAt: Record<number, number | null> = { 5: null, 10: null, 20: null, 30: null, 40: null, 60: null };
const equipSig = () => Object.values(c.equipment).map((i) => i?.id ?? '-').join();
const lastEquip = equipSig();
let lastMaps = 0;
let lastDeaths = 0;
let lastRunTicks = 0;
const tabs0 = JSON.stringify([...game.s.onboarding.unlocked]);
const deathsByContent: Record<string, number> = {};
const hourly: { h: number; level: number; zone: string; circle: number; deaths: number; dps: number; life: number; gold: number; ash: number; bag: number }[] = [];

let heroDied = false;
let deathsSeen = 0;
for (let t = 1; t <= total; t++) {
  game.tick();
  // Morte da heroína reinicia o mapa: os monstros que somem nesse tick não morreram.
  if (c.stats.deaths !== deathsSeen) { deathsSeen = c.stats.deaths; heroDied = true; }
  const run = game.run;
  if (run) {
    lastRunTicks = run.ticks;
    // Cada monstro vivo é acompanhado pelo id; quem estava vivo no tick anterior e sumiu morreu neste tick.
    // Quem morre no mesmo tick do primeiro golpe (morte num golpe só) conta 0,1 s (1 tick).
    const m = run.mon;
    const aliveNow = new Set<number>();
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      const id = m.id[i]!;
      aliveNow.add(id);
      const s = started.get(id);
      if (!s) started.set(id, { tick: m.hp[i]! < m.maxHp[i]! ? t : 0, tier: m.tier[i]! });
      else if (s.tick === 0 && m.hp[i]! < m.maxHp[i]!) s.tick = t;
    }
    if (!heroDied) {
      for (const [id, s] of started) {
        if (aliveNow.has(id)) continue;
        ttk[TIER_CODES[s.tier] ?? 'normal']!.push(s.tick > 0 ? (t - s.tick) / TPS : 1 / TPS);
        started.delete(id);
      }
    } else started.clear();
  } else started.clear();
  heroDied = false;
  if (milestones.firstDrop === null && c.inventory.length > 0) milestones.firstDrop = t / TPS;
  if (milestones.firstGold === null && (game.eco.balance('gold') ?? 0) > 0) milestones.firstGold = t / TPS;
  if (milestones.firstEquipChange === null && equipSig() !== lastEquip) milestones.firstEquipChange = t / TPS;
  if (milestones.firstLevelUp === null && c.level > 1) milestones.firstLevelUp = t / TPS;
  if (milestones.firstBossKill === null && c.progress.cleared.length > 0) milestones.firstBossKill = t / TPS;
  if (milestones.firstUnlock === null && JSON.stringify([...game.s.onboarding.unlocked]) !== tabs0) milestones.firstUnlock = t / TPS;
  if (milestones.zone2 === null && c.mapChoice.zone === 'z2') milestones.zone2 = t / TPS;
  if (milestones.campaignSliceDone === null && c.progress.cleared.includes('z2')) milestones.campaignSliceDone = t / TPS;
  for (const lv of Object.keys(levelAt).map(Number)) if (levelAt[lv] === null && c.level >= lv) levelAt[lv] = t / TPS;
  if (c.stats.maps !== lastMaps) {
    lastMaps = c.stats.maps;
    mapSecs.push(lastRunTicks / TPS);
    if (persona !== 'ocioso') botStep(game, preset);
  }
  if (c.stats.deaths !== lastDeaths) {
    lastDeaths = c.stats.deaths;
    if (milestones.firstDeath === null) milestones.firstDeath = t / TPS;
    const k = game.death?.content ?? '?';
    deathsByContent[k] = (deathsByContent[k] ?? 0) + 1;
    if (persona !== 'ocioso') botStep(game, preset);
  }
  if (t % (3600 * TPS) === 0) {
    const st = game.stats();
    hourly.push({ h: t / 3600 / TPS, level: c.level, zone: c.mapChoice.zone, circle: c.mapChoice.circle, deaths: c.stats.deaths,
      dps: Math.round(mainDps(st, loadoutSkills(c)[0] ?? null)), life: Math.round(st.life), gold: game.eco.balance('gold'),
      ash: game.eco.balance('ash'), bag: c.inventory.length });
  }
  if (game.toasts.length > 10) game.toasts.length = 0;
}

const q = (a: number[], p: number) => {
  if (!a.length) return null;
  const s = a.toSorted((x, y) => x - y);
  return Math.round(s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]! * 100) / 100;
};
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const gold = ledgerTotals(game.s, 'gold');
const ash = ledgerTotals(game.s, 'ash');
const st = game.stats();
const out = {
  persona, preset: persona === 'ocioso' ? null : presetId, seed, hours, zoneLimit: zoneArg,
  level: c.level, maps: c.stats.maps, kills: c.stats.kills, deaths: c.stats.deaths, deathsPerHour: c.stats.deaths / hours,
  deathsByContent, zone: c.mapChoice.zone, circle: c.mapChoice.circle, cleared: [...c.progress.cleared],
  ttk: Object.fromEntries(Object.entries(ttk).map(([k, v]) => [k, { n: v.length, p10: q(v, 0.1), median: q(v, 0.5), p90: q(v, 0.9), mean: v.length ? Math.round(sum(v) / v.length * 100) / 100 : null }])),
  mapSeconds: { n: mapSecs.length, p10: q(mapSecs, 0.1), median: q(mapSecs, 0.5), p90: q(mapSecs, 0.9), mean: mapSecs.length ? Math.round(sum(mapSecs) / mapSecs.length) : null,
    first5: mapSecs.slice(0, 5).map((x) => Math.round(x)) },
  levelAtSeconds: levelAt, milestonesSeconds: milestones,
  gold: { gained: gold.gained, spent: gold.spent, drain: gold.gained ? Math.round(gold.spent / gold.gained * 1000) / 1000 : 0, balance: game.eco.balance('gold') },
  ash: { gained: ash.gained, spent: ash.spent, drain: ash.gained ? Math.round(ash.spent / ash.gained * 1000) / 1000 : 0, balance: game.eco.balance('ash') },
  wallet: Object.fromEntries(Object.entries(game.s.wallet).filter(([, v]) => v > 0)),
  finalDps: Math.round(mainDps(st, loadoutSkills(c)[0] ?? null)), finalLife: Math.round(st.life),
  weaponIlvl: c.equipment.weapon?.ilvl ?? null, weaponBase: c.equipment.weapon?.baseId ?? null,
  equippedRarities: Object.fromEntries(Object.entries(c.equipment).map(([k, v]) => [k, v ? `${v.rarity}/ilvl${v.ilvl}` : null])),
  attrPointsUnspent: c.attrPoints, skillPointsUnspent: c.skillPoints, bag: c.inventory.length,
  hourly,
};
const file = `${outDir('sim-out')}/${persona}-${out.preset ?? 'nenhum'}-z${zoneArg}-s${seed}-${hours}h.json`;
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ file, level: out.level, deathsPerHour: out.deathsPerHour, ttk: out.ttk, map: out.mapSeconds, levelAt, milestones, gold: out.gold, ash: out.ash, finalDps: out.finalDps, life: out.finalLife }, null, 1));
