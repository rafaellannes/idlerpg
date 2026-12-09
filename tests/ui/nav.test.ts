import { beforeEach, describe, expect, it } from 'vitest';
import { KEY_OF, SHORTCUTS, TAB_ORDER, closeWindow, openWindow, selectTab, toggleWindow } from '../../src/ui/nav';

describe('toggleWindow', () => {
  beforeEach(() => { openWindow.value = null; });

  it('deve abrir a janela pedida', () => {
    // Act
    toggleWindow('inventory');

    // Assert
    expect(openWindow.value).toBe('inventory');
  });

  it('deve fechar a janela quando a mesma tecla é usada de novo', () => {
    // Arrange
    toggleWindow('inventory');

    // Act
    toggleWindow('inventory');

    // Assert
    expect(openWindow.value).toBeNull();
  });

  it('deve trocar de janela sem fechar quando outra é pedida', () => {
    // Arrange
    toggleWindow('inventory');

    // Act
    toggleWindow('maps');

    // Assert
    expect(openWindow.value).toBe('maps');
  });
});

describe('selectTab e closeWindow', () => {
  beforeEach(() => { openWindow.value = null; });

  it('deve abrir a Bancada mesmo que ela já esteja aberta (levar item à Bancada)', () => {
    // Arrange
    selectTab('bench');

    // Act
    selectTab('bench');

    // Assert
    expect(openWindow.value).toBe('bench');
  });

  it('deve fechar qualquer janela', () => {
    // Arrange
    selectTab('skills');

    // Act
    closeWindow();

    // Assert
    expect(openWindow.value).toBeNull();
  });
});

describe('KEY_OF', () => {
  it('deve ter uma tecla para cada janela, a mesma dos atalhos', () => {
    // Act
    const keys = TAB_ORDER.map((id) => KEY_OF[id]);

    // Assert
    for (const [i, id] of TAB_ORDER.entries()) expect(SHORTCUTS[keys[i]?.toLowerCase() ?? '']).toBe(id);
  });
});
