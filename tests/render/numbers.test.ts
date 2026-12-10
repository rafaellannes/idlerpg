import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { HARD_MAX, INFO_MAX, MAX_NUMBERS, findMerge, glyphScale, numberAllowed, numberStyle, type NumberKind, type RecentNumber } from '../../src/render/numbers';

describe('glyphScale', () => {
  it('deve pôr cada pixel da fonte num número inteiro de pixels da tela (nítido em qualquer resolução)', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 24 }), fc.boolean(), (res, big) => {
      // Act
      const s = glyphScale(res, big);

      // Assert
      expect(Number.isInteger(Math.round(s * res * 1000) / 1000)).toBe(true);
      expect(s * res).toBeGreaterThanOrEqual(1);
    }));
  });

  it('deve deixar o crítico maior que o golpe comum', () => {
    // Act + Assert
    expect(glyphScale(5, true)).toBeGreaterThan(glyphScale(5, false));
  });

  it('não deve ficar enorme numa tela 1080p (algarismo de ~21 px, não 35)', () => {
    // Act
    const px = glyphScale(5, false) * 5 * 7;

    // Assert
    expect(px).toBeLessThanOrEqual(24);
  });
});

describe('findMerge', () => {
  const recent: RecentNumber[] = [{ x: 100, y: 50, t: 1.0, kind: 'fire' }, { x: 160, y: 50, t: 1.0, kind: 'phys' }];

  it('deve somar o golpe seguinte no mesmo alvo e do mesmo tipo dentro de 0,3 s', () => {
    // Act + Assert
    expect(findMerge(recent, 103, 52, 1.2, 'fire')).toBe(0);
  });

  it('não deve somar tipos diferentes, alvos distantes ou golpes antigos', () => {
    // Act + Assert
    expect([findMerge(recent, 103, 52, 1.2, 'cold'), findMerge(recent, 130, 50, 1.2, 'fire'), findMerge(recent, 100, 50, 1.6, 'fire')]).toEqual([-1, -1, -1]);
  });
});

describe('numberStyle', () => {
  it('deve dar cor por elemento e destaque ao crítico', () => {
    // Act
    const fire = numberStyle('fire', false, 'm');
    const crit = numberStyle('phys', true, 'm');
    const taken = numberStyle('phys', false, 'h');

    // Assert
    expect(fire.color).not.toBe(numberStyle('cold', false, 'm').color);
    expect([crit.big, crit.suffix, crit.kind]).toEqual([true, '!', 'crit']);
    expect(taken.color).toBe(numberStyle('fire', false, 'h').color);
  });
});

describe('numberAllowed', () => {
  it('deve tirar "BLQ" e "ESQ" quando já há 6 números vivos', () => {
    // Act + Assert
    expect([numberAllowed('info', false, INFO_MAX - 1), numberAllowed('info', false, INFO_MAX)]).toEqual([true, false]);
  });

  it('deve deixar o crítico passar do limite dos golpes comuns, até o teto duro', () => {
    // Act + Assert
    expect([numberAllowed('phys', false, MAX_NUMBERS), numberAllowed('crit', true, MAX_NUMBERS), numberAllowed('crit', true, HARD_MAX)])
      .toEqual([false, true, false]);
  });

  it('deve mostrar sempre o dano recebido e a cura', () => {
    // Act + Assert
    expect([numberAllowed('taken', false, 99), numberAllowed('heal', false, 99)]).toEqual([true, true]);
  });

  it('nunca deve deixar um golpe ou texto passar do teto duro, qualquer que seja o tipo', async () => {
    const kinds: NumberKind[] = ['phys', 'fire', 'cold', 'light', 'crit', 'info'];
    await fc.assert(fc.property(fc.constantFrom(...kinds), fc.boolean(), fc.integer({ min: HARD_MAX }), (kind, big, live) => {
      // Act + Assert
      expect(numberAllowed(kind, big, live)).toBe(false);
    }));
  });
});
