import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { emberAlpha, smokeSpots, spawnAsh, spawnEmber, stepAsh, stepEmber, type Bounds } from '../../src/render/atmosphere';
import { Rng } from '../../src/sim/rng';

const ROOM: Bounds = { x: 0, y: 0, w: 320, h: 192 };

describe('stepAsh', () => {
  it('deve fazer a cinza descer devagar', () => {
    // Arrange
    const rng = new Rng(1);
    const m = spawnAsh(rng, ROOM, true);
    const y0 = m.y;

    // Act
    stepAsh(m, 1, 0, ROOM, rng);

    // Assert
    expect(m.y).toBeGreaterThan(y0);
    expect(m.y - y0).toBeLessThan(15);
  });

  it('deve voltar pelo alto quando passa do chão', () => {
    // Arrange
    const rng = new Rng(2);
    const m = spawnAsh(rng, ROOM, true);
    m.y = ROOM.h + 5;

    // Act
    stepAsh(m, 0.1, 0, ROOM, rng);

    // Assert
    expect(m.y).toBeLessThan(0);
  });

  it('nunca deve deixar a cinza fugir da sala, por mais tempo que passe', async () => {
    await fc.assert(fc.property(fc.integer(), fc.integer({ min: 1, max: 600 }), (seed, steps) => {
      // Arrange
      const rng = new Rng(seed);
      const m = spawnAsh(rng, ROOM, true);

      // Act
      for (let i = 0; i < steps; i++) stepAsh(m, 0.1, i * 0.1, ROOM, rng);

      // Assert
      expect(m.x).toBeGreaterThanOrEqual(ROOM.x - 7);
      expect(m.x).toBeLessThanOrEqual(ROOM.x + ROOM.w + 7);
      expect(m.y).toBeGreaterThanOrEqual(ROOM.y - 20);
      expect(m.y).toBeLessThanOrEqual(ROOM.y + ROOM.h + 5);
    }));
  });
});

describe('stepEmber', () => {
  it('deve fazer a brasa subir a partir da fonte de fogo e apagar ao fim da vida', () => {
    // Arrange
    const rng = new Rng(3);
    const m = spawnEmber(rng, [{ x: 100, y: 120 }], ROOM);
    const y0 = m.y;
    let alive = true;

    // Act
    for (let i = 0; i < 100 && alive; i++) alive = stepEmber(m, 0.05, i * 0.05);

    // Assert
    expect(Math.abs(m.x - 100)).toBeLessThan(40);
    expect(m.y).toBeLessThan(y0);
    expect(alive).toBe(false);
  });

  it('o brilho deve acender, chegar ao máximo e apagar', () => {
    // Arrange
    const m = spawnEmber(new Rng(4), [], ROOM);

    // Act
    const curve = [0, 0.15, 0.6, 1].map((k) => emberAlpha({ ...m, age: m.life * k }));

    // Assert
    expect(curve[0]).toBe(0);
    expect(curve[1]).toBeCloseTo(1);
    expect(curve[2]).toBeGreaterThan(0);
    expect(curve[3]).toBe(0);
  });
});

describe('smokeSpots', () => {
  it('deve pôr a fumaça fora da sala, em volta dela toda (não amontoada num lado)', () => {
    // Arrange
    const view: Bounds = { x: -120, y: -60, w: 560, h: 312 };

    // Act
    const spots = smokeSpots(new Rng(5), 16, ROOM, view);

    // Assert
    const inside = spots.filter((p) => p.x > ROOM.x + 1 && p.x < ROOM.x + ROOM.w - 1 && p.y > ROOM.y + 1 && p.y < ROOM.y + ROOM.h - 1);
    const sides = new Set(spots.map((p) => (p.x < ROOM.w / 2 ? 'e' : 'd') + (p.y < ROOM.h / 2 ? 'c' : 'b')));
    expect(spots).toHaveLength(16);
    expect(inside).toEqual([]);
    expect(sides.size).toBe(4);
  });
});
