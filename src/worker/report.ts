import { SAVE_VERSION } from '../persist/migrations';
import type { Game } from '../sim/game';

/** Relatório de bug local: o suficiente para reproduzir (seed, tick, comandos recentes, erros). Nada sai do dispositivo. */
export function buildReport(game: Game, errors: readonly string[], meta: { testMode: boolean; userAgent: string }): string {
  const c = game.char;
  const report = {
    app: 'oathbrand',
    saveVersion: SAVE_VERSION,
    testMode: meta.testMode,
    userAgent: meta.userAgent,
    seed: game.s.seed,
    tick: game.s.tick,
    mapCounter: game.s.mapCounter,
    era: game.s.era.id,
    character: c ? { level: c.level, map: c.mapChoice, kills: c.stats.kills, deaths: c.stats.deaths } : null,
    run: game.run ? { content: game.run.plan.content.key, room: game.run.roomIndex, phase: game.run.phase, ticks: game.run.ticks } : null,
    commands: game.commandLog.slice(-50),
    errors: errors.slice(-20),
  };
  return JSON.stringify(report, null, 2);
}
