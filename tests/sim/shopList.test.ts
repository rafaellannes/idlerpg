import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { stockOf, shopAreas } from '../../src/sim/shop';

/**
 * Lista de compras automática (adendo da auditoria de diversão, seção 2): automação conquistada que troca Insígnias
 * repetidas, transforma Lascas e materiais de sobra em Cinza Arcana e compra melhorias do estoque, pelas regras que o
 * jogador liga e desliga. É o dreno de ouro de quem joga parado.
 */
describe('lista de compras', () => {
  it('deve liberar depois de comprar ou trocar à mão duas vezes', () => {
    // Arrange
    const g = hero();
    g.eco.grant('polish', 2, 'teste');

    // Act
    g.apply({ type: 'trade', id: 'polishAsh', times: 1 });
    g.apply({ type: 'trade', id: 'polishAsh', times: 1 });

    // Assert
    expect(g.s.onboarding.unlocked).toContain('autoShop');
    expect(g.s.settings.autoShop).toBe(true);
    expect(g.toasts.map((x) => x.key)).toContain('onb.auto.autoShop');
  });

  it('deve trocar Insígnias repetidas por uma que cabe numa skill equipada, guardando algumas', () => {
    // Arrange
    const g = hero({ skip: true });
    g.eco.grant('ins:brutality', 9, 'teste');

    // Act
    finishMap(g);

    // Assert
    const L = DATA.economy.shopList;
    expect(g.eco.balance('ins:brutality')).toBeLessThan(L.insigniaKeep + DATA.economy.insigniaTrade.give);
    expect(g.eco.balance('ins:brutality')).toBeGreaterThanOrEqual(L.insigniaKeep);
    const got = DATA.insignias.insignias.filter((x) => x.id !== 'brutality').reduce((n, x) => n + g.eco.balance(`ins:${x.id}`), 0);
    expect(got).toBe((9 - g.eco.balance('ins:brutality')) / DATA.economy.insigniaTrade.give);
    expect(g.hasFittingInsignia(g.char!)).toBe(true);
  });

  it('não deve deixar nenhuma Insígnia acima do limite, mesmo a que recebeu numa troca de outra', () => {
    // Arrange: todas as que cabem na skill já estão no limite; a troca de uma empurra outra para cima dele
    const g = hero({ skip: true });
    const L = DATA.economy.shopList;
    const limit = L.insigniaKeep + DATA.economy.insigniaTrade.give;
    for (const ins of DATA.insignias.insignias) g.eco.grant(`ins:${ins.id}`, limit - 1, 'teste');
    g.eco.grant(`ins:${DATA.insignias.insignias.at(-1)!.id}`, 6, 'teste');

    // Act
    g.shopOrders(g.char!);

    // Assert
    const over = DATA.insignias.insignias.filter((x) => g.eco.balance(`ins:${x.id}`) >= limit).map((x) => x.id);
    expect(over).toEqual([]);
  });

  it('deve transformar as Lascas acima da reserva em Cinza Arcana', () => {
    // Arrange
    const g = hero({ skip: true });
    g.apply({ type: 'setSettings', settings: { autoHeart: false } });
    g.eco.grant('shard', 1000, 'teste');

    // Act
    finishMap(g);

    // Assert
    const reserve = DATA.economy.shopList.shardReserve;
    expect(g.eco.balance('shard')).toBeLessThanOrEqual(reserve);
    expect(g.eco.balance('shard')).toBeGreaterThan(reserve - tradeOf('shardAsh').give);
    expect(g.eco.balance('ash')).toBeGreaterThanOrEqual(Math.floor((1000 - reserve) / tradeOf('shardAsh').give) * tradeOf('shardAsh').get);
  });

  it('deve transformar Pedras, Martelos e Óleos acima da reserva em Cinza Arcana', () => {
    // Arrange
    const g = hero({ skip: true });
    for (const k of ['ascension', 'reforge', 'polish'] as const) g.eco.grant(k, 30, 'teste');

    // Act
    finishMap(g);

    // Assert
    const keep = DATA.economy.shopList.materialKeep;
    expect(g.eco.balance('ascension')).toBe(keep.ascension);
    expect(g.eco.balance('reforge')).toBe(keep.reforge);
    expect(g.eco.balance('polish')).toBe(keep.polish);
  });

  it('deve comprar do estoque uma melhoria que cabe no ouro, guardando parte dele', () => {
    // Arrange
    const g = hero({ skip: true });
    const upgrade = stockUpgrade(g);
    g.eco.grant('gold', Math.ceil(upgrade.price / (1 - DATA.economy.shopList.keepGold)) + 10, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(stockOf(g.s, areaZ1(g)).find((e) => e.index === upgrade.index)?.bought).toBe(true);
    expect(g.toasts.map((x) => x.key)).toContain('toast.shopList.bought');
  });

  it('não deve comprar do estoque quando o preço passa da parte do ouro que pode gastar', () => {
    // Arrange
    const g = hero({ skip: true });
    const upgrade = stockUpgrade(g);
    g.eco.grant('gold', upgrade.price, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(stockOf(g.s, areaZ1(g)).find((e) => e.index === upgrade.index)?.bought).toBe(false);
  });

  it('deve respeitar a regra que o jogador desligou', () => {
    // Arrange
    const g = hero({ skip: true });
    g.apply({ type: 'setSettings', settings: { autoHeart: false, shopList: { ...g.s.settings.shopList, shards: false } } });
    g.eco.grant('shard', 1000, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(g.eco.balance('shard')).toBe(1000);
  });

  it('deve ligar a lista sozinha, com aviso, depois de alguns mapas com material sobrando sem o jogador trocar', () => {
    // Arrange: o jogador mexe no jogo todo mapa (a regra do jogador parado não vale), mas nunca troca
    const g = hero();
    g.s.onboarding.unlocked.push('bench');
    g.eco.grant('polish', 40, 'teste');

    // Act
    for (let i = 0; i < DATA.onboarding.taskAuto.maps; i++) {
      g.apply({ type: 'markTip', id: `mexeu${i}` });
      finishMap(g);
    }

    // Assert
    expect(g.s.settings.autoShop).toBe(true);
    expect(g.toasts.filter((x) => x.key === 'onb.task.autoShop')).toHaveLength(1);
  });

  it('nunca deve deixar saldo negativo nem descer abaixo das reservas', async () => {
    await fc.assert(fc.property(
      fc.nat({ max: 3000 }), fc.nat({ max: 60 }), fc.nat({ max: 60 }), fc.nat({ max: 20 }), fc.nat({ max: 200000 }),
      (shards, stones, oils, ins, gold) => {
        // Arrange
        const g = hero({ skip: true });
        g.apply({ type: 'setSettings', settings: { autoHeart: false } });
        g.eco.grant('shard', shards, 'teste');
        g.eco.grant('ascension', stones, 'teste');
        g.eco.grant('polish', oils, 'teste');
        g.eco.grant('ins:wide', ins, 'teste');
        g.eco.grant('gold', gold, 'teste');

        // Act
        g.shopOrders(g.char!);

        // Assert
        const L = DATA.economy.shopList;
        for (const v of Object.values(g.s.wallet)) expect(v).toBeGreaterThanOrEqual(0);
        expect(g.eco.balance('shard')).toBeGreaterThanOrEqual(Math.min(shards, L.shardReserve - tradeOf('shardAsh').give + 1));
        expect(g.eco.balance('ascension')).toBe(Math.min(stones, L.materialKeep.ascension));
        expect(g.eco.balance('ins:wide')).toBeGreaterThanOrEqual(Math.min(ins, L.insigniaKeep));
        expect(g.eco.balance('gold')).toBeGreaterThanOrEqual(Math.floor(gold * L.keepGold) - 1);
      },
    ), { numRuns: 40 });
  });
});

// Helpers

/** Herói no Pátio. `skip`: automações liberadas (a lista ligada). */
function hero(opts: { skip?: boolean } = {}): Game {
  const g = new Game(newGameState(4), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  if (opts.skip) g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  g.toasts.length = 0;
  return g;
}

function areaZ1(g: Game): { key: string; level: number } {
  return shopAreas(g, g.char!).find((a) => a.key === 'z1')!;
}

/** Um item do estoque do Pátio que é melhoria para o herói novo (todo Encantado ou Primoroso bate a espada inicial). */
function stockUpgrade(g: Game): { index: number; price: number } {
  const e = stockOf(g.s, areaZ1(g)).find((x) => g.isBetter(x.item));
  if (!e) throw new Error('sem melhoria no estoque');
  return { index: e.index, price: e.price };
}

function tradeOf(id: string): (typeof DATA.economy.trades)[number] {
  return DATA.economy.trades.find((x) => x.id === id)!;
}

/** Termina o mapa atual com os monstros caindo num golpe. */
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
