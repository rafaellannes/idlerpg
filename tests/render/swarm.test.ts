import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { chainEndDiameter, corpseBurstDiameter, corpseFade, quietCommonDeaths, runePoints, swarmCall, SWARM_FULL, SWARM_MEDIUM } from '../../src/render/swarm';
import type { BurstCall } from '../../src/render/burst';

const call = (tier: BurstCall['tier']): BurstCall => ({ tier, record: false, firstBig: false });

describe('escala comum < cadeia', () => {
  it('deve deixar o estouro de cadáver (gatilho cedo) sempre menor que o menor fim de cadeia, com qualquer área e elo', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.3, max: 6, noNaN: true }), fc.double({ min: 1, max: 1.64, noNaN: true }), (r, grow) => {
        // Act + Assert
        expect(corpseBurstDiameter(r, grow)).toBeLessThan(chainEndDiameter(3));
      }),
    );
  });

  it('deve crescer o fim de cadeia com os elos até o 8º e parar', () => {
    // Act
    const sizes = [3, 4, 5, 6, 7, 8, 9].map(chainEndDiameter);

    // Assert
    for (let i = 1; i < 6; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]!);
    expect(sizes[6]).toBe(sizes[5]);
  });
});

describe('swarmCall (sala de enxame)', () => {
  it('deve fazer as crias morrendo juntas virarem um estouro de verdade, mesmo quando o histórico daria fraco', () => {
    // Act + Assert
    expect(swarmCall(call('light'), SWARM_MEDIUM).tier).toBe('medium');
    expect(swarmCall(call('none'), SWARM_FULL).tier).toBe('full');
    expect(swarmCall(call('medium'), SWARM_FULL).tier).toBe('full');
  });

  it('nunca deve diminuir o estouro que o histórico já deu, nem criar um com poucas crias', () => {
    // Act + Assert
    expect(swarmCall(call('full'), SWARM_MEDIUM).tier).toBe('full');
    expect(swarmCall(call('light'), SWARM_MEDIUM - 1).tier).toBe('light');
    expect(swarmCall(call('none'), 0).tier).toBe('none');
  });
});

describe('quietCommonDeaths', () => {
  it('deve calar os estouros pequenos das mortes comuns só quando o estouro em massa aparece (médio ou completo)', () => {
    // Act + Assert
    expect([quietCommonDeaths('none'), quietCommonDeaths('light'), quietCommonDeaths('medium'), quietCommonDeaths('full')])
      .toEqual([false, false, true, true]);
  });
});

describe('runePoints', () => {
  it('deve pôr as runas espaçadas por igual no círculo do raio pedido', () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 12 }), fc.double({ min: 0.5, max: 5, noNaN: true }), fc.double({ min: 0, max: 7, noNaN: true }), (n, r, phase) => {
        // Act
        const pts = runePoints(n, r, phase);

        // Assert
        expect(pts).toHaveLength(n);
        for (const p of pts) expect(Math.hypot(p.x, p.y)).toBeCloseTo(r, 6);
        const a0 = Math.atan2(pts[0]!.y, pts[0]!.x);
        const a1 = Math.atan2(pts[1]!.y, pts[1]!.x);
        const step = ((a1 - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        expect(step).toBeCloseTo((2 * Math.PI) / n, 6);
      }),
    );
  });
});

describe('corpseFade', () => {
  it('o corpo de uma comum morta num estouro grande some antes do corpo normal, a qualquer tempo e clipe', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 5, noNaN: true }), fc.double({ min: 0, max: 2, noNaN: true }), (t, end) => {
      const fast = corpseFade(t, end, true);
      const slow = corpseFade(t, end, false);
      expect(fast).toBeGreaterThanOrEqual(slow);
      expect(fast).toBeGreaterThanOrEqual(0);
      expect(fast).toBeLessThanOrEqual(1);
    }));
    expect(corpseFade(0.6, 1, true)).toBe(1);
    expect(corpseFade(0.1, 1, true)).toBe(0);
    expect(corpseFade(2.2, 1, false)).toBe(1);
  });
});
