import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang, t } from '../../src/i18n';
import { touchKey } from '../../src/ui/touch';

afterEach(() => vi.unstubAllGlobals());

describe('touchKey', () => {
  it('deve usar o texto de toque no celular (não existe clique direito)', () => {
    // Arrange
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' }));

    // Act + Assert
    expect(touchKey('onb.equip', true)).toBe('onb.equip.touch');
  });

  it('deve manter o texto normal com mouse ou quando não há variante de toque', () => {
    // Arrange
    vi.stubGlobal('matchMedia', () => ({ matches: false }));

    // Act + Assert
    expect([touchKey('onb.equip', true), touchKey('onb.attrs', false)]).toEqual(['onb.equip', 'onb.attrs']);
  });
});

describe('dica inicial', () => {
  it('não deve dizer em que canto fica o balão do guia (muda com a tela: acima do menu em pé, acima da rota no notebook baixo e no celular deitado)', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const text = t('tip.start');

    // Assert
    expect(text).toContain('balão');
    expect(text).not.toMatch(/baixo|cima|canto/);
  });
});
