/**
 * Primeira hora de quem joga de verdade (sem o bot do simulador), com o limite de zonas desta versão.
 * Uso: npm run personas -- [parado,ativo] [minutos=60]
 * - parado: nunca dá comando (as automações ligam sozinhas depois de 2 mapas parados).
 * - ativo: no fim de cada mapa equipa as melhorias, distribui os pontos sugeridos e forja à mão (Têmpera, Crisol, Afinar).
 * Mede nível, mapas, mortes (e quem matou), minuto em que vence o Pátio, em que entra no Salão (com os mapas jogados no
 * Pátio e o que faltava nos checks do Salão quando o chefe do Pátio caiu) e a campanha da versão, em 8 sementes, e quantas
 * skills diferentes o herói usou (e o minuto da 4ª: a meta é 4 skills na primeira hora).
 */
import { INSIGNIA_FAMILIES } from '../src/data/schemas';
import { DATA } from '../src/sim/data';
import { Game, newGameState } from '../src/sim/game';
import { playerForge, presetById } from '../src/sim/bot';
import { contentFor } from '../src/sim/map';

type Persona = 'parado' | 'ativo';
const personas = (process.argv[2] ?? 'parado,ativo').split(',') as Persona[];
const minutes = Number(process.argv[3] ?? 60);
const SEEDS = [11, 12, 13, 14, 15, 16, 17, 18];
const ticks = minutes * 60 * DATA.config.tickRate;
const toMin = (t: number): number => t / (60 * DATA.config.tickRate);

for (const persona of personas) {
  const killers = new Map<string, number>();
  const rows: string[] = [];
  const sum = {
    level: 0, maps: 0, deaths: 0, z1: 0, z1n: 0, z2: 0, z2n: 0, camp: 0, campN: 0, skills: 0, fourth: 0, fourthN: 0, families: 0, sockets: 0,
    gold: {} as Record<string, { gold: number; n: number; first: number; firstN: number }>,
  };
  for (const seed of SEEDS) {
    const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
    g.apply({ type: 'createChar', name: 'Persona', skipCampaign: false });
    const c = g.char!;
    let maps = 0;
    let deaths = 0;
    let z1 = -1;
    // Quando a heroína sai do Pátio de vez (entra no Salão), quantos mapas jogou nele e o que faltava quando o chefe caiu.
    let z2 = -1;
    let patioMaps = 0;
    let heldBy = '';
    let campaign = -1;
    const firstUse = new Map<string, number>();
    // Minuto da 1ª Insígnia de cada família (as três devem aparecer na 1ª hora).
    const family = new Map<string, number>();
    // Ouro por destino (Martelo e Óleo do Mercador, forja, prateleira de Insígnias) e o minuto da 1ª compra de cada um.
    const gold = new Map<string, { gold: number; n: number; first: number }>();
    const spend = g.eco.spend.bind(g.eco);
    g.eco.spend = (costs, reason) => {
      const ok = spend(costs, reason);
      const amount = costs.find((x) => x.kind === 'gold')?.amount ?? 0;
      if (ok && amount > 0) {
        const key = reason.startsWith('craft:') ? 'forja' : reason;
        const e = gold.get(key) ?? { gold: 0, n: 0, first: toMin(g.s.tick) };
        gold.set(key, { gold: e.gold + amount, n: e.n + 1, first: e.first });
      }
      return ok;
    };
    for (let t = 1; t <= ticks; t++) {
      g.tick();
      if (t % 10 === 0) for (const id of Object.keys(g.skillUse)) if (id !== 'riposte_counter' && !firstUse.has(id)) firstUse.set(id, toMin(t));
      if (c.stats.maps !== maps) {
        maps = c.stats.maps;
        if (z1 < 0 && c.progress.cleared.includes('z1')) {
          z1 = toMin(t);
          const z2c = contentFor('z2', 0, g.s.tick, g.s.seed);
          heldBy = g.readiness(z2c).missing.map((m) => `${m.key} ${Math.round(m.have)}/${Math.round(m.need)}`).join(', ');
        }
        for (const ins of DATA.insignias.insignias) {
          const has = g.eco.balance(`ins:${ins.id}`) > 0 || Object.values(c.insignias).some((pair) => pair.includes(ins.id));
          if (has && !family.has(ins.family)) family.set(ins.family, toMin(t));
        }
        if (z2 < 0 && c.mapChoice.zone === 'z2') { z2 = toMin(t); patioMaps = c.progress.zoneMaps.z1 ?? 0; }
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
    if (z2 >= 0) { sum.z2 += z2; sum.z2n++; }
    if (campaign >= 0) { sum.camp += campaign; sum.campN++; }
    rows.push(`  semente ${seed}: nível ${c.level} | mapas ${c.stats.maps} | mortes ${c.stats.deaths} | Pátio ${z1 < 0 ? '-' : `${z1.toFixed(0)} min`} | Salão ${z2 < 0 ? '-' : `${z2.toFixed(0)} min (${patioMaps} mapas no Pátio${heldBy ? `; ao vencer o Pátio faltava ${heldBy}` : ''})`} | campanha ${campaign < 0 ? 'não' : `${campaign.toFixed(0)} min`} | em ${c.mapChoice.zone}@${c.mapChoice.circle} | skills ${order.map(([id, m]) => `${id} ${m.toFixed(0)}`).join(', ')} | Insígnias ${INSIGNIA_FAMILIES.map((f) => `${f} ${family.get(f)?.toFixed(0) ?? '-'}`).join(', ')} | ouro ${g.eco.balance('gold')}`);
    if (family.size === INSIGNIA_FAMILIES.length) sum.families++;
    const socketed = Object.entries(c.insignias).filter(([sid]) => c.loadout.includes(sid))
      .flatMap(([sid, pair]) => pair.filter((x): x is string => !!x).map((id) => `${sid}:${id}`));
    sum.sockets += socketed.length;
    const g0 = (k: string) => gold.get(k) ?? { gold: 0, n: 0, first: -1 };
    for (const k of ['vendor:reforge', 'vendor:polish', 'forja', 'shelf'] as const) {
      const e = g0(k);
      const acc = sum.gold[k] ?? { gold: 0, n: 0, first: 0, firstN: 0 };
      sum.gold[k] = { gold: acc.gold + e.gold, n: acc.n + e.n, first: acc.first + Math.max(0, e.first), firstN: acc.firstN + (e.first >= 0 ? 1 : 0) };
    }
    const fmt = (k: string, label: string) => { const e = g0(k); return `${label} ${e.n}× ${e.gold}${e.first >= 0 ? ` (1ª aos ${e.first.toFixed(0)})` : ''}`; };
    rows.push(`    encaixadas aos ${minutes} min: ${socketed.join(', ') || 'nenhuma'} | ouro: ${fmt('vendor:reforge', 'Martelo')}, ${fmt('vendor:polish', 'Óleo')}, ${fmt('forja', 'forja')}, ${fmt('shelf', 'prateleira')}`);
  }
  const n = SEEDS.length;
  console.log(`\n== ${persona} (${minutes} min, ${n} sementes): nível ${(sum.level / n).toFixed(1)} | mapas ${(sum.maps / n).toFixed(1)} | mortes ${(sum.deaths / n).toFixed(1)} | Pátio ${sum.z1n ? `${(sum.z1 / sum.z1n).toFixed(0)} min` : '-'} | Salão ${sum.z2n}/${n}${sum.z2n ? ` aos ${(sum.z2 / sum.z2n).toFixed(0)} min` : ''} | campanha ${sum.campN}/${n}${sum.campN ? ` aos ${(sum.camp / sum.campN).toFixed(0)} min` : ''} | skills usadas ${(sum.skills / n).toFixed(1)}, 4ª em ${sum.fourthN}/${n}${sum.fourthN ? ` aos ${(sum.fourth / sum.fourthN).toFixed(0)} min` : ''} | 3 famílias de Insígnia ${sum.families}/${n}`);
  const avg = (k: string, label: string) => {
    const e = sum.gold[k] ?? { gold: 0, n: 0, first: 0, firstN: 0 };
    return `${label} ${(e.n / n).toFixed(1)}× ${Math.round(e.gold / n)} ouro${e.firstN ? `, 1ª aos ${(e.first / e.firstN).toFixed(0)} min (${e.firstN}/${n})` : ''}`;
  };
  console.log(`  Insígnias encaixadas ${(sum.sockets / n).toFixed(1)} | ${avg('vendor:reforge', 'Martelo')} | ${avg('vendor:polish', 'Óleo')} | ${avg('forja', 'forja')} | ${avg('shelf', 'prateleira')}`);
  console.log(rows.join('\n'));
  if (killers.size) console.log(`  quem matou: ${[...killers].toSorted((a, b) => b[1] - a[1]).map(([k, v]) => `${v}× ${k}`).join('; ')}`);
}
