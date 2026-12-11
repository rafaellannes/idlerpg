// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { SkillsPanel } from '../../../src/ui/panels/skills';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

// A aba Skills virou a tela própria: os testes das vagas, marcos, Insígnias, + e − estão em skillScreen.test.tsx.
describe('Talentos e IA do herói (provisório, no item Talentos do trilho)', () => {
  it('abre em Talentos e tem só as abas Talentos e IA do herói', () => {
    // Act
    renderPanel(hero().state, fakeClient().client);

    // Assert
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Talentos', 'IA do herói']);
    expect(screen.getByRole('tab', { name: 'Talentos' }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('Talentos da classe (aba)', () => {
  it('deve mostrar os 3 ramos com nome, e os notáveis destacados', () => {
    // Arrange
    const { state } = hero();
    renderPanel(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('tab', { name: 'Talentos' }));

    // Assert
    for (const b of ['Sangue', 'Ferro', 'Fúria']) expect(screen.getByRole('heading', { name: b })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Coração Selvagem.*notável/ })).toBeTruthy();
  });

  it('o quadro do talento em foco mostra o efeito por ponto e o que falta para liberar', () => {
    // Arrange
    const { state } = hero();
    renderPanel(state, fakeClient().client);
    fireEvent.click(screen.getByRole('tab', { name: 'Talentos' }));

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /Sede de Sangue/ }));

    // Assert
    expect(screen.getByText(/Por ponto: 0,24% do dano de ataque vira vida/)).toBeTruthy();
    expect(screen.getByText(/Precisa de 2 em Couro Grosso/)).toBeTruthy();
  });

  it('clicar num talento liberado pede allocNode ao worker', () => {
    // Arrange
    const { state } = hero((g) => { g.char!.talentPoints = 2; });
    const { client, sent } = fakeClient();
    renderPanel(state, client);
    fireEvent.click(screen.getByRole('tab', { name: 'Talentos' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Couro Grosso/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'allocNode', nodeId: 'thick' });
  });
});

// Helpers

function hero(setup: (g: Game) => void = () => undefined): { state: StateSnapshot } {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return { state: buildState(g, []) };
}

function fakeClient(reply: CommandResult = { ok: true }): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve(reply); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function renderPanel(state: StateSnapshot, client: GameClient) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><SkillsPanel state={state} /></RuntimeProvider>);
}
