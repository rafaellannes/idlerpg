// Jornada por persona (docs/jornada-progressiva.md): passivo (não mexe), guiado (faz o que o balão pede), veterano (pula).
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';

type Persona = 'passivo' | 'guiado' | 'veterano';
const minutos = Number(process.argv[2] ?? 60);
const seed = Number(process.argv[3] ?? 1);

function segueBalao(g: Game): void {
  const s = buildState(g, []);
  const c = g.char!;
  switch (s.guide?.id) {
    case 'equip': { const it = s.inventory.find((i) => i.cmp?.better); if (it) g.apply({ type: 'equip', itemId: it.id }); break; }
    case 'attrs': g.apply({ type: 'allocAttr', attr: 'str', n: c.attrPoints }); break;
    case 'skills': { const n = s.tree?.entries.find((e) => e.available); if (n) g.apply({ type: 'allocNode', nodeId: n.id }); break; }
    case 'bench': { const it = [...s.inventory, ...Object.values(s.equipment)].find((i) => i && i.rarity === 1); if (it) g.apply({ type: 'craft', recipe: 'ascension', itemId: it.id }); break; }
    case 'filter': g.apply({ type: 'setFilter', preset: 'balanced' }); break;
    case 'insignia': { const sid = c.loadout[0]!; const ins = s.tree?.bag.find((b) => b.count > 0 && b.fits.includes(sid)); if (ins) g.apply({ type: 'setInsignia', skillId: sid, index: 0, insigniaId: ins.id }); break; }
  }
}

for (const p of ['passivo', 'guiado', 'veterano'] as Persona[]) {
  const g = new Game(newGameState(seed));
  g.apply({ type: 'createChar', name: p, skipCampaign: false });
  if (p === 'veterano') g.apply({ type: 'skipOnboarding' });
  if (p === 'guiado') g.apply({ type: 'playStyle', mode: 'manual' }); // "Eu cuido" na pergunta; o passivo não responde
  const tps = DATA.config.tickRate; const marcos = new Map<string, number>(); let mortes = 0;
  const marca = (k: string, t: number) => { if (!marcos.has(k)) marcos.set(k, t / tps / 60); };
  for (let t = 1; t <= minutos * 60 * tps; t++) {
    g.tick(); const c = g.char!;
    if (p === 'guiado' && t % (5 * tps) === 0) segueBalao(g); // o jogador olha a tela a cada 5 s
    for (const st of g.s.onboarding.done) marca(`passo feito: ${st}`, t);
    for (const u of g.s.onboarding.unlocked) marca(`liberado: ${u}`, t);
    if (c.progress.cleared.includes('z1')) marca('Pátio vencido', t);
    if (c.mapChoice.zone === 'z2' && ![...marcos.keys()].some((k) => k.startsWith('entra no Salão'))) marca(`entra no Salão (${c.progress.zoneMaps.z1 ?? 0} mapas no Pátio, nível ${c.level})`, t);
    if (c.progress.cleared.includes('z2')) marca('Salão vencido', t);
    if (c.stats.deaths > mortes) { mortes = c.stats.deaths; marca(`morte ${mortes}`, t); }
  }
  const c = g.char!; const s = buildState(g, []);
  console.log(`\n== ${p} (${minutos} min, seed ${seed}): nível ${c.level}, ${c.mapChoice.zone}, mortes ${c.stats.deaths}, mapas ${c.stats.maps}, mapa médio ${s.telemetry.avgMapSeconds} s, equipados ${Object.keys(c.equipment).length}/10, pontos ${c.attrPoints}/${c.skillPoints}`);
  for (const [k, v] of [...marcos].toSorted((a, b) => a[1] - b[1]).filter(([k]) => !k.startsWith('morte ') || Number(k.slice(6)) <= 3)) console.log(`${v.toFixed(1).padStart(5)} min  ${k}`);
}
