// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { LeaguePanel } from '../../../src/ui/panels/league';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

describe('LeaguePanel: Covil automático', () => {
  it('deve dizer em quantos mapas o modo avançar pode voltar ao Covil', () => {
    // Arrange
    const g = hero();
    g.char!.lairWait = 7;

    // Act
    renderPanel(g);

    // Assert
    expect(screen.getByText(/pode voltar sozinho daqui a 7 mapa/)).toBeTruthy();
  });

  it('deve dizer que no modo repetir o herói só entra à mão', () => {
    // Arrange
    const g = hero();
    g.apply({ type: 'setAutoMode', mode: 'repeat' });

    // Act
    renderPanel(g);

    // Assert
    expect(screen.getByText(/só entra quando você usar o Coração/)).toBeTruthy();
  });
});

// Helpers

function hero(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  return g;
}

function renderPanel(g: Game): void {
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  render(<RuntimeProvider value={{ client, sfx: null }}><LeaguePanel state={buildState(g, [])} /></RuntimeProvider>);
}
