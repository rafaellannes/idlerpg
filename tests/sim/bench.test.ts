import { describe, expect, it } from 'vitest';
import type { Game } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { makeGame, makeItem } from './helpers';

describe('bancada: prévias vindas do worker (docs/analise-bancada.md)', () => {
  it('a Têmpera mostra o dano base antes e depois do próximo nível', () => {
    // Arrange
    const g = withWeapon();

    // Act
    const t = bench(g).temper!;

    // Assert
    expect(t.after.dmg![1]).toBeGreaterThan(t.before.dmg![1]);
  });

  it('o Polimento mostra, para cada afixo, a chance de o valor novo sair maior (1 − sorteio atual)', () => {
    // Arrange
    const g = withWeapon();
    const it0 = g.char!.equipment.weapon!;
    it0.affixes[0]!.roll = 0.25;

    // Act
    const p = bench(g).polish.find((x) => x.id === it0.affixes[0]!.id)!;

    // Assert
    expect(p.improve).toBeCloseTo(0.75, 5);
  });

  it('cada custo diz quanto o jogador tem do material', () => {
    // Arrange
    const g = withWeapon();
    g.eco.grant('polish', 3, 'teste');

    // Act
    const polish = bench(g).recipes.find((r) => r.id === 'polish')!;

    // Assert
    expect(polish.costs.find((x) => x.kind === 'polish')!.have).toBe(g.eco.balance('polish'));
  });

  it('a Reforja diz quantos afixos saem e quantos podem entrar', () => {
    // Arrange
    const g = withWeapon();

    // Act
    const r = bench(g).reforge!;

    // Assert
    expect(r.lose).toBe(g.char!.equipment.weapon!.affixes.length);
    expect(r.min).toBeGreaterThan(0);
    expect(r.max).toBeGreaterThanOrEqual(r.min);
  });
});

describe('bancada: antes → depois', () => {
  it('depois de forjar o item equipado, a bancada guarda como ele era e o ganho de DPS e vida efetiva', () => {
    // Arrange
    const g = withWeapon();
    g.eco.grant('polish', 3, 'teste');
    g.eco.grant('gold', 10000, 'teste');
    const before = g.char!.equipment.weapon!.affixes.map((a) => a.roll);

    // Act
    const r = g.apply({ type: 'craft', recipe: 'polish', itemId: g.char!.equipment.weapon!.id });
    const last = bench(g).last!;

    // Assert
    expect(r.ok).toBe(true);
    expect(last.recipe).toBe('polish');
    expect(last.before.affixes.map((a) => a.value)).not.toEqual(bench(g).item.affixes.map((a) => a.value));
    expect(before.length).toBe(last.before.affixes.length);
    expect(typeof last.dps).toBe('number');
    expect(typeof last.ehp).toBe('number');
  });

  it('escolher outro item na bancada apaga o antes → depois', () => {
    // Arrange
    const g = withWeapon();
    g.eco.grant('polish', 3, 'teste');
    g.eco.grant('gold', 10000, 'teste');
    g.apply({ type: 'craft', recipe: 'polish', itemId: g.char!.equipment.weapon!.id });
    const other = makeItem({ rarity: 1 });
    g.char!.inventory.push(other);

    // Act
    g.apply({ type: 'benchSelect', itemId: other.id });

    // Assert
    expect(bench(g).last).toBeNull();
  });
});

// Helpers

function withWeapon(): Game {
  const g = makeGame(7);
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  g.apply({ type: 'benchSelect', itemId: w.id });
  return g;
}

function bench(g: Game) {
  return buildState(g, []).bench!;
}
