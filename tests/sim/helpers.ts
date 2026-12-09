import { Game, newGameState } from '../../src/sim/game';
import { generateItem } from '../../src/sim/items';
import type { Item, Rarity } from '../../src/sim/state';

/** `zoneLimit`: Infinity para testar regras da campanha inteira (sem o limite de zonas desta versão). */
export function makeGame(seed = 1, opts: { zoneLimit?: number } = {}): Game {
  const g = new Game(newGameState(seed), opts);
  const r = g.apply({ type: 'createChar', name: 'Teste', skipCampaign: false });
  if (!r.ok) throw new Error('createChar falhou');
  g.toasts.length = 0;
  return g;
}

let counter = 0;
export function makeItem(opts: { seed?: number; ilvl?: number; rarity?: Rarity; baseId?: string } = {}): Item {
  counter++;
  return generateItem({
    id: `t${counter}`,
    seed: opts.seed ?? counter * 7919,
    ilvl: opts.ilvl ?? 30,
    rarity: opts.rarity ?? 2,
    baseId: opts.baseId,
    src: 'test',
    tick: 0,
    era: 1,
  });
}
