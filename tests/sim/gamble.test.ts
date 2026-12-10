import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { slotOf } from '../../src/sim/items';
import { gambleChances, gamblePrice, noteShopMap, shopAreas } from '../../src/sim/shop';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from './helpers';

/**
 * Aposta com ouro no Mercador (decisão do usuário em 2026-12-10, frente F1, parte 8): o jogador escolhe o espaço, paga
 * ouro ganho no jogo e a raridade sai no sorteio, com a chance de cada raridade à vista antes. Limite de apostas por área,
 * renovado a cada 10 mapas jogados. A automação não aposta. O Abrasado entra depois (F5, parte I11, `gamble.unique`).
 */
describe('aposta do Mercador', () => {
  it('deve dar um item do espaço escolhido, do nível da área, cobrando o preço', () => {
    // Arrange
    const g = hero();
    const price = gamblePrice(area(g, 'z2'));
    g.eco.grant('gold', price + 9, 'teste');

    // Act
    const r = g.apply({ type: 'gamble', area: 'z2', slot: 'ring' });

    // Assert
    expect(r.ok).toBe(true);
    const it = g.char!.inventory.at(-1)!;
    expect(slotOf(it)).toBe('ring');
    expect(it.ilvl).toBe(DATA.zoneById.get('z2')!.level);
    expect(g.eco.balance('gold')).toBe(9);
  });

  it('deve mostrar a chance de cada raridade da tabela dos dados, somando 100%', () => {
    // Arrange
    const g = hero();

    // Act
    const table = gambleChances(area(g, 'z2'));

    // Assert
    const total = DATA.economy.gamble.rarities.reduce((s, x) => s + x.weight, 0);
    expect(table).toEqual(DATA.economy.gamble.rarities.map((x) => ({ rarity: x.rarity, chance: x.weight / total })));
    expect(table.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 10);
  });

  it('no Pátio deve respeitar o teto de raridade da zona: Primoroso com 0% e o resto dividido', () => {
    // Arrange
    const g = hero();

    // Act
    const table = gambleChances(area(g, 'z1'));

    // Assert
    expect(table.find((x) => x.rarity === 2)?.chance ?? 0).toBe(0);
    expect(table.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 10);
  });

  it('deve sortear as raridades na proporção que mostra', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e12, 'teste');
    const counts = new Map<number, number>();
    const n = 1500;

    // Act
    for (let i = 0; i < n; i++) {
      g.s.shop.gambles = {};
      g.s.shop.gen = i;
      g.char!.inventory.length = 0;
      g.apply({ type: 'gamble', area: 'z2', slot: 'helm' });
      const r = g.char!.inventory[0]!.rarity;
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }

    // Assert
    for (const row of gambleChances(area(g, 'z2'))) expect((counts.get(row.rarity) ?? 0) / n).toBeCloseTo(row.chance, 1);
  });

  it('deve parar no limite de apostas da área e voltar quando o estoque renova (por mapas, não pelo relógio)', () => {
    // Arrange
    const g = hero();
    g.eco.grant('gold', 1e9, 'teste');
    for (let i = 0; i < DATA.economy.gamble.perArea; i++) g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });

    // Act
    const over = g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });
    const otherArea = g.apply({ type: 'gamble', area: 'z1', slot: 'boots' });
    g.s.tick += 10_000_000;
    const stillOver = g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });
    for (let i = 0; i < DATA.economy.shop.refreshMaps; i++) noteShopMap(g.s);
    const renewed = g.apply({ type: 'gamble', area: 'z2', slot: 'boots' });

    // Assert
    expect(over).toMatchObject({ ok: false, err: 'err.gambleLimit' });
    expect(otherArea.ok).toBe(true);
    expect(stillOver).toMatchObject({ ok: false, err: 'err.gambleLimit' });
    expect(renewed.ok).toBe(true);
  });

  it('deve recusar sem ouro, com a bolsa cheia e numa área que não abriu, sem cobrar nada', () => {
    // Arrange
    const g = hero();
    const price = gamblePrice(area(g, 'z2'));

    // Act
    const noGold = g.apply({ type: 'gamble', area: 'z2', slot: 'ring' });
    g.eco.grant('gold', price, 'teste');
    while (g.char!.inventory.length < DATA.config.inventorySize) g.char!.inventory.push(makeItem({ rarity: 0 }));
    const full = g.apply({ type: 'gamble', area: 'z2', slot: 'ring' });
    const closed = g.apply({ type: 'gamble', area: 'c4', slot: 'ring' });

    // Assert
    expect(noGold).toMatchObject({ ok: false, err: 'err.cost' });
    expect(full).toMatchObject({ ok: false, err: 'err.invFull' });
    expect(closed).toMatchObject({ ok: false, err: 'err.unknown' });
    expect(g.eco.balance('gold')).toBe(price);
    expect(g.s.shop.gambles).toEqual({});
  });

  it('a lista de compras automática nunca aposta', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'skipOnboarding' });
    g.eco.grant('gold', 1e9, 'teste');

    // Act
    for (let i = 0; i < 3; i++) finishMap(g);

    // Assert
    expect(g.s.shop.gambles).toEqual({});
  });

  it('deve mostrar no Mercador o preço, as chances e quantas apostas restam na área', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'shopView', area: 'z2' });
    g.eco.grant('gold', 1e9, 'teste');
    g.apply({ type: 'gamble', area: 'z2', slot: 'amulet' });

    // Act
    const v = buildState(g, []).shop.gamble;

    // Assert
    expect(v).toEqual({
      price: gamblePrice(area(g, 'z2')), left: DATA.economy.gamble.perArea - 1, max: DATA.economy.gamble.perArea,
      chances: gambleChances(area(g, 'z2')), slots: Object.keys(DATA.items.slotWeights),
    });
  });

  it('nunca deve dar raridade com chance 0% na tabela que mostra', async () => {
    await fc.assert(fc.property(fc.nat(), fc.nat({ max: 1000 }), fc.constantFrom(...Object.keys(DATA.items.slotWeights)), (seed, gen, slot) => {
      // Arrange
      const g = hero(seed);
      g.eco.grant('gold', 1e9, 'teste');
      g.s.shop.gen = gen;
      const zero = gambleChances(area(g, 'z1')).filter((x) => x.chance === 0).map((x) => x.rarity);

      // Act
      g.apply({ type: 'gamble', area: 'z1', slot: slot as 'ring' });

      // Assert
      expect(zero).not.toContain(g.char!.inventory.at(-1)!.rarity);
    }), { numRuns: 60 });
  });
});

// Helpers

/** Herói que já venceu o Pátio (Pátio e Salão com Mercador). */
function hero(seed = 4): Game {
  const g = new Game(newGameState(seed), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.char!.progress.cleared.push('z1');
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  return g;
}

function area(g: Game, key: string): { key: string; level: number } {
  const a = shopAreas(g, g.char!).find((x) => x.key === key);
  if (!a) throw new Error(`área ${key} fechada`);
  return a;
}

function finishMap(g: Game): void {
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
