import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { Game } from '../../src/sim/game';
import { shopAreas, stockOf } from '../../src/sim/shop';
import { buildState } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

/**
 * Bolsa cheia (auditoria de diversão, D4): o jogo já resolve vendendo o pior item, então avisa só na primeira vez e
 * depois mostra na bolsa quantos foram vendidos (antes eram ~1 aviso por minuto depois dos 75 min).
 */
describe('bolsa cheia', () => {
  it('deve avisar só na primeira vez que a bolsa enche', () => {
    // Arrange
    const g = fullBag();

    // Act
    for (let i = 0; i < 5; i++) g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(g.toasts.filter((x) => x.key === 'toast.invFull')).toHaveLength(1);
  });

  it('não deve avisar de novo depois de a bolsa esvaziar e encher outra vez', () => {
    // Arrange
    const g = fullBag();
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    g.char!.inventory.pop();

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(g.toasts.filter((x) => x.key === 'toast.invFull')).toHaveLength(1);
  });

  it('deve contar cada item vendido por falta de espaço e mostrar a conta na bolsa', () => {
    // Arrange
    const g = fullBag();

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0); // pior que todos: vendido na chegada
    g.receiveItem(null, makeItem({ rarity: 2, ilvl: 40 }), 0, 0); // melhor: entra e o pior sai
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(buildState(g, []).char?.bagSold).toBe(3);
  });

  it('deve recomeçar a conta quando chega um item com espaço na bolsa', () => {
    // Arrange
    const g = fullBag();
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    g.char!.inventory.splice(0, 2);

    // Act
    g.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Assert
    expect(buildState(g, []).char?.bagSold).toBe(0);
  });

  it('não deve contar o item que o filtro já vende (a bolsa não teve nada a ver)', () => {
    // Arrange: vestida, a peça comum não é melhoria (melhoria o filtro guarda sempre)
    const g = fullBag();
    wearAll(g);
    g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'sell' } });
    const it = makeItem({ rarity: 0, ilvl: 1, baseId: 'broadsword' });
    expect(g.isBetter(it)).toBe(false);

    // Act
    g.receiveItem(null, it, 0, 0);

    // Assert
    expect(buildState(g, []).char?.bagSold).toBe(0);
  });

  it('deve guardar a melhoria mesmo com a bolsa só de itens temperados (antes ela era vendida)', () => {
    // Arrange: as peças trocadas pela forja ficam temperadas e, com o tempo, ocupam a bolsa inteira; a heroína vestida
    // (sem isso cada peça comum enche um espaço vazio e espera para ser vestida, e a bolsa toda fica protegida)
    const g = fullBag();
    wearAll(g);
    g.char!.inventory = g.char!.inventory.map(() => ({ ...makeItem({ rarity: 0, ilvl: 1, baseId: 'broadsword' }), temper: 1 }));
    const upgrade = makeItem({ rarity: 2, ilvl: 40, baseId: 'gauntlets' });
    expect(g.char!.inventory.some((it) => g.isBetter(it))).toBe(false);
    expect(g.isBetter(upgrade)).toBe(true);

    // Act
    g.receiveItem(null, upgrade, 0, 0);

    // Assert
    expect(g.char!.inventory.map((i) => i.id)).toContain(upgrade.id);
    expect(g.char!.inventory).toHaveLength(DATA.config.inventorySize);
  });

  it('não deve vender para abrir espaço uma melhoria que ainda espera para ser equipada', () => {
    // Arrange: a melhoria é a peça de menor classe da bolsa; o resto são cópias do elmo já vestido
    const g = fullBag();
    const worn = makeItem({ seed: 11, rarity: 2, ilvl: 40, baseId: helmetBase });
    g.char!.equipment.helm = worn;
    const waiting = makeItem({ seed: 5, rarity: 1, ilvl: 30, baseId: bootsBase });
    g.char!.inventory.splice(0, DATA.config.inventorySize, waiting,
      ...Array.from({ length: DATA.config.inventorySize - 1 }, () => makeItem({ seed: 11, rarity: 2, ilvl: 40, baseId: helmetBase })));
    expect(g.isBetter(waiting)).toBe(true);

    // Act
    g.receiveItem(null, makeItem({ seed: 11, rarity: 2, ilvl: 40, baseId: helmetBase }), 0, 0);

    // Assert
    expect(g.char!.inventory.map((i) => i.id)).toContain(waiting.id);
  });

  it('não deve proteger uma peça melhor que um Abrasado vestido (o jogo nunca troca sozinho, e a bolsa entupia)', () => {
    // Arrange
    const g = fullBag();
    const worn = makeItem({ seed: 3, rarity: 0, ilvl: 1, baseId: helmetBase });
    worn.rarity = 3;
    g.char!.equipment.helm = worn;
    g.char!.equipment.boots = makeItem({ seed: 11, rarity: 2, ilvl: 40, baseId: bootsBase });
    const stuck = makeItem({ seed: 5, rarity: 1, ilvl: 30, baseId: helmetBase });
    g.char!.inventory.splice(0, DATA.config.inventorySize, stuck,
      ...Array.from({ length: DATA.config.inventorySize - 1 }, () => makeItem({ seed: 11, rarity: 2, ilvl: 40, baseId: bootsBase })));
    expect(g.isBetter(stuck)).toBe(true);

    // Act
    g.receiveItem(null, makeItem({ seed: 11, rarity: 2, ilvl: 40, baseId: bootsBase }), 0, 0);

    // Assert
    expect(g.char!.inventory.map((i) => i.id)).not.toContain(stuck.id);
  });

  it('deve a lista de compras abrir espaço para uma melhoria do estoque', () => {
    // Arrange
    const g = fullBag();
    g.apply({ type: 'skipOnboarding' });
    const area = shopAreas(g, g.char!).find((a) => a.key === 'z1')!;
    const entry = stockOf(g.s, area).find((e) => g.isBetter(e.item))!;
    g.eco.grant('gold', entry.price * 10, 'teste');

    // Act
    g.shopOrders(g.char!);

    // Assert
    expect(stockOf(g.s, area).find((e) => e.index === entry.index)?.bought).toBe(true);
    expect(g.char!.inventory).toHaveLength(DATA.config.inventorySize);
  });

  it('deve a lista de compras abrir espaço para uma oferta do Mercador Errante', () => {
    // Arrange
    const g = fullBag();
    g.apply({ type: 'skipOnboarding' });
    const item = makeItem({ rarity: 2, ilvl: 40 });
    g.s.wanderer = { offers: [{ index: 0, kind: 'item', item, amount: 0, price: 10, bought: false }], mapsLeft: 1 };
    g.eco.grant('gold', 1000, 'teste');

    // Act
    (g as unknown as { merchantOrders(c: unknown, run: { events: never[] }): void }).merchantOrders(g.char!, { events: [] });

    // Assert
    expect(g.s.wanderer!.offers[0]!.bought).toBe(true);
    expect(g.char!.inventory).toHaveLength(DATA.config.inventorySize);
  });
});

// Helpers

const helmetBase = DATA.items.bases.find((b) => b.slot === 'helm')!.id;
const bootsBase = DATA.items.bases.find((b) => b.slot === 'boots')!.id;

/** Herói com a bolsa cheia de Comuns ruins (o filtro guarda tudo). */
/** Veste a heroína inteira com peças Encantadas de nível 30 (uma espada comum de nível 1 deixa de ser melhoria). */
function wearAll(g: Game): void {
  const bases: Record<string, string> = { weapon: 'broadsword', shield: 'buckler', helm: 'iron_helm', chest: 'chainmail', gloves: 'gauntlets',
    boots: 'greaves', belt: 'leather_belt', amulet: 'onyx_amulet', ring1: 'iron_ring', ring2: 'iron_ring' };
  for (const [slot, baseId] of Object.entries(bases)) Object.assign(g.char!.equipment, { [slot]: makeItem({ rarity: 1, ilvl: 30, baseId }) });
  g.touch();
}

function fullBag(): Game {
  const g = makeGame();
  g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'keep' } });
  for (let i = 0; i < DATA.config.inventorySize; i++) g.char!.inventory.push(makeItem({ rarity: 0, ilvl: 1 }));
  g.toasts.length = 0;
  return g;
}
