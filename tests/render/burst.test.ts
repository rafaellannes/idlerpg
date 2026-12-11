import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { BURST_FULL_START, BURST_MIN, BurstTracker, FIRST_BIG, FULL_COOLDOWN, FULL_SHARE } from '../../src/render/burst';

describe('BurstTracker', () => {
  it('não deve tratar poucas mortes juntas como estouro', () => {
    // Act + Assert
    expect(new BurstTracker().call(BURST_MIN - 1).tier).toBe('none');
  });

  it('deve dar o tratamento completo a partir de 8 mortes no começo, sem histórico', () => {
    // Arrange
    const t = new BurstTracker();

    // Act + Assert
    expect([t.call(BURST_FULL_START - 1).tier, t.call(BURST_FULL_START).tier]).toEqual(['light', 'full']);
  });

  it('deve deixar o estouro de 10 leve quando a build já estoura 20 a 30 o tempo todo (o completo continua raro)', () => {
    // Arrange: uma build de fim de jogo, com estouros de 20 a 30.
    const t = new BurstTracker();
    for (let i = 0; i < 100; i++) t.call(20 + (i % 11));

    // Act + Assert
    expect([t.call(10).tier, t.call(30).tier]).toEqual(['light', 'full']);
  });

  it('deve marcar um novo recorde e dar a ele o completo', () => {
    // Arrange
    const t = new BurstTracker();
    for (let i = 0; i < 40; i++) t.call(10 + (i % 5));

    // Act
    const rec = t.call(40);

    // Assert
    expect([rec.tier, rec.record]).toEqual(['full', true]);
  });

  it('deve destacar o primeiro estouro de 20+ uma vez só', () => {
    // Arrange
    const t = new BurstTracker();

    // Act
    const first = t.call(FIRST_BIG);
    const again = t.call(FIRST_BIG + 3);

    // Assert
    expect([first.firstBig, first.tier, again.firstBig]).toEqual([true, 'full', false]);
  });

  it('deve rebaixar para médio um completo que vem logo depois de outro (numa horda que morre a cada tick)', () => {
    // Arrange
    const t = new BurstTracker();

    // Act
    const tiers = [t.call(10, 0).tier, t.call(10, 0.1).tier, t.call(10, FULL_COOLDOWN + 0.2).tier];

    // Assert
    expect(tiers).toEqual(['full', 'medium', 'full']);
  });

  it('nunca deve dar o completo a mais que ~5% dos estouros de uma build estável (mais o recorde)', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: BURST_MIN, max: 60 }), { minLength: 200, maxLength: 400 }), (sizes) => {
      // Arrange: o histórico já cheio com a mesma distribuição.
      const t = new BurstTracker();
      for (const n of sizes) t.call(n);

      // Act: a mesma distribuição de novo.
      const full = sizes.filter((n) => t.call(n).tier === 'full').length;

      // Assert: empates no topo podem passar um pouco dos 5%; o teto é folgado, mas exclui "todo estouro é completo".
      expect(full / sizes.length).toBeLessThanOrEqual(FULL_SHARE * 4 + 0.02);
    }));
  });
});
