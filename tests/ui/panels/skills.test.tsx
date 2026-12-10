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

describe('SkillsPanel', () => {
  it('deve mostrar as 4 vagas como cartões, sem menus de seleção do navegador', () => {
    // Arrange
    const { state } = hero();

    // Act
    const { container } = renderPanel(state, fakeClient().client);

    // Assert
    expect(screen.getAllByRole('button', { name: /Principal|Área|Buff|Suprema/ }).length).toBeGreaterThanOrEqual(4);
    expect(container.querySelectorAll('select').length).toBe(0);
  });

  it('deve mostrar a trilha de marcos da skill escolhida com nome e efeito de cada um', () => {
    // Arrange
    const { state } = hero((g) => { g.char!.tree.cleave = 4; });

    // Act
    renderPanel(state, fakeClient().client);

    // Assert: cada marco é um medalhão com nome; o efeito aparece no quadro ao passar o mouse
    expect(screen.getByRole('button', { name: /Fio Afiado/ })).toBeTruthy();
    fireEvent.mouseEnter(screen.getByRole('button', { name: /Corte Largo/ }));
    expect(screen.getByText('+2 alvos por golpe, em arco')).toBeTruthy();
  });

  it('escolher a outra opção de um marco deve pedir chooseBranch ao worker', () => {
    // Arrange
    const { state } = hero((g) => { g.char!.tree.cleave = 4; });
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Sangria/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'chooseBranch', skillId: 'cleave', at: 4, optionId: 'cleave_bleed' });
  });

  it('as Insígnias guardadas aparecem com a descrição e o ganho de DPS, e encaixar pede setInsignia', () => {
    // Arrange
    const { state } = hero((g) => { g.eco.grant('ins:brutality', 1, 'teste'); });
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    const option = screen.getByRole('button', { name: /Insígnia da Brutalidade/ });
    fireEvent.click(option);

    // Assert
    expect(option.textContent).toMatch(/\+30% mais dano físico/);
    expect(option.textContent).toMatch(/DPS/);
    expect(sent).toContainEqual({ type: 'setInsignia', skillId: 'cleave', index: 0, insigniaId: 'brutality' });
  });

  it('o "+" de rank deve pedir allocNode da skill', () => {
    // Arrange
    const { state } = hero((g) => { g.char!.skillPoints = 1; g.char!.level = 4; });
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Subir o rank de Golpe Pesado/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'allocNode', nodeId: 'heavy' });
  });

  it('o "−" devolve 1 rank comprado (respec grátis) e só aparece onde há rank comprado', () => {
    // Arrange
    const { state } = hero((g) => { g.char!.level = 4; g.char!.tree.cleave = 2; });
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Devolver 1 rank de Golpe Cortante/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'refundSkill', skillId: 'cleave' });
    expect(screen.queryByRole('button', { name: /Devolver 1 rank de Golpe Pesado/ })).toBeNull();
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
    expect(screen.getByText(/Por ponto: 0,4% do dano de ataque vira vida/)).toBeTruthy();
    expect(screen.getByText(/Precisa de 2 em Couro Grosso/)).toBeTruthy();
  });

  it('clicar num talento liberado pede allocNode ao worker', () => {
    // Arrange
    const { state } = hero((g) => { g.char!.skillPoints = 2; });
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
