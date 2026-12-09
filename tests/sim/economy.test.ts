import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { LocalEconomy, compactLedger, ledgerTotals } from '../../src/sim/economy';
import { newGameState } from '../../src/sim/game';

describe('EconomyService local', () => {
  it('saldo nunca fica negativo e spend é atômico', () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.boolean(), fc.integer({ min: 0, max: 500 }), fc.integer({ min: 0, max: 500 })), { maxLength: 60 }), (ops) => {
      const s = newGameState(1);
      const eco = new LocalEconomy(s);
      for (const [isGrant, a, b] of ops) {
        if (isGrant) eco.grant('gold', a, 'test');
        else {
          const before = { ...s.wallet };
          const ok = eco.spend([{ kind: 'gold', amount: a }, { kind: 'ash', amount: b }], 'test');
          if (!ok) expect(s.wallet).toEqual(before);
        }
        for (const v of Object.values(s.wallet)) expect(v).toBeGreaterThanOrEqual(0);
      }
    }));
  });

  it('todo ganho e gasto vira evento no ledger', () => {
    const s = newGameState(1);
    const eco = new LocalEconomy(s);
    eco.grant('gold', 100, 'drop');
    eco.spend([{ kind: 'gold', amount: 40 }], 'craft');
    expect(s.ledger.events).toEqual([
      { t: 0, k: 'gold', d: 100, r: 'drop' },
      { t: 0, k: 'gold', d: -40, r: 'craft' },
    ]);
  });

  it('compactação preserva os totais e limita o tamanho', () => {
    const s = newGameState(1);
    const eco = new LocalEconomy(s);
    for (let i = 0; i < DATA.config.ledger.maxEvents * 3; i++) {
      s.tick = i * 100;
      eco.grant('gold', 5, 'drop');
      if (i % 3 === 0) eco.spend([{ kind: 'gold', amount: 2 }], 'craft');
    }
    compactLedger(s);
    const t = ledgerTotals(s, 'gold');
    expect(t.gained).toBe(DATA.config.ledger.maxEvents * 3 * 5);
    expect(t.gained - t.spent).toBe(s.wallet.gold);
    expect(s.ledger.events.length).toBeLessThanOrEqual(DATA.config.ledger.maxEvents);
  });
});
