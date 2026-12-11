import { describe, expect, it } from 'vitest';
import { isMarkKey, keyAction, markKeyLabel, shortcutLabel } from '../../src/ui/hotkeys';

const key = (k: string, mods: Partial<{ shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean; tag: string }> = {}) => ({
  key: k, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, tag: 'BODY', ...mods,
});

describe('keyAction: atalhos de teclado (WCAG 2.1.4, achado A3)', () => {
  it('com os atalhos de uma tecla ligados, "i" abre o Equipamento', () => {
    // Act
    const a = keyAction(key('i'), true);

    // Assert
    expect(a).toEqual({ open: 'inventory' });
  });

  it('com os atalhos de uma tecla desligados, "i" sozinho não faz nada', () => {
    // Act
    const a = keyAction(key('i'), false);

    // Assert
    expect(a).toBeNull();
  });

  it('com os atalhos de uma tecla desligados, Shift+I abre o Equipamento', () => {
    // Act
    const a = keyAction(key('I', { shiftKey: true }), false);

    // Assert
    expect(a).toEqual({ open: 'inventory' });
  });

  it('Esc fecha mesmo com os atalhos desligados', () => {
    // Act
    const a = keyAction(key('Escape'), false);

    // Assert
    expect(a).toEqual({ close: true });
  });

  it.each(['INPUT', 'TEXTAREA', 'SELECT'])('não rouba a tecla de quem digita num campo (%s)', (tag) => {
    // Act
    const a = keyAction(key('i', { tag }), true);

    // Assert
    expect(a).toBeNull();
  });

  it('Ctrl, Alt e Cmd ficam com o navegador', () => {
    // Act
    const list = [key('i', { ctrlKey: true }), key('i', { altKey: true }), key('i', { metaKey: true })].map((e) => keyAction(e, true));

    // Assert
    expect(list).toEqual([null, null, null]);
  });
});

describe('shortcutLabel', () => {
  it('mostra a tecla que vale agora', () => {
    // Act
    const on = shortcutLabel('inventory', true);
    const off = shortcutLabel('inventory', false);

    // Assert
    expect(on).toBe('I');
    expect(off).toBe('Shift+I');
  });
});

describe('isMarkKey: a tecla X do modo Marcar da bolsa', () => {
  it('segue as regras dos atalhos: X sozinho com uma tecla, Shift+X sem; nunca num campo de texto nem com Ctrl', () => {
    // Act + Assert
    expect(isMarkKey(key('x'), true)).toBe(true);
    expect(isMarkKey(key('x'), false)).toBe(false);
    expect(isMarkKey(key('X', { shiftKey: true }), false)).toBe(true);
    expect(isMarkKey(key('x', { tag: 'INPUT' }), true)).toBe(false);
    expect(isMarkKey(key('x', { ctrlKey: true }), true)).toBe(false);
    expect(isMarkKey(key('m'), true)).toBe(false);
    expect([markKeyLabel(true), markKeyLabel(false)]).toEqual(['X', 'Shift+X']);
  });
});
