// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import { fmt, has, setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import type { Item } from '../../../src/sim/state';
import { onGameKey } from '../../../src/ui/keys';
import { EquipmentPanel } from '../../../src/ui/panels/equipment';
import { prefs } from '../../../src/ui/prefs';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';
import { resetSeen } from '../../../src/ui/seen';
import { toastList } from '../../../src/ui/toasts';
import { makeItem } from '../../sim/helpers';

/**
 * Marcar várias peças na bolsa (esqueleto aprovado: docs/auditoria/2026-12-10-ui/prototipo-marcar). A marca e a prévia
 * (ouro, Cinza, peças de risco) moram no worker; aqui o cliente aplica os comandos num Game de verdade e a tela recebe o
 * snapshot novo, como no jogo.
 */
const keys = (e: KeyboardEvent) => onGameKey(e, () => true);
afterEach(() => {
  cleanup(); toastList.value = []; confirmRequest.value = null; resetSeen();
  removeEventListener('keydown', keys);
  prefs.value = { ...prefs.value, singleKey: true };
});

/** Herói com a bolsa feita das peças dadas (e só delas). */
function heroWith(items: Item[]): Game {
  setLang('pt-BR');
  const game = new Game(newGameState(7));
  game.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  game.apply({ type: 'skipOnboarding' });
  // uma arma forte equipada: as espadas Comuns do teste nunca são melhores
  const strong = makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 60 });
  game.char!.inventory.push(strong);
  game.apply({ type: 'equip', itemId: strong.id });
  game.char!.inventory.length = 0;
  game.char!.inventory.push(...items);
  return game;
}

/** Comuns de arma fracos: nenhum é melhor que a arma forte equipada (a prévia do lote não pede confirmação). */
function weakCommons(n: number): Item[] {
  return Array.from({ length: n }, () => makeItem({ rarity: 0, baseId: 'short_sword', ilvl: 1 }));
}

function live(game: Game): { sent: Command[]; game: Game } {
  const sent: Command[] = [];
  const snap = signal(buildState(game, []));
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => {
      sent.push(cmd);
      const r = game.apply(cmd);
      snap.value = buildState(game, []);
      return Promise.resolve(r);
    },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  const sfx = { play: () => undefined, unlock: () => undefined };
  const Root = () => <RuntimeProvider value={{ client, sfx }}><EquipmentPanel state={snap.value} /></RuntimeProvider>;
  addEventListener('keydown', keys); // como o App: o Esc passa pela pilha de camadas do kit
  render(<Root />);
  return { sent, game };
}

const tile = (id: string) => {
  const el = document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${id}"]`);
  if (!el) throw new Error(`item ${id} não está na bolsa`);
  return el;
};
const flush = () => new Promise((r) => setTimeout(r, 0));
const bar = () => screen.getByRole('region', { name: 'Peças marcadas' });
const marking = () => document.querySelector('.equip')!.classList.contains('marcando');

async function enterAndMark(ids: string[]): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Marcar' }));
  await flush();
  for (const id of ids) { fireEvent.click(tile(id)); await flush(); }
}

describe('modo Marcar: entrar, marcar e sair', () => {
  it('o botão Marcar troca os filtros pelos atalhos e mostra a barra; clicar marca e desmarca pelo worker', async () => {
    // Arrange
    const items = weakCommons(3);
    const { sent, game } = live(heroWith(items));

    // Act
    await enterAndMark([items[0]!.id, items[2]!.id]);

    // Assert: a marca veio do worker (toggle, não a lista inteira, que pode estar velha)
    expect(marking()).toBe(true);
    expect(screen.queryByRole('group', { name: 'Filtrar por raridade' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Marcar de uma vez' })).toBeTruthy();
    expect(sent.filter((c) => c.type === 'bagMark')).toEqual([{ type: 'bagMark', toggle: items[0]!.id }, { type: 'bagMark', toggle: items[2]!.id }]);
    expect(tile(items[0]!.id).getAttribute('aria-pressed')).toBe('true');
    expect(tile(items[0]!.id).classList.contains('marcado')).toBe(true);
    expect(tile(items[1]!.id).getAttribute('aria-pressed')).toBe('false');
    const view = buildState(game, []).bagMarked!;
    const b = within(bar());
    expect(bar().textContent).toContain('2marcadas');
    expect(b.getByText(`${fmt(view.gold)} ouro`)).toBeTruthy();
    expect(b.getByText(`${fmt(view.ash)} Cinza`)).toBeTruthy();
    expect(b.getByRole('button', { name: 'Vender 2' })).toBeTruthy();
    expect(b.getByRole('button', { name: 'Desmanchar 2' })).toBeTruthy();
  });

  it('clicar de novo desmarca; sem nada marcado, a barra ensina e os botões ficam apagados', async () => {
    // Arrange
    const items = weakCommons(2);
    live(heroWith(items));
    await enterAndMark([items[0]!.id]);

    // Act
    fireEvent.click(tile(items[0]!.id));
    await flush();

    // Assert
    expect(tile(items[0]!.id).getAttribute('aria-pressed')).toBe('false');
    expect(bar().textContent).toContain('Toque ou clique nas peças para marcar');
    expect(within(bar()).getByRole('button', { name: 'Vender 0' }).hasAttribute('disabled')).toBe(true);
  });

  it('a travada não entra: a célula balança e a barra diz para tirar o cadeado', async () => {
    // Arrange
    const items = weakCommons(2);
    items[1]!.locked = true;
    const { sent } = live(heroWith(items));
    await enterAndMark([]);

    // Act
    fireEvent.click(tile(items[1]!.id));
    await flush();

    // Assert
    expect(sent.some((c) => c.type === 'bagMark')).toBe(false);
    expect(tile(items[1]!.id).classList.contains('nega')).toBe(true);
    expect(bar().textContent).toMatch(/está travada: tire o cadeado para marcar\./);
  });

  it('marcando, o clique não prende a carta, dois cliques não equipam e Enter alterna a marca', async () => {
    // Arrange
    const items = weakCommons(1);
    const { sent } = live(heroWith(items));
    await enterAndMark([]);

    // Act
    fireEvent.dblClick(tile(items[0]!.id));
    fireEvent.keyDown(tile(items[0]!.id), { key: 'Enter' });
    await flush();

    // Assert
    expect(document.querySelector('.carta.presa')).toBeNull();
    expect(sent.some((c) => c.type === 'equip')).toBe(false);
    expect(sent.filter((c) => c.type === 'bagMark')).toEqual([{ type: 'bagMark', toggle: items[0]!.id }]);
  });

  it('a tecla X liga e desliga o modo; com os atalhos de uma tecla desligados, só Shift+X', async () => {
    // Arrange
    live(heroWith(weakCommons(1)));

    // Act + Assert
    fireEvent.keyDown(window, { key: 'x' });
    expect(marking()).toBe(true);
    fireEvent.keyDown(window, { key: 'x' });
    expect(marking()).toBe(false);
    prefs.value = { ...prefs.value, singleKey: false };
    fireEvent.keyDown(window, { key: 'x' });
    expect(marking()).toBe(false);
    fireEvent.keyDown(window, { key: 'X', shiftKey: true });
    expect(marking()).toBe(true);
  });

  it('Esc sai do modo (e desmarca tudo no worker) antes de fechar a tela', async () => {
    // Arrange
    const items = weakCommons(2);
    const { sent, game } = live(heroWith(items));
    await enterAndMark([items[0]!.id]);

    // Act
    fireEvent.keyDown(window, { key: 'Escape' });
    await flush();

    // Assert
    expect(marking()).toBe(false);
    expect(sent.at(-1)).toEqual({ type: 'bagMark', itemIds: [] });
    expect(buildState(game, []).bagMarked).toBeNull();
  });

  it('fechar a tela marcando desmarca tudo no worker', async () => {
    // Arrange
    const items = weakCommons(2);
    const { game } = live(heroWith(items));
    await enterAndMark([items[0]!.id]);

    // Act
    cleanup();
    await flush();

    // Assert
    expect(game.bagMarked).toEqual([]);
  });

  it('os atalhos mandam a regra ao worker; Desmarcar limpa', async () => {
    // Arrange
    const { sent } = live(heroWith(weakCommons(2)));
    fireEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    const group = within(screen.getByRole('group', { name: 'Marcar de uma vez' }));

    // Act
    fireEvent.click(group.getByRole('button', { name: 'Todos os Comuns' }));
    fireEvent.click(group.getByRole('button', { name: 'Tudo pior que o equipado' }));
    fireEvent.click(group.getByRole('button', { name: 'Desmarcar' }));
    await flush();

    // Assert
    expect(sent.filter((c) => c.type === 'bagMark')).toEqual([
      { type: 'bagMark', rule: 'common' }, { type: 'bagMark', rule: 'worse' }, { type: 'bagMark', itemIds: [] },
    ]);
  });
});

describe('vender ou desmanchar o lote', () => {
  it('sem peça de risco, Vender age direto e a barra diz o ganho que a prévia trouxe', async () => {
    // Arrange
    const items = weakCommons(3);
    const { sent, game } = live(heroWith(items));
    await enterAndMark(items.map((i) => i.id));
    const view = buildState(game, []).bagMarked!;
    expect(view.risky).toEqual([]);
    const gold = game.eco.balance('gold');

    // Act
    fireEvent.click(within(bar()).getByRole('button', { name: 'Vender 3' }));
    await flush();

    // Assert: a carteira sobe exatamente o que a prévia mostrou
    expect(sent.at(-1)).toEqual({ type: 'bagBatch', action: 'sell' });
    expect(game.char!.inventory).toHaveLength(0);
    expect(game.eco.balance('gold') - gold).toBe(view.gold);
    expect(bar().textContent).toContain(`3 vendidas: +${fmt(view.gold)} ouro. A Lixeira devolve o lote.`);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('com peça de risco, abre a confirmação com a lista e o motivo; "só as outras" deixa as de risco marcadas', async () => {
    // Arrange: dois Comuns fracos e um Primoroso temperado
    const items = [...weakCommons(2), makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 1 })];
    items[2]!.temper = 2;
    const { sent, game } = live(heroWith(items));
    await enterAndMark(items.map((i) => i.id));
    const safeGold = buildState(game, []).bagMarked!.safe.gold;

    // Act
    fireEvent.click(within(bar()).getByRole('button', { name: 'Vender 3' }));
    await flush();
    const dialog = screen.getByRole('dialog', { name: 'Vender 3 peças?' });
    const why = dialog.querySelector('.lote-risco')!.textContent!;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vender só as outras 2' }));
    await flush();

    // Assert
    expect(why).toContain('Primoroso');
    expect(why).toContain('Têmpera 2');
    expect(sent.filter((c) => c.type === 'bagBatch')).toEqual([{ type: 'bagBatch', action: 'sell', only: 'safe' }]);
    expect(game.char!.inventory.map((i) => i.id)).toEqual([items[2]!.id]);
    expect(tile(items[2]!.id).getAttribute('aria-pressed')).toBe('true');
    expect(bar().textContent).toContain(`2 vendidas: +${fmt(safeGold)} ouro.`);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('"Desmanchar as N" manda a confirmação ao worker e desmancha todas', async () => {
    // Arrange
    const items = [...weakCommons(1), makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 1 })];
    const { sent, game } = live(heroWith(items));
    await enterAndMark(items.map((i) => i.id));

    // Act
    fireEvent.click(within(bar()).getByRole('button', { name: 'Desmanchar 2' }));
    await flush();
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Desmanchar 2 peças?' })).getByRole('button', { name: 'Desmanchar as 2' }));
    await flush();

    // Assert
    expect(sent.filter((c) => c.type === 'bagBatch')).toEqual([{ type: 'bagBatch', action: 'disenchant', confirm: true }]);
    expect(game.char!.inventory).toHaveLength(0);
  });

  it('Voltar (ou Esc) fecha só a confirmação: o modo e as marcas ficam', async () => {
    // Arrange
    const items = [makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 1 })];
    const { sent } = live(heroWith(items));
    await enterAndMark([items[0]!.id]);
    fireEvent.click(within(bar()).getByRole('button', { name: 'Vender 1' }));
    await flush();

    // Act
    fireEvent.keyDown(window, { key: 'Escape' });
    await flush();

    // Assert: só o Primoroso marcado, sem "só as outras 0"
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(marking()).toBe(true);
    expect(tile(items[0]!.id).getAttribute('aria-pressed')).toBe('true');
    expect(sent.filter((c) => c.type === 'bagBatch')).toEqual([]);
  });

  it('a confirmação põe o foco em Voltar e, ao fechar, devolve o foco ao botão que a abriu', async () => {
    // Arrange
    const items = [makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 1 })];
    live(heroWith(items));
    await enterAndMark([items[0]!.id]);
    const sell = within(bar()).getByRole('button', { name: 'Vender 1' });
    sell.focus();

    // Act
    fireEvent.click(sell);
    await flush();
    const focusedInside = document.activeElement?.textContent;
    fireEvent.keyDown(window, { key: 'Escape' });
    await new Promise((r) => setTimeout(r, 50));

    // Assert
    expect(focusedInside).toBe('Voltar');
    expect(document.activeElement).toBe(within(bar()).getByRole('button', { name: 'Vender 1' }));
  });

  it('só peças de risco: a confirmação não oferece "só as outras"', async () => {
    // Arrange
    const items = [makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 1 })];
    live(heroWith(items));
    await enterAndMark([items[0]!.id]);

    // Act
    fireEvent.click(within(bar()).getByRole('button', { name: 'Vender 1' }));
    await flush();

    // Assert
    const dialog = screen.getByRole('dialog', { name: 'Vender 1 peça?' });
    expect(within(dialog).queryByRole('button', { name: /só as outras/ })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Vender a peça' })).toBeTruthy();
  });
});

describe('a Lixeira guarda o lote numa linha', () => {
  it('mostra "Lote de N peças" e Desfazer devolve o lote pelo índice', async () => {
    // Arrange
    const items = weakCommons(3);
    const { sent, game } = live(heroWith(items));
    await enterAndMark(items.map((i) => i.id));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Vender 3' }));
    await flush();

    // Act
    fireEvent.click(screen.getByRole('tab', { name: 'Lixeira' }));
    const row = screen.getByText('Lote de 3 peças').closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Desfazer' }));
    await flush();

    // Assert
    expect(sent.at(-1)).toEqual({ type: 'undoTrash', index: 0 });
    expect(game.char!.inventory.map((i) => i.id).toSorted()).toEqual(items.map((i) => i.id).toSorted());
  });
});

describe('toque longo: meio segundo parado entra no modo com a peça marcada', () => {
  it('segurar 0,5 s sem mexer marca a peça; o clique atrasado do toque não desmarca', async () => {
    // Arrange
    const items = weakCommons(2);
    const { sent } = live(heroWith(items));
    const el = tile(items[0]!.id);

    // Act
    fireEvent.pointerDown(el, { pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
    await new Promise((r) => setTimeout(r, 560));
    fireEvent.pointerUp(window, { pointerType: 'touch', clientX: 10, clientY: 10 });
    fireEvent.click(tile(items[0]!.id));
    await flush();

    // Assert
    expect(marking()).toBe(true);
    expect(sent.filter((c) => c.type === 'bagMark')).toEqual([{ type: 'bagMark', toggle: items[0]!.id }]);
    expect(document.querySelector('.carta.presa')).toBeNull();
  });

  it('mexer o dedo antes do meio segundo continua sendo arrasto, sem entrar no modo', async () => {
    // Arrange
    const items = weakCommons(1);
    live(heroWith(items));

    // Act: arma o arrasto (350 ms) e anda
    fireEvent.pointerDown(tile(items[0]!.id), { pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
    await new Promise((r) => setTimeout(r, 400));
    fireEvent.pointerMove(window, { pointerType: 'touch', clientX: 40, clientY: 40 });
    await new Promise((r) => setTimeout(r, 200));

    // Assert
    expect(marking()).toBe(false);
    expect(document.querySelector('.arrasto')).toBeTruthy();
    fireEvent.pointerUp(window, { pointerType: 'touch', clientX: 40, clientY: 40 });
  });
});

describe('textos montados em tempo de execução', () => {
  it('todo motivo de risco, título, botão e aviso do lote existe em pt-BR', () => {
    // Arrange
    setLang('pt-BR');
    const keys = [
      ...['exquisite', 'unique', 'better', 'tempered'].map((w) => `bag.why.${w}`),
      ...['sell', 'disenchant'].flatMap((a) => [`bag.done.${a}`, `bag.confirm.${a}`, `bag.confirm.safe.${a}`, `bag.confirm.all.${a}`].flatMap((k) => [`${k}.one`, `${k}.many`])),
      'bag.count.one', 'bag.count.many', 'bag.confirm.lead.one', 'bag.confirm.lead.many', 'err.bagNoneMarked', 'err.bagNoneSafe', 'confirm.bagBatch',
    ];

    // Act
    const missing = keys.filter((k) => !has(k));

    // Assert
    expect(missing).toEqual([]);
  });
});
