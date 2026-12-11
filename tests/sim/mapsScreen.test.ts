import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import { Game, newGameState, type CheckResult } from '../../src/sim/game';
import { buildState, worstRes } from '../../src/sim/snapshot';

/** O que a tela de Mapas (F10c) recebe pronto do worker: pior resistência, Fervor por Círculo e checks com o Fervor. */

describe('worstRes: a resistência com menos folga entre os checks', () => {
  const check = fc.record({
    key: fc.constantFrom('life', 'dps', 'resFire', 'resCold', 'resLight') as fc.Arbitrary<CheckResult['key']>,
    need: fc.integer({ min: 0, max: 2000 }),
    have: fc.integer({ min: -100, max: 2000 }),
  }).map((c) => ({ ...c, ok: c.have >= c.need }));

  it('devolve um check de resistência da lista, sem nenhum outro com folga menor; null sem resistência', () => {
    fc.assert(fc.property(fc.uniqueArray(check, { maxLength: 5, selector: (c) => c.key }), (list) => {
      // Act
      const w = worstRes(list);

      // Assert
      const res = list.filter((c) => c.key.startsWith('res'));
      if (res.length === 0) return w === null;
      const pick = res.find((c) => c.key === w);
      return pick !== undefined && res.every((c) => c.have - c.need >= pick.have - pick.need);
    }));
  });

  it('no empate fica a primeira da lista', () => {
    // Arrange
    const list: CheckResult[] = [
      { key: 'life', need: 10, have: 0, ok: false },
      { key: 'resCold', need: 20, have: 10, ok: false },
      { key: 'resFire', need: 30, have: 20, ok: false },
    ];

    // Act / Assert
    expect(worstRes(list)).toBe('resCold');
  });
});

describe('snapshot dos Mapas', () => {
  it('cada Círculo traz o limite dos checks e o teto do automático pela regra do jogo, e a margem dos dados', () => {
    // Arrange
    const g = circlesHero();

    // Act
    const f = buildState(g, []).maps!.fervor;

    // Assert
    expect(f.below).toBe(DATA.zones.fervor.auto.below);
    for (const b of f.byCircle) {
      expect(b.target).toBe(g.fervorTarget(g.char!, b.n));
      expect(b.autoCap).toBe(g.fervorAutoCap(g.char!, b.n));
    }
  });

  it('os destinos de um Círculo usam o Fervor escolhido nele: Fervor alto pede mais vida que o Círculo sem Fervor', () => {
    // Arrange
    const g = circlesHero();
    g.apply({ type: 'setFervor', circle: 3, level: 8 });

    // Act
    const m = buildState(g, []).maps!;

    // Assert
    const circle = m.circles.find((c) => c.n === 3)!;
    const base = circle.checks.find((k) => k.key === 'life')!.need;
    for (const z of circle.zones) expect(z.checks.find((k) => k.key === 'life')!.need).toBeGreaterThan(base);
    const other = m.circles.find((c) => c.n === 4)!;
    expect(other.zones[0]!.checks.find((k) => k.key === 'life')!.need).toBe(other.checks.find((k) => k.key === 'life')!.need);
  });

  it('cada destino e cada Círculo dizem a pior resistência; a zona com bônus diz quanto dá a mais', () => {
    // Arrange
    const g = circlesHero();

    // Act
    const m = buildState(g, []).maps!;

    // Assert
    for (const c of m.circles) {
      expect(c.worst).toBe(worstRes(c.checks));
      for (const z of c.zones) expect(z.worst).toBe(worstRes(z.checks));
    }
    expect(m.campaign.find((z) => z.zone === 'z1')!.worst).toBeNull(); // o Pátio não pede resistência
    expect(m.bonusGain).toEqual({ quant: DATA.zones.bonusZone.quant, rarity: DATA.zones.bonusZone.rarity });
  });
});

function circlesHero(): Game {
  const g = new Game(newGameState(3), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  c.progress.cleared.push('z1', 'z2');
  c.progress.circles = true;
  c.mapChoice = { zone: 'z1', circle: 2 };
  g.touch();
  return g;
}
