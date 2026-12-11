import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { WARN_COLOR, hazardStyle, warnStyle } from '../../src/render/warnStyle';

/**
 * Tons de piso medidos nas capturas da vitrine (aviso-*-04, art/raw/fx-vitrine): o mais escuro (p5), o do meio (p50) e o
 * claro (p90) do Salão (gelo) e do Pátio (pedra).
 */
const FLOORS = {
  salaoEscuro: 0x1f1d21, salaoMeio: 0x543946, salaoClaro: 0x8e8e8e,
  patioEscuro: 0x131826, patioMeio: 0x313133, patioClaro: 0x716b6d,
} as const;
const ENEMY = ['phys', 'fire', 'cold', 'light'] as const;

describe('warnStyle', () => {
  it('should give every enemy warning a dark outline under a bright rim in its own colour', () => {
    for (const type of ENEMY) {
      // Act
      const s = warnStyle(type, false, 0.5, false, 0);

      // Assert
      expect(luminance(s.outline.tint), type).toBeLessThan(0.02);
      expect(s.outline.alpha, type).toBeGreaterThanOrEqual(0.6);
      expect(s.rim.tint, type).toBe(WARN_COLOR[type]);
      expect(contrast(s.rim.tint, s.outline.tint), type).toBeGreaterThanOrEqual(3);
    }
  });

  it('should stand out on every floor, dark or bright, through the rim or the outline', () => {
    for (const type of ENEMY) {
      for (const [floor, tone] of Object.entries(FLOORS)) {
        // Act
        const s = warnStyle(type, false, 0.5, false, 0);

        // Assert
        expect(Math.max(contrast(s.rim.tint, tone), contrast(s.outline.tint, tone)), `${type} em ${floor}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('should use a different colour for each type of hit', () => {
    // Act
    const colours = new Set(ENEMY.map((t) => warnStyle(t, false, 0.5, false, 0).rim.tint));

    // Assert
    expect(colours.size).toBe(ENEMY.length);
  });

  it('should fill the area from the centre up to the rim as the hit comes', () => {
    // Act
    const early = warnStyle('cold', false, 0.1, false, 0);
    const late = warnStyle('cold', false, 0.95, false, 0);

    // Assert
    expect(late.fill.scale).toBeGreaterThan(early.fill.scale);
    expect(late.fill.alpha).toBeGreaterThan(early.fill.alpha);
    expect(late.fill.scale).toBeLessThanOrEqual(1);
  });

  it('should keep the heroine\'s own areas softer than the danger warnings', () => {
    // Act
    const hero = warnStyle('phys', true, 0.5, false, 0);
    const enemy = warnStyle('phys', false, 0.5, false, 0);

    // Assert
    expect(hero.rim.tint).toBe(WARN_COLOR.hero);
    expect(hero.shade.alpha).toBe(0);
    expect(hero.rim.alpha).toBeLessThan(enemy.rim.alpha);
  });

  it('should never pulse with "Reduzir tremidas e flashes" on', async () => {
    await fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1000, noNaN: true }), fc.double({ min: 0, max: 1000, noNaN: true }), (frac, t1, t2) => {
        // Act
        const a = warnStyle('fire', false, frac, true, t1);
        const b = warnStyle('fire', false, frac, true, t2);

        // Assert
        expect(a).toEqual(b);
      }),
    );
  });

  it('should pulse the rim just before the hit when effects are on', () => {
    // Act
    const alphas = [0, 0.05, 0.1, 0.15, 0.2].map((t) => warnStyle('fire', false, 0.95, false, t).rim.alpha);

    // Assert
    expect(new Set(alphas).size).toBeGreaterThan(1);
  });

  it('should always keep every layer inside valid alpha and scale', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('phys', 'fire', 'cold', 'light'), fc.boolean(), fc.double({ min: 0, max: 1, noNaN: true }), fc.boolean(), fc.double({ min: 0, max: 1e5, noNaN: true }),
        (type, hero, frac, reduce, t) => {
          // Act
          const s = warnStyle(type, hero, frac, reduce, t);

          // Assert
          for (const l of [s.shade, s.outline, s.rim, s.fill, s.runes]) {
            expect(l.alpha).toBeGreaterThanOrEqual(0);
            expect(l.alpha).toBeLessThanOrEqual(1);
            expect(l.scale).toBeGreaterThan(0);
          }
        },
      ),
    );
  });
});

describe('hazardStyle', () => {
  it('should draw a fire pool as a full area with a dark outline and a bright rim, readable on every floor', () => {
    // Act
    const s = hazardStyle('fire', false, 0);

    // Assert
    expect(s.fill.scale).toBe(1);
    expect(s.rim.tint).toBe(WARN_COLOR.fire);
    for (const tone of Object.values(FLOORS)) expect(Math.max(contrast(s.rim.tint, tone), contrast(s.outline.tint, tone))).toBeGreaterThanOrEqual(3);
  });

  it('should keep a pool steady with "Reduzir tremidas e flashes" on', async () => {
    await fc.assert(
      fc.property(fc.double({ min: 0, max: 1000, noNaN: true }), fc.double({ min: 0, max: 1000, noNaN: true }), (t1, t2) => {
        // Act + Assert
        expect(hazardStyle('fire', true, t1)).toEqual(hazardStyle('fire', true, t2));
      }),
    );
  });
});

// Helpers

/** Luminância relativa (WCAG) de uma cor 0xRRGGBB. */
function luminance(c: number): number {
  const ch = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

function contrast(a: number, b: number): number {
  const [hi, lo] = [luminance(a), luminance(b)].toSorted((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
