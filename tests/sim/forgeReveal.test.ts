import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { forgeReveal, itemView } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

/**
 * O que a forja mudou, para a Bancada revelar um a um (skill game-feel, "Forge"): o worker decide a ordem, o tier, o T1 e
 * o "antes"; a tela só mostra.
 */
describe('forgeReveal', () => {
  it('não revela nada quando a carta não mudou', () => {
    // Arrange
    const g = makeGame();
    const it0 = makeItem({ rarity: 2, ilvl: 20 });

    // Act
    const out = forgeReveal(g, it0, structuredClone(it0));

    // Assert
    expect(out).toEqual({ reveal: [], gone: [] });
  });

  it('revela na ordem da carta o que entrou e o que mudou, com o de antes, e lista o que saiu', () => {
    // Arrange: o 1º afixo sobe para T1, o 2º sai, um novo entra no fim
    const g = makeGame();
    const before = makeItem({ rarity: 2, ilvl: 60 });
    const after = structuredClone(before);
    const [a, b] = after.affixes;
    a!.tier = 1;
    after.affixes = after.affixes.filter((x) => x.id !== b!.id);
    const other = [...DATA.affixById.keys()].find((id) => !before.affixes.some((x) => x.id === id) && !before.implicits.some((x) => x.id === id))!;
    const added = { ...structuredClone(b!), id: other };
    after.affixes.push(added);
    const views = itemView(g, before, false).affixes;

    // Act
    const out = forgeReveal(g, before, after);

    // Assert
    expect(out.reveal.map((r) => r.affixId)).toEqual([a!.id, added.id]);
    expect(out.reveal[0]).toMatchObject({ tier: 1, top: true, was: views[0] });
    expect(out.reveal[1]!.was).toBeNull();
    expect(out.gone).toEqual([views[1]]);
  });

  it('um sorteio novo que dá o mesmo número na carta não conta como mudança', () => {
    // Arrange
    const g = makeGame();
    const before = makeItem({ rarity: 2, ilvl: 20 });
    const after = structuredClone(before);
    after.affixes[0]!.roll = Math.min(1, after.affixes[0]!.roll + 1e-9);

    // Act
    const out = forgeReveal(g, before, after);

    // Assert
    expect(out.reveal).toEqual([]);
  });
});
