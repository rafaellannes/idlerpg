import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { decideDrop, evaluateFilter } from '../../src/sim/filter';
import { makeItem } from './helpers';

describe('filtro de loot', () => {
  const beginner = DATA.filters.presets.beginner!;
  const balanced = DATA.filters.presets.balanced!;
  const strict = DATA.filters.presets.strict!;

  it('Iniciante guarda Encantado+ e desmancha Comum (a Cinza da Têmpera e do Afinar chega a quem joga no idle)', () => {
    expect(evaluateFilter(beginner, makeItem({ rarity: 0 }), false).action).toBe('disenchant');
    expect(evaluateFilter(beginner, makeItem({ rarity: 1 }), false).action).toBe('keep');
  });

  it('"melhor que o equipado" sempre guarda, antes de qualquer regra, também num filtro próprio que manda desmanchar tudo', () => {
    const scrapAll = { rules: [{ action: 'disenchant' as const }], fallback: 'disenchant' as const };
    for (const f of [beginner, balanced, strict, scrapAll]) expect(decideDrop(f, makeItem({ rarity: 0 }), true)).toEqual({ action: 'keep', by: 'better' });
  });

  it('Abrasado é sempre guardado, e quem não é melhor nem Abrasado segue a primeira regra que casa', () => {
    const scrapAll = { rules: [{ action: 'disenchant' as const }], fallback: 'sell' as const };
    expect(decideDrop(scrapAll, makeItem({ rarity: 3 }), false)).toEqual({ action: 'keep', by: 'unique' });
    expect(decideDrop(scrapAll, makeItem({ rarity: 1 }), false)).toEqual({ action: 'disenchant', by: 0 });
    expect(decideDrop({ rules: [], fallback: 'sell' }, makeItem({ rarity: 1 }), false)).toEqual({ action: 'sell', by: -1 });
  });

  it('Estrito desmancha Encantado e guarda Primoroso com 2 afixos T2+', () => {
    expect(evaluateFilter(strict, makeItem({ rarity: 1 }), false).action).toBe('disenchant');
    const good = makeItem({ rarity: 2, ilvl: 50 });
    good.affixes = good.affixes.map((a, i) => ({ ...a, tier: i < 2 ? 1 : a.tier }));
    expect(evaluateFilter(strict, good, false).action).toBe('keep');
  });

  it('primeira regra que casa decide', () => {
    const cfg = { rules: [{ minRarity: 1, action: 'sell' as const }, { minRarity: 1, action: 'keep' as const }], fallback: 'disenchant' as const };
    expect(evaluateFilter(cfg, makeItem({ rarity: 2 }), false)).toEqual({ action: 'sell', rule: 0 });
    expect(evaluateFilter(cfg, makeItem({ rarity: 0 }), false)).toEqual({ action: 'disenchant', rule: -1 });
  });
});
