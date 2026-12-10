import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { applyCraft, checkCraft, craftCosts } from '../../src/sim/crafting';
import { LocalEconomy } from '../../src/sim/economy';
import { Game, newGameState } from '../../src/sim/game';
import { bestTierForIlvl } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import type { Item } from '../../src/sim/state';
import { makeItem } from './helpers';

/**
 * Avivar o Calor (nome provisório; decisão do usuário em 2026-12-10, frente F1): ouro devolve o Calor do item, com preço
 * pelo nível do item que dobra a cada vez no mesmo item. É o gasto de ouro que cresce com a renda: no fim do jogo o
 * Afinar parava por falta de Calor e o ouro empilhava (dreno de 25–70% no simulador).
 */
describe('Avivar o Calor', () => {
  it('deve devolver o Calor cheio e cobrar o preço em ouro', () => {
    // Arrange
    const { item, eco } = cold();
    const price = goldOf(item);
    eco.grant('gold', price + 7, 'teste');

    // Act
    const r = applyCraft('kindle', item, eco);

    // Assert
    expect(r.ok).toBe(true);
    expect(item.heat).toBe(item.heatMax);
    expect(eco.balance('gold')).toBe(7);
  });

  it('deve dobrar o preço a cada vez no mesmo item', () => {
    // Arrange
    const { item, eco } = cold();
    const first = goldOf(item);
    eco.grant('gold', first, 'teste');
    applyCraft('kindle', item, eco);
    item.heat = 0;

    // Act
    const second = goldOf(item);

    // Assert
    expect(second).toBe(Math.round(first * DATA.economy.recipes.kindle.growth));
  });

  it('deve cobrar mais pelo item de nível mais alto', () => {
    // Arrange
    const low = cold(10).item;
    const high = cold(40).item;

    // Act + Assert
    expect(goldOf(high)).toBeGreaterThan(goldOf(low));
  });

  it('deve recusar com o Calor cheio e em item Comum', () => {
    // Arrange
    const eco = richEco();
    const full = makeItem({ rarity: 2, ilvl: 30 });
    const common = makeItem({ rarity: 0, ilvl: 30 });
    common.heat = 0;

    // Act + Assert
    expect(checkCraft('kindle', full, eco).reason).toBe('craft.err.heatFull');
    expect(checkCraft('kindle', common, eco).reason).toBe('craft.err.needMagic');
  });

  it('as ordens de forja devem avivar o equipado que tem afixo abaixo do teto e ficou sem Calor para o Afinar', () => {
    // Arrange
    const g = forger();
    const w = coldWeapon(g);
    g.eco.grant('gold', goldOf(w) * 10, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(w.kindled).toBe(1);
    expect(g.toasts.find((x) => x.key === 'toast.forgeOrders')?.params).toMatchObject({ kindles: 1 });
  });

  it('as ordens de forja não devem avivar sem ouro de sobra (guardam a parte do ouro de sempre)', () => {
    // Arrange
    const g = forger();
    const w = coldWeapon(g);
    g.eco.grant('gold', goldOf(w), 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(w.kindled).toBe(0);
  });

  it('as ordens de forja não devem avivar o item que já está com todos os afixos no teto', () => {
    // Arrange
    const g = forger();
    const w = coldWeapon(g);
    for (const a of w.affixes) a.tier = bestTierForIlvl(w.ilvl);
    g.eco.grant('gold', goldOf(w) * 10, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(w.kindled).toBe(0);
  });

  it('a Bancada deve mostrar o preço do Avivar do item escolhido', () => {
    // Arrange
    const g = forger();
    const w = coldWeapon(g);
    g.apply({ type: 'benchSelect', itemId: w.id });

    // Act
    const b = buildState(g, []).bench!;

    // Assert
    expect(b.recipes.find((r) => r.id === 'kindle')).toMatchObject({ ok: false, reason: 'craft.err.cost', costs: [{ kind: 'gold', amount: goldOf(w) }] });
  });

  it('o preço sempre deve crescer a cada Avivar no mesmo item', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 80 }), fc.nat({ max: 12 }), (ilvl, times) => {
      // Arrange
      const it = makeItem({ rarity: 2, ilvl });
      it.kindled = times;
      const before = goldOf(it);

      // Act
      it.kindled = times + 1;

      // Assert
      expect(goldOf(it)).toBeGreaterThan(before);
    }));
  });
});

// Helpers

function richEco(): LocalEconomy {
  const s = newGameState(1);
  const eco = new LocalEconomy(s);
  eco.grant('gold', 1e9, 'teste');
  return eco;
}

/** Item Primoroso sem Calor e carteira vazia. */
function cold(ilvl = 30): { item: Item; eco: LocalEconomy } {
  const item = makeItem({ rarity: 2, ilvl });
  item.heat = 0;
  return { item, eco: new LocalEconomy(newGameState(1)) };
}

function goldOf(item: Item): number {
  return craftCosts('kindle', item).find((c) => c.kind === 'gold')?.amount ?? 0;
}

/** Herói com as ordens de forja ligadas, no modo repetir. */
function forger(): Game {
  const g = new Game(newGameState(4), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoShop: false } });
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  g.toasts.length = 0;
  return g;
}

/** Arma Primorosa equipada, com um afixo abaixo do teto e sem Calor para o Afinar. */
function coldWeapon(g: Game): Item {
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 40 });
  w.affixes[0]!.tier = 5;
  w.heat = 0;
  g.char!.equipment.weapon = w;
  return w;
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
