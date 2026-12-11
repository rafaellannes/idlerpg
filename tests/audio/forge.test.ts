import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { forgeCues, forgeRevealDelay } from '../../src/audio/layers';

describe('sons da forja', () => {
  it('deve tocar só o golpe quando nenhum afixo muda (Têmpera, Óleo)', () => {
    expect(forgeCues([])).toEqual([{ name: 'forge', delay: 0, semis: 0 }]);
  });

  it('deve revelar um som por afixo novo, na hora da linha e subindo de tom', () => {
    // Act
    const cues = forgeCues([3, 4, 2]);

    // Assert
    expect(cues.slice(1)).toEqual([0, 1, 2].map((i) => ({ name: 'affix', delay: forgeRevealDelay(i), semis: 2 * i })));
  });

  it('deve dar ao T1 o som próprio, uma vez só por forja', () => {
    expect(forgeCues([2, 1, 1]).map((c) => c.name)).toEqual(['forge', 'affix', 'forgeT1', 'affix']);
  });

  it('nunca revela antes do golpe nem fora de ordem', () => {
    fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 5 }), { maxLength: 6 }), (tiers) => {
      const delays = forgeCues(tiers).map((c) => c.delay);
      expect(delays).toEqual(delays.toSorted((a, b) => a - b));
      expect(delays).toHaveLength(tiers.length + 1);
    }));
  });
});
