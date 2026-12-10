import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from './helpers';

/**
 * Prévia dos três números grandes do Equipamento (Dano, Vida, Defesa): a interface mostra a diferença que vem pronta do
 * worker em `cmp.delta`. A regra é que a prévia bate com o que a ficha mostra depois de equipar de verdade.
 */
function hero(seed: number): Game {
  const g = new Game(newGameState(seed));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  return g;
}

describe('cmp.delta: prévia de Dano, Vida e Defesa ao passar o mouse num item', () => {
  it('traz as diferenças absolutas no espaço que o item ocuparia', () => {
    // Arrange
    const g = hero(3);
    g.char!.inventory.push(makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 20 }));

    // Act
    const view = buildState(g, []).inventory.at(-1)!;

    // Assert
    expect(view.cmp).not.toBeNull();
    expect(view.cmp!.delta).toEqual({ dps: expect.any(Number), life: expect.any(Number), ehp: expect.any(Number) });
    expect(Number.isInteger(view.cmp!.delta.dps) && Number.isInteger(view.cmp!.delta.life) && Number.isInteger(view.cmp!.delta.ehp)).toBe(true);
  });

  it('a prévia é exatamente o que a ficha mostra depois de equipar (qualquer item, qualquer raridade)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.constantFrom(0, 1, 2), fc.integer({ min: 1, max: 40 }), (seed, rarity, ilvl) => {
        // Arrange
        const g = hero(5);
        const it = makeItem({ seed, rarity: rarity as 0 | 1 | 2, ilvl });
        g.char!.inventory.push(it);
        const before = buildState(g, []);
        const view = before.inventory.find((x) => x.id === it.id)!;

        // Act
        g.apply({ type: 'equip', itemId: it.id, slot: view.cmp!.slot });
        const after = buildState(g, []);

        // Assert
        expect(view.cmp!.delta).toEqual({
          dps: after.stats!.dps - before.stats!.dps,
          life: Math.round(after.stats!.life) - Math.round(before.stats!.life),
          ehp: after.stats!.ehp.total - before.stats!.ehp.total,
        });
      }),
      { numRuns: Number(process.env.RUNS ?? 40) },
    );
  });
});
