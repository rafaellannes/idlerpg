// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { generateItem } from '../../../src/sim/items';
import type { PotionSlotConfig } from '../../../src/sim/state';
import { SkillsPanel } from '../../../src/ui/panels/skills';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

describe('SkillsPanel, aba IA do herói: poções', () => {
  it('sem cinto, deve dizer que um cinto abre vagas, sem controles de vaga', () => {
    // Arrange
    const { state } = hero(null);

    // Act
    openAi(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/cinto abre vagas/)).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: /Vaga 1 do cinto/ })).toBeNull();
  });

  it('com cinto de 2 vagas, deve mostrar as 2 vagas com os tipos como controles do kit', () => {
    // Arrange
    const { state } = hero('plate_belt');

    // Act
    const { container } = openAi(state, fakeClient().client);

    // Assert
    expect(screen.getByRole('radiogroup', { name: /Vaga 1 do cinto/ })).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: /Vaga 2 do cinto/ })).toBeTruthy();
    expect(container.querySelectorAll('select, input[type=radio], input[type=checkbox], input[type=range]').length).toBe(0);
  });

  it('escolher um tipo numa vaga deve pedir setAi com a vaga preenchida e o gatilho padrão', () => {
    // Arrange
    const { state } = hero('leather_belt');
    const { client, sent } = fakeClient();
    openAi(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Guarda' }));

    // Assert
    const cmd = sent.at(-1);
    expect(cmd?.type).toBe('setAi');
    if (cmd?.type !== 'setAi') return;
    expect(cmd.ai.potions[0]).toEqual({ type: 'guard', ...state.potions!.slotDefault });
  });

  it('com poção na vaga, trocar o gatilho para "Chefe na tela" deve pedir setAi com o gatilho novo', () => {
    // Arrange
    const { state } = hero('leather_belt', [{ type: 'fury', trigger: 'life', at: 0.6 }]);
    const { client, sent } = fakeClient();
    openAi(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Chefe na tela' }));

    // Assert
    const cmd = sent.at(-1);
    expect(cmd?.type === 'setAi' ? cmd.ai.potions[0] : null).toEqual({ type: 'fury', trigger: 'boss', at: 0.6 });
  });

  it('a descrição da poção escolhida deve vir com os números do worker', () => {
    // Arrange
    const { state } = hero('leather_belt', [{ type: 'regen', trigger: 'life', at: 0.6 }]);

    // Act
    openAi(state, fakeClient().client);

    // Assert
    const p = state.potions!.types.find((x) => x.id === 'regen')!.params;
    expect(screen.getByText(new RegExp(`${p.pct}% da vida em ${p.s} s`))).toBeTruthy();
  });
});

// Helpers

function hero(belt: string | null, potions: PotionSlotConfig[] = []): { state: StateSnapshot } {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  if (belt) c.equipment.belt = generateItem({ id: 'cinto', seed: 7, ilvl: 30, rarity: 0, baseId: belt, src: 'test', tick: 0, era: 1 });
  else delete c.equipment.belt;
  c.ai = { ...c.ai, potions };
  g.touch();
  return { state: buildState(g, []) };
}

function fakeClient(): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function openAi(state: StateSnapshot, client: GameClient) {
  const r = render(<RuntimeProvider value={{ client, sfx: null }}><SkillsPanel state={state} /></RuntimeProvider>);
  fireEvent.click(screen.getByRole('tab', { name: 'IA do herói' }));
  return r;
}
