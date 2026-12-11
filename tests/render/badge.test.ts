import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { BADGE_BORDER, badgeLayout } from '../../src/render/badge';

describe('badgeLayout (selo do estouro em massa)', () => {
  it('em qualquer tela, tudo cabe dentro da moldura, em pixel inteiro, e o número fica colado ao ícone', () => {
    fc.assert(fc.property(fc.double({ min: 1, max: 6, noNaN: true }), fc.integer({ min: 2, max: 5 }), fc.boolean(), (res, chars, icon) => {
      const l = badgeLayout(res, chars, icon);
      for (const v of [l.px, l.inset, l.icon, l.gap, l.w, l.h, l.iconX, l.iconY, l.textX, l.textY]) expect(Number.isInteger(v)).toBe(true);
      // A moldura de 9 fatias precisa de espaço para as duas bordas.
      expect(l.h).toBeGreaterThanOrEqual(2 * BADGE_BORDER * l.frame);
      expect(l.w).toBeGreaterThanOrEqual(2 * BADGE_BORDER * l.frame);
      expect(l.textX + chars * 6 * l.px).toBeLessThanOrEqual(l.w - l.inset);
      expect(l.iconY + l.icon).toBeLessThanOrEqual(l.h - l.inset);
      if (icon) expect(l.textX - (l.iconX + l.icon)).toBeLessThanOrEqual(3);
    }));
  });

  it('na tela pequena a moldura vem pela metade (a de 10 px comia o selo)', () => {
    expect(badgeLayout(1.1, 4, true).frame).toBe(0.5);
    expect(badgeLayout(4.5, 4, true).frame).toBe(1);
  });
});
