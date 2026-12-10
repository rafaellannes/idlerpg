// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { setLang } from '../../src/i18n';
import { WindowBoundary } from '../../src/ui/kit';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('WindowBoundary', () => {
  it('deve mostrar "esta janela falhou" no lugar da janela quebrada, sem derrubar o resto', () => {
    // Arrange
    setLang('pt-BR');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Act
    render(<div><p>HUD vivo</p><WindowBoundary resetKey="inventory"><Broken /></WindowBoundary></div>);

    // Assert
    expect(screen.getByRole('alert').textContent).toContain('Esta janela falhou');
    expect(screen.getByText('HUD vivo')).toBeTruthy();
  });

  it('deve tentar de novo quando o jogador pede', () => {
    // Arrange
    setLang('pt-BR');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail = true;
    const Flaky = () => { if (fail) throw new Error('quebrou'); return <p>janela de volta</p>; };
    render(<WindowBoundary resetKey="inventory"><Flaky /></WindowBoundary>);

    // Act
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    // Assert
    expect(screen.getByText('janela de volta')).toBeTruthy();
  });
});

// Helpers

function Broken(): never {
  throw new Error('quebrou');
}
