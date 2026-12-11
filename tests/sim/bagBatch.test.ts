import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { Game } from '../../src/sim/game';
import { ashValue, generateUnique, sellPrice } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import type { Item, Rarity } from '../../src/sim/state';
import { makeGame, makeItem } from './helpers';

/**
 * Marcar várias peças na bolsa e vender ou desmontar o lote (esqueleto aprovado: docs/auditoria/2026-12-10-ui/
 * prototipo-marcar). A marca mora no worker; a prévia (ouro, Cinza, peças de risco) vem pronta no snapshot. Decisões do
 * usuário: o lote vira uma linha na Lixeira e Desfazer devolve todas; "pior que o equipado" inclui Primorosos.
 */

/** Uma peça da bolsa: raridade (3 = Abrasado), travada e Têmpera. */
interface Spec { rarity: Rarity; locked: boolean; temper: number }
const specArb = fc.record({ rarity: fc.constantFrom<Rarity>(0, 1, 2, 3), locked: fc.boolean(), temper: fc.constantFrom(0, 0, 0, 1, 3) });

let uniq = 0;
function piece(s: Spec): Item {
  const it = s.rarity === 3
    ? generateUnique({ id: `u${++uniq}`, uniqueId: DATA.uniques.uniques[uniq % DATA.uniques.uniques.length]!.id, seed: uniq, level: 20, src: 'test', tick: 0, era: 1 })
    : makeItem({ rarity: s.rarity, ilvl: 10 + (uniq++ % 40) });
  it.locked = s.locked;
  it.temper = s.temper;
  return it;
}

/** Herói com a bolsa feita das specs; devolve as peças na ordem. */
function bagOf(specs: Spec[]): { g: Game; items: Item[] } {
  const g = makeGame();
  const c = g.char!;
  c.inventory.length = 0;
  const items = specs.map(piece);
  c.inventory.push(...items);
  return { g, items };
}

const ids = (g: Game) => g.char!.inventory.map((i) => i.id).toSorted();
/** O que o lote pede confirmação para levar: Primoroso, Abrasado, temperada ou melhor que a equipada. */
const risky = (g: Game, it: Item) => it.rarity >= 2 || it.temper > 0 || g.isBetter(it);

describe('vender ou desmontar o lote marcado: nunca leva o que não deve', () => {
  const caseArb = fc.record({
    specs: fc.array(specArb, { minLength: 1, maxLength: 14 }),
    pick: fc.array(fc.boolean(), { minLength: 14, maxLength: 14 }),
    action: fc.constantFrom<'sell' | 'disenchant'>('sell', 'disenchant'),
  });

  it('sem confirmar: com peça de risco marcada não leva nada; sem ela, leva só as marcadas destravadas', () => {
    fc.assert(fc.property(caseArb, ({ specs, pick, action }) => {
      // Arrange
      const { g, items } = bagOf(specs);
      const marked = items.filter((_, i) => pick[i]);
      g.apply({ type: 'bagMark', itemIds: marked.map((i) => i.id) });
      const before = ids(g);
      const target = marked.filter((i) => !i.locked);

      // Act
      const r = g.apply({ type: 'bagBatch', action });

      // Assert
      const gone = before.filter((id) => !ids(g).includes(id));
      if (target.some((i) => risky(g, i))) {
        expect(r.needsConfirm).toBe(true);
        expect(gone).toEqual([]);
      } else {
        expect(gone).toEqual(target.map((i) => i.id).toSorted());
      }
      expect(gone.filter((id) => items.find((i) => i.id === id)!.locked)).toEqual([]);
    }), { numRuns: 120 });
  });

  it('"só as outras" leva as marcadas sem risco e deixa as de risco marcadas; confirmado, leva todas as destravadas', () => {
    fc.assert(fc.property(caseArb, fc.boolean(), ({ specs, pick, action }, safe) => {
      // Arrange
      const { g, items } = bagOf(specs);
      const marked = items.filter((_, i) => pick[i]);
      g.apply({ type: 'bagMark', itemIds: marked.map((i) => i.id) });
      const before = ids(g);
      const target = marked.filter((i) => !i.locked);
      const keep = target.filter((i) => risky(g, i));

      // Act
      g.apply(safe ? { type: 'bagBatch', action, only: 'safe' } : { type: 'bagBatch', action, confirm: true });

      // Assert
      const gone = before.filter((id) => !ids(g).includes(id));
      const expected = (safe ? target.filter((i) => !keep.includes(i)) : target).map((i) => i.id).toSorted();
      expect(gone).toEqual(expected);
      if (safe) expect(buildState(g, []).bagMarked?.ids.toSorted() ?? []).toEqual(keep.map((i) => i.id).toSorted());
    }), { numRuns: 120 });
  });

  it('desfazer o lote devolve exatamente as peças levadas e cobra de volta o que ele rendeu', () => {
    fc.assert(fc.property(caseArb, ({ specs, pick, action }) => {
      // Arrange
      const { g, items } = bagOf(specs);
      const marked = items.filter((_, i) => pick[i] && !items[i]!.locked);
      fc.pre(marked.length > 0);
      g.apply({ type: 'bagMark', itemIds: marked.map((i) => i.id) });
      const bag = structuredClone(g.char!.inventory).toSorted((a, b) => a.id.localeCompare(b.id));
      const wallet = { gold: g.eco.balance('gold'), ash: g.eco.balance('ash') };
      expect(g.apply({ type: 'bagBatch', action, confirm: true }).ok).toBe(true);

      // Act
      const r = g.apply({ type: 'undoTrash', index: 0 });

      // Assert
      expect(r.ok).toBe(true);
      expect(g.char!.inventory.toSorted((a, b) => a.id.localeCompare(b.id))).toEqual(bag);
      expect({ gold: g.eco.balance('gold'), ash: g.eco.balance('ash') }).toEqual(wallet);
      expect(g.s.trash).toEqual([]);
    }), { numRuns: 80 });
  });
});

describe('a Lixeira com lotes', () => {
  it('o lote vira uma linha só, com todas as peças e o total; as 20 linhas antigas não saem por causa dele', () => {
    // Arrange: 20 vendas avulsas antes, e um lote de 30 Comuns
    const g = makeGame();
    const c = g.char!;
    c.inventory.length = 0;
    for (let i = 0; i < 19; i++) { const it = makeItem({ rarity: 0, ilvl: 1 }); c.inventory.push(it); g.apply({ type: 'sell', itemId: it.id }); }
    const lot = Array.from({ length: 30 }, () => makeItem({ rarity: 0, ilvl: 5 }));
    c.inventory.push(...lot);
    g.apply({ type: 'bagMark', itemIds: lot.map((i) => i.id) });

    // Act (confirmado: um Comum numa vaga vazia conta como melhor que o equipado)
    g.apply({ type: 'bagBatch', action: 'sell', confirm: true });

    // Assert
    expect(g.s.trash.length).toBe(20);
    expect(g.s.trash[0]!.items.map((i) => i.id)).toEqual(lot.map((i) => i.id));
    expect(g.s.trash[0]!.got).toEqual({ kind: 'gold', amount: lot.reduce((n, i) => n + sellPrice(i), 0) });
    expect(g.s.trash.slice(1).every((e) => e.items.length === 1)).toBe(true);
  });

  it('o desmanche em lote do Mercador e da fornalha também vira uma linha só', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.inventory.length = 0;
    const lot = Array.from({ length: 5 }, () => makeItem({ rarity: 0, ilvl: 8 }));
    c.inventory.push(...lot);

    // Act
    g.apply({ type: 'disenchantAll', rarityMax: 0 });

    // Assert
    expect(g.s.trash.map((e) => e.items.length)).toEqual([5]);
    expect(g.s.trash[0]!.got).toEqual({ kind: 'ash', amount: lot.reduce((n, i) => n + ashValue(i), 0) });
  });

  it('desfazer um lote sem lugar na bolsa para todas as peças não devolve nenhuma', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.inventory.length = 0;
    const lot = Array.from({ length: 3 }, () => makeItem({ rarity: 0, ilvl: 1 }));
    c.inventory.push(...lot);
    g.apply({ type: 'sellAll', rarityMax: 0 });
    while (c.inventory.length < DATA.config.inventorySize - 2) c.inventory.push(makeItem({ rarity: 1 }));

    // Act
    const r = g.apply({ type: 'undoTrash', index: 0 });

    // Assert
    expect(r.err).toBe('err.invFull');
    expect(c.inventory.length).toBe(DATA.config.inventorySize - 2);
    expect(g.s.trash[0]!.items.length).toBe(3);
  });
});

describe('marcar: o worker decide o que entra', () => {
  it('a marca à mão tira as travadas e os ids que não estão na bolsa', () => {
    // Arrange
    const { g, items } = bagOf([{ rarity: 0, locked: false, temper: 0 }, { rarity: 1, locked: true, temper: 0 }, { rarity: 3, locked: false, temper: 0 }]);

    // Act
    g.apply({ type: 'bagMark', itemIds: [...items.map((i) => i.id), 'fantasma'] });

    // Assert: o Abrasado pode ser marcado à mão (o lote pede confirmação depois)
    expect(buildState(g, []).bagMarked?.ids).toEqual([items[0]!.id, items[2]!.id]);
  });

  it('alternar uma peça por vez soma no worker: cliques seguidos antes do snapshot novo não se perdem', () => {
    fc.assert(fc.property(fc.array(specArb, { minLength: 1, maxLength: 8 }), fc.array(fc.nat(7), { maxLength: 16 }), (specs, clicks) => {
      // Arrange
      const { g, items } = bagOf(specs);
      const want = new Set<string>();

      // Act: cada clique alterna a peça (a UI não manda a lista inteira, que podia estar velha)
      for (const k of clicks) {
        const it = items[k % items.length]!;
        g.apply({ type: 'bagMark', toggle: it.id });
        if (!it.locked) { if (want.has(it.id)) want.delete(it.id); else want.add(it.id); }
      }

      // Assert: a travada nunca entra; a ordem é a da bolsa
      expect(buildState(g, []).bagMarked?.ids ?? []).toEqual(items.filter((i) => want.has(i.id)).map((i) => i.id));
    }), { numRuns: 60 });
  });

  it('"Todos os Comuns" soma às marcadas os Comuns destravados e sem Têmpera', () => {
    // Arrange
    const { g, items } = bagOf([
      { rarity: 0, locked: false, temper: 0 }, { rarity: 0, locked: true, temper: 0 }, { rarity: 0, locked: false, temper: 1 },
      { rarity: 1, locked: false, temper: 0 }, { rarity: 2, locked: false, temper: 0 },
    ]);
    g.apply({ type: 'bagMark', itemIds: [items[4]!.id] });

    // Act
    g.apply({ type: 'bagMark', rule: 'common' });

    // Assert
    expect(buildState(g, []).bagMarked?.ids.toSorted()).toEqual([items[0]!.id, items[4]!.id].toSorted());
  });

  it('"Tudo pior que o equipado" pega Primorosos que não são melhores, e nunca Abrasado, temperada, travada nem a melhor', () => {
    fc.assert(fc.property(fc.array(specArb, { minLength: 1, maxLength: 12 }), (specs) => {
      // Arrange
      const { g, items } = bagOf(specs);

      // Act
      g.apply({ type: 'bagMark', rule: 'worse' });

      // Assert
      const got = buildState(g, []).bagMarked?.ids.toSorted() ?? [];
      const want = items.filter((i) => !i.locked && i.rarity !== 3 && i.temper === 0 && !g.isBetter(i)).map((i) => i.id).toSorted();
      expect(got).toEqual(want);
    }), { numRuns: 60 });
  });
});

describe('a prévia do lote vem pronta no snapshot', () => {
  it('conta, ouro da venda, Cinza do desmanche, as peças de risco com o motivo e o total das outras', () => {
    // Arrange: um Comum, um Primoroso temperado e um Abrasado
    const { g, items } = bagOf([{ rarity: 0, locked: false, temper: 0 }, { rarity: 2, locked: false, temper: 1 }, { rarity: 3, locked: false, temper: 0 }]);
    g.apply({ type: 'bagMark', itemIds: items.map((i) => i.id) });

    // Act
    const view = buildState(g, []).bagMarked!;

    // Assert
    expect(view.ids).toEqual(items.map((i) => i.id));
    expect([view.gold, view.ash]).toEqual([items.reduce((n, i) => n + sellPrice(i), 0), items.reduce((n, i) => n + ashValue(i), 0)]);
    const why = Object.fromEntries(view.risky.map((r) => [r.id, r.why]));
    expect(why[items[1]!.id]).toEqual(expect.arrayContaining(['exquisite', 'tempered']));
    expect(why[items[2]!.id]).toEqual(expect.arrayContaining(['unique']));
    expect(why[items[0]!.id] ?? []).toEqual(g.isBetter(items[0]!) ? ['better'] : []);
    const safe = items.filter((i) => !why[i.id]);
    expect(view.safe).toEqual({ count: safe.length, gold: safe.reduce((n, i) => n + sellPrice(i), 0), ash: safe.reduce((n, i) => n + ashValue(i), 0) });
  });

  it('sem nada marcado, não há prévia', () => {
    // Arrange
    const { g } = bagOf([{ rarity: 0, locked: false, temper: 0 }]);

    // Act
    g.apply({ type: 'bagMark', itemIds: [] });

    // Assert
    expect(buildState(g, []).bagMarked).toBeNull();
  });
});
