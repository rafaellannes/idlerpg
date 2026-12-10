// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { setLang } from '../../src/i18n';
import { HeroScreen } from '../../src/ui/heroScreen';
import { TAB_ORDER, openWindow, type TabId } from '../../src/ui/nav';

afterEach(() => { cleanup(); openWindow.value = null; });

const TABS: TabId[] = ['inventory', 'character', 'skills', 'settings'];

function mount(tabs: readonly TabId[] = TABS) {
  setLang('pt-BR');
  return render(
    <div>
      <button type="button" id="abridor">abrir</button>
      <HeroScreen tabs={tabs} dots={{ character: 'dot' }}>{(id) => <p>conteúdo de {id}</p>}</HeroScreen>
    </div>,
  );
}

describe('Tela do Herói (menu de tela cheia no lugar das janelas soltas)', () => {
  it('fechada, não desenha nada', () => {
    // Act
    mount();

    // Assert
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('aberta, mostra o título da tela, o conteúdo e o trilho com uma aba por tela liberada', () => {
    // Arrange
    openWindow.value = 'character';

    // Act
    mount();

    // Assert
    expect(screen.getByRole('dialog', { name: 'Personagem' })).toBeTruthy();
    expect(screen.getByText('conteúdo de character')).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('aria-label'))).toEqual(['Equipamento', 'Personagem', 'Skills', 'Opções']);
    expect(screen.getByRole('tab', { name: 'Personagem' }).getAttribute('aria-selected')).toBe('true');
  });

  it('clicar outra aba do trilho troca a tela sem fechar', () => {
    // Arrange
    openWindow.value = 'character';
    mount();

    // Act
    fireEvent.click(screen.getByRole('tab', { name: 'Skills' }));

    // Assert
    expect(openWindow.value).toBe('skills');
    expect(screen.getByRole('dialog', { name: 'Skills' })).toBeTruthy();
  });

  it('o Fechar fecha a tela', () => {
    // Arrange
    openWindow.value = 'skills';
    mount();

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    // Assert
    expect(openWindow.value).toBeNull();
  });

  it('setas do teclado andam pelo trilho (e dão a volta)', () => {
    // Arrange
    openWindow.value = 'settings';
    mount();

    // Act
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Opções' }), { key: 'ArrowDown' });

    // Assert
    expect(openWindow.value).toBe('inventory');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Equipamento');
  });

  it('ao abrir, o foco entra na tela (aba ativa); ao fechar, volta para quem abriu', async () => {
    // Arrange
    mount();
    const opener = document.getElementById('abridor')!;
    opener.focus();

    // Act
    openWindow.value = 'character';
    await new Promise((r) => setTimeout(r, 0));
    const inside = document.activeElement?.getAttribute('aria-label');
    openWindow.value = null;
    await new Promise((r) => setTimeout(r, 0));

    // Assert
    expect(inside).toBe('Personagem');
    expect(document.activeElement).toBe(opener);
  });

  it('o ponto de atenção da tela aparece no trilho', () => {
    // Arrange
    openWindow.value = 'inventory';

    // Act
    mount();

    // Assert
    expect(screen.getByRole('tab', { name: 'Personagem' }).querySelector('.ponto')).toBeTruthy();
  });

  it('cobre todas as telas do jogo (nenhuma aba sem nome)', () => {
    // Arrange
    openWindow.value = 'inventory';

    // Act
    mount(TAB_ORDER);

    // Assert
    expect(screen.getAllByRole('tab').every((t) => (t.getAttribute('aria-label') ?? '').length > 0 && !t.getAttribute('aria-label')!.startsWith('tab.'))).toBe(true);
  });
});
