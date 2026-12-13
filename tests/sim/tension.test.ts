import { beforeAll, describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

/**
 * Tensão (achado D8): antes, 0 mortes em 10 h e 0,01 susto por mapa. Trava o mínimo de susto e o teto de mortes de quem
 * deixa rodar (3 h, 4 sementes, zonas desta versão). Medida completa: scripts/auditoria/tensao.ts.
 */
const HOURS = 3;
const SCARE = 0.35;
const SEEDS = [11, 12, 13, 14];

describe('tensão de quem deixa rodar', () => {
  let runs: Run[] = [];
  beforeAll(() => {
    runs = SEEDS.map(play);
  }, 120_000);

  it('deve dar susto (vida abaixo de 35%) em parte dos mapas', () => {
    const rate = sum(runs, (r) => r.scares) / sum(runs, (r) => r.maps);

    expect(rate).toBeGreaterThanOrEqual(0.06);
    expect(rate).toBeLessThanOrEqual(0.3);
  });

  it('não deve passar de 1 morte por hora', () => {
    expect(sum(runs, (r) => r.deaths) / (HOURS * SEEDS.length)).toBeLessThanOrEqual(1);
  });

  it('nunca deve deixar quem está parado preso morrendo', () => {
    expect(Math.max(...runs.map((r) => r.maxStreak))).toBeLessThanOrEqual(2);
  });

  it('não deve matar no Pátio, e no máximo uma vez por herói na primeira hora', () => {
    expect(runs.flatMap((r) => r.firstHour).filter((c) => c === 'z1')).toEqual([]);
    expect(Math.max(...runs.map((r) => r.firstHour.length))).toBeLessThanOrEqual(1);
  });
});

// Helpers

interface Run { scares: number; maps: number; deaths: number; maxStreak: number; firstHour: string[] }

function play(seed: number): Run {
  const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Tensao', skipCampaign: false });
  const c = g.char!;
  const out: Run = { scares: 0, maps: 0, deaths: 0, maxStreak: 0, firstHour: [] };
  const hour = 3600 * DATA.config.tickRate;
  let done = 0;
  let streak = 0;
  let min = 1;
  for (let t = 1; t <= HOURS * hour; t++) {
    g.tick();
    const run = g.run;
    if (run) min = Math.min(min, run.hero.hp / Math.max(1, run.stats.life));
    if (c.stats.deaths !== out.deaths) {
      out.deaths = c.stats.deaths;
      out.maxStreak = Math.max(out.maxStreak, ++streak);
      if (t <= hour) out.firstHour.push(g.death?.content ?? '?');
      out.maps++;
      out.scares++;
      min = 1;
    }
    if (c.stats.maps !== done) {
      done = c.stats.maps;
      streak = 0;
      out.maps++;
      if (min < SCARE) out.scares++;
      min = 1;
    }
  }
  return out;
}

function sum(runs: readonly Run[], of: (r: Run) => number): number {
  return runs.reduce((a, r) => a + of(r), 0);
}
