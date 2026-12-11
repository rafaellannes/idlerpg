import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { approach, edgeAlpha, mixColor } from '../../src/render/ambient';
import { DATA } from '../../src/sim/data';
import { heatLevel } from '../../src/sim/map';

describe('mixColor', () => {
  it('deve dar as pontas em 0 e 1 e o meio no meio', () => {
    // Arrange
    const cold = 0x204060;
    const ember = 0x608020;

    // Act
    const mixed = [mixColor(cold, ember, 0), mixColor(cold, ember, 1), mixColor(cold, ember, 0.5)];

    // Assert
    expect(mixed).toEqual([cold, ember, 0x406040]);
  });
});

describe('heatLevel (graus de Fervor para o calor da sala)', () => {
  it('deve ser 0 sem Fervor, subir um degrau por nível e parar no teto', () => {
    // Arrange
    const cfg = { perLevel: 0.1, max: 0.45 };

    // Act
    const heats = [0, 1, 3, 20].map((level) => heatLevel(level, cfg));

    // Assert
    expect(heats).toEqual([0, 0.1, expect.closeTo(0.3), 0.45]);
  });

  it('deve usar todo o curso dos dados: o Fervor máximo ainda não bate num teto antes da hora', () => {
    // Arrange
    const { max } = DATA.zones.fervor;

    // Act
    const below = heatLevel(max - 1, DATA.rooms.fervorHeat);
    const top = heatLevel(max, DATA.rooms.fervorHeat);

    // Assert
    expect(top).toBeGreaterThan(below);
  });
});

describe('edgeAlpha (brasa das bordas)', () => {
  it('deve ser cheia na parede, nula no centro e sumir para fora da sala', () => {
    // Arrange
    const at = (x: number, y: number) => edgeAlpha(x, y, 320, 192, 32, 64);

    // Act
    const [wall, center, out, far] = [at(0, 96), at(160, 96), at(-16, 96), at(-40, 96)];

    // Assert
    expect(wall).toBe(1);
    expect(center).toBe(0);
    expect(out).toBeCloseTo(0.5);
    expect(far).toBe(0);
  });
});

describe('approach', () => {
  it('deve chegar perto do alvo no tempo pedido, sem passar dele, e acabar exatamente nele', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0.001, max: 0.1, noNaN: true }), (from, to, dt) => {
      // Arrange
      let v = from;

      // Act
      for (let t = 0; t < 1.5; t += dt) {
        const next = approach(v, to, dt, 1.5);
        expect(Math.abs(to - next)).toBeLessThanOrEqual(Math.abs(to - v));
        v = next;
      }
      const near = Math.abs(to - v);
      for (let t = 0; t < 3; t += dt) v = approach(v, to, dt, 1.5);

      // Assert
      expect(near).toBeLessThan(0.06);
      expect(v).toBe(to);
    }));
  });
});
