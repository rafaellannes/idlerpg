// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { CommandResult } from '../../../src/bridge/protocol';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { CharacterPanel } from '../../../src/ui/panels/character';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

describe('CharacterPanel', () => {
  it('mostra o dano adicionado com vírgula decimal (antes "1.5 físico", auditoria P7.4)', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const state = buildState(g, []);
    state.stats!.breakdown.added.phys = 1.5;

    // Act
    render(<RuntimeProvider value={{ client: client(), sfx: null }}><CharacterPanel state={state} /></RuntimeProvider>);

    // Assert
    expect(screen.getByText(/1,5 físico/)).toBeTruthy();
    expect(screen.queryByText(/1\.5 físico/)).toBeNull();
  });

  it('deve dizer que a vida efetiva conta a cura esperada das poções (senão ela sobe ao trocar de cinto sem explicação)', () => {
    // Arrange
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const state = buildState(g, []);

    // Act
    render(<RuntimeProvider value={{ client: client(), sfx: null }}><CharacterPanel state={state} /></RuntimeProvider>);

    // Assert
    expect(screen.getByText(/cura esperada das poções/)).toBeTruthy();
  });
});

// Helpers

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}
