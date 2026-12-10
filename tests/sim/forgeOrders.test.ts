import { describe, expect, it } from 'vitest';
import type { Game } from '../../src/sim/game';
import { makeGame, makeItem } from './helpers';

describe('ordens de forja (automação conquistada, docs/analise-bancada.md)', () => {
  it('liberam depois de 3 forjas à mão e ligam com aviso', () => {
    // Arrange
    const g = makeGame(5);
    const w = equipWeapon(g);
    g.eco.grant('polish', 5, 'teste');
    g.eco.grant('gold', 100_000, 'teste');

    // Act
    for (let i = 0; i < 3; i++) g.apply({ type: 'craft', recipe: 'polish', itemId: w.id });
    finishMap(g);

    // Assert
    expect(g.s.onboarding.unlocked).toContain('autoForge');
    expect(g.s.settings.autoForge).toBe(true);
    expect(g.toasts.map((x) => x.key)).toContain('onb.auto.autoForge');
  });

  it('ligadas, no fim do mapa temperam e afinam os equipados', () => {
    // Arrange
    const g = forgeOn();
    const w = equipWeapon(g);
    g.eco.grant('ash', 1000, 'teste');
    g.eco.grant('gold', 1_000_000, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(w.temper).toBeGreaterThan(0);
    expect(w.affixes.some((a) => a.tier < 5)).toBe(true);
  });

  it('guardam ouro: não gastam mais que a parte livre da carteira', () => {
    // Arrange
    const g = forgeOn();
    const w = equipWeapon(g);
    g.eco.grant('ash', 1000, 'teste');
    g.eco.grant('gold', 50, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(w.temper).toBe(0);
    expect(w.affixes.every((a) => a.tier === 5)).toBe(true);
  });

  it('desligadas, não forjam nada', () => {
    // Arrange
    const g = forgeOn();
    g.apply({ type: 'setSettings', settings: { autoForge: false } });
    const w = equipWeapon(g);
    g.eco.grant('ash', 1000, 'teste');
    g.eco.grant('gold', 1_000_000, 'teste');

    // Act
    finishMap(g);

    // Assert
    expect(w.temper).toBe(0);
  });
});

// Helpers

function forgeOn(): Game {
  const g = makeGame(5);
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoForge: true, autoEquip: false } });
  return g;
}

/** Arma Primorosa de nível alto, com todos os afixos em T5 (dá para afinar). */
function equipWeapon(g: Game) {
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 50, seed: 9090 });
  for (const a of w.affixes) a.tier = 5;
  g.char!.equipment.weapon = w;
  return w;
}

function finishMap(g: Game): void {
  if (!g.run) g.tick();
  const maps = g.char!.stats.maps;
  let guard = 0;
  while (g.char!.stats.maps === maps && guard++ < 20000) {
    const m = g.run?.mon;
    if (m) for (let i = 0; i < m.n; i++) if (m.alive[i]) m.hp[i] = Math.min(m.hp[i]!, 1);
    if (g.run) g.run.hero.hp = g.run.stats.life;
    g.tick();
  }
}
