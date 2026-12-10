import { describe, expect, it } from 'vitest';
import { initialPrefs } from '../../src/ui/prefs';

describe('initialPrefs (achado A4: o jogo seguia tremendo com "reduzir movimento" no sistema)', () => {
  it('no primeiro uso, "Reduzir tremidas e flashes" começa ligado quando o sistema pede menos movimento', () => {
    // Act
    const p = initialPrefs(null, true);

    // Assert
    expect(p.reduceFx).toBe(true);
  });

  it('no primeiro uso, sem pedido do sistema, começa desligado', () => {
    // Act
    const p = initialPrefs(null, false);

    // Assert
    expect(p.reduceFx).toBe(false);
  });

  it('a escolha guardada do jogador vale mais que o sistema', () => {
    // Act
    const p = initialPrefs(JSON.stringify({ reduceFx: false }), true);

    // Assert
    expect(p.reduceFx).toBe(false);
  });

  it('atalhos de uma tecla começam ligados e a escolha guardada é mantida', () => {
    // Act
    const first = initialPrefs(null, false);
    const saved = initialPrefs(JSON.stringify({ singleKey: false }), false);

    // Assert
    expect(first.singleKey).toBe(true);
    expect(saved.singleKey).toBe(false);
  });

  it('um valor guardado estragado volta ao padrão', () => {
    // Act
    const p = initialPrefs('{não é json', true);

    // Assert
    expect(p.reduceFx).toBe(true);
    expect(p.singleKey).toBe(true);
  });
});
