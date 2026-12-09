// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { InventoryPanel } from '../../../src/ui/panels/inventory';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { toastList } from '../../../src/ui/toasts';

afterEach(() => { cleanup(); toastList.value = []; });

describe('InventoryPanel', () => {
  it('deve mostrar o botão Desequipar logo ao clicar no item equipado, mesmo com o mouse em cima dele', () => {
    // Arrange
    const { state } = heroWithWeapon();
    const { client } = fakeClient();
    renderPanel(state, client);
    const weapon = equippedWeaponSlot();

    // Act
    fireEvent.mouseEnter(weapon);
    fireEvent.click(weapon);

    // Assert
    expect(screen.getByRole('button', { name: 'Desequipar' })).toBeTruthy();
  });

  it('deve desequipar com o clique direito no item equipado', () => {
    // Arrange
    const { state } = heroWithWeapon();
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.contextMenu(equippedWeaponSlot());

    // Assert
    expect(sent).toEqual([{ type: 'unequip', slot: 'weapon' }]);
  });

  it('deve equipar com o clique direito num item da bolsa', () => {
    // Arrange
    const { game } = heroWithWeapon();
    game.apply({ type: 'unequip', slot: 'weapon' });
    const state = buildState(game, []);
    const bagItem = state.inventory[0]!;
    const { client, sent } = fakeClient();
    renderPanel(state, client);

    // Act
    fireEvent.contextMenu(firstBagSlot());

    // Assert
    expect(sent).toEqual([{ type: 'equip', itemId: bagItem.id }]);
  });

  it('deve avisar quando o jogo recusa desequipar (bolsa cheia), em vez de não fazer nada', async () => {
    // Arrange
    const { state } = heroWithWeapon();
    const { client } = fakeClient({ ok: false, err: 'err.invFull' });
    renderPanel(state, client);

    // Act
    fireEvent.contextMenu(equippedWeaponSlot());
    await Promise.resolve();

    // Assert
    expect(toastList.value.map((x) => x.key)).toEqual(['err.invFull']);
  });

  it('deve manter o item escolhido no painel quando o mouse passa por outra peça', () => {
    // Arrange
    const { state } = heroWithWeapon();
    const { client } = fakeClient();
    renderPanel(state, client);
    const weapon = equippedWeaponSlot();
    fireEvent.click(weapon);
    const other = screen.getAllByRole('button').find((b) => b.classList.contains('slot') && b !== weapon && !b.classList.contains('slot-empty'));

    // Act
    if (other) fireEvent.mouseEnter(other);

    // Assert
    expect(screen.getByRole('button', { name: 'Desequipar' })).toBeTruthy();
  });
});

// Helpers

function heroWithWeapon(): { game: Game; state: StateSnapshot } {
  setLang('pt-BR');
  const game = new Game(newGameState(7));
  game.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  return { game, state: buildState(game, []) };
}

function fakeClient(reply: CommandResult = { ok: true }): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true,
    state: signal(null),
    hud: signal(null),
    errors: signal([]),
    lastSaved: signal(null),
    saveError: signal(null),
    lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve(reply); },
    onFrame: () => () => undefined,
    save: () => undefined,
    wipe: () => undefined,
    report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function renderPanel(state: StateSnapshot, client: GameClient): void {
  render(<RuntimeProvider value={{ client, sfx: null }}><InventoryPanel state={state} /></RuntimeProvider>);
}

function equippedWeaponSlot(): HTMLElement {
  const el = document.querySelector<HTMLElement>('.b-weapon button');
  if (!el) throw new Error('arma equipada não encontrada');
  return el;
}

function firstBagSlot(): HTMLElement {
  const el = document.querySelector<HTMLElement>('.bolsa .slot:not(.slot-empty)');
  if (!el) throw new Error('bolsa vazia');
  return el;
}
