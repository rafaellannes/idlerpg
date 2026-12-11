import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Game, newGameState } from '../../src/sim/game';
import type { Item } from '../../src/sim/state';
import { makeItem } from './helpers';

describe('surplusReforge (ouro sem destino vira Reforja rumo aos wants)', () => {
  it('reforja a peça sobrando na bolsa com o ouro acima da reserva, sem tocar no equipado', () => {
    // Arrange
    const { g, worn, spare } = smithy();
    const before = structuredClone(worn.affixes);
    g.eco.grant('gold', 200_000, 'teste');

    // Act
    const out = g.surplusReforge(g.char!);

    // Assert
    expect(out.reforges).toBeGreaterThan(0);
    expect(spare.reforgeCount).toBe(out.reforges);
    expect(worn.reforgeCount).toBe(0);
    expect(worn.affixes).toEqual(before);
  });

  it('não gasta nada quando o ouro não passa da reserva', () => {
    // Arrange
    const { g, spare } = smithy();
    g.eco.grant('gold', g.surplusReserve(g.char!), 'teste');

    // Act
    const out = g.surplusReforge(g.char!);

    // Assert
    expect(out.reforges).toBe(0);
    expect(spare.reforgeCount).toBe(0);
  });

  it('as ordens de forja mostram a Reforja no aviso do fim do mapa', () => {
    // Arrange
    const { g } = smithy();
    g.apply({ type: 'setSettings', settings: { autoForge: true } });
    g.eco.grant('gold', 200_000, 'teste');

    // Act
    finishMap(g);

    // Assert
    const toast = g.toasts.find((x) => x.key === 'toast.forgeOrders');
    expect(toast?.params?.reforges).toBeGreaterThan(0);
  });

  it('sem a forja automática, o fim do mapa não reforja nada', () => {
    // Arrange
    const { g, spare } = smithy();
    g.apply({ type: 'setSettings', settings: { autoForge: false } });
    g.eco.grant('gold', 200_000, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(spare.reforgeCount).toBe(0);
  });

  it('nunca gasta abaixo da reserva, qualquer que seja o ouro', async () => {
    await fc.assert(
      fc.property(fc.nat({ max: 300_000 }), (gold) => {
        // Arrange
        const { g } = smithy();
        g.eco.grant('gold', gold, 'teste');
        const reserve = g.surplusReserve(g.char!);

        // Act
        const out = g.surplusReforge(g.char!);

        // Assert
        const left = g.eco.balance('gold');
        if (out.reforges === 0) expect(left).toBe(gold);
        else expect(left).toBeGreaterThanOrEqual(reserve);
      }),
      { numRuns: 40 },
    );
  });
});

// Helpers

/** Heroína do Redemoinho com uma arma equipada e uma sobrando na bolsa, as duas sem nenhum stat que o preset quer. */
function smithy(): { g: Game; worn: Item; spare: Item } {
  const g = new Game(newGameState(4), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoShop: false, autoEquip: false } });
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  g.toasts.length = 0;
  const c = g.char!;
  c.preset = 'blood_whirl';
  const worn = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 30 });
  worn.affixes = [];
  c.equipment.weapon = worn;
  const spare = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 40 });
  spare.affixes = [];
  c.inventory.push(spare);
  return { g, worn, spare };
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
