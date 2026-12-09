import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { hudBox, hudScale } from '../../src/ui/layout';

describe('hudBox', () => {
  it('deve ocupar a tela inteira num monitor 16:9', () => {
    // Act
    const b = hudBox(1920, 1080);

    // Assert
    expect(b).toEqual({ width: 1920, height: 1080 });
  });

  it('deve parar em 4:3 numa janela alta, para o HUD ficar perto da ação', () => {
    // Act
    const b = hudBox(1179, 1264);

    // Assert
    expect(b).toEqual({ width: 1179, height: 884.25 });
  });

  it('deve ficar entre 16:9 e 4:3', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 10000 }), fc.integer({ min: 1, max: 10000 }), (w, h) => {
      // Act
      const b = hudBox(w, h);

      // Assert
      expect(b.width / b.height).toBeGreaterThanOrEqual(4 / 3 - 1e-9);
      expect(b.width / b.height).toBeLessThanOrEqual(16 / 9 + 1e-9);
    }));
  });

  it('nunca deve passar do tamanho da janela', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 10000 }), fc.integer({ min: 1, max: 10000 }), (w, h) => {
      // Act
      const b = hudBox(w, h);

      // Assert
      expect(b.width).toBeLessThanOrEqual(w + 1e-9);
      expect(b.height).toBeLessThanOrEqual(h + 1e-9);
    }));
  });
});

describe('hudScale', () => {
  it('deve usar o tamanho do desenho em 1920×1080', () => {
    // Act
    const k = hudScale(1920, 1080);

    // Assert
    expect(k).toBe(1);
  });

  it('nunca deve ficar ilegível nem passar do tamanho do desenho', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 10000 }), fc.integer({ min: 1, max: 10000 }), (w, h) => {
      // Act
      const k = hudScale(w, h);

      // Assert
      expect(k).toBeGreaterThanOrEqual(0.55);
      expect(k).toBeLessThanOrEqual(1);
    }));
  });
});
