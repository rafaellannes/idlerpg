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
  deathsPerHour: number;
  steadyDeathsPerHour: number;
  avgMapSeconds: number;
  avgBossSeconds: number;
  hoursToLevel: Record<number, number>;
  hoursToCircles: number | null;
  dps: number;
  life: number;
  gold: { gained: number; spent: number; drain: number };
  ash: { gained: number; spent: number };
  exquisiteKept: number;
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
  let bossTicks = 0;
  let bossCount = 0;
  const hoursToLevel: Record<number, number> = {};
  let hoursToCircles: number | null = null;
  // Mortes "no tier certo": em conteúdo onde o herói já concluiu N mapas (as outras são tentativas de avançar).
  const clears = new Map<string, number>();
  let steadyDeaths = 0;
  let lastRun = game.run;
  let lastRunTicks = 0;
  let lastBossTicks = 0;
  for (let t = 1; t <= total; t++) {
    game.tick();
    if (game.run && game.run !== lastRun) lastRun = game.run;
    if (game.run) { lastRunTicks = game.run.ticks; lastBossTicks = game.run.bossTicks; }
    if (c.stats.maps !== lastMaps) {
      lastMaps = c.stats.maps;
      mapTicks += lastRunTicks;
      mapCount++;
      bossTicks += lastBossTicks;
      bossCount++;
      const key = game.lastReport?.content ?? '';
      clears.set(key, (clears.get(key) ?? 0) + 1);
      botStep(game, preset);
    }
    if (c.stats.deaths !== lastDeaths) {
      lastDeaths = c.stats.deaths;
      if ((clears.get(game.death?.content ?? '') ?? 0) >= DATA.config.autoProgress.advanceAfter) steadyDeaths++;
      botStep(game, preset);
    }
    for (const lv of [10, 20, 30, 40, 50]) if (c.level >= lv && hoursToLevel[lv] === undefined) hoursToLevel[lv] = t / ticksPerHour;
    if (hoursToCircles === null && c.progress.circles) hoursToCircles = t / ticksPerHour;
    if (onHour && t % ticksPerHour === 0) onHour(t / ticksPerHour, game);
    if (game.toasts.length > 10) game.toasts.length = 0;
  }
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
    deathsPerHour: c.stats.deaths / hours,
    steadyDeathsPerHour: steadyDeaths / hours,
    avgMapSeconds: mapCount ? mapTicks / mapCount / DATA.config.tickRate : 0,
    avgBossSeconds: bossCount ? bossTicks / bossCount / DATA.config.tickRate : 0,
    hoursToLevel,
    hoursToCircles,
    dps: Math.round(mainDps(st, loadoutSkills(c)[0] ?? null)),
    life: st.life,
    gold: { gained: gold.gained, spent: gold.spent, drain: gold.gained > 0 ? gold.spent / gold.gained : 0 },
    ash,
    exquisiteKept: c.inventory.filter((i) => i.rarity === 2).length + Object.values(c.equipment).filter((i) => i?.rarity === 2).length,
  };
}
