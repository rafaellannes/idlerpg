import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { shopAreas, shopPrice, stockOf } from '../../src/sim/shop';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from './helpers';

/**
 * Estoque por área (adendo da auditoria de diversão, seção 2): 4–6 itens Encantados e Primorosos do nível da área,
 * renovado a cada 10 mapas jogados (nunca pelo relógio: não pune ausência nem cria pressa), preço pelo nível.
 */
describe('estoque do Mercador', () => {
  it('deve ter de 4 a 6 itens Encantados ou Primorosos do nível do Pátio', () => {
    // Arrange
    const g = hero();

    // Act
    const stock = stockOf(g.s, area(g, 'z1'));

    // Assert
    const [lo, hi] = DATA.economy.shop.size;
    expect(stock.length).toBeGreaterThanOrEqual(lo);
    expect(stock.length).toBeLessThanOrEqual(hi);
    for (const e of stock) {
      expect([1, 2]).toContain(e.item.rarity);
      expect(e.item.ilvl).toBe(DATA.zoneById.get('z1')!.level);
    }
  });

  it('deve abrir o estoque do Salão e dos Círculos só quando a área abre', () => {
    // Arrange
    const g = hero();
    const before = shopAreas(g, g.char!).map((a) => a.key);
    g.char!.progress.cleared.push('z1', 'z2');
    g.char!.progress.circles = true;
    g.char!.mapChoice = { zone: 'z1', circle: 2 };

    // Act
    const after = shopAreas(g, g.char!).map((a) => a.key);

    // Assert
    expect(before).toEqual(['z1']);
    expect(after).toEqual(['z1', 'z2', 'c1', 'c2']);
  });

  it('deve cobrar mais pelo item de nível mais alto e mais pelo Primoroso', () => {
    // Arrange
    const low = makeItem({ rarity: 1, ilvl: 5 });
    const high = makeItem({ rarity: 1, ilvl: 30 });
    const exq = makeItem({ rarity: 2, ilvl: 5 });

    // Act + Assert
    expect(shopPrice(high)).toBeGreaterThan(shopPrice(low));
    expect(shopPrice(exq)).toBeGreaterThan(shopPrice(low));
  });

  it('não deve mudar o estoque com o relógio, só com os mapas jogados', () => {
    // Arrange
    const g = hero();
    const first = ids(g);

    // Act
    g.s.tick += 10_000_000;
    const later = ids(g);
    for (let i = 0; i < DATA.economy.shop.refreshMaps; i++) completeMap(g);
    const renewed = ids(g);

    // Assert
    expect(later).toEqual(first);
    expect(renewed).not.toEqual(first);
  });

  it('deve vender o mesmo item que mostra, cobrando o preço, e marcar como vendido', () => {
    // Arrange
    const g = hero();
    const entry = stockOf(g.s, area(g, 'z1'))[0]!;
    g.eco.grant('gold', entry.price + 5, 'teste');

    // Act
    const r = g.apply({ type: 'shopBuy', area: 'z1', index: entry.index });
    const again = g.apply({ type: 'shopBuy', area: 'z1', index: entry.index });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.eco.balance('gold')).toBe(5);
    const bought = g.char!.inventory.at(-1)!;
    expect({ baseId: bought.baseId, rarity: bought.rarity, affixes: bought.affixes }).toEqual({ baseId: entry.item.baseId, rarity: entry.item.rarity, affixes: entry.item.affixes });
    expect(stockOf(g.s, area(g, 'z1')).find((e) => e.index === entry.index)?.bought).toBe(true);
    expect(again).toMatchObject({ ok: false, err: 'err.soldOut' });
  });

  it('deve recusar a compra sem ouro, com a bolsa cheia ou numa área que não abriu', () => {
    // Arrange
    const g = hero();
    const entry = stockOf(g.s, area(g, 'z1'))[0]!;

    // Act
    const noGold = g.apply({ type: 'shopBuy', area: 'z1', index: entry.index });
    g.eco.grant('gold', entry.price, 'teste');
    while (g.char!.inventory.length < DATA.config.inventorySize) g.char!.inventory.push(makeItem({ rarity: 0 }));
    const full = g.apply({ type: 'shopBuy', area: 'z1', index: entry.index });
    const closed = g.apply({ type: 'shopBuy', area: 'c3', index: 0 });

    // Assert
    expect(noGold).toMatchObject({ ok: false, err: 'err.cost' });
    expect(full).toMatchObject({ ok: false, err: 'err.invFull' });
    expect(closed).toMatchObject({ ok: false, err: 'err.unknown' });
    expect(g.eco.balance('gold')).toBe(entry.price);
  });

  it('deve mostrar no Mercador o estoque da área atual, com preço, comparação e quantos mapas faltam para renovar', () => {
    // Arrange
    const g = hero();
    completeMap(g);

    // Act
    const shop = buildState(g, []).shop;

    // Assert
    expect(shop.area).toBe('z1');
    expect(shop.areas.map((a) => a.key)).toEqual(['z1']);
    expect(shop.items.length).toBeGreaterThanOrEqual(DATA.economy.shop.size[0]);
    expect(shop.items[0]).toMatchObject({ price: expect.any(Number), bought: false, item: expect.objectContaining({ cmp: expect.anything() }) });
    expect(shop.refreshIn).toBe(DATA.economy.shop.refreshMaps - 1);
  });

  it('deve trocar a área mostrada no Mercador sem mexer no jogo', () => {
    // Arrange
    const g = hero();
    g.char!.progress.cleared.push('z1');
    g.takeSaveHint();

    // Act
    g.apply({ type: 'shopView', area: 'z2' });

    // Assert
    expect(buildState(g, []).shop.area).toBe('z2');
    expect(g.takeSaveHint()).toBe(false);
  });

  it('sempre deve gerar entre 4 e 6 itens do nível da área, Encantados ou Primorosos', async () => {
    await fc.assert(fc.property(fc.nat(), fc.nat({ max: 10000 }), fc.constantFrom('z1', 'z2', 'c1', 'c5', 'c10'), (seed, gen, key) => {
      // Arrange
      const g = hero(seed);
      g.s.shop.gen = gen;
      const level = key.startsWith('c') ? DATA.zones.circles.find((c) => c.n === Number(key.slice(1)))!.level : DATA.zoneById.get(key)!.level;

      // Act
      const stock = stockOf(g.s, { key, level });

      // Assert
      expect(stock.length).toBeGreaterThanOrEqual(DATA.economy.shop.size[0]);
      expect(stock.length).toBeLessThanOrEqual(DATA.economy.shop.size[1]);
      for (const e of stock) {
        expect(e.item.ilvl).toBe(level);
        expect(e.item.rarity).toBeGreaterThanOrEqual(1);
        expect(e.price).toBeGreaterThan(0);
      }
    }), { numRuns: 60 });
  });
});

// Helpers

function hero(seed = 4): Game {
  const g = new Game(newGameState(seed), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  return g;
}

function area(g: Game, key: string): { key: string; level: number } {
  const a = shopAreas(g, g.char!).find((x) => x.key === key);
  if (!a) throw new Error(`área ${key} fechada`);
  return a;
}

function ids(g: Game): string[] {
  return stockOf(g.s, area(g, 'z1')).map((e) => `${e.item.baseId}:${e.item.seed}`);
}

/** Termina o mapa atual com os monstros caindo num golpe. */
function completeMap(g: Game): void {
  if (!g.run) g.tick();
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 30000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
}
