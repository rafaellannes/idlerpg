import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { App } from '../../src/ui/App';
import { closeWindow } from '../../src/ui/nav';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { openTitleOnFirstState, titleOpen } from '../../src/ui/title';

/**
 * "Entrar direto" (decisão do usuário, 2026-12-14) no Chromium, com o App de verdade: o mesmo `openTitleOnFirstState` do
 * main.tsx decide quando chega o primeiro estado do worker. Sem herói, a criação; com um herói, a arena; com dois, a
 * abertura para escolher; e com um herói o caminho de volta à abertura é Opções → "Ir para a abertura". Capturas (vitrine,
 * fora do git): art/raw/fx-vitrine/entrar-direto-<caso>-<largura>.png.
 */

const OUT = '../../art/raw/fx-vitrine';

afterEach(() => {
  closeWindow();
  render(null, host());
  titleOpen.value = false;
});

describe.each([{ w: 1440, h: 900 }, { w: 360, h: 780 }])('ao abrir o jogo em $w×$h', ({ w, h }) => {
  it('sem herói: a abertura da primeira vez, com a criação', async () => {
    // Arrange
    await page.viewport(w, h);

    // Act
    await boot(0);
    await page.screenshot({ path: `${OUT}/entrar-direto-sem-heroi-${w}.png` });

    // Assert
    expect(document.querySelector('.abertura .ab-cab h2')?.textContent).toBe('Desperte um herói');
    expect(document.querySelector('nav.menu')).toBeNull();
  });

  it('com um herói: entra direto na arena, sem passar pela abertura', async () => {
    // Arrange
    await page.viewport(w, h);

    // Act
    await boot(1);
    await page.screenshot({ path: `${OUT}/entrar-direto-um-heroi-${w}.png` });

    // Assert
    expect(document.querySelector('.abertura')).toBeNull();
    expect(document.querySelector('.arena-host')).not.toBeNull();
    expect(titleOpen.value).toBe(false);
  });

  it('com dois heróis: a abertura com a lista, para escolher quem joga', async () => {
    // Arrange
    await page.viewport(w, h);

    // Act
    await boot(2);
    await page.screenshot({ path: `${OUT}/entrar-direto-dois-herois-${w}.png` });

    // Assert
    expect(document.querySelector('.abertura #ab-lista-titulo')?.textContent).toBe('Heróis da Era');
    expect([...document.querySelectorAll('.abertura .ab-heroi b')].map((b) => b.textContent)).toEqual(['Isolda', 'Maren']);
    expect(document.querySelector('.arena-host')).toBeNull();
  });

  it('com um herói, o caminho para a abertura é Opções → "Ir para a abertura"', async () => {
    // Arrange
    await page.viewport(w, h);
    await boot(1);

    // Act
    await userEvent.click(page.getByRole('button', { name: 'Opções' }));
    await userEvent.click(page.getByRole('button', { name: 'Ir para a abertura' }));
    await waitFor(() => document.querySelector('.abertura #ab-lista-titulo'));
    await page.screenshot({ path: `${OUT}/entrar-direto-voltar-${w}.png` });

    // Assert
    expect(titleOpen.value).toBe(true);
    expect([...document.querySelectorAll('.abertura .ab-heroi b')].map((b) => b.textContent)).toEqual(['Isolda']);
  });
});

describe('modo de teste (?test=1)', () => {
  it('com dois heróis continua entrando direto no jogo, como os scripts de auditoria esperam', async () => {
    // Act
    await boot(2, true);

    // Assert
    expect(titleOpen.value).toBe(false);
    expect(document.querySelector('.abertura')).toBeNull();
  });
});

// Helpers

/** Monta o App como o main.tsx (decisão antes do primeiro estado) e entrega o primeiro estado com `heroes` heróis. */
async function boot(heroes: number, testMode = false): Promise<void> {
  const client = fakeClient(testMode);
  openTitleOnFirstState(client.state, testMode);
  render(<RuntimeProvider value={{ client, sfx: null }}><App /></RuntimeProvider>, host());
  client.state.value = stateWith(heroes);
  await waitFor(() => document.querySelector('.abertura, .arena-host'));
  await document.fonts.ready;
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
}

function stateWith(n: number): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  for (const name of ['Isolda', 'Maren'].slice(0, n)) g.apply({ type: 'createChar', name, skipCampaign: false });
  return buildState(g, []);
}

function fakeClient(testMode: boolean): GameClient & { state: ReturnType<typeof signal<StateSnapshot | null>> } {
  return {
    testMode, state: signal<StateSnapshot | null>(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

function host(): HTMLElement {
  let el = document.getElementById('host');
  if (!el) {
    el = document.createElement('div');
    el.id = 'host';
    document.body.append(el);
  }
  return el;
}

async function waitFor<T>(get: () => T | null | undefined | false, ms = 15000): Promise<T> {
  const t0 = performance.now();
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() - t0 > ms) throw new Error('tempo esgotado esperando a tela');
    await new Promise((r) => setTimeout(r, 50));
  }
}
