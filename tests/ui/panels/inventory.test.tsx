// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { InventoryPanel } from '../../../src/ui/panels/inventory';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { toastList } from '../../../src/ui/toasts';
import { primeSeen, resetSeen } from '../../../src/ui/seen';
import { makeItem } from '../../sim/helpers';

afterEach(() => { cleanup(); toastList.value = []; resetSeen(); });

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

describe('InventoryPanel: ordem, novidades e quadro do herói', () => {
  it('deve ordenar a bolsa por raridade com a fileira de botões (sem lista nativa do navegador)', () => {
    // Arrange
    const { game } = heroWithWeapon();
    game.char!.inventory.push(makeItem({ rarity: 0, baseId: 'short_sword' }), makeItem({ rarity: 2, baseId: 'short_sword' }));
    renderPanel(buildState(game, []), fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Raridade' }));

    // Assert
    expect(document.querySelector('select')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Raridade' }).getAttribute('aria-checked')).toBe('true');
    expect(firstBagSlot().getAttribute('aria-label')).toContain('Primoroso');
  });

  it('deve marcar como novo o item que chegou depois de abrir o jogo, até o mouse passar por ele', () => {
    // Arrange
    const { game } = heroWithWeapon();
    primeSeen(game.char!.inventory.map((i) => i.id));
    game.char!.inventory.push(makeItem({ rarity: 1, baseId: 'short_sword' }));
    renderPanel(buildState(game, []), fakeClient().client);
    const fresh = screen.getByRole('button', { name: /^Novo: / });

    // Act
    fireEvent.mouseEnter(fresh);

    // Assert
    expect(screen.queryByRole('button', { name: /^Novo: / })).toBeNull();
  });

  it('deve mostrar no quadro do herói quanto muda o DPS e a vida efetiva ao passar o mouse numa peça da bolsa', () => {
    // Arrange
    const { game } = heroWithWeapon();
    game.char!.inventory.push(makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 30 }));
    const state = buildState(game, []);
    const item = state.inventory.at(-1)!;
    renderPanel(state, fakeClient().client);

    // Act
    fireEvent.mouseEnter(lastBagSlot());

    // Assert
    const summary = screen.getByRole('region', { name: 'Herói agora' }).textContent ?? '';
    expect(item.cmp).not.toBeNull();
    expect(summary).toMatch(/[+−-]\d+(,\d)?%/);
  });
});

describe('InventoryPanel, bolsa cheia', () => {
  it('deve mostrar quantos itens foram vendidos por falta de espaço quando a bolsa está cheia', () => {
    // Arrange
    const { game } = heroWithWeapon();
    game.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'keep' } });
    while (game.char!.inventory.length < DATA.config.inventorySize) game.char!.inventory.push(makeItem({ rarity: 0, ilvl: 1 }));
    for (let i = 0; i < 3; i++) game.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);
    const { client } = fakeClient();

    // Act
    renderPanel(buildState(game, []), client);

    // Assert
    expect(screen.getByText('3 vendidos (bolsa cheia)')).toBeTruthy();
  });

  it('não deve mostrar a conta com a bolsa com espaço', () => {
    // Arrange
    const { state } = heroWithWeapon();
    const { client } = fakeClient();

    // Act
    renderPanel(state, client);

    // Assert
    expect(screen.queryByText(/vendidos \(bolsa cheia\)/)).toBeNull();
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

function lastBagSlot(): HTMLElement {
  const list = document.querySelectorAll<HTMLElement>('.bolsa .slot:not(.slot-empty)');
  const el = list[list.length - 1];
  if (!el) throw new Error('bolsa vazia');
  return el;
}
