import { describe, expect, it } from 'vitest';
import { applyCraft, checkCraft, craftCosts } from '../../src/sim/crafting';
import { DATA } from '../../src/sim/data';
import { LocalEconomy } from '../../src/sim/economy';
import { newGameState } from '../../src/sim/game';
import { bestTierForIlvl, generateItem } from '../../src/sim/items';
import type { Item } from '../../src/sim/state';
import { makeItem } from './helpers';

describe('Calor do item (orçamento de forja, docs/analise-bancada.md)', () => {
  it('todo item nasce com Calor, e o Primoroso tem mais que o Comum no mesmo nível', () => {
    // Arrange
    const opts = { id: 'a', seed: 77, ilvl: 20, src: 't', tick: 0, era: 1, baseId: 'short_sword' };

    // Act
    const common = generateItem({ ...opts, rarity: 0 });
    const rare = generateItem({ ...opts, rarity: 2 });

    // Assert
    expect(common.heat).toBeGreaterThan(0);
    expect(rare.heat).toBeGreaterThan(common.heat);
    expect(rare.heatMax).toBe(rare.heat);
  });

  it('o mesmo item (mesma semente) nasce sempre com o mesmo Calor', () => {
    // Arrange
    const opts = { id: 'a', seed: 991, ilvl: 30, rarity: 2 as const, src: 't', tick: 0, era: 1 };

    // Act
    const a = generateItem(opts).heat;
    const b = generateItem(opts).heat;

    // Assert
    expect(a).toBe(b);
  });
});

describe('Afinar: sobe 1 tier do afixo escolhido', () => {
  it('sobe o tier, gasta Calor dentro da faixa e cobra Cinza e ouro', () => {
    // Arrange
    const { it0, eco, target } = refinable();
    const before = { tier: target.tier, heat: it0.heat, gold: eco.balance('gold'), ash: eco.balance('ash') };
    const [lo, hi] = DATA.economy.recipes.refine.heat;

    // Act
    const r = applyCraft('refine', it0, eco, target.id);

    // Assert
    expect(r.ok).toBe(true);
    expect(target.tier).toBe(before.tier - 1);
    expect(before.heat - it0.heat).toBeGreaterThanOrEqual(lo);
    expect(before.heat - it0.heat).toBeLessThanOrEqual(hi);
    expect(eco.balance('gold')).toBeLessThan(before.gold);
    expect(eco.balance('ash')).toBeLessThan(before.ash);
  });

  it('não passa do teto de tier do nível do item', () => {
    // Arrange
    const { it0, eco, target } = refinable();
    target.tier = bestTierForIlvl(it0.ilvl);

    // Act
    const chk = checkCraft('refine', it0, eco, target.id);

    // Assert
    expect(chk).toMatchObject({ ok: false, reason: 'craft.err.tierCap' });
  });

  it('item frio (sem Calor para a faixa) não aceita Afinar', () => {
    // Arrange
    const { it0, eco, target } = refinable();
    it0.heat = DATA.economy.recipes.refine.heat[0] - 1;

    // Act
    const chk = checkCraft('refine', it0, eco, target.id);

    // Assert
    expect(chk).toMatchObject({ ok: false, reason: 'craft.err.cold' });
  });

  it('Afinar sem dizer o afixo é recusado', () => {
    // Arrange
    const { it0, eco } = refinable();

    // Act
    const chk = checkCraft('refine', it0, eco);

    // Assert
    expect(chk).toMatchObject({ ok: false, reason: 'craft.err.noTarget' });
  });
});

describe('Grampo: prende 1 afixo durante a Reforja', () => {
  it('a Reforja mantém o afixo preso (tipo, tier e valor) e gasta Calor', () => {
    // Arrange
    const { it0, eco } = refinable();
    const kept = { ...it0.affixes[0]! };
    it0.clamp = kept.id;
    const heat = it0.heat;

    // Act
    const r = applyCraft('reforge', it0, eco);

    // Assert
    expect(r.ok).toBe(true);
    expect(it0.affixes.find((a) => a.id === kept.id)).toEqual(kept);
    expect(it0.heat).toBeLessThan(heat);
  });

  it('com Grampo, a Reforja custa mais ouro', () => {
    // Arrange
    const { it0 } = refinable();
    const plain = craftCosts('reforge', it0).find((c) => c.kind === 'gold')!.amount;
    it0.clamp = it0.affixes[0]!.id;

    // Act
    const clamped = craftCosts('reforge', it0).find((c) => c.kind === 'gold')!.amount;

    // Assert
    expect(clamped).toBe(Math.round(plain * DATA.economy.recipes.clamp.goldMult));
  });

  it('item frio não reforja com Grampo (o jogador tira o Grampo ou desiste)', () => {
    // Arrange
    const { it0, eco } = refinable();
    it0.clamp = it0.affixes[0]!.id;
    it0.heat = 0;

    // Act
    const chk = checkCraft('reforge', it0, eco);

    // Assert
    expect(chk).toMatchObject({ ok: false, reason: 'craft.err.cold' });
  });
});

// Helpers

/** Primoroso de nível alto com um afixo abaixo do teto, carteira cheia. */
function refinable(): { it0: Item; eco: LocalEconomy; target: Item['affixes'][number] } {
  const it0 = makeItem({ rarity: 2, ilvl: 50, seed: 4242 });
  const target = it0.affixes[0]!;
  target.tier = 5;
  const s = newGameState(1);
  s.wallet = { gold: 1e7, ash: 1e5, reforge: 50, polish: 50, ascension: 50 };
  const eco = new LocalEconomy(s);
  return { it0, eco, target };
}
