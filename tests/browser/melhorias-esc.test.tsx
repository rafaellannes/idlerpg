import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { UpgradeButton } from '../../src/ui/frame';
import { onGameKey } from '../../src/ui/keys';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

/**
 * Lista do "Equipar melhorias" (achado da partida de 35 min da F10; WCAG 1.4.13): ela abre com o mouse em cima ou com o
 * foco no botão e precisa fechar com Esc sem mexer o mouse nem o foco. O Esc fecha, o foco fica (ou volta) no botão, e a
 * lista abre de novo na próxima vez que o mouse ou o foco chegam.
 */

const onKey = (e: KeyboardEvent) => onGameKey(e, () => true);

afterEach(() => {
  render(null, host());
  removeEventListener('keydown', onKey);
});

describe('Equipar melhorias: Esc fecha a lista', () => {
  it('pelo teclado: Esc fecha a lista e o foco fica no botão; sair e voltar abre de novo', async () => {
    // Arrange
    const { button, shown } = await mount();
    await userEvent.keyboard('{Shift}');
    button.focus();
    const atFocus = shown();
    await effects();

    // Act
    await userEvent.keyboard('{Escape}');
    const afterEsc = { shown: shown(), focus: document.activeElement === button };
    button.blur();
    await frame();
    button.focus();
    await frame();
    const again = shown();

    // Assert
    expect({ atFocus, afterEsc, again }).toEqual({ atFocus: true, afterEsc: { shown: false, focus: true }, again: true });
  });

  it('pelo mouse: Esc fecha a lista e leva o foco ao botão; tirar e pôr o mouse abre de novo', async () => {
    // Arrange
    const { button, shown } = await mount();
    await userEvent.hover(button);
    const atHover = shown();
    await effects();

    // Act
    await userEvent.keyboard('{Escape}');
    const afterEsc = { shown: shown(), focus: document.activeElement === button };
    await userEvent.unhover(button);
    button.blur();
    await frame();
    await userEvent.hover(button);
    const again = shown();

    // Assert
    expect({ atHover, afterEsc, again }).toEqual({ atHover: true, afterEsc: { shown: false, focus: true }, again: true });
  });
});

async function mount(): Promise<{ button: HTMLButtonElement; shown: () => boolean }> {
  await page.viewport(1440, 900);
  setLang('pt-BR');
  addEventListener('keydown', onKey);
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.char!.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }));
  render(
    <RuntimeProvider value={{ client: client(), sfx: null }}>
      <div class="jogo" style={{ padding: '200px' }}><UpgradeButton state={buildState(g, [])} /></div>
    </RuntimeProvider>,
    host(),
  );
  const button = document.querySelector<HTMLButtonElement>('.melhorias');
  if (!button) throw new Error('sem o botão de melhorias');
  const list = document.querySelector<HTMLElement>('.melhorias-lista')!;
  return { button, shown: () => getComputedStyle(list).display !== 'none' };
}

function frame(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => r()));
}

/**
 * A lista aparece na hora (CSS), mas a camada do Esc entra num `useEffect`, depois do quadro: sem esperar, o Esc do
 * teste chegava 11 ms depois do foco e não achava camada nenhuma (ninguém aperta Esc tão rápido).
 */
async function effects(): Promise<void> {
  await frame();
  await frame();
}

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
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
