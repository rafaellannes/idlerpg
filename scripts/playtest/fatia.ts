// Jogo desta versão (limite de zonas do flags.json) sem nenhum clique do jogador, como alguém que deixa rodando.
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';

const horas = Number(process.argv[2] ?? 3);
const seed = Number(process.argv[3] ?? 1);
const g = new Game(newGameState(seed));
g.apply({ type: 'createChar', name: 'Jogador', skipCampaign: false });
const tps = DATA.config.tickRate;
let mapas = 0; let ultimoMapa = 0; let somaMapa = 0;
for (let t = 1; t <= horas * 3600 * tps; t++) {
  g.tick();
  const c = g.char!;
  if (c.stats.maps !== mapas) { somaMapa += (t - ultimoMapa) / tps; ultimoMapa = t; mapas = c.stats.maps; }
  if (t % (15 * 60 * tps) === 0) {
    const s = buildState(g, []);
    const arma = c.equipment.weapon;
    console.log(`${(t / tps / 60).toFixed(0).padStart(3)} min | nível ${String(c.level).padStart(2)} | ${c.mapChoice.zone} | mortes ${c.stats.deaths} | mapas ${c.stats.maps} (média ${(somaMapa / Math.max(1, mapas)).toFixed(0)} s) | DPS ${s.stats?.dps} | vida ef. ${s.stats?.ehp.total} | arma ilvl ${arma?.ilvl} r${arma?.rarity} | bolsa ${c.inventory.length} | ouro ${g.eco.balance('gold')} | cinza ${g.eco.balance('ash')} | lascas ${g.eco.balance('shard')} | pts ${c.skillPoints}/${c.attrPoints} | obj ${s.objective.key}`);
    somaMapa = 0; mapas = c.stats.maps;
  }
}
