// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import { setLang } from '../../src/i18n';
import { HeroScreen } from '../../src/ui/heroScreen';
import { Modal } from '../../src/ui/kit';
import { onGameKey } from '../../src/ui/keys';
import { TAB_ORDER, openWindow } from '../../src/ui/nav';

/**
 * Esc e o × fecham só a janela de cima (achado da F10b): com uma janela do kit (Modal) aberta sobre a Tela do Herói,
 * Esc fechava as duas, porque o App e o Modal escutam o Esc no window e o do App roda primeiro.
 */
const keys = (e: KeyboardEvent) => onGameKey(e, () => true);
afterEach(() => { cleanup(); openWindow.value = null; removeEventListener('keydown', keys); });

function mount(withModal: { closed: number }) {
  setLang('pt-BR');
  openWindow.value = 'skills';
  addEventListener('keydown', keys); // como o App: registrado antes de qualquer janela abrir
  const open = signal(true);
  const Root = () => (
    <>
      <HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <p>tela</p>}</HeroScreen>
      {open.value ? <Modal title="Confirmar" onClose={() => { open.value = false; withModal.closed++; }}><p>certeza?</p></Modal> : null}
    </>
  );
  return render(<Root />);
}

describe('Esc com uma janela do kit aberta sobre a Tela do Herói', () => {
  it('fecha só a janela de cima; o segundo Esc fecha a Tela do Herói', () => {
    // Arrange
    const modal = { closed: 0 };
    mount(modal);

    // Act
    fireEvent.keyDown(window, { key: 'Escape' });
    const afterFirst = openWindow.value;
    fireEvent.keyDown(window, { key: 'Escape' });

    // Assert
    expect(modal.closed).toBe(1);
    expect(afterFirst).toBe('skills');
    expect(openWindow.value).toBeNull();
  });

  it('o × da janela do kit (toque) fecha só ela', () => {
    // Arrange
    const modal = { closed: 0 };
    mount(modal);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Fechar Confirmar' }));

    // Assert
    expect(modal.closed).toBe(1);
    expect(openWindow.value).toBe('skills');
  });
});
