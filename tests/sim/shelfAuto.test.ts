import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { gainOf, measure, referenceLife, shelfPick } from '../../src/sim/insigniaPreview';
import { shelfOffers } from '../../src/sim/shop';
import { insigniaFits, loadoutSkills, resolveSkill } from '../../src/sim/skills';
import { computeStats } from '../../src/sim/stats';

/**
 * Lista de compras na prateleira de Insígnias (F10b, pedido da coordenação em 2026-12-11): leva a oferta que cabe numa skill
 * da barra e melhora essa skill pela prévia (encaixe vazio ou no lugar da atual), no máximo uma por rodada, dentro da
 * parte do ouro que a lista pode gastar, e já encaixa.
 */
const price = DATA.economy.insigniaShelf.price;
const L = DATA.economy.shopList;

describe('shelfPick', () => {
  it('deve escolher uma oferta que cabe numa skill da barra e rende pelo menos o mínimo', () => {
    // Arrange
    const g = shopper(0);
    const c = g.char!;
    const offers = shelfOffers(g.s, c);

    // Act
    const pick = shelfPick(c, computeStats(c), offers, () => 0);

    // Assert
    expect(pick).not.toBeNull();
    expect(offers[pick!.offer]).toBe(pick!.id);
    expect(c.loadout).toContain(pick!.skillId);
    expect(pick!.gain).toBeGreaterThanOrEqual(L.shelfMinGain);
  });

  it('deve pular a oferta que o jogador já tem guardada e a que a skill já tem encaixada', () => {
    // Arrange
    const g = shopper(0);
    const c = g.char!;
    const offers = shelfOffers(g.s, c);
    const first = shelfPick(c, computeStats(c), offers, () => 0)!;

    // Act
    const owned = shelfPick(c, computeStats(c), offers, (id) => (id === first.id ? 1 : 0));
    c.insignias[first.skillId] = [first.id, null];
    const socketed = shelfPick(c, computeStats(c), offers, () => 0);

    // Assert
    expect(owned?.id).not.toBe(first.id);
    expect(socketed === null || socketed.id !== first.id || socketed.skillId !== first.skillId).toBe(true);
  });

  it('não deve escolher nada quando o mínimo é inalcançável', () => {
    // Arrange
    const g = shopper(0);
    const c = g.char!;
    const min = L.shelfMinGain;
    (L as { shelfMinGain: number }).shelfMinGain = 1e9;

    // Act
    const pick = shelfPick(c, computeStats(c), shelfOffers(g.s, c), () => 0);
    (L as { shelfMinGain: number }).shelfMinGain = min;

    // Assert
    expect(pick).toBeNull();
  });
});

describe('lista de compras: regra da prateleira', () => {
  it('deve levar a Insígnia escolhida, cobrar o preço, encaixar e avisar', () => {
    // Arrange
    const g = shopper(price * 3);
    const c = g.char!;
    const pick = shelfPick(c, computeStats(c), shelfOffers(g.s, c), () => 0)!;

    // Act
    g.shopOrders(c);

    // Assert
    expect(g.eco.balance('gold')).toBe(price * 2);
    expect(c.insignias[pick.skillId]).toContain(pick.id);
    expect(g.s.shop.shelfAt).toBe(c.stats.maps);
    expect(g.toasts.find((x) => x.key === 'toast.shopList.shelf')?.params).toMatchObject({ id: pick.id, skill: pick.skillId, gold: price });
  });

  it('nunca deve levar duas na mesma rodada', () => {
    // Arrange
    const g = shopper(price * 20);

    // Act
    g.shopOrders(g.char!);
    g.shopOrders(g.char!);

    // Assert
    expect(g.eco.balance('gold')).toBe(price * 19);
  });

  it('não deve comprar quando o preço passa da parte do ouro que a lista pode gastar', () => {
    // Arrange: o preço cabe no ouro, mas não nos (1 − keepGold) dele
    const gold = Math.ceil(price / (1 - L.keepGold)) - 1;
    const g = shopper(gold);

    // Act
    g.shopOrders(g.char!);

    // Assert
    expect(g.eco.balance('gold')).toBe(gold);
  });

  it('deve respeitar a regra que o jogador desligou', () => {
    // Arrange
    const g = shopper(price * 3);
    g.apply({ type: 'setSettings', settings: { shopList: { ...g.s.settings.shopList, shelf: false } } });

    // Act
    g.shopOrders(g.char!);

    // Assert
    expect(g.eco.balance('gold')).toBe(price * 3);
  });

  it('só leva o que a prévia diz que melhora, no máximo uma por rodada, sem passar da reserva, e sempre igual com a mesma semente', async () => {
    const ids = DATA.insignias.insignias.map((x) => x.id);
    const maybe = fc.option(fc.constantFrom(...ids), { nil: null });
    await fc.assert(fc.property(
      fc.nat({ max: 20000 }), fc.nat({ max: 40 }), fc.tuple(maybe, maybe), fc.boolean(),
      (gold, maps, pair, stock) => {
        // Arrange: ouro, rodada (as ofertas mudam com ela) e o que a skill principal já tem
        const run = (): Game => {
          const g = shopper(gold, maps);
          const c = g.char!;
          g.apply({ type: 'setSettings', settings: { shopList: { ...g.s.settings.shopList, stock } } });
          const main = loadoutSkills(c)[0]!.def;
          const fits = (id: string | null) => (id && insigniaFits(DATA.insigniaById.get(id)!, main) ? id : null);
          const element = (id: string | null) => !!id && DATA.insigniaById.get(id)!.family === 'element';
          const a = fits(pair[0]);
          const b = fits(pair[1]);
          c.insignias[main.id] = [a, b && b !== a && !(element(a) && element(b)) ? b : null];
          return g;
        };
        const g = run();
        const c = g.char!;
        const before = structuredClone(c.insignias);
        const stats = computeStats(c);

        // Act: a lista roda uma vez por fim de mapa (a reserva vale por rodada); a 2ª chamada na mesma rodada só testa a trava
        g.shopOrders(c);
        const afterFirst = g.eco.balance('gold');
        g.shopOrders(c);

        // Assert
        const bought = g.s.ledger.events.filter((e) => e.r === 'shelf' && e.k === 'gold').length;
        expect(bought).toBeLessThanOrEqual(1);
        expect(afterFirst).toBeGreaterThanOrEqual(Math.floor(gold * L.keepGold) - 1);
        if (bought === 1) {
          const changed = Object.keys(c.insignias).find((sid) => JSON.stringify(c.insignias[sid]) !== JSON.stringify(before[sid] ?? [null, null]))!;
          const r = loadoutSkills(c).find((x) => x?.def.id === changed)!;
          const now = c.insignias[changed]!;
          const added = now.find((id) => id && !(before[changed] ?? [null, null]).includes(id))!;
          expect(insigniaFits(DATA.insigniaById.get(added)!, r.def)).toBe(true);
          const cur = resolveSkill(r.def, r.rank, before[changed] ?? [null, null], c.branches[r.def.id] ?? {});
          const life = referenceLife(stats, cur);
          const gn = gainOf(measure(stats, cur, life), measure(stats, resolveSkill(r.def, r.rank, now, c.branches[r.def.id] ?? {}), life));
          expect(Math.max(gn.single, gn.clear, gn.defense)).toBeGreaterThanOrEqual(L.shelfMinGain);
        }
        const again = run();
        again.shopOrders(again.char!);
        again.shopOrders(again.char!);
        expect(again.char!.insignias).toEqual(c.insignias);
        expect(again.eco.balance('gold')).toBe(g.eco.balance('gold'));
      },
    ), { numRuns: 40 });
  });
});

// Helpers

/** Heroína com as automações liberadas, a lista ligada só com a regra da prateleira (e o estoque, para a verba) e `gold`. */
function shopper(gold: number, maps = 0): Game {
  const g = new Game(newGameState(4), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoHeart: false, shopList: { stock: false, insignias: false, shards: false, materials: false, shelf: true } } });
  const c = g.char!;
  c.stats.maps = maps;
  g.eco.spend([{ kind: 'gold', amount: g.eco.balance('gold') }], 'teste');
  g.eco.grant('gold', gold, 'teste');
  g.toasts.length = 0;
  return g;
}
