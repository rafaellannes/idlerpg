import { afterEach, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import { setLang } from '../../src/i18n';
import { HeroScreen } from '../../src/ui/heroScreen';
import { Modal } from '../../src/ui/kit';
import { TAB_ORDER, openWindow } from '../../src/ui/nav';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Toque de dedo num ponto do elemento (vitest.config.ts). */
    tapAt: (selector: string, x: number, y: number) => Promise<void>;
  }
}

/** Janela do kit (Modal) sobre a Tela do Herói, no celular com toque: o × e o toque fora fecham só a janela de cima. */
const open = signal(true);
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  open.value = true;
  document.documentElement.classList.remove('retrato');
});

describe('Janela do kit sobre a Tela do Herói, com toque de verdade', () => {
  it.each([
    { como: 'o ×', alvo: '.modal-fechar' },
    { como: 'o toque fora da janela', alvo: '.modal-backdrop' },
  ])('$como fecha só a janela do kit; a Tela do Herói continua aberta', async ({ alvo }) => {
    // Arrange
    await mount();
    const x = document.querySelector<HTMLElement>('.modal-fechar')!.getBoundingClientRect();

    // Act
    if (alvo === '.modal-backdrop') await commands.tapAt(alvo, 8, 8); else await commands.tap(alvo);
    for (let i = 0; i < 30 && document.querySelector('.modal'); i++) await new Promise((r) => requestAnimationFrame(r));

    // Assert
    expect(x.width).toBeGreaterThanOrEqual(44);
    expect(x.height).toBeGreaterThanOrEqual(44);
    expect(document.querySelector('.modal')).toBeNull();
    expect(document.querySelector('.tela-heroi')).not.toBeNull();
    expect(openWindow.value).toBe('skills');
  });
});

async function mount(): Promise<void> {
  await page.viewport(360, 780);
  document.documentElement.classList.add('retrato');
  setLang('pt-BR');
  openWindow.value = 'skills';
  const Root = () => (
    <div class="jogo">
      <HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <p>tela</p>}</HeroScreen>
      {open.value ? <Modal title="Confirmar" onClose={() => { open.value = false; }}><p>certeza?</p></Modal> : null}
    </div>
  );
  render(<Root />, host());
  for (let i = 0; i < 100 && !document.querySelector('.modal'); i++) await new Promise((r) => requestAnimationFrame(r));
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
}

function host(): HTMLElement {
  let el = document.getElementById('raiz-teste');
  if (!el) {
    el = document.createElement('div');
    el.id = 'raiz-teste';
    document.body.append(el);
  }
  return el;
}
