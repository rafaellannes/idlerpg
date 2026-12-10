import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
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

  it('diz quantos afixos cabem na raridade do item (a carta mostra os espaços livres)', () => {
    // Arrange
    const g = withWeapon();

    // Act
    const b = bench(g);

    // Assert
    expect(b.maxAffixes).toBe(DATA.items.maxAffixes[2]);
    expect(b.maxAffixes).toBeGreaterThanOrEqual(b.item.affixes.length);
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

describe('bancada: os três números da Tela do Herói (Dano, Vida, Defesa)', () => {
  it('a prévia da Têmpera no item equipado é o que a ficha mostra depois de temperar', () => {
    // Arrange: arma pesada, para o +1 de Têmpera mover o Dano arredondado
    const g = withWeapon('exile_blade');
    g.eco.grant('ash', 10000, 'teste');
    g.eco.grant('gold', 10000, 'teste');
    const before = buildState(g, []);
    const preview = before.bench!.temper!.delta!;

    // Act
    const r = g.apply({ type: 'craft', recipe: 'temper', itemId: g.char!.equipment.weapon!.id });
    const after = buildState(g, []);

    // Assert
    expect(r.ok).toBe(true);
    expect(preview.dps).toBeGreaterThan(0);
    expect(preview).toEqual(shown(after, before));
  });

  it('a Têmpera de uma peça da bolsa não prevê os três números (ela não está na heroína)', () => {
    // Arrange
    const g = withWeapon();
    const bagItem = makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 20 });
    g.char!.inventory.push(bagItem);

    // Act
    g.apply({ type: 'benchSelect', itemId: bagItem.id });

    // Assert
    expect(bench(g).temper!.delta).toBeNull();
  });

  it('depois de forjar o item equipado, `last.delta` é a mudança dos três números e `n` conta as forjas', () => {
    // Arrange
    const g = withWeapon();
    g.eco.grant('polish', 5, 'teste');
    g.eco.grant('gold', 10000, 'teste');
    const id = g.char!.equipment.weapon!.id;
    const s0 = buildState(g, []);

    // Act
    g.apply({ type: 'craft', recipe: 'polish', itemId: id });
    const s1 = buildState(g, []);
    g.apply({ type: 'craft', recipe: 'polish', itemId: id });
    const s2 = buildState(g, []);

    // Assert
    expect(s1.bench!.last!.delta).toEqual(shown(s1, s0));
    expect(s2.bench!.last!.delta).toEqual(shown(s2, s1));
    expect(s1.bench!.last!.n).toBe(1);
    expect(s2.bench!.last!.n).toBe(2);
  });

  it('forjar uma peça da bolsa não muda os três números (`last.delta` null)', () => {
    // Arrange
    const g = withWeapon();
    g.eco.grant('polish', 5, 'teste');
    g.eco.grant('gold', 10000, 'teste');
    const bagItem = makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 20 });
    g.char!.inventory.push(bagItem);
    g.apply({ type: 'benchSelect', itemId: bagItem.id });

    // Act
    const r = g.apply({ type: 'craft', recipe: 'polish', itemId: bagItem.id });

    // Assert
    expect(r.ok).toBe(true);
    expect(bench(g).last!.delta).toBeNull();
  });
});

// Helpers

/** A diferença dos três números como a Tela do Herói mostra (Dano e Vida arredondados, Defesa = vida efetiva). */
function shown(after: ReturnType<typeof buildState>, before: ReturnType<typeof buildState>) {
  return {
    dps: Math.round(after.stats!.dps) - Math.round(before.stats!.dps),
    life: Math.round(after.stats!.life) - Math.round(before.stats!.life),
    ehp: after.stats!.ehp.total - before.stats!.ehp.total,
  };
}


function withWeapon(baseId = 'short_sword'): Game {
  const g = makeGame(7);
  const w = makeItem({ rarity: 2, baseId, ilvl: 20 });
  g.char!.equipment.weapon = w;
  g.apply({ type: 'benchSelect', itemId: w.id });
  return g;
}

function bench(g: Game) {
  return buildState(g, []).bench!;
}
