import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { bursts } from '../../scripts/auditoria/bursts';

const RATE = 10;

/** Mortes em rajadas: cada rajada começa num tick e espalha as mortes por até 1,2 s depois dele. */
const killTicks = fc
  .array(fc.record({ at: fc.nat({ max: 600 }), spread: fc.array(fc.nat({ max: 12 }), { minLength: 1, size: 'medium' }) }))
  .map((rs) => rs.flatMap((r) => r.spread.map((o) => r.at + o)).toSorted((a, b) => a - b));

describe('bursts', () => {
  it('should count ten kills in the same tick as one 10+ window', () => {
    // Arrange
    const ticks = Array<number>(10).fill(100);

    // Act
    const r = bursts(ticks, RATE);

    // Assert
    expect(r).toEqual({ maxBurst: 10, bursts5: 1, bursts10: 1 });
  });

  it('should count twelve kills spread over half a second as one 10+ window', () => {
    // Arrange
    const ticks = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5];

    // Act
    const r = bursts(ticks, RATE);

    // Assert
    expect(r.bursts10).toBe(1);
    expect(r.bursts5).toBe(1);
  });

  it('should not count kills more than one second apart as the same window', () => {
    // Arrange: 6 mortes, depois outras 6 dois segundos depois
    const ticks = [...Array<number>(6).fill(0), ...Array<number>(6).fill(20)];

    // Act
    const r = bursts(ticks, RATE);

    // Assert
    expect(r).toEqual({ maxBurst: 6, bursts5: 2, bursts10: 0 });
  });

  it('should count two separate 10+ moments in the same map', () => {
    // Arrange
    const ticks = [...Array<number>(10).fill(0), ...Array<number>(10).fill(50)];

    // Act
    const r = bursts(ticks, RATE);

    // Assert
    expect(r.bursts10).toBe(2);
  });

  it('should always count a 10+ window when the biggest second had 10+ kills', async () => {
    await fc.assert(
      fc.property(killTicks, (ticks) => {
        // Arrange (as mortes vêm do gerador)

        // Act
        const r = bursts(ticks, RATE);

        // Assert
        expect(r.bursts10 >= 1).toBe(r.maxBurst >= 10);
        expect(r.bursts5 >= 1).toBe(r.maxBurst >= 5);
        expect(r.bursts10).toBeLessThanOrEqual(r.bursts5);
      }),
    );
  });

  it('should never count more windows than whole seconds the kills span', async () => {
    await fc.assert(
      fc.property(killTicks.filter((t) => t.length > 0), (ticks) => {
        // Arrange
        const seconds = Math.floor((ticks.at(-1)! - ticks[0]!) / RATE) + 1;

        // Act
        const r = bursts(ticks, RATE);

        // Assert
        expect(r.bursts5).toBeLessThanOrEqual(seconds);
      }),
    );
  });
});
