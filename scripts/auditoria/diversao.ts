/**
 * Indicadores de diversão medidos na simulação (sem tela): ritmo de recompensa, desertos, novidade, poder sentido,
 * tensão, agência (ativo × parado), objetivo parado e recursos sem uso. Não mede arte, som nem efeitos.
 *
 * Uso: npx tsx scripts/auditoria/diversao.ts [parado,ativo] [minutos=180] [sementes=11,12,13,14] [versao|inf]
 * Saída: $AUDIT_OUT/diversao/<persona>-<semente>.json (linha do tempo) e resumo.json + resumo no console.
 *
 * Personas iguais às de `npm run personas`: "parado" nunca dá comando; "ativo" equipa as melhorias e distribui os
 * pontos sugeridos ao fim de cada mapa. "decide" (F6, meta do achado D2) faz o mesmo que a ativa e escolhe o Fervor à
 * mão pelo que a janela de Mapas mostra: põe logo o mais alto em que a build passa nos checks (o automático sobe 1 ponto
 * a cada `fervor.auto.after` mapas) e arrisca até `PUSH` pontos acima depois de `fervor.auto.after` mapas sem morrer;
 * quando o recuo desce o Fervor, espera `fervor.auto.afterFall` mapas para arriscar de novo. "semfervor" é a parada com o
 * Fervor automático desligado no começo (o jogo de antes da F6, para comparar).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { loadoutSkills, mainDps } from '../../src/sim/skills';
import { computeEhp } from '../../src/sim/stats';
import { bursts } from './bursts';
import { botCrucibleStats, playerForge, presetById } from '../../src/sim/bot';
import { outDir } from './out';

type Persona = 'parado' | 'ativo' | 'decide' | 'semfervor' | 'semcrisol';
const personas = (process.argv[2] ?? 'parado,ativo').split(',') as Persona[];
const minutes = Number(process.argv[3] ?? 180);
const seeds = (process.argv[4] ?? '11,12,13,14').split(',').map(Number);
const zoneLimit = (process.argv[5] ?? 'versao') === 'inf' ? Infinity : DATA.flags.content.zoneLimit;
const RATE = DATA.config.tickRate;
/** Persona "decide": quantos pontos de Fervor ela arrisca acima do que a build aguenta pelos checks. */
const PUSH = Number(process.env.DECIDE_PUSH ?? 2);
const toMin = (t: number): number => t / (60 * RATE);
const TIERS = ['normal', 'elite', 'rare', 'boss'];

/** Eventos que o jogador percebe como recompensa (entram no ritmo e nos desertos). */
const REWARD = new Set(['nivel', 'desbloqueio', 'zona-nova', 'zona-vencida', 'chefe-novo', 'circulo', 'drop-primoroso',
  'melhoria', 'salto-poder', 'insignia', 'rank-marco', 'evento-novo', 'monstro-novo']);
/** Coisas vistas pela primeira vez. */
// regra-nova: a regra de um Círculo, avisada ao entrar (achado D1); doenca-nova: a 1ª vez que cada doença pega a heroína.
const NOVELTY = new Set(['desbloqueio', 'zona-nova', 'chefe-novo', 'circulo', 'evento-novo', 'monstro-novo', 'regra-nova', 'doenca-nova']);
const WINDOWS: [number, number][] = [[0, 15], [15, 30], [30, 60], [60, 120], [120, 180], [180, 360], [360, 600]];

// Novidade ampla (versão divertida): também a 1ª vez de cada Insígnia, de cada Abrasado, de cada vaga de skill e do Voto.
const WIDE = new Set([...NOVELTY, 'insignia-nova', 'abrasado-novo', 'vaga-skill', 'voto']);

interface Ev { min: number; kind: string; detail: string }
interface MapRow {
  min: number; content: string; seconds: number; kills: number; secPerKill: number; minHp: number; died: boolean;
  dps: number; ehp: number; level: number; objective: string; betterDrops: number; drops: number;
  /** Horda: pico de monstros vivos e de monstros em combate (aggro) no mesmo instante, maior abate em massa em 1 s,
   * quantas vezes morreram 5+ e 10+ em 1 s, e lançamentos por skill. */
  peakAlive: number; peakEngaged: number; maxBurst: number; bursts5: number; bursts10: number; casts: Record<string, number>;
  /** Goles de poção no mapa (a poção é a única fonte do evento `heal`). */
  drinks: number;
  /** Gatilhos (especificação, 1.8): cadeias de 3+ elos, maior profundidade, eventos adiados e descartados no mapa. */
  chains3: number; trigDepth: number; trigDeferred: number; trigDropped: number;
  /** Fervor do mapa jogado (0 fora dos Círculos). */
  fervor: number;
}

function score(g: Game): { dps: number; ehp: number } {
  const c = g.char!;
  const st = g.stats();
  const content = g.currentContent();
  return { dps: mainDps(st, loadoutSkills(c)[0] ?? null), ehp: computeEhp(st, content.level, content.resPenalty).total };
}

function equipSig(g: Game): string {
  return Object.values(g.char!.equipment).map((i) => i?.id ?? '').join('|');
}

/** Maior intervalo (min) sem nada novo que toque a janela [a, b): conta desde a novidade anterior. */
function wideGap(events: Ev[], a: number, b: number): number {
  const at = events.filter((e) => WIDE.has(e.kind)).map((e) => e.min);
  const marks = [at.filter((m) => m < a).at(-1) ?? a, ...at.filter((m) => m >= a && m < b), b];
  return Math.max(...marks.slice(1).map((m, i) => m - marks[i]!));
}

function play(persona: Persona, seed: number) {
  const g = new Game(newGameState(seed), { zoneLimit });
  g.apply({ type: 'createChar', name: 'Diversao', skipCampaign: false });
  if (persona === 'semfervor') g.apply({ type: 'setFervorAuto', on: false });
  const c = g.char!;
  const events: Ev[] = [];
  const maps: MapRow[] = [];
  const seen = { kinds: new Set<string>(), events: new Set<string>(), zones: new Set<string>(), bosses: new Set<string>(), rules: new Set<string>(), ailments: new Set<string>() };
  const push = (t: number, kind: string, detail = ''): void => { events.push({ min: toMin(t), kind, detail }); };
  let level = c.level;
  let deaths = 0;
  let cleared = c.progress.cleared.length;
  let maxCircle = 0;
  let lastToast = 0;
  let sig = equipSig(g);
  let base = score(g);
  let last = base;
  let mapsDone = 0;
  let minHp = 1;
  let better = 0;
  let drops = 0;
  let peakAlive = 0;
  let peakEngaged = 0;
  let killTicks: number[] = [];
  let casts: Record<string, number> = {};
  let drinks = 0;
  let charges = 0;
  let chains3 = 0;
  let trigDepth = 0;
  let trigDeferred = 0;
  let trigDropped = 0;
  let trigRun: unknown = null;
  let trigSeen = { deferred: 0, dropped: 0 };
  const rankSeen = new Set<string>();
  const owned = new Set<string>();
  const firstTime = (t: number, kind: string, id: string): void => { if (!owned.has(`${kind}:${id}`)) { owned.add(`${kind}:${id}`); push(t, kind, id); } };
  const ticks = minutes * 60 * RATE;
  let fervor = 0;
  let calm = 0;
  let decideDeaths = 0;
  let decideFervor = 0;
  let decideCircle = 0;
  const crisol = { fusions: 0, ash: 0 };
  let at3h: { dps: number; ehp: number; ash: number; temper: number } | null = null;
  const temperSum = (): number => Object.values(c.equipment).reduce((n, it) => n + (it?.temper ?? 0), 0);

  for (let t = 1; t <= ticks; t++) {
    g.tick();
    if (t === 180 * 60 * RATE) at3h = { ...score(g), ash: Math.round(g.eco.balance('ash')), temper: temperSum() };
    const run = g.run;
    if (run) {
      minHp = Math.min(minHp, run.hero.hp / Math.max(1, run.stats.life));
      const m = run.mon;
      let alive = 0;
      let engaged = 0;
      for (let i = 0; i < m.n; i++) if (m.alive[i]) { alive++; if (m.aggro[i]) engaged++; }
      peakAlive = Math.max(peakAlive, alive);
      for (const b of run.hero.buffs) if (b.id.startsWith('ail_') && !seen.ailments.has(b.id)) { seen.ailments.add(b.id); push(t, 'doenca-nova', b.id); }
      peakEngaged = Math.max(peakEngaged, engaged);
      for (const f of run.fx) {
        if (f.t === 'die') killTicks.push(t);
        if (f.t === 'cast') casts[f.skill] = (casts[f.skill] ?? 0) + 1;
        if (f.t === 'heal') drinks++;
        if (f.t === 'chain') { if (f.n >= 3) chains3++; trigDepth = Math.max(trigDepth, f.n); }
        if (f.t === 'hit' && f.d !== undefined) trigDepth = Math.max(trigDepth, f.d);
        if (f.t === 'die' && f.tier >= 0) {
          if (!seen.kinds.has(f.kind)) { seen.kinds.add(f.kind); push(t, 'monstro-novo', f.kind); }
          const tier = TIERS[f.tier] ?? '?';
          if (tier === 'boss') {
            const key = `${c.mapChoice.zone}@${c.mapChoice.circle}`;
            if (!seen.bosses.has(key)) { seen.bosses.add(key); push(t, 'chefe-novo', key); } else push(t, 'chefe', key);
          } else if (tier === 'rare') push(t, 'raro', f.kind);
        } else if (f.t === 'event' && !seen.events.has(f.id)) { seen.events.add(f.id); push(t, 'evento-novo', f.id); }
        else if (f.t === 'drop') {
          drops++;
          if (f.better) { better++; push(t, 'drop-melhor', f.label); }
          if (f.r === 2) push(t, 'drop-primoroso', f.label);
        }
      }
      run.fx = [];
      fervor = run.plan.content.fervor;
      charges = run.hero.potions;
      if (run !== trigRun) { trigRun = run; trigSeen = { deferred: 0, dropped: 0 }; }
      trigDeferred += run.trig.stats.deferred - trigSeen.deferred;
      trigDropped += run.trig.stats.dropped - trigSeen.dropped;
      trigSeen = { deferred: run.trig.stats.deferred, dropped: run.trig.stats.dropped };
    }
    for (const ts of g.toasts) {
      if (ts.id <= lastToast) continue;
      lastToast = ts.id;
      if (ts.key === 'toast.unlock') push(t, 'desbloqueio', String(ts.params?.tab ?? ''));
      else if (ts.key === 'toast.gotInsignia' || ts.key === 'toast.gotInsigniaGift' || ts.key === 'toast.gotChainGift') push(t, 'insignia', ts.key);
      else if (ts.key.startsWith('toast.rule.')) { if (!seen.rules.has(ts.key)) { seen.rules.add(ts.key); push(t, 'regra-nova', ts.key); } }
      else push(t, `aviso:${ts.key}`);
    }
    if (c.level !== level) { level = c.level; push(t, 'nivel', String(level)); }
    if (c.stats.deaths !== deaths) { deaths = c.stats.deaths; push(t, 'morte', `${g.death?.killer ?? '?'}/${g.death?.tier ?? '?'} cargas:${charges}`); }
    if (c.progress.cleared.length !== cleared) { cleared = c.progress.cleared.length; push(t, 'zona-vencida', c.progress.cleared.at(-1) ?? ''); }
    if (!seen.zones.has(c.mapChoice.zone)) { seen.zones.add(c.mapChoice.zone); push(t, 'zona-nova', c.mapChoice.zone); }
    if (c.mapChoice.circle > maxCircle) { maxCircle = c.mapChoice.circle; push(t, 'circulo', String(maxCircle)); }
    for (const sid of c.loadout) {
      if (!sid) continue;
      const r = c.tree[sid] ?? 0;
      for (const m of [5, 10]) if (r >= m && !rankSeen.has(`${sid}:${m}`)) { rankSeen.add(`${sid}:${m}`); push(t, 'rank-marco', `${sid} ${m}`); }
    }

    for (const [k, v] of Object.entries(g.s.wallet)) if (k.startsWith('ins:') && v > 0) firstTime(t, 'insignia-nova', k.slice(4));
    for (const pair of Object.values(c.insignias)) for (const id of pair) if (id) firstTime(t, 'insignia-nova', id);
    for (const id of Object.keys(g.s.uniqueLog)) firstTime(t, 'abrasado-novo', id);
    for (const kind of c.slotsOpen) firstTime(t, 'vaga-skill', kind);
    for (const n of DATA.classes.classes.find((x) => x.id === c.classId)?.nodes ?? []) if (n.vow && (c.tree[n.id] ?? 0) > 0) firstTime(t, 'voto', n.id);

    if (c.stats.maps !== mapsDone) {
      mapsDone = c.stats.maps;
      if (persona === 'ativo' || persona === 'decide' || persona === 'semcrisol') {
        g.apply({ type: 'equipUpgrades' });
        if (c.attrPoints > 0 || c.skillPoints > 0) g.apply({ type: 'suggest' });
        // Quem joga forja à mão: Têmpera, Crisol (marcando o que o preset quer, antes da Têmpera e guardando o próximo passo
        // dela) e Afinar. As ordens de forja ficam desligadas, senão o jogo gastaria a Cinza antes do Crisol.
        // "semcrisol" é o controle: a mesma forja, sem o Crisol.
        if (g.unlockedTabs(c).has('bench')) g.apply({ type: 'setSettings', settings: { autoForge: false } });
        const before = { ...botCrucibleStats };
        playerForge(g, presetById(c.preset).wants, persona === 'semcrisol' ? 'off' : 'first');
        crisol.fusions += botCrucibleStats.fusions - before.fusions;
        crisol.ash += botCrucibleStats.ash - before.ash;
      }
      if (persona === 'decide') decideFervorStep();
      const now = score(g);
      const s2 = equipSig(g);
      if (s2 !== sig) {
        const gain = Math.max(now.dps / Math.max(1, last.dps) - 1, now.ehp / Math.max(1, last.ehp) - 1);
        if (gain >= 0.05) push(t, 'melhoria', `${(gain * 100).toFixed(0)}%`);
        sig = s2;
      }
      const jump = Math.max(now.dps / Math.max(1, base.dps) - 1, now.ehp / Math.max(1, base.ehp) - 1);
      if (jump >= 0.25) { push(t, 'salto-poder', `${(jump * 100).toFixed(0)}%`); base = now; }
      last = now;
      const rep = g.lastReport;
      const s = buildState(g, []);
      maps.push({
        min: toMin(t), content: rep?.content ?? '?', seconds: (rep?.ticks ?? 0) / RATE, kills: rep?.kills ?? 0,
        secPerKill: rep && rep.kills > 0 ? rep.ticks / RATE / rep.kills : 0, minHp, died: c.stats.deaths > 0 && events.at(-1)?.kind === 'morte',
        dps: Math.round(now.dps), ehp: Math.round(now.ehp), level: c.level,
        objective: `${s.objective.key} ${JSON.stringify(s.objective.params)}`, betterDrops: better, drops,
        peakAlive, peakEngaged, ...bursts(killTicks, RATE), casts, drinks, chains3, trigDepth, trigDeferred, trigDropped, fervor,
      });
      minHp = 1; better = 0; drops = 0; peakAlive = 0; peakEngaged = 0; killTicks = []; casts = {}; drinks = 0;
      chains3 = 0; trigDepth = 0; trigDeferred = 0; trigDropped = 0;
    }
  }
  /** Persona "decide": Fervor à mão pelo que a tela mostra (o mais alto nos checks na hora, e até PUSH acima). */
  function decideFervorStep(): void {
    const n = c.mapChoice.circle;
    if (!c.progress.circles || n <= 0) return;
    const F = DATA.zones.fervor;
    const cur = g.fervorOf(c, n);
    const target = g.fervorTarget(c, n);
    if (c.stats.deaths !== decideDeaths) { decideDeaths = c.stats.deaths; calm = 0; }
    else calm++;
    if (n === decideCircle && cur < decideFervor) calm = F.auto.after - F.auto.afterFall; // o recuo desceu
    decideCircle = n;
    let next = Math.max(cur, target);
    if (calm >= F.auto.after && next === cur && cur < Math.min(F.max, target + PUSH)) next = cur + 1;
    if (next !== cur || c.fervor.auto) {
      g.apply({ type: 'setFervor', circle: n, level: next });
      if (next > Math.max(cur, target)) calm = 0;
    }
    decideFervor = next;
  }

  const wallet: Record<string, number> = {};
  for (const k of Object.keys(g.s.wallet)) wallet[k] = Math.round(g.eco.balance(k));
  const end = {
    level: c.level, maps: c.stats.maps, deaths: c.stats.deaths, cleared: [...c.progress.cleared], circle: maxCircle,
    attrPoints: c.attrPoints, skillPoints: c.skillPoints, inventory: c.inventory.length, wallet,
    unlocked: [...g.s.onboarding.unlocked], skillsUsed: c.loadout.filter(Boolean),
    fervorBest: { ...c.fervor.best },
    /** Poder e Cinza às 3 h e no fim, Têmpera somada dos equipados e o Crisol (personas ativas). */
    at3h, atEnd: { ...score(g), ash: Math.round(g.eco.balance('ash')), temper: temperSum() },
    crisol: { fusions: crisol.fusions, ash: crisol.ash },
  };
  return { events, maps, end };
}


function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const s = xs.toSorted((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

function gaps(evs: Ev[], from: number, to: number): number[] {
  const ts = [from, ...evs.filter((e) => REWARD.has(e.kind) && e.min >= from && e.min < to).map((e) => e.min), to];
  const out: number[] = [];
  for (let i = 1; i < ts.length; i++) out.push(ts[i]! - ts[i - 1]!);
  return out;
}

function longestStall(maps: MapRow[]): { minutes: number; objective: string; from: number } {
  let best = { minutes: 0, objective: '', from: 0 };
  let start = 0;
  for (let i = 1; i <= maps.length; i++) {
    if (i === maps.length || maps[i]!.objective !== maps[start]!.objective) {
      const end = i === maps.length ? maps[i - 1]!.min : maps[i]!.min;
      const prev = start > 0 ? maps[start - 1]!.min : 0;
      if (end - prev > best.minutes) best = { minutes: end - prev, objective: maps[start]!.objective, from: prev };
      start = i;
    }
  }
  return best;
}

const out = outDir('diversao');
const summary: Record<string, unknown> = { minutes, seeds, zoneLimit: Number.isFinite(zoneLimit) ? zoneLimit : 'inf', personas: {} };
for (const persona of personas) {
  const runs = seeds.map((seed) => ({ seed, ...play(persona, seed) }));
  for (const r of runs) writeFileSync(join(out, `${persona}-${r.seed}.json`), JSON.stringify(r, null, 1));
  const windows = WINDOWS.filter(([a]) => a < minutes).map(([a, b0]) => {
    const b = Math.min(b0, minutes);
    const per = runs.map((r) => {
      const inW = r.events.filter((e) => e.min >= a && e.min < b);
      const g = gaps(r.events, a, b);
      const mw = r.maps.filter((m) => m.min >= a && m.min < b);
      return {
        rewards: inW.filter((e) => REWARD.has(e.kind)).length,
        novelty: inW.filter((e) => NOVELTY.has(e.kind)).length,
        wide: inW.filter((e) => WIDE.has(e.kind)).length,
        wideGap: wideGap(r.events, a, b),
        maxGap: Math.max(...g), medGap: median(g),
        deaths: inW.filter((e) => e.kind === 'morte').length,
        scares: mw.filter((m) => m.minHp < 0.35).length, maps: mw.length,
        mapSec: median(mw.map((m) => m.seconds)), secPerKill: median(mw.map((m) => m.secPerKill).filter((x) => x > 0)),
        betterDrops: mw.reduce((s, m) => s + m.betterDrops, 0), drops: mw.reduce((s, m) => s + m.drops, 0),
        dpsStart: mw[0]?.dps ?? NaN, dpsEnd: mw.at(-1)?.dps ?? NaN,
        kills: mw.reduce((s, m) => s + m.kills, 0), mapTime: mw.reduce((s, m) => s + m.seconds, 0),
        peakAlive: median(mw.map((m) => m.peakAlive)), peakEngaged: median(mw.map((m) => m.peakEngaged)),
        maxBurst: Math.max(0, ...mw.map((m) => m.maxBurst)), bursts5: mw.reduce((s, m) => s + m.bursts5, 0),
        bursts10: mw.reduce((s, m) => s + m.bursts10, 0),
        drinks: mw.reduce((s, m) => s + m.drinks, 0),
        deathsEmpty: inW.filter((e) => e.kind === 'morte' && e.detail.endsWith('cargas:0')).length,
        chains3: mw.reduce((s, m) => s + m.chains3, 0), trigDepth: Math.max(0, ...mw.map((m) => m.trigDepth)),
        trigDeferred: mw.reduce((s, m) => s + m.trigDeferred, 0), trigDropped: mw.reduce((s, m) => s + m.trigDropped, 0),
        fervor: mw.length ? mw.reduce((s, m) => s + m.fervor, 0) / mw.length : 0,
      };
    });
    const avg = (k: keyof (typeof per)[number]): number => per.reduce((s, p) => s + (Number.isFinite(p[k]) ? p[k] : 0), 0) / per.length;
    const span = (b - a) / 10;
    return {
      janela: `${a}-${b} min`,
      recompensasPor10min: +(avg('rewards') / span).toFixed(1),
      novidadesPor10min: +(avg('novelty') / span).toFixed(1),
      novidadeAmplaPor10min: +(avg('wide') / span).toFixed(1),
      maiorBuracoSemNovoMin: +Math.max(...per.map((p) => p.wideGap)).toFixed(0),
      intervaloMedianoMin: +median(per.map((p) => p.medGap)).toFixed(1),
      maiorDesertoMin: +Math.max(...per.map((p) => p.maxGap)).toFixed(1),
      maiorDesertoMedianoMin: +median(per.map((p) => p.maxGap)).toFixed(1),
      mortes: +avg('deaths').toFixed(1), sustosPorMapa: +(avg('scares') / Math.max(1, avg('maps'))).toFixed(2),
      mapas: +avg('maps').toFixed(1), mapaSeg: +avg('mapSec').toFixed(0), segPorAbate: +avg('secPerKill').toFixed(2),
      dropsMelhoresPorMapa: +(avg('betterDrops') / Math.max(1, avg('maps'))).toFixed(2),
      dropsPorMapa: +(avg('drops') / Math.max(1, avg('maps'))).toFixed(1),
      dpsCresceu: +(avg('dpsEnd') / Math.max(1, avg('dpsStart'))).toFixed(2),
      abatesPorMin: +(avg('kills') / Math.max(1, avg('mapTime') / 60)).toFixed(1),
      picoVivos: +avg('peakAlive').toFixed(0), picoEmCombate: +avg('peakEngaged').toFixed(0),
      maiorAbateEm1s: +Math.max(...per.map((p) => p.maxBurst)).toFixed(0),
      abates5em1sPorMapa: +(avg('bursts5') / Math.max(1, avg('maps'))).toFixed(2),
      abates10em1sPorMapa: +(avg('bursts10') / Math.max(1, avg('maps'))).toFixed(2),
      golesPorMapa: +(avg('drinks') / Math.max(1, avg('maps'))).toFixed(1),
      mortesSemCarga: +avg('deathsEmpty').toFixed(1),
      cadeias3PorMapa: +(avg('chains3') / Math.max(1, avg('maps'))).toFixed(2),
      profundidadeMax: Math.max(...per.map((p) => p.trigDepth)),
      adiadosPorMapa: +(avg('trigDeferred') / Math.max(1, avg('maps'))).toFixed(1),
      descartados: per.reduce((s, p) => s + p.trigDropped, 0),
      fervorMedio: +avg('fervor').toFixed(1),
    };
  });
  const lastNovelty = median(runs.map((r) => r.events.filter((e) => NOVELTY.has(e.kind)).at(-1)?.min ?? 0));
  const lastReward = median(runs.map((r) => r.events.filter((e) => REWARD.has(e.kind)).at(-1)?.min ?? 0));
  const firsts: Record<string, number> = {};
  for (const k of ['nivel', 'desbloqueio', 'drop-melhor', 'melhoria', 'chefe-novo', 'zona-vencida', 'raro', 'drop-primoroso', 'insignia', 'rank-marco', 'circulo', 'morte']) {
    firsts[k] = +median(runs.map((r) => r.events.find((e) => e.kind === k)?.min ?? NaN).filter(Number.isFinite)).toFixed(1);
  }
  const counts: Record<string, number> = {};
  for (const r of runs) for (const e of r.events) counts[e.kind] = (counts[e.kind] ?? 0) + 1 / runs.length;
  for (const k of Object.keys(counts)) counts[k] = +counts[k]!.toFixed(1);
  const stalls = runs.map((r) => longestStall(r.maps));
  const skillUse = WINDOWS.filter(([a]) => a < minutes).map(([a, b]) => {
    const tot: Record<string, number> = {};
    for (const r of runs) for (const m of r.maps) if (m.min >= a && m.min < b) for (const [k, v] of Object.entries(m.casts)) tot[k] = (tot[k] ?? 0) + v;
    const sum = Object.values(tot).reduce((x, y) => x + y, 0) || 1;
    return { janela: `${a}-${Math.min(b, minutes)} min`, ...Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, `${Math.round((v / sum) * 100)}%`])) };
  });
  (summary.personas as Record<string, unknown>)[persona] = {
    windows, usoSkills: skillUse, ultimaNovidadeMin: +lastNovelty.toFixed(0), ultimaRecompensaMin: +lastReward.toFixed(0), primeiraVez: firsts,
    contagemMedia: counts, objetivoParado: stalls, fim: runs.map((r) => ({ seed: r.seed, ...r.end })),
  };
  console.log(`\n== ${persona} (${minutes} min, sementes ${seeds.join(',')})`);
  console.table(windows);
  console.table(skillUse);
  console.log('primeira vez (min, mediana):', JSON.stringify(firsts));
  console.log(`última novidade: ${lastNovelty.toFixed(0)} min | última recompensa: ${lastReward.toFixed(0)} min`);
  console.log('objetivo parado mais longo:', stalls.map((s) => `${s.minutes.toFixed(0)} min "${s.objective}" desde ${s.from.toFixed(0)}`).join(' | '));
  const pw = (x: { dps: number; ehp: number; ash: number; temper: number } | null | undefined) => (x ? `DPS ${Math.round(x.dps)} vida ef. ${Math.round(x.ehp)} Cinza ${x.ash} Têmpera ${x.temper}` : '—');
  console.log('poder:', runs.map((r) => `s${r.seed} 3 h: ${pw(r.end.at3h)} | fim: ${pw(r.end.atEnd)} | Crisol ${r.end.crisol.fusions} fusões, ${r.end.crisol.ash} de Cinza`).join('\n       '));
  console.log('fim:', runs.map((r) => `s${r.seed} nv${r.end.level} mapas ${r.end.maps} mortes ${r.end.deaths} círculo ${r.end.circle} fervor ${JSON.stringify(r.end.fervorBest)} pontos ${r.end.attrPoints}/${r.end.skillPoints} bolsa ${r.end.inventory} ${JSON.stringify(r.end.wallet)}`).join('\n     '));
}
writeFileSync(join(out, 'resumo.json'), JSON.stringify(summary, null, 1));
