import { describe, expect, it } from 'vitest';
import { Game, newGameState } from '../../src/sim/game';
import { generateItem } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import { EQUIP_SLOTS, type Item } from '../../src/sim/state';
import type { SlotId } from '../../src/data/schemas';

/**
 * A dica de quem está preso mostra o caminho da Bancada e o do Mercador (teste do usuário: "precisa ter algo indicando que
 * na reforja você pode melhorar seus itens, ou comprando no NPC"). O worker escolhe a ferramenta, a peça e a compra.
 */
const paths = (g: Game) => buildState(g, []).objective.paths;

describe('objetivo preso: caminho da Bancada', () => {
  it('deve sugerir a Reforja quando há Martelo, numa peça Encantada vestida', () => {
    const g = held();
    give(g, { reforge: 2, ash: 500 });

    const bench = paths(g)!.bench!;

    expect(bench).toMatchObject({ tool: 'reforge', have: 2 });
    expect(bench.tool && g.char!.equipment[bench.slot]!.id).toBe(bench.tool && bench.itemId);
  });

  it('deve sugerir a Têmpera sem Martelo mas com Cinza', () => {
    const g = held();
    give(g, { ash: 500 });

    expect(paths(g)!.bench).toMatchObject({ tool: 'temper', have: 500 });
  });

  it('deve sugerir a Ascensão quando só há Pedra', () => {
    const g = held();
    give(g, { ascension: 1 });

    expect(paths(g)!.bench).toMatchObject({ tool: 'ascension', have: 1 });
  });

  it('deve dizer de onde vêm os materiais quando não há nenhum', () => {
    const g = held();

    expect(paths(g)!.bench).toEqual({ tool: null });
  });

  it('deve mostrar a Bancada mesmo com peça melhor na bolsa', () => {
    const g = held();
    give(g, { reforge: 1 });
    g.char!.inventory.push(item('melhor', 'helm', 40, 2));

    const o = buildState(g, []).objective;

    expect(o.hint?.key).toBe('hint.equip');
    expect(o.paths?.bench?.tool).toBe('reforge');
  });

  it('não deve citar a Bancada nem o Mercador enquanto eles estiverem fechados', () => {
    const g = held({ guided: true });
    give(g, { reforge: 2, ash: 500 });

    expect(paths(g)).toEqual({ bench: null, shop: null, best: null });
  });

  it('não deve repetir a Têmpera na dica principal quando o caminho da Bancada já a mostra', () => {
    const g = held();
    give(g, { ash: 500 });

    expect(buildState(g, []).objective.hint?.key).not.toBe('hint.temper');
  });
});

describe('objetivo preso: caminho do Mercador', () => {
  it('deve apontar uma peça à venda que melhora o que falta e cabe no ouro', () => {
    const g = held();
    give(g, { gold: 100000 });

    const shop = paths(g)!.shop!;

    expect(shop.gain).toBeGreaterThan(0);
    expect(shop.price).toBeLessThanOrEqual(100000);
    expect(['life', 'dps']).toContain(shop.stat);
  });

  it('não deve citar o Mercador sem ouro para a compra', () => {
    const g = held();

    expect(paths(g)!.shop).toBeNull();
  });
});

describe('objetivo preso: o melhor caminho (o único que o celular mostra)', () => {
  it('deve ser o Mercador quando a peça à venda cobre o que falta', () => {
    const g = held();
    give(g, { gold: 100000, reforge: 1 });
    const gain = paths(g)!.shop!.gain;
    const stat = paths(g)!.shop!.stat;
    g.evaluateChecks = () => [{ key: stat, need: 1000, have: 1000 - gain, ok: false }];

    expect(paths(g)!.best).toBe('shop');
  });

  it('deve ser a Bancada quando a compra não cobre o que falta e há material', () => {
    const g = held();
    give(g, { gold: 100000, reforge: 1 });
    g.evaluateChecks = () => [{ key: 'life', need: 100000, have: 100, ok: false }];

    expect(paths(g)!.best).toBe('bench');
  });

  it('deve ser o Mercador quando não há material e há o que comprar', () => {
    const g = held();
    give(g, { gold: 100000 });

    expect(paths(g)!.best).toBe('shop');
  });
});

describe('objetivo sem herói preso', () => {
  it('não deve trazer caminhos', () => {
    const g = new Game(newGameState(5), { zoneLimit: 2 });
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });

    expect(paths(g)).toBeNull();
  });
});

// Helpers

function item(id: string, slot: SlotId, ilvl: number, rarity: 0 | 1 | 2): Item {
  return generateItem({ id, seed: 11, ilvl, rarity, slot, src: 'teste', tick: 0, era: 1 });
}

/** Herói que venceu o Pátio e não passa nos checks do Salão, com todo espaço vestido por um Encantado de nível 1. */
function held(opts: { guided?: boolean } = {}): Game {
  const g = new Game(newGameState(5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  if (!opts.guided) g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.progress.cleared.push('z1');
  c.progress.zoneMaps.z1 = 6;
  c.awaitChecks = 'z1';
  let n = 0;
  for (const slot of EQUIP_SLOTS) c.equipment[slot] = item(`e${n++}`, (slot.startsWith('ring') ? 'ring' : slot) as SlotId, 1, 1);
  return g;
}

function give(g: Game, wallet: Partial<Record<'gold' | 'ash' | 'reforge' | 'ascension', number>>): void {
  // A Reforja, a Têmpera e a Ascensão também custam ouro: todo teste com material leva algum.
  const all = { gold: 5000, ...wallet };
  for (const [kind, n] of Object.entries(all)) g.eco.grant(kind, n, 'test');
}
