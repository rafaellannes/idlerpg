import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { fitViewport, PAN_KEEP, panFocus, panOffset, roomRect } from '../../src/render/viewport';

describe('fitViewport', () => {
  it('deve usar escala 5 e centralizar a sala numa tela 1920×1080', () => {
    // Act
    const v = fitViewport(1920, 1080, 320, 192);

    // Assert
    expect(v.scale).toBe(5);
    expect([v.logicalW, v.logicalH]).toEqual([384, 216]);
    expect([v.offsetX, v.offsetY]).toEqual([32, 12]);
  });

  it('deve cobrir a janela alta inteira em vez de deixar faixas pretas', () => {
    // Act
    const v = fitViewport(1179, 1264, 320, 192);

    // Assert
    expect(v.scale).toBe(3);
    expect(v.logicalW * v.scale).toBe(1179);
    expect(v.logicalH * v.scale).toBe(1264);
  });

  it('deve sempre mostrar a sala inteira, em escala inteira, dentro do canvas', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 8000 }), fc.integer({ min: 1, max: 8000 }), (w, h) => {
      // Act
      const v = fitViewport(w, h, 320, 192);

      // Assert
      expect(Number.isInteger(v.scale)).toBe(true);
      expect(v.scale).toBeGreaterThanOrEqual(1);
      if (w >= 320 && h >= 192) {
        expect(v.offsetX + 320).toBeLessThanOrEqual(Math.ceil(v.logicalW));
        expect(v.offsetY + 192).toBeLessThanOrEqual(Math.ceil(v.logicalH));
      }
    }));
  });
});

describe('roomRect', () => {
  it('deve dar a sala em pixels da janela, centrada', () => {
    // Arrange
    const v = fitViewport(1179, 1264, 320, 192);

    // Act
    const r = roomRect(v, 320, 192);

    // Assert
    expect(r).toEqual({ x: 111, y: 345, w: 960, h: 576 });
  });

  it('deve ficar sempre dentro da janela', async () => {
    await fc.assert(fc.property(fc.integer({ min: 320, max: 8000 }), fc.integer({ min: 192, max: 8000 }), (w, h) => {
      // Arrange
      const v = fitViewport(w, h, 320, 192);

      // Act
      const r = roomRect(v, 320, 192);

      // Assert
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(w + v.scale);
      expect(r.y + r.h).toBeLessThanOrEqual(h + v.scale);
    }));
  });
});

describe('fitViewport com arte HD', () => {
  it('deve preferir a escala de pixel inteiro em 1080p', () => {
    // Act
    const v = fitViewport(1920, 1080, 320, 192, 4);

    // Assert
    expect(v.scale).toBe(4);
  });

  it('deve manter a escala maior quando a nítida encolheria demais a sala', () => {
    // Act
    const qhd = fitViewport(2560, 1440, 320, 192, 4);
    const alta = fitViewport(1179, 1264, 320, 192, 4);

    // Assert
    expect(qhd.scale).toBe(7);
    expect(alta.scale).toBe(3);
  });

  it('nunca deve passar da escala que cabe nem ficar abaixo de 80% dela', async () => {
    await fc.assert(fc.property(fc.integer({ min: 320, max: 8000 }), fc.integer({ min: 192, max: 8000 }), fc.constantFrom(1, 2, 4), (w, h, step) => {
      // Arrange
      const fit = fitViewport(w, h, 320, 192).scale;

      // Act
      const v = fitViewport(w, h, 320, 192, step);

      // Assert
      expect(v.scale).toBeLessThanOrEqual(fit);
      expect(v.scale).toBeGreaterThanOrEqual(fit * 0.8);
    }));
  });
});

describe('fitViewport em modo câmera (celular em pé)', () => {
  it('deve escalar pela altura e deixar a sala mais larga que a tela, para a câmera seguir a heroína', () => {
    // Act
    const v = fitViewport(390, 422, 320, 192, 1, 'pan');

    // Assert
    expect(v.scale).toBe(2);
    expect(v.logicalW).toBeLessThan(320);
    expect(v.offsetY).toBe(10);
  });

  it('não deve ampliar tanto que mostre menos de 55% da largura da sala', async () => {
    await fc.assert(fc.property(fc.integer({ min: 200, max: 1200 }), fc.integer({ min: 200, max: 3000 }), (w, h) => {
      // Act
      const v = fitViewport(w, h, 320, 192, 1, 'pan');

      // Assert
      expect(v.scale === 1 || v.logicalW >= 320 * 0.55 - 1e-9).toBe(true);
    }));
  });
});

describe('panOffset', () => {
  it('deve encostar na borda esquerda quando a heroína está no começo da sala', () => {
    // Act + Assert
    expect(panOffset(10, 195, 320)).toBe(0);
  });

  it('deve encostar na borda direita quando a heroína está no fim da sala', () => {
    // Act + Assert
    expect(panOffset(310, 195, 320)).toBe(195 - 320);
  });

  it('deve sempre cobrir a tela com a sala (nunca mostrar fora dela)', async () => {
    await fc.assert(fc.property(fc.double({ min: -50, max: 400, noNaN: true }), fc.integer({ min: 100, max: 319 }), (heroX, view) => {
      // Act
      const off = panOffset(heroX, view, 320);

      // Assert
      expect(off).toBeLessThanOrEqual(0);
      expect(off + 320).toBeGreaterThanOrEqual(view);
    }));
  });

  it('deve centralizar quando a sala cabe inteira', () => {
    // Act + Assert
    expect(panOffset(50, 384, 320)).toBe(32);
  });
});

describe('panFocus (sala do chefe no celular em pé)', () => {
  it('deve olhar para a heroína quando não há chefe', () => {
    // Act + Assert
    expect(panFocus(70, null, 180)).toBe(70);
  });

  it('deve olhar para o meio da heroína e do chefe quando os dois cabem', () => {
    // Act + Assert
    expect(panFocus(120, 200, 180)).toBe(160);
  });

  it('deve guardar a heroína longe da borda quando o chefe está longe demais', () => {
    // Act + Assert
    expect(panFocus(40, 300, 180)).toBe(40 + 90 - PAN_KEEP);
  });

  const room = 320;
  const pos = fc.double({ min: 0, max: room, noNaN: true });
  const view = fc.integer({ min: 120, max: room - 1 });

  it('deve manter a heroína na tela, a PAN_KEEP da borda ou na borda da sala', async () => {
    await fc.assert(fc.property(pos, pos, view, (hero, boss, w) => {
      // Act
      const sx = hero + panOffset(panFocus(hero, boss, w), w, room);

      // Assert (1 px do arredondamento do deslocamento)
      expect(sx).toBeGreaterThanOrEqual(Math.min(PAN_KEEP, hero) - 1);
      expect(sx).toBeLessThanOrEqual(w - Math.min(PAN_KEEP, room - hero) + 1);
    }));
  });

  it('deve mostrar o chefe também sempre que os dois cabem com folga', async () => {
    await fc.assert(fc.property(pos, pos, view, (hero, boss, w) => {
      fc.pre(Math.abs(hero - boss) <= w - 2 * PAN_KEEP);

      // Act
      const sx = boss + panOffset(panFocus(hero, boss, w), w, room);

      // Assert
      expect(sx).toBeGreaterThanOrEqual(0);
      expect(sx).toBeLessThanOrEqual(w);
    }));
  });

  it('não deve mudar nada quando a sala cabe inteira', async () => {
    await fc.assert(fc.property(pos, pos, (hero, boss) => {
      // Act + Assert
      expect(panOffset(panFocus(hero, boss, 384), 384, room)).toBe(panOffset(hero, 384, room));
    }));
  });
});
