// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import { setLang } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { SettingsPanel } from '../../../src/ui/panels/settings';
import { prefs, setPrefs } from '../../../src/ui/prefs';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

describe('SettingsPanel: laboratório de teste', () => {
  it('com o laboratório ligado, +5 níveis pede o comando ao worker', () => {
    // Arrange
    const { client, sent } = fakeClient(true);
    renderSettings(client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /\+5 níveis/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'lab', what: 'levels' });
  });

  it('sem o laboratório, os botões não aparecem', () => {
    // Arrange
    const { client } = fakeClient(false);

    // Act
    renderSettings(client);

    // Assert
    expect(screen.queryByText('Laboratório de teste')).toBeNull();
  });
});

describe('SettingsPanel: automações', () => {
  it('deve mostrar a forja do Coração travada, com o que falta para liberar', () => {
    // Arrange
    const { client } = fakeClient(false);

    // Act
    renderSettings(client);

    // Assert
    expect(screen.getByText(/libera depois de forjar um Coração à mão em Mapas \(0\/1\)/)).toBeTruthy();
  });

  it('deve mostrar as regras da lista de compras com os limites dos dados', () => {
    // Arrange
    const { client } = fakeClient(false);

    // Act
    renderSettings(client, (g) => g.apply({ type: 'skipOnboarding' }));

    // Assert
    expect(screen.getByRole('switch', { name: `Lascas acima de ${DATA.economy.shopList.shardReserve} viram Cinza Arcana (o Coração sai delas)` })).toBeTruthy();
  });
});

describe('SettingsPanel: atalhos de uma tecla (achado A3, WCAG 2.1.4)', () => {
  afterEach(() => setPrefs({ singleKey: true }));

  it('a chave começa ligada e desligá-la guarda a escolha nas preferências', () => {
    // Arrange
    const { client } = fakeClient(false);
    renderSettings(client);
    const sw = screen.getByRole('switch', { name: /Atalhos de uma tecla/ });

    // Act
    fireEvent.click(sw);

    // Assert
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(prefs.value.singleKey).toBe(false);
  });
});

// Helpers

function fakeClient(lab: boolean): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, lab, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function renderSettings(client: GameClient, setup: (g: Game) => void = () => undefined) {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  setup(g);
  return render(<RuntimeProvider value={{ client, sfx: null }}><SettingsPanel state={buildState(g, [])} /></RuntimeProvider>);
}
