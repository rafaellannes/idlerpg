/**
 * O que quem joga a versão de teste alcança em 1, 2 e 3 h (limite de zonas desta versão, sem o laboratório de Opções),
 * para o "Agora" do roadmap não prometer o que o testador não vai ver. Mesmas personas de `scripts/personas.ts`:
 * - parado: nunca dá comando;
 * - ativo: no fim de cada mapa equipa as melhorias, distribui os pontos sugeridos e forja à mão (Têmpera, Crisol, Afinar).
 * Anota o minuto em que cada coisa aparece pela primeira vez (avisos do jogo, doença na heroína, Lascas, Coração, Covil,
 * gastos por motivo) e o nível, o maior Círculo e as abas abertas em 60, 120 e 180 min.
 *
 *   npx tsx docs/auditoria/2026-12-13-roadmap/alcance.ts [parado,ativo] [minutos=180]
 */
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { playerForge, presetById } from '../../../src/sim/bot';

type Persona = 'parado' | 'ativo';
const personas = (process.argv[2] ?? 'parado,ativo').split(',') as Persona[];
const minutes = Number(process.argv[3] ?? 180);
const SEEDS = [11, 12, 13, 14, 15, 16, 17, 18];
const RATE = DATA.config.tickRate;
const toMin = (t: number): number => t / (60 * RATE);
const marks = [60, 120, 180].filter((m) => m <= minutes);

for (const persona of personas) {
  /** minuto da 1ª vez de cada coisa, por semente */
  const firsts: Map<string, number>[] = [];
  const snaps: string[] = [];
  for (const seed of SEEDS) {
    const g = new Game(newGameState(seed), { zoneLimit: DATA.flags.content.zoneLimit });
    g.apply({ type: 'createChar', name: 'Persona', skipCampaign: false });
    const c = g.char!;
    const first = new Map<string, number>();
    const mark = (k: string) => { if (!first.has(k)) first.set(k, toMin(g.s.tick)); };
    const toast = g.toast.bind(g);
    g.toast = (key, kind, params) => { mark(key === 'toast.unique' ? 'Abrasado (aviso de único)' : key); toast(key, kind, params); };
    const spend = g.eco.spend.bind(g.eco);
    g.eco.spend = (costs, reason) => { const ok = spend(costs, reason); if (ok) mark(`gasto ${reason}`); return ok; };
    let maps = 0;
    let lair = false;
    let maxCircle = 0;
    for (let t = 1; t <= minutes * 60 * RATE; t++) {
      g.tick();
      if (g.run?.hero.buffs.some((b) => b.id.startsWith('ail_'))) mark('doença na heroína');
      if (g.eco.balance('shard') > 0) mark('Lascas');
      if (g.eco.balance('heart') > 0) mark('Coração');
      if (g.s.pendingLair && !lair) mark('Covil aberto');
      if (!g.s.pendingLair && lair) mark('Covil terminou (vitória ou derrota)');
      lair = g.s.pendingLair;
      if (c.progress.circles) mark('Círculos abertos');
      maxCircle = Math.max(maxCircle, ...Object.keys(c.progress.circleMaps).map(Number));
      if (c.stats.maps !== maps) {
        maps = c.stats.maps;
        if (persona === 'ativo') {
          g.apply({ type: 'equipUpgrades' });
          if (c.attrPoints > 0 || c.skillPoints > 0) g.apply({ type: 'suggest' });
          if (g.unlockedTabs(c).has('bench')) g.apply({ type: 'setSettings', settings: { autoForge: false } });
          playerForge(g, presetById(c.preset).wants, 'first');
        }
      }
      const m = t / (60 * RATE);
      if (marks.includes(m)) {
        snaps.push(`  semente ${seed} ${m} min: nível ${c.level} | maior Círculo ${maxCircle} | mapas ${c.stats.maps} | mortes ${c.stats.deaths} | abas ${[...g.unlockedTabs(c)].join(',')}`);
      }
    }
    firsts.push(first);
  }
  const keys = [...new Set(firsts.flatMap((f) => [...f.keys()]))];
  const rows = keys.map((k) => {
    const got = firsts.map((f) => f.get(k)).filter((v): v is number => v !== undefined).toSorted((a, b) => a - b);
    const inH = (h: number) => got.filter((v) => v <= h * 60).length;
    return { k, median: got[Math.floor(got.length / 2)] ?? Infinity, line: `  ${k.padEnd(40)} ${String(got.length).padStart(1)}/${SEEDS.length} | em 1 h ${inH(1)}, 2 h ${inH(2)}, 3 h ${inH(3)} | minutos ${got.map((v) => v.toFixed(0)).join(' ')}` };
  }).toSorted((a, b) => a.median - b.median);
  console.log(`\n== ${persona} (${minutes} min, ${SEEDS.length} sementes, zoneLimit ${DATA.flags.content.zoneLimit})`);
  console.log(rows.map((r) => r.line).join('\n'));
  console.log(snaps.join('\n'));
}
