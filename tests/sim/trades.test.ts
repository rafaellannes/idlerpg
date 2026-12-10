import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { buildState } from '../../src/sim/snapshot';
import { makeGame } from './helpers';

/**
 * Trocas do Mercador com taxa fixa e visível, sem sorteio (adendo da auditoria de diversão, seção 2): dão destino às
 * Lascas, Insígnias repetidas e materiais que sobravam aos milhares (D3).
 */
describe('trocas do Mercador', () => {
  it('deve trocar uma Pedra de Ascensão por Cinza Arcana na taxa da tabela', () => {
    // Arrange
    const g = makeGame();
    const rate = tradeOf('ascensionAsh');
    g.eco.grant('ascension', 2, 'teste');

    // Act
    const r = g.apply({ type: 'trade', id: 'ascensionAsh', times: 1 });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.eco.balance('ascension')).toBe(2 - rate.give);
    expect(g.eco.balance('ash')).toBe(rate.get);
  });

  it('deve trocar várias vezes de uma vez', () => {
    // Arrange
    const g = makeGame();
    const rate = tradeOf('shardAsh');
    g.eco.grant('shard', rate.give * 5 + 3, 'teste');

    // Act
    g.apply({ type: 'trade', id: 'shardAsh', times: 5 });

    // Assert
    expect(g.eco.balance('shard')).toBe(3);
    expect(g.eco.balance('ash')).toBe(rate.get * 5);
  });

  it('deve recusar sem material suficiente e não mexer em nada', () => {
    // Arrange
    const g = makeGame();
    const rate = tradeOf('reforgeAsh');
    g.eco.grant('reforge', rate.give, 'teste');

    // Act
    const r = g.apply({ type: 'trade', id: 'reforgeAsh', times: 2 });

    // Assert
    expect(r).toMatchObject({ ok: false, err: 'err.cost' });
    expect(g.eco.balance('reforge')).toBe(rate.give);
    expect(g.eco.balance('ash')).toBe(0);
  });

  it('deve trocar 3 Insígnias iguais por 1 à escolha', () => {
    // Arrange
    const g = makeGame();
    g.eco.grant('ins:brutality', 4, 'teste');

    // Act
    const r = g.apply({ type: 'trade', id: 'insignia', times: 1, from: 'brutality', to: 'bleed' });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.eco.balance('ins:brutality')).toBe(4 - DATA.economy.insigniaTrade.give);
    expect(g.eco.balance('ins:bleed')).toBe(1);
  });

  it('deve recusar trocar a Insígnia por ela mesma ou por uma que não existe', () => {
    // Arrange
    const g = makeGame();
    g.eco.grant('ins:brutality', 6, 'teste');

    // Act
    const same = g.apply({ type: 'trade', id: 'insignia', times: 1, from: 'brutality', to: 'brutality' });
    const unknown = g.apply({ type: 'trade', id: 'insignia', times: 1, from: 'brutality', to: 'nada' });

    // Assert
    expect(same).toMatchObject({ ok: false, err: 'err.sameInsignia' });
    expect(unknown).toMatchObject({ ok: false, err: 'err.unknown' });
    expect(g.eco.balance('ins:brutality')).toBe(6);
  });

  it('deve forjar o Coração pela troca de Lascas, contando como forja à mão', () => {
    // Arrange
    const g = makeGame();
    g.eco.grant('shard', DATA.events.rupture.heartCost, 'teste');

    // Act
    const r = g.apply({ type: 'trade', id: 'shardHeart', times: 1 });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.eco.balance('heart')).toBe(1);
    expect(g.s.onboarding.counters.heart).toBe(1);
  });

  it('deve mostrar no Mercador cada taxa, quanto o jogador tem e quantas trocas dá para fazer', () => {
    // Arrange
    const g = makeGame();
    const rate = tradeOf('polishAsh');
    g.eco.grant('polish', rate.give * 3, 'teste');
    g.eco.grant('ins:wide', 7, 'teste');

    // Act
    const v = buildState(g, []).trades;

    // Assert
    expect(v.rates).toContainEqual({ id: 'polishAsh', from: 'polish', give: rate.give, to: 'ash', get: rate.get, have: rate.give * 3, max: 3 });
    expect(v.rates).toContainEqual(expect.objectContaining({ id: 'shardHeart', from: 'shard', give: DATA.events.rupture.heartCost, to: 'heart', get: 1 }));
    expect(v.insignia.give).toBe(DATA.economy.insigniaTrade.give);
    expect(v.insignia.owned).toContainEqual({ id: 'wide', count: 7, max: 2 });
  });

  it('nunca deve deixar saldo negativo nem trocar fora da taxa', async () => {
    await fc.assert(fc.property(
      fc.constantFrom(...DATA.economy.trades.map((x) => x.id)), fc.nat({ max: 500 }), fc.integer({ min: 1, max: 60 }),
      (id, have, times) => {
        // Arrange
        const g = makeGame();
        const rate = tradeOf(id);
        g.eco.grant(rate.from, have, 'teste');

        // Act
        const r = g.apply({ type: 'trade', id, times });

        // Assert
        const enough = have >= rate.give * times;
        expect(r.ok).toBe(enough);
        expect(g.eco.balance(rate.from)).toBe(enough ? have - rate.give * times : have);
        expect(g.eco.balance(rate.to)).toBe(enough ? rate.get * times : 0);
      },
    ));
  });
});

// Helpers

function tradeOf(id: string): (typeof DATA.economy.trades)[number] {
  const t = DATA.economy.trades.find((x) => x.id === id);
  if (!t) throw new Error(`troca ${id}`);
  return t;
}
