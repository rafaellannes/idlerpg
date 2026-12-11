import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { shelfOffers } from '../../src/sim/shop';
import { buildState } from '../../src/sim/snapshot';

/**
 * Prateleira de Insígnias do Mercador (análise de 2026-12-11, parte E): 3 ofertas, uma de cada família, que mudam a cada
 * mapa; a heroína leva uma por mapa, pelo preço em ouro de economy.json.
 */
const price = DATA.economy.insigniaShelf.price;
const family = (id: string) => DATA.insigniaById.get(id)!.family;

describe('shelfOffers', () => {
  it('deve oferecer uma Insígnia de cada família', () => {
    const g = shop(0);

    const families = shelfOffers(g.s, g.char!).map(family);

    expect(families.toSorted()).toEqual(['element', 'force', 'trigger']);
  });

  it('deve mudar as ofertas conforme os mapas passam', () => {
    const g = shop(0);

    const seen = new Set<string>();
    for (let maps = 0; maps < 8; maps++) {
      g.char!.stats.maps = maps;
      seen.add(shelfOffers(g.s, g.char!).join(','));
    }

    expect(seen.size).toBeGreaterThan(4);
  });
});

describe('comando buyShelf', () => {
  it('deve cobrar o preço e entregar a Insígnia escolhida', () => {
    const g = shop(price + 5);
    const want = shelfOffers(g.s, g.char!)[1]!;
    const before = g.eco.balance(`ins:${want}`);

    const res = g.apply({ type: 'buyShelf', index: 1 });

    expect(res.ok).toBe(true);
    expect(g.eco.balance(`ins:${want}`)).toBe(before + 1);
    expect(g.eco.balance('gold')).toBe(5);
  });

  it('deve vender só uma por mapa', () => {
    const g = shop(price * 3);
    g.apply({ type: 'buyShelf', index: 0 });

    const again = g.apply({ type: 'buyShelf', index: 2 });

    expect(again).toEqual({ ok: false, err: 'err.soldOut' });
    expect(g.eco.balance('gold')).toBe(price * 2);
  });

  it('deve vender de novo no mapa seguinte', () => {
    const g = shop(price * 3);
    g.apply({ type: 'buyShelf', index: 0 });

    g.char!.stats.maps++;

    expect(g.apply({ type: 'buyShelf', index: 0 }).ok).toBe(true);
  });

  it('deve recusar sem ouro, sem entregar nada', () => {
    const g = shop(price - 1);
    const want = shelfOffers(g.s, g.char!)[0]!;

    const res = g.apply({ type: 'buyShelf', index: 0 });

    expect(res).toEqual({ ok: false, err: 'err.cost' });
    expect(g.eco.balance(`ins:${want}`)).toBe(0);
  });
});

describe('snapshot da prateleira', () => {
  it('deve trazer ofertas, preço e se a deste mapa já foi levada', () => {
    const g = shop(price);
    g.apply({ type: 'buyShelf', index: 0 });

    const shelf = buildState(g, []).shop!.shelf;

    // `fits` e `params` (o "Cabe em" e a descrição da tela) têm propriedade própria em tests/sim/merchantView.test.ts
    expect({ ...shelf, offers: shelf.offers.map(({ id, family: f }) => ({ id, family: f })) })
      .toEqual({ offers: shelfOffers(g.s, g.char!).map((id) => ({ id, family: family(id) })), price, sold: true });
  });
});

// Helpers

function shop(gold: number): Game {
  const g = new Game(newGameState(7), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  if (gold > 0) g.eco.grant('gold', gold, 'test');
  return g;
}
