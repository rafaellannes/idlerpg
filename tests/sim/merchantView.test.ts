import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { generateUnique } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import type { Game } from '../../src/sim/game';
import { makeGame, makeItem } from './helpers';

describe('Mercador: desmanche em lote com o rendimento à vista (esqueleto do Mercador)', () => {
  it.each([0, 1] as const)('a prévia até a raridade %i diz quantas peças saem e a Cinza que entra, igual ao comando', (rarityMax) => {
    // Arrange
    const g = bagGame();
    const preview = buildState(g, []).disenchantBatch.find((b) => b.rarityMax === rarityMax)!;
    const bag = g.char!.inventory.length;
    const ash = g.eco.balance('ash');

    // Act
    const r = g.apply({ type: 'disenchantAll', rarityMax });

    // Assert
    expect(r.ok).toBe(true);
    expect(preview.count).toBeGreaterThan(0);
    expect(bag - g.char!.inventory.length).toBe(preview.count);
    expect(g.eco.balance('ash') - ash).toBe(preview.ash);
  });

  it('a prévia nunca conta peça travada, temperada ou Abrasado', () => {
    // Arrange
    const g = makeGame(5);
    const locked = makeItem({ rarity: 0 });
    locked.locked = true;
    const tempered = makeItem({ rarity: 1 });
    tempered.temper = 2;
    const uid = DATA.uniques.uniques[0]!.id;
    g.char!.inventory.push(locked, tempered, generateUnique({ id: 'abr', uniqueId: uid, seed: 3, level: 20, src: 'teste', tick: 0, era: 1 }));

    // Act
    const batch = buildState(g, []).disenchantBatch;

    // Assert
    expect(batch).toEqual([{ rarityMax: 0, count: 0, ash: 0, locked: 1 }, { rarityMax: 1, count: 0, ash: 0, locked: 1 }]);
  });

  it('propriedade: para qualquer bolsa, a prévia é exatamente o que o desmanche em lote faz', () => {
    fc.assert(fc.property(
      fc.array(fc.record({ rarity: fc.constantFrom(0, 1, 2) as fc.Arbitrary<0 | 1 | 2>, locked: fc.boolean(), temper: fc.constantFrom(0, 0, 1) }), { maxLength: 12 }),
      fc.constantFrom(0, 1) as fc.Arbitrary<0 | 1>,
      (bag, rarityMax) => {
        const g = makeGame(9);
        for (const x of bag) {
          const it = makeItem({ rarity: x.rarity });
          it.locked = x.locked;
          it.temper = x.temper;
          g.char!.inventory.push(it);
        }
        const preview = buildState(g, []).disenchantBatch.find((b) => b.rarityMax === rarityMax)!;
        const before = { n: g.char!.inventory.length, ash: g.eco.balance('ash') };
        const lockedIds = g.char!.inventory.filter((i) => i.locked && i.rarity <= rarityMax).map((i) => i.id);
        g.apply({ type: 'disenchantAll', rarityMax });
        expect(before.n - g.char!.inventory.length).toBe(preview.count);
        expect(g.eco.balance('ash') - before.ash).toBe(preview.ash);
        // as travadas da faixa ficam todas na bolsa, e a prévia diz quantas
        expect(preview.locked).toBe(lockedIds.length);
        expect(lockedIds.every((id) => g.char!.inventory.some((i) => i.id === id))).toBe(true);
      },
    ), { numRuns: 40 });
  });
});

describe('Mercador: garantia de Primoroso da aposta', () => {
  it('a aposta diz em quantas apostas a garantia fecha (os gomos), o mesmo número dos dados', () => {
    // Arrange
    const g = makeGame(5);
    g.char!.progress.cleared.push('z1');
    g.apply({ type: 'shopView', area: 'z2' });

    // Act
    const gb = buildState(g, []).shop.gamble!;

    // Assert
    expect(gb.exquisiteAt).toBe(DATA.economy.gamble.exquisite.guaranteeAt);
    expect(gb.exquisiteIn).toBeLessThanOrEqual(gb.exquisiteAt);
  });
});

describe('Mercador: a peça da última aposta', () => {
  it('a aposta diz qual peça saiu e conta as apostas; uma peça que chega depois não toma o lugar dela', () => {
    // Arrange
    const g = makeGame(5);
    g.char!.progress.cleared.push('z1');
    g.eco.grant('gold', 10000, 'teste');

    // Act
    g.apply({ type: 'gamble', area: 'z1', slot: 'ring' });
    const first = buildState(g, []).shop.gamble!.last!;
    g.char!.inventory.push(makeItem({ rarity: 1 }));
    g.apply({ type: 'gamble', area: 'z1', slot: 'helm' });
    const second = buildState(g, []).shop.gamble!.last!;

    // Assert
    expect(first.n).toBe(1);
    expect(first.item.slot).toBe('ring');
    expect(g.char!.inventory.some((i) => i.id === first.item.id)).toBe(true);
    expect(second.n).toBe(2);
    expect(second.item.slot).toBe('helm');
  });
});

// Helpers

/** Bolsa com Comuns e Encantados soltos (rendem) e um Primoroso (não entra em nenhum dos dois lotes). */
function bagGame(): Game {
  const g = makeGame(5);
  for (let i = 0; i < 3; i++) g.char!.inventory.push(makeItem({ rarity: 0 }));
  for (let i = 0; i < 2; i++) g.char!.inventory.push(makeItem({ rarity: 1 }));
  g.char!.inventory.push(makeItem({ rarity: 2 }));
  return g;
}

describe('Mercador: prateleira de Insígnias com o que a tela precisa (esqueleto prototipo-insignias, "Cabe em")', () => {
  it('propriedade: cada oferta traz os números da descrição e as skills da barra em que cabe, pela mesma regra da tela de Insígnias', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 0, max: 30 }), (seed, maps) => {
      // Arrange: heroína com a barra cheia (todas as skills aprendidas), em um mapa qualquer
      const g = makeGame(seed);
      const c = g.char!;
      c.stats.maps = maps;
      const learned = buildState(g, []).tree!.skills.filter((s) => s.slot === null).slice(0, 3);
      for (const s of learned) c.tree[s.id] = Math.max(1, c.tree[s.id] ?? 0);
      c.loadout = [c.loadout[0] ?? null, ...learned.map((s) => s.id)].slice(0, 4).concat([null, null, null, null]).slice(0, 4);

      // Act
      const state = buildState(g, []);

      // Assert
      const bar = state.tree!.skills.filter((s) => s.slot !== null && s.rank > 0).toSorted((a, b) => a.slot! - b.slot!);
      for (const o of state.shop.shelf.offers) {
        expect(o.fits).toEqual(bar.filter((s) => s.insigniaRules.find((r) => r.id === o.id)!.reason === null).map((s) => s.id));
        expect(o.params).toEqual(bar[0]!.insigniaRules.find((r) => r.id === o.id)!.params);
      }
    }), { numRuns: 25 });
  });
});
