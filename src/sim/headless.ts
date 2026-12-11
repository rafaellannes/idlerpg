import { DATA } from './data';
import { botStep, presetById } from './bot';
import { ledgerTotals } from './economy';
import { Game, newGameState } from './game';
import { loadoutSkills, mainDps } from './skills';

export interface SimResult {
  preset: string;
  seed: number;
  hours: number;
  level: number;
  kills: number;
  deaths: number;
  maps: number;
  circle: number;
  cleared: string[];
  killsPerHour: number;
  /** Abates por minuto dentro dos mapas concluídos (o ritmo que se sente; o tempo do comum satura quando um acerto mata). */
  killsPerMapMinute: number;
  deathsPerHour: number;
  steadyDeathsPerHour: number;
  avgMapSeconds: number;
  avgBossSeconds: number;
  /** Tempo médio para matar, do primeiro dano à morte (s): comum, elite, raro, chefe (metas do design). */
  ttkSeconds: { normal: number; elite: number; rare: number; boss: number };
  /** A primeira hora sozinha (a média de 10 h esconde o começo, que é onde o jogador sente o ritmo). */
  firstHour: { level: number; maps: number; avgMapSeconds: number; ttkSeconds: { normal: number; elite: number; rare: number; boss: number } };
  hoursToLevel: Record<number, number>;
  hoursToCircles: number | null;
  dps: number;
  life: number;
  gold: { gained: number; spent: number; drain: number };
  ash: { gained: number; spent: number };
  exquisiteKept: number;
  /** Abrasados: achados, hora do 1º, maior intervalo sem achar (do 1º ao fim), Registro e os equipados no fim. */
  uniques: { found: number; firstHour: number | null; maxGapHours: number; registry: number; equipped: string[] };
  /** Saldo no fim (ouro, Cinza e materiais da Bancada): mede se sobra material demais. */
  wallet: Record<string, number>;
}

/** Roda o jogo sem tela por N horas de jogo com um preset de build. */
/** `zoneLimit`: Infinity mede a campanha inteira; o limite desta versão (flags.json) mede o que o jogador recebe hoje. */
export function simulate(presetId: string, hours: number, seed = 1, onHour?: (h: number, g: Game) => void, zoneLimit = Number.POSITIVE_INFINITY): SimResult {
  const preset = presetById(presetId);
  const game = new Game(newGameState(seed), { zoneLimit });
  game.apply({ type: 'createChar', name: 'Sim', skipCampaign: false });
  // O simulador de balanceamento joga como veterano: sem a primeira hora guiada (automações liberadas).
  game.apply({ type: 'skipOnboarding' });
  // O bot forja por conta própria (craftEquipped): sem as ordens de forja do jogo, para medir só a regra do bot.
  game.apply({ type: 'setSettings', settings: { autoForge: false } });
  game.apply({ type: 'setFilter', preset: 'balanced' });
  game.apply({ type: 'setPreset', presetId });
  const c = game.char;
  if (!c) throw new Error('Falha ao criar personagem');
  botStep(game, preset);
  const ticksPerHour = 3600 * DATA.config.tickRate;
  const total = Math.round(hours * ticksPerHour);
  let lastMaps = 0;
  let lastDeaths = 0;
  let mapTicks = 0;
  let mapCount = 0;
  let mapKills = 0;
  let killsAtMapStart = c.stats.kills;
  let bossTicks = 0;
  let bossCount = 0;
  const hoursToLevel: Record<number, number> = {};
  let hoursToCircles: number | null = null;
  // Mortes "no tier certo": em conteúdo onde o herói já concluiu N mapas (as outras são tentativas de avançar).
  const clears = new Map<string, number>();
  let steadyDeaths = 0;
  let lastRun = game.run;
  const ttkSum = [0, 0, 0, 0];
  const ttkN = [0, 0, 0, 0];
  const addTtk = (run: NonNullable<typeof lastRun>): void => {
    for (let k = 0; k < 4; k++) { ttkSum[k]! += run.ttk.sum[k] ?? 0; ttkN[k]! += run.ttk.n[k] ?? 0; }
  };
  let firstHour: SimResult['firstHour'] | null = null;
  let lastRunTicks = 0;
  let lastBossTicks = 0;
  const foundAt: number[] = [];
  let foundSeen = 0;
  for (let t = 1; t <= total; t++) {
    game.tick();
    if (game.run !== lastRun) {
      if (lastRun) addTtk(lastRun);
      lastRun = game.run;
    }
    if (game.run) { lastRunTicks = game.run.ticks; lastBossTicks = game.run.bossTicks; }
    if (c.stats.maps !== lastMaps) {
      lastMaps = c.stats.maps;
      mapTicks += lastRunTicks;
      mapCount++;
      mapKills += c.stats.kills - killsAtMapStart;
      killsAtMapStart = c.stats.kills;
      bossTicks += lastBossTicks;
      bossCount++;
      const key = game.lastReport?.content ?? '';
      clears.set(key, (clears.get(key) ?? 0) + 1);
      botStep(game, preset);
      const found = Object.values(game.s.uniqueLog).reduce((n, e) => n + e.found, 0);
      for (; foundSeen < found; foundSeen++) foundAt.push(t / ticksPerHour);
    }
    if (c.stats.deaths !== lastDeaths) {
      lastDeaths = c.stats.deaths;
      killsAtMapStart = c.stats.kills;
      if ((clears.get(game.death?.content ?? '') ?? 0) >= DATA.config.autoProgress.advanceAfter) steadyDeaths++;
      botStep(game, preset);
    }
    for (const lv of [10, 20, 30, 40, 50]) if (c.level >= lv && hoursToLevel[lv] === undefined) hoursToLevel[lv] = t / ticksPerHour;
    if (hoursToCircles === null && c.progress.circles) hoursToCircles = t / ticksPerHour;
    if (firstHour === null && t === ticksPerHour) {
      const part = (k: number): number => {
        const s = ttkSum[k]! + (game.run?.ttk.sum[k] ?? 0);
        const n = ttkN[k]! + (game.run?.ttk.n[k] ?? 0);
        return n ? s / n / DATA.config.tickRate : 0;
      };
      firstHour = {
        level: c.level, maps: mapCount, avgMapSeconds: mapCount ? mapTicks / mapCount / DATA.config.tickRate : 0,
        ttkSeconds: { normal: part(0), elite: part(1), rare: part(2), boss: part(3) },
      };
    }
    if (onHour && t % ticksPerHour === 0) onHour(t / ticksPerHour, game);
    if (game.toasts.length > 10) game.toasts.length = 0;
  }
  if (lastRun) addTtk(lastRun);
  const ttk = (k: number): number => (ttkN[k] ? ttkSum[k]! / ttkN[k]! / DATA.config.tickRate : 0);
  const gold = ledgerTotals(game.s, 'gold');
  const ash = ledgerTotals(game.s, 'ash');
  const st = game.stats();
  return {
    preset: presetId,
    seed,
    hours,
    level: c.level,
    kills: c.stats.kills,
    deaths: c.stats.deaths,
    maps: c.stats.maps,
    circle: c.mapChoice.circle,
    cleared: [...c.progress.cleared],
    killsPerHour: c.stats.kills / hours,
    killsPerMapMinute: mapTicks ? mapKills / (mapTicks / DATA.config.tickRate / 60) : 0,
    deathsPerHour: c.stats.deaths / hours,
    steadyDeathsPerHour: steadyDeaths / hours,
    avgMapSeconds: mapCount ? mapTicks / mapCount / DATA.config.tickRate : 0,
    avgBossSeconds: bossCount ? bossTicks / bossCount / DATA.config.tickRate : 0,
    ttkSeconds: { normal: ttk(0), elite: ttk(1), rare: ttk(2), boss: ttk(3) },
    firstHour: firstHour ?? { level: c.level, maps: mapCount, avgMapSeconds: 0, ttkSeconds: { normal: 0, elite: 0, rare: 0, boss: 0 } },
    hoursToLevel,
    hoursToCircles,
    dps: Math.round(mainDps(st, loadoutSkills(c)[0] ?? null)),
    life: st.life,
    gold: { gained: gold.gained, spent: gold.spent, drain: gold.gained > 0 ? gold.spent / gold.gained : 0 },
    ash,
    wallet: Object.fromEntries(['gold', 'ash', 'ascension', 'reforge', 'polish', 'shard', 'heart'].map((k) => [k, game.eco.balance(k)])),
    exquisiteKept: c.inventory.filter((i) => i.rarity === 2).length + Object.values(c.equipment).filter((i) => i?.rarity === 2).length,
    uniques: {
      found: foundAt.length,
      firstHour: foundAt[0] ?? null,
      maxGapHours: foundAt.length === 0 ? hours : Math.max(...[...foundAt, hours].map((h, i, a) => (i === 0 ? 0 : h - a[i - 1]!))),
      registry: Object.keys(game.s.uniqueLog).length,
      equipped: Object.values(c.equipment).filter((i) => i?.unique).map((i) => `${i!.unique!.id}@${i!.unique!.kills}`),
    },
  };
}
