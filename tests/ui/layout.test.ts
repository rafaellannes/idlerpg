import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { HUD_LOW_H, HUD_MIN_H, HUD_MIN_SCALE, HUD_MIN_W, HUD_WIDE_W, crispScale, hudBox, hudFit, hudLayout, hudScale, hudWide, isPortrait, portraitScale } from '../../src/ui/layout';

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

/** Densidades de tela comuns: monitor, Windows em 125%, 150% e 175%, Mac e celulares Android e iPhone. */
const DPRS = [1, 1.25, 1.5, 1.75, 2, 2.625, 2.75, 3, 3.5];
const inteiro = (v: number) => Math.abs(v - Math.round(v)) < 1e-6;

describe('crispScale (pixel art do HUD em escala inteira na tela)', () => {
  it('deve escolher a maior escala que dá pixel inteiro na tela e cabe', async () => {
    await fc.assert(fc.property(fc.double({ min: 0.3, max: 4, noNaN: true }), fc.constantFrom(...DPRS), (fit, dpr) => {
      // Act
      const k = crispScale(fit, dpr);

      // Assert: nunca passa do que cabe
      expect(k).toBeLessThanOrEqual(fit + 1e-9);
      if (k !== fit || inteiro(k * dpr)) {
        // escala de pixel inteiro: cada pixel da arte vira um número inteiro de pixels da tela, e a próxima não cabe
        expect(inteiro(k * dpr)).toBe(true);
        expect(k).toBeGreaterThanOrEqual(HUD_MIN_SCALE - 1e-9);
        expect((Math.round(k * dpr) + 1) / dpr).toBeGreaterThan(fit);
      } else {
        // sem escala inteira que caiba e dê para usar, fica a que cabe
        expect(Math.floor(fit * dpr + 1e-6) / dpr).toBeLessThan(HUD_MIN_SCALE);
      }
    }));
  });

  it('deve dar 1, 0,8 e 2/3 no monitor, no Windows em 125% e em 150%', () => {
    // Act + Assert
    expect([crispScale(1, 1), crispScale(1, 1.25), crispScale(1, 1.5), crispScale(1, 2)]).toEqual([1, 0.8, 2 / 3, 1]);
  });
});

describe('hudScale', () => {
  it('deve usar o tamanho do desenho em 1920×1080', () => {
    // Act
    const k = hudScale(1920, 1080);

    // Assert
    expect(k).toBe(1);
  });

  it('deve ficar em 1× de 1280×720 até abaixo de 4K, e 2× em 4K (pedido da coordenação: nada de 0,75 em 1440×900)', () => {
    // Act
    const ks = [[1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440], [3840, 2160]].map(([w, h]) => hudScale(w!, h!));

    // Assert
    expect(ks).toEqual([1, 1, 1, 1, 1, 1, 2]);
  });

  it('deve dar escala inteira em qualquer janela de 1280×720 para cima, no monitor comum', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1280, max: 8000 }), fc.integer({ min: 720, max: 5000 }), (w, h) => {
      // Act
      const k = hudScale(w, h);

      // Assert
      expect(Number.isInteger(k)).toBe(true);
      expect(k).toBeGreaterThanOrEqual(1);
    }));
  });

  it('deve dar pixel inteiro na tela de 1280×720 para cima em qualquer densidade comum', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1280, max: 8000 }), fc.integer({ min: 720, max: 5000 }), fc.constantFrom(...DPRS), (w, h, dpr) => {
      // Act
      const k = hudScale(w, h, dpr);

      // Assert
      expect(inteiro(k * dpr)).toBe(true);
    }));
  });

  it('nunca deve ficar ilegível nem passar do que cabe', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 10000 }), fc.integer({ min: 1, max: 10000 }), fc.constantFrom(...DPRS), (w, h, dpr) => {
      // Act
      const k = hudScale(w, h, dpr);

      // Assert
      expect(k).toBeGreaterThanOrEqual(HUD_MIN_SCALE - 1e-9);
      expect(k).toBeLessThanOrEqual(Math.max(HUD_MIN_SCALE, hudFit(w, h)) + 1e-9);
    }));
  });
});

describe('hudWide (crônica e menu ao lado dos globos ou acima deles)', () => {
  it('deve pôr a crônica e o menu acima dos globos quando não cabem ao lado da barra', () => {
    // Act + Assert: em 1× a barra com os globos tem 1012 px; a crônica e o menu de cada lado pedem 1832 px
    expect([hudWide(1920, 1), hudWide(1440, 1), hudWide(1831, 1), hudWide(HUD_WIDE_W, 1), hudWide(3840, 2)]).toEqual([true, false, false, true, true]);
  });
});

describe('hudLayout (arranjo baixo em 1× no notebook; decisão da coordenação, 2026-12-11)', () => {
  it('deve ficar em 1× no notebook 1366×768 a 100% (janela útil ~1366×641), com a caixa larga o bastante e o arranjo baixo', () => {
    // Act
    const l = hudLayout(1366, 641, 1);

    // Assert: a caixa 16:9 teria 1140 px e não cabe o HUD em 1×; ela alarga até 1280
    expect(l).toMatchObject({ portrait: false, k: 1, wide: false, low: true });
    expect(l.box.width).toBeGreaterThanOrEqual(HUD_MIN_W);
    expect(l.box.height).toBe(641);
  });

  it('deve usar o arranjo baixo só na caixa estreita com menos de HUD_LOW_H px de desenho na altura', () => {
    // Act
    const sizes = [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [1366, 641], [1536, 739], [3840, 2160]];
    const lows = sizes.map(([w, h]) => hudLayout(w!, h!, w === 1536 ? 1.25 : 1).low);

    // Assert: 1536×739 com densidade 1,25 é o 1920×1080 a 125% (k = 0,8, 924 px de desenho na altura)
    expect(lows).toEqual([true, false, false, false, true, false, false]);
  });

  it('deve dar 1× e caixa com o desenho mínimo em qualquer janela deitada de 1280×HUD_MIN_H para cima, no monitor comum', async () => {
    await fc.assert(fc.property(fc.integer({ min: HUD_MIN_W, max: 8000 }), fc.integer({ min: HUD_MIN_H, max: 5000 }), (w, h) => {
      // Act
      const l = hudLayout(w, h, 1);

      // Assert
      expect(Number.isInteger(l.k)).toBe(true);
      expect(l.k).toBeGreaterThanOrEqual(1);
      expect(l.box.width / l.k).toBeGreaterThanOrEqual(HUD_MIN_W - 1e-9);
      expect(l.box.height / l.k).toBeGreaterThanOrEqual(HUD_MIN_H - 1e-9);
      expect(l.box.width).toBeLessThanOrEqual(w);
      expect(l.box.height).toBeLessThanOrEqual(h);
      expect(l.low).toBe(!l.wide && l.box.height / l.k < HUD_LOW_H);
    }));
  });
});

describe('isPortrait', () => {
  it('deve tratar o celular em pé como retrato e o monitor e a janela alta do desktop como paisagem', () => {
    // Act + Assert
    expect([isPortrait(390, 844), isPortrait(1920, 1080), isPortrait(1179, 1264), isPortrait(844, 390)]).toEqual([true, false, false, false]);
  });
});

describe('portraitScale', () => {
  it('deve deixar o HUD do celular legível (nem minúsculo nem maior que o desktop)', async () => {
    await fc.assert(fc.property(fc.integer({ min: 240, max: 900 }), fc.constantFrom(...DPRS), (w, dpr) => {
      // Act
      const k = portraitScale(w, dpr);

      // Assert
      expect(k).toBeGreaterThanOrEqual(HUD_MIN_SCALE - 1e-9);
      expect(k).toBeLessThanOrEqual(1);
    }));
  });

  it('deve dar pixel inteiro no celular com densidade 2 e no tablet em pé', () => {
    // Act + Assert
    expect([portraitScale(360, 2), portraitScale(375, 2), portraitScale(768, 1), portraitScale(768, 2), portraitScale(820, 2)]).toEqual([0.5, 0.5, 1, 1, 1]);
  });
});
