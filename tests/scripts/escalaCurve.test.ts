import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { growth, HourAcc, hourlyRate, percentile, powerOf, spreadAt, type HourRow } from '../../scripts/escalaCurve';

describe('percentile', () => {
  it('deve dar o p90 de dez mapas como o nono maior', () => {
    // Arrange
    const bursts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    // Act
    const p90 = percentile(bursts, 0.9);

    // Assert
    expect(p90).toBe(9);
  });

  it('deve dar 0 sem nenhum mapa', () => {
    expect(percentile([], 0.9)).toBe(0);
  });

  it('deve sempre devolver um valor da lista, entre o menor e o maior', async () => {
    await fc.assert(fc.property(fc.array(fc.integer(), { minLength: 1 }), fc.double({ min: 0, max: 1, noNaN: true }), (xs, p) => {
      // Act
      const v = percentile(xs, p);

      // Assert
      expect(xs).toContain(v);
      expect(v).toBeGreaterThanOrEqual(Math.min(...xs));
      expect(v).toBeLessThanOrEqual(Math.max(...xs));
    }));
  });
});

describe('powerOf', () => {
  it('deve ser a média geométrica de DPS e vida efetiva', () => {
    expect(powerOf(100, 400)).toBe(200);
  });

  it('deve ser 0 quando a build não causa dano', () => {
    expect(powerOf(0, 400)).toBe(0);
  });
});

describe('HourAcc', () => {
  it('deve fechar a hora com abates por minuto, maior estouro e p90 dos mapas', () => {
    // Arrange
    const acc = new HourAcc();
    acc.kills = 600;
    for (const b of [3, 12, 5, 8]) acc.addMap(b);

    // Act
    const h = acc.close(60);

    // Assert
    expect(h).toMatchObject({ killsPerMin: 10, maps: 4, maxBurst: 12, p90Burst: 12 });
  });

  it('deve fechar uma hora sem mapas com estouro 0', () => {
    expect(new HourAcc().close(60)).toMatchObject({ maps: 0, maxBurst: 0, p90Burst: 0 });
  });
});

describe('hourlyRate', () => {
  it('deve dar 2 por hora quando o DPS quadruplica em 2 horas', () => {
    // Arrange
    const rows = [row(1, { dps: 100 }), row(3, { dps: 400 })];

    // Act
    const rate = hourlyRate(rows, 'dps', 1, 3);

    // Assert
    expect(rate).toBeCloseTo(2);
  });

  it('deve dar NaN quando falta a hora de chegada', () => {
    expect(hourlyRate([row(1, { dps: 100 })], 'dps', 1, 3)).toBeNaN();
  });

  it('deve sempre refazer o crescimento total quando aplicado hora a hora', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.integer({ min: 1, max: 1e6 }), fc.integer({ min: 1, max: 20 }), (a, b, span) => {
      // Arrange
      const rows = [row(1, { power: a }), row(1 + span, { power: b })];

      // Act
      const rate = hourlyRate(rows, 'power', 1, 1 + span);

      // Assert
      expect(Math.pow(rate, span)).toBeCloseTo(growth(rows, 'power', 1, 1 + span), 6);
    }));
  });
});

describe('spreadAt', () => {
  it('deve dar o maior dividido pelo menor entre as builds na hora', () => {
    // Arrange
    const curves = [[row(3, { power: 300 })], [row(3, { power: 100 })], [row(3, { power: 200 })]];

    // Act
    const s = spreadAt(curves, 'power', 3);

    // Assert
    expect(s).toBe(3);
  });

  it('deve dar NaN quando uma build não tem a hora', () => {
    expect(spreadAt([[row(3, { power: 300 })], []], 'power', 3)).toBeNaN();
  });
});

// Helpers

function row(hour: number, over: Partial<HourRow>): HourRow {
  return {
    hour, level: 1, where: 'z1@0', fervor: 0, dps: 1, ehp: 1, ehpRef: 1, power: 1, killsPerMin: 1, maps: 1, deaths: 0,
    maxBurst: 1, p90Burst: 1, chainDepth: 0, treeSpent: 0, notables: 0, unspent: 0, vowDps: 1, vowEhp: 1, ...over,
  };
}
