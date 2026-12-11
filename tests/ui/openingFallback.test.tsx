// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { App } from '../../src/ui/App';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { chronicle } from '../../src/ui/chronicle';
import { titleOpen } from '../../src/ui/title';
import { toastList } from '../../src/ui/toasts';

// A abertura de verdade é testada em opening.test.tsx; aqui ela quebra de propósito.
vi.mock('../../src/ui/opening', () => ({
  Opening: () => { throw new Error('abertura quebrada no teste'); },
}));
// Jogar entra na tela do jogo, que monta a arena; o PixiJS não tem canvas no happy-dom.
vi.mock('../../src/render/arena', () => ({ Arena: { create: () => new Promise(() => undefined) } }));

afterEach(() => { cleanup(); titleOpen.value = false; });

describe('abertura que quebra', () => {
  it('sem herói, cai na criação simples: o jogador continua podendo dar nome e criar o herói', async () => {
    // Arrange
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Act
    mount(stateWith(0));

    // Assert
    expect(await screen.findByRole('button', { name: 'Novo herói' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Nome do herói' })).toBeTruthy();
    expect(document.querySelector('.abertura')).toBeNull();
    quiet.mockRestore();
  });

  it('com herói, na tela de título: a escolha simples tem "Jogar", que fecha o título', async () => {
    // Arrange
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    titleOpen.value = true;
    mount(stateWith(1));

    // Act
    fireEvent.click(await screen.findByRole('button', { name: 'Jogar' }));

    // Assert
    expect(titleOpen.value).toBe(false);
    quiet.mockRestore();
  });
});

describe('App com a abertura na tela (o herói segue lutando atrás dela)', () => {
  afterEach(() => { toastList.value = []; chronicle.value = []; });

  it('a dica que chega enquanto a abertura está na tela espera, e aparece quando o jogo entra', async () => {
    // Arrange
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    titleOpen.value = true;
    const state = stateWith(1);
    const client = mount(state);
    await screen.findByRole('button', { name: 'Jogar' });
    client.state.value = { ...state, rev: state.rev + 1, toasts: [{ id: 1, key: 'tip.start', kind: 'tip' }] };
    await vi.waitFor(() => expect(chronicle.value.map((e) => e.key)).toContain('tip.start')); // o App já recebeu a dica
    const during = toastList.value.map((x) => x.key);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Jogar' }));
    await vi.waitFor(() => expect(toastList.value.length).toBe(1));

    // Assert
    expect({ during, after: toastList.value.map((x) => x.key) }).toEqual({ during: [], after: ['tip.start'] });
    quiet.mockRestore();
  });
});

function stateWith(n: number): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  for (let i = 0; i < n; i++) g.apply({ type: 'createChar', name: `H${i}`, skipCampaign: false });
  return buildState(g, []);
}

function mount(state: StateSnapshot): GameClient {
  const client: GameClient = {
    testMode: true, state: signal(state), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  render(<RuntimeProvider value={{ client, sfx: null }}><App /></RuntimeProvider>);
  return client;
}
