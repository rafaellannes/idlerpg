import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { Game, newGameState } from '../../src/sim/game';
import { rollKillLoot, type LootCtx } from '../../src/sim/loot';
import { TOP_RARITY, contentFor } from '../../src/sim/map';
import { Rng } from '../../src/sim/rng';
import { gambleChances, shopAreas, stockOf } from '../../src/sim/shop';
import type { Rarity } from '../../src/sim/state';

/**
 * Teto de raridade (`zones.json → rarityMax`): é a escada do começo da campanha (o Pátio não dá Primoroso). Os Círculos
 * sobre o Pátio levavam a zona base inteira e herdavam o teto: 0 Primoroso em 200 mil abates no Círculo III e no VIII,
 * contra 129 e 172 sobre o Salão (achado da F1, parte 9). Os Círculos seguem a regra dos Círculos: sem teto.
 */
describe('teto de raridade da zona', () => {
  it('um Círculo sobre o Pátio deve poder dar Primoroso, como os outros Círculos', () => {
    // Arrange
    const content = contentFor('z1', 3, 0, 1, ['z2']);

    // Act
    const counts = rarities(content, 60000);

    // Assert
    expect(counts[2]).toBeGreaterThan(0);
  });

  it('o Pátio da campanha continua sem Primoroso (escada do começo)', () => {
    // Arrange
    const content = contentFor('z1', 0, 0, 1);

    // Act
    const counts = rarities(content, 60000);

    // Assert
    expect(counts[1]).toBeGreaterThan(0);
    expect(counts[2]).toBe(0);
  });

  it('o teto deve ser do conteúdo: vale na campanha e some nos Círculos e no Covil', () => {
    // Arrange + Act
    const campaign = contentFor('z1', 0, 0, 1);
    const circle = contentFor('z1', 5, 0, 1);
    const lair = contentFor(DATA.zones.ruptureBoss.id, 0, 0, 1);

    // Assert
    expect(campaign.rarityMax).toBe(DATA.zoneById.get('z1')!.rarityMax);
    expect(circle.rarityMax).toBe(TOP_RARITY);
    expect(lair.rarityMax).toBe(TOP_RARITY);
  });

  it('o estoque do Pátio segue a escada (sem Primoroso) e o dos Círculos não tem teto', () => {
    // Arrange
    const g = circlesHero();
    const areas = shopAreas(g, g.char!);
    const z1 = areas.find((a) => a.key === 'z1')!;
    const c1 = areas.find((a) => a.key === 'c1')!;

    // Act
    const z1Rarities = new Set<number>();
    const c1Rarities = new Set<number>();
    for (let gen = 0; gen < 40; gen++) {
      g.s.shop.gen = gen;
      for (const e of stockOf(g.s, z1)) z1Rarities.add(e.item.rarity);
      for (const e of stockOf(g.s, c1)) c1Rarities.add(e.item.rarity);
    }

    // Assert
    expect([...z1Rarities]).toEqual([1]);
    expect(c1Rarities.has(2)).toBe(true);
  });

  it('a aposta usa o mesmo teto: 0% de Primoroso no Pátio, chance nos Círculos sobre o Pátio', () => {
    // Arrange
    const g = circlesHero();
    const areas = shopAreas(g, g.char!);

    // Act
    const pat = gambleChances(areas.find((a) => a.key === 'z1')!, g.s);
    const c1 = gambleChances(areas.find((a) => a.key === 'c1')!, g.s);

    // Assert
    expect(pat.find((x) => x.rarity === 2)?.chance).toBe(0);
    expect(c1.find((x) => x.rarity === 2)?.chance).toBeGreaterThan(0);
  });

  it('o Mercador Errante num mapa do Pátio da campanha não oferece Primoroso', () => {
    // Arrange
    const g = circlesHero();
    g.char!.mapChoice = { zone: 'z1', circle: 0 };
    g.tick();

    // Act
    const offered = new Set<number>();
    for (let seed = 1; seed < 80; seed++) {
      const m = new MerchantEvent(seed, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
      m.onMapStart(g.run!);
      for (const o of m.offers) if (o.item) offered.add(o.item.rarity);
    }

    // Assert
    expect(offered.has(2)).toBe(false);
    expect(offered.has(1)).toBe(true);
  });
});

// Helpers

function rarities(content: ReturnType<typeof contentFor>, kills: number): Record<Rarity, number> {
  const g = new Game(newGameState(1), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  const ctx: LootCtx = { rng: new Rng(42), content, stats: g.stats(), pity: {} };
  const counts: Record<Rarity, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < kills; i++) for (const it of rollKillLoot(ctx, 'normal', content.level).items) counts[it.rarity]++;
  return counts;
}

/** Herói com a campanha vencida e os Círculos abertos, no Círculo I sobre o Pátio. */
function circlesHero(): Game {
  const g = new Game(newGameState(4), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.char!.progress.cleared.push('z1', 'z2');
  g.char!.progress.circles = true;
  g.char!.mapChoice = { zone: 'z1', circle: 1 };
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  return g;
}
