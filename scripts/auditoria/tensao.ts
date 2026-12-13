/**
 * Tensão (achado D8): sustos por mapa (vida abaixo de 35%), mortes por hora, maior sequência de mortes sem concluir um
 * mapa e onde caíram as mortes da 1ª hora. Personas parado e ativo, só nas zonas desta versão. Não altera o jogo.
 * Uso: npx tsx scripts/auditoria/tensao.ts <horas> <sementes separadas por vírgula>
 */
import { playerForge, presetById } from '../../src/sim/bot';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';

const hours = Number(process.argv[2] ?? 6);
const seeds = (process.argv[3] ?? '11,12,13,14').split(',').map(Number);
const RATE = DATA.config.tickRate;

for (const persona of ['parado', 'ativo'] as const) {
  let maps = 0;
  let scares = 0;
  let maxStreak = 0;
  const deaths: number[] = [];
  const firstHour: string[] = [];
  for (const seed of seeds) {
    const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
    g.apply({ type: 'createChar', name: 'Tensao', skipCampaign: false });
    const c = g.char!;
    let done = 0;
    let dead = 0;
    let streak = 0;
    let min = 1;
    for (let t = 1; t <= hours * 3600 * RATE; t++) {
      g.tick();
      const run = g.run;
      if (run) min = Math.min(min, run.hero.hp / Math.max(1, run.stats.life));
      if (c.stats.deaths !== dead) {
        dead = c.stats.deaths;
        maxStreak = Math.max(maxStreak, ++streak);
        maps++;
        scares++;
        min = 1;
        if (t <= 3600 * RATE) firstHour.push(`s${seed}:${g.death?.content ?? '?'}@${Math.round(t / RATE / 60)}min`);
      }
      if (c.stats.maps !== done) {
        done = c.stats.maps;
        streak = 0;
        maps++;
        if (min < 0.35) scares++;
        min = 1;
        if (persona === 'ativo') {
          g.apply({ type: 'equipUpgrades' });
          if (c.attrPoints > 0 || c.skillPoints > 0) g.apply({ type: 'suggest' });
          if (g.unlockedTabs(c).has('bench')) g.apply({ type: 'setSettings', settings: { autoForge: false } });
          playerForge(g, presetById(c.preset).wants, 'first');
        }
      }
    }
    deaths.push(c.stats.deaths);
  }
  const perHour = deaths.reduce((a, b) => a + b, 0) / (hours * seeds.length);
  console.log(`${persona}: sustos/mapa=${(scares / Math.max(1, maps)).toFixed(2)} mortes/h=${perHour.toFixed(2)} (por semente ${deaths.join('/')}) maiorSequencia=${maxStreak} | 1a hora: ${firstHour.join(' ') || 'nenhuma morte'}`);
}
