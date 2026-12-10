import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { rollEvents } from '../../src/sim/events';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { Game, newGameState } from '../../src/sim/game';
import { buildMapPlan, contentFor } from '../../src/sim/map';
import { buildState } from '../../src/sim/snapshot';

/**
 * Mercador Errante (nome provisório; adendo da auditoria de diversão, seção 2): evento de mapa com 3 ofertas, ao lado de
 * baú, santuário e Ruptura. No modo automático, a lista de compras compra pelas regras do jogador.
 */
describe('Mercador Errante', () => {
  it('deve aparecer em alguns mapas depois que a Bancada abre, e nunca antes', () => {
    // Arrange
    const content = contentFor('z1', 0, 0, 1);
    const plans = Array.from({ length: 300 }, (_, i) => buildMapPlan(content, 1000 + i, true, false));

    // Act
    const withBench = plans.filter((p) => rollEvents(p, () => 'enter', false, true).some((e) => e.id === 'merchant')).length;
    const without = plans.filter((p) => rollEvents(p, () => 'enter', false, false).some((e) => e.id === 'merchant')).length;

    // Assert
    expect(withBench).toBeGreaterThan(300 * DATA.events.merchant.chance * 0.5);
    expect(withBench).toBeLessThan(300 * DATA.events.merchant.chance * 1.5);
    expect(without).toBe(0);
  });

  it('deve trazer 3 ofertas com preço, iguais para a mesma semente', () => {
    // Arrange
    const g = hero();
    const a = merchantIn(g, 77);
    const b = merchantIn(g, 77);

    // Act + Assert
    expect(a.offers).toHaveLength(DATA.events.merchant.offers);
    for (const o of a.offers) expect(o.price).toBeGreaterThan(0);
    expect(a.offers.map((o) => `${o.kind}:${o.item?.seed ?? o.amount}:${o.price}`)).toEqual(b.offers.map((o) => `${o.kind}:${o.item?.seed ?? o.amount}:${o.price}`));
  });

  it('deve avisar uma vez quando o herói chega ao Mercador e só então mostrar as ofertas', () => {
    // Arrange
    const g = hero();
    const m = merchantIn(g, 5);
    const before = buildState(g, []).merchant;

    // Act
    meet(g, m);
    g.tick();
    g.tick();

    // Assert
    expect(before).toBeNull();
    expect(g.toasts.filter((x) => x.key === 'toast.merchant')).toHaveLength(1);
    expect(buildState(g, []).merchant?.offers).toHaveLength(DATA.events.merchant.offers);
  });

  it('deve vender a oferta escolhida pelo preço dela, uma vez só', () => {
    // Arrange
    const g = hero();
    const m = merchantIn(g, 9);
    meet(g, m);
    const offer = m.offers[0]!;
    g.eco.grant('gold', offer.price + 3, 'teste');
    const bag = g.char!.inventory.length;
    const ash = g.eco.balance('ash');

    // Act
    const r = g.apply({ type: 'merchantBuy', index: 0 });
    const again = g.apply({ type: 'merchantBuy', index: 0 });

    // Assert
    expect(r.ok).toBe(true);
    expect(g.eco.balance('gold')).toBe(3);
    if (offer.kind === 'item') expect(g.char!.inventory.length).toBe(bag + 1);
    else expect(g.eco.balance('ash')).toBe(ash + offer.amount);
    expect(again).toMatchObject({ ok: false, err: 'err.soldOut' });
  });

  it('deve recusar a compra antes de o herói chegar ao Mercador', () => {
    // Arrange
    const g = hero();
    const m = merchantIn(g, 9);
    g.eco.grant('gold', 1_000_000, 'teste');

    // Act
    const r = g.apply({ type: 'merchantBuy', index: 0 });

    // Assert
    expect(r).toMatchObject({ ok: false, err: 'err.unknown' });
    expect(m.offers.every((o) => !o.bought)).toBe(true);
  });

  it('no modo automático, a lista de compras deve comprar no fim do mapa a oferta que é melhoria', () => {
    // Arrange
    const g = hero({ skip: true });
    const m = merchantWithUpgrade(g);
    meet(g, m);
    g.eco.grant('gold', 10_000_000, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(m.offers.some((o) => o.kind === 'item' && o.bought)).toBe(true);
    expect(g.lastReport?.rewards).toContainEqual({ key: 'event.merchant', amount: expect.any(Number) });
  });
});

// Helpers

function hero(opts: { skip?: boolean } = {}): Game {
  const g = new Game(newGameState(4), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  if (opts.skip) g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  g.tick();
  g.toasts.length = 0;
  return g;
}

/** Põe um Mercador Errante na sala atual do mapa em andamento. */
function merchantIn(g: Game, seed: number): MerchantEvent {
  const run = g.run!;
  const m = new MerchantEvent(seed, run.plan.rooms.length, g.s.era.id, run.roomIndex);
  m.onMapStart(run);
  run.events.push(m);
  return m;
}

/** Um Mercador cuja oferta de item é melhoria para o herói novo (procura uma semente que traga item). */
function merchantWithUpgrade(g: Game): MerchantEvent {
  for (let seed = 1; seed < 200; seed++) {
    const m = new MerchantEvent(seed, g.run!.plan.rooms.length, g.s.era.id, g.run!.roomIndex);
    m.onMapStart(g.run!);
    if (m.offers.some((o) => o.item && g.isBetter(o.item))) {
      g.run!.events.push(m);
      return m;
    }
  }
  throw new Error('nenhuma semente com melhoria');
}

/** Leva o herói até o Mercador. */
function meet(g: Game, m: MerchantEvent): void {
  const p = m.view(g.run!);
  g.run!.hero.x = p!.x;
  g.run!.hero.y = p!.y;
  m.onTick(g.run!);
}

/** Termina o mapa atual com os monstros caindo num golpe. */
function finishMap(g: Game): void {
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 30000) {
    const mon = g.run?.mon;
    if (mon) for (let i = 0; i < mon.n; i++) if (mon.alive[i]) mon.hp[i] = Math.min(mon.hp[i]!, 1);
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
}
