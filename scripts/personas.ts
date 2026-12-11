/**
 * Primeira hora de quem joga de verdade (sem o bot do simulador), com o limite de zonas desta versão.
 * Uso: npm run personas -- [parado,ativo] [minutos=60]
 * - parado: nunca dá comando (as automações ligam sozinhas depois de 2 mapas parados).
 * - ativo: no fim de cada mapa equipa as melhorias, distribui os pontos sugeridos e forja à mão (Têmpera, Crisol, Afinar).
 * Mede nível, mapas, mortes (e quem matou), minuto em que vence o Pátio e a campanha da versão, em 8 sementes, e quantas
 * skills diferentes o herói usou (e o minuto da 4ª: a meta é 4 skills na primeira hora).
 */
import { DATA } from '../src/sim/data';
import { Game, newGameState } from '../src/sim/game';
import { playerForge, presetById } from '../src/sim/bot';

type Persona = 'parado' | 'ativo';
const personas = (process.argv[2] ?? 'parado,ativo').split(',') as Persona[];
const minutes = Number(process.argv[3] ?? 60);
const SEEDS = [11, 12, 13, 14, 15, 16, 17, 18];
const ticks = minutes * 60 * DATA.config.tickRate;
const toMin = (t: number): number => t / (60 * DATA.config.tickRate);

for (const persona of personas) {
  const killers = new Map<string, number>();
  const rows: string[] = [];
  const sum = { level: 0, maps: 0, deaths: 0, z1: 0, z1n: 0, camp: 0, campN: 0, skills: 0, fourth: 0, fourthN: 0 };
  for (const seed of SEEDS) {
    const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
    g.apply({ type: 'createChar', name: 'Persona', skipCampaign: false });
    const c = g.char!;
    let maps = 0;
    let deaths = 0;
    let z1 = -1;
    let campaign = -1;
    const firstUse = new Map<string, number>();
    for (let t = 1; t <= ticks; t++) {
      g.tick();
      if (t % 10 === 0) for (const id of Object.keys(g.skillUse)) if (id !== 'riposte_counter' && !firstUse.has(id)) firstUse.set(id, toMin(t));
      if (c.stats.maps !== maps) {
        maps = c.stats.maps;
        if (z1 < 0 && c.progress.cleared.includes('z1')) z1 = toMin(t);
        if (persona === 'ativo') {
          g.apply({ type: 'equipUpgrades' });
          if (c.attrPoints > 0 || c.skillPoints > 0) g.apply({ type: 'suggest' });
          // Forja à mão de quem joga (Têmpera, Crisol com o que o preset quer, Afinar), sem as ordens de forja.
          if (g.unlockedTabs(c).has('bench')) g.apply({ type: 'setSettings', settings: { autoForge: false } });
          playerForge(g, presetById(c.preset).wants, 'first');
        }
      }
      if (campaign < 0 && c.progress.circles) campaign = toMin(t);
      if (c.stats.deaths !== deaths) {
        deaths = c.stats.deaths;
        const band = c.level <= 3 ? '1-3' : c.level <= 6 ? '4-6' : '7+';
        const key = `${g.death?.content} ${g.death?.killer}/${g.death?.tier} nível ${band}`;
        killers.set(key, (killers.get(key) ?? 0) + 1);
      }
    }
    const order = [...firstUse].toSorted((a, b) => a[1] - b[1]);
    const fourth = order[3]?.[1] ?? -1;
    sum.skills += order.length;
    if (fourth >= 0) { sum.fourth += fourth; sum.fourthN++; }
    sum.level += c.level;
    sum.maps += c.stats.maps;
    sum.deaths += c.stats.deaths;
    if (z1 >= 0) { sum.z1 += z1; sum.z1n++; }
    if (campaign >= 0) { sum.camp += campaign; sum.campN++; }
    rows.push(`  semente ${seed}: nível ${c.level} | mapas ${c.stats.maps} | mortes ${c.stats.deaths} | Pátio ${z1 < 0 ? '-' : `${z1.toFixed(0)} min`} | campanha ${campaign < 0 ? 'não' : `${campaign.toFixed(0)} min`} | em ${c.mapChoice.zone}@${c.mapChoice.circle} | skills ${order.map(([id, m]) => `${id} ${m.toFixed(0)}`).join(', ')}`);
  }
  const n = SEEDS.length;
  console.log(`\n== ${persona} (${minutes} min, ${n} sementes): nível ${(sum.level / n).toFixed(1)} | mapas ${(sum.maps / n).toFixed(1)} | mortes ${(sum.deaths / n).toFixed(1)} | Pátio ${sum.z1n ? `${(sum.z1 / sum.z1n).toFixed(0)} min` : '-'} | campanha ${sum.campN}/${n}${sum.campN ? ` aos ${(sum.camp / sum.campN).toFixed(0)} min` : ''} | skills usadas ${(sum.skills / n).toFixed(1)}, 4ª em ${sum.fourthN}/${n}${sum.fourthN ? ` aos ${(sum.fourth / sum.fourthN).toFixed(0)} min` : ''}`);
  console.log(rows.join('\n'));
  if (killers.size) console.log(`  quem matou: ${[...killers].toSorted((a, b) => b[1] - a[1]).map(([k, v]) => `${v}× ${k}`).join('; ')}`);
}
