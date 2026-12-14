// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import type { SfxName } from '../../../src/audio/sfx';
import { setLang } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { EquipmentPanel, dropCommand } from '../../../src/ui/panels/equipment';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';
import { toastList } from '../../../src/ui/toasts';
import { primeSeen, resetSeen } from '../../../src/ui/seen';
import { makeItem } from '../../sim/helpers';

afterEach(() => { cleanup(); toastList.value = []; confirmRequest.value = null; resetSeen(); });

const SLOT_NAMES = ['Elmo', 'Arma', 'Peito', 'Luvas', 'Escudo', 'Amuleto', 'Cinto', 'Anel I', 'Botas', 'Anel II'];

describe('Equipamento: a heroína com os espaços em volta do corpo', () => {
  it('mostra os 10 espaços; o vazio tem a silhueta da peça e diz que está vazio', () => {
    // Arrange
    const { state } = hero();

    // Act
    mount(state);

    // Assert
    const slots = [...document.querySelectorAll<HTMLElement>('.espaco')];
    expect(slots.map((s) => s.dataset.slot)).toHaveLength(10);
    for (const name of SLOT_NAMES) expect(screen.getByRole('button', { name: new RegExp(`^${name}(:| vazio)`) })).toBeTruthy();
    const helm = screen.getByRole('button', { name: 'Elmo vazio' });
    expect(helm.querySelector('img.silhueta')).toBeTruthy();
  });

  it('o espaço com peça mostra o ícone, a raridade e o nome da peça', () => {
    // Arrange
    const { state } = hero();

    // Act
    mount(state);

    // Assert
    const weapon = screen.getByRole('button', { name: /^Arma: / });
    expect(weapon.querySelector('img.peca')).toBeTruthy();
    expect(weapon.className).toMatch(/r[0-2]/);
  });

  it('tem a heroína desenhada do atlas e marcada como lugar de soltar peça', () => {
    // Act
    mount(hero().state);

    // Assert
    const h = document.querySelector<HTMLElement>('[data-drop="hero"]');
    expect(h).toBeTruthy();
    expect(h!.querySelector('canvas')).toBeTruthy();
  });
});

describe('Equipamento: os três números grandes e a prévia', () => {
  it('mostram Dano, Vida e Defesa do worker', () => {
    // Arrange
    const { state } = hero();

    // Act
    mount(state);

    // Assert
    const nums = numbers();
    expect(nums.dano).toContain(String(state.stats!.dps));
    expect(nums.vida).toContain(String(Math.round(state.stats!.life)));
    expect(nums.defesa).toContain(String(state.stats!.ehp.total));
  });

  it('com o mouse numa peça da bolsa, cada número mostra quanto muda (vindo pronto em cmp.delta)', () => {
    // Arrange
    const { game } = hero();
    game.char!.inventory.push(makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 30 }));
    const state = buildState(game, []);
    const item = state.inventory.at(-1)!;
    mount(state);

    // Act
    fireEvent.mouseEnter(bagItem(item.id));

    // Assert: a cota de malha tem armadura de base, então a Defesa sobe; o Dano não muda e não mostra nada
    const d = item.cmp!.delta;
    expect(d.ehp).toBeGreaterThan(0);
    expect(d.dps).toBe(0);
    expect(numbers().defesa).toContain(`▲${d.ehp}`);
    expect(document.querySelector('.numero.n-dano .delta')!.classList.contains('vazia')).toBe(true);
  });

  it('ao tirar o mouse, a prévia some', () => {
    // Arrange
    const { game } = hero();
    game.char!.inventory.push(makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 30 }));
    const state = buildState(game, []);
    mount(state);
    const el = bagItem(state.inventory.at(-1)!.id);
    fireEvent.mouseEnter(el);

    // Act
    fireEvent.mouseLeave(el);

    // Assert
    expect(document.querySelectorAll('.numero .delta:not(.vazia)').length).toBe(0);
  });
});

describe('Equipamento: ação direta', () => {
  it('dois cliques numa peça da bolsa equipam', () => {
    // Arrange
    const { state, item } = withBagItem();
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.dblClick(bagItem(item));

    // Assert
    expect(sent).toEqual([{ type: 'equip', itemId: item }]);
  });

  it('o botão direito numa peça da bolsa equipa', () => {
    // Arrange
    const { state, item } = withBagItem();
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.contextMenu(bagItem(item));

    // Assert
    expect(sent).toEqual([{ type: 'equip', itemId: item }]);
  });

  it('Enter equipa e Delete desmancha a peça em foco (teclado)', () => {
    // Arrange
    const { state, item } = withBagItem();
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.keyDown(bagItem(item), { key: 'Enter' });
    fireEvent.keyDown(bagItem(item), { key: 'Delete' });

    // Assert
    expect(sent).toEqual([{ type: 'equip', itemId: item }, { type: 'disenchant', itemId: item }]);
  });

  it('o botão direito no espaço equipado desequipa; recusado (bolsa cheia), avisa', async () => {
    // Arrange
    const { state } = hero();
    const { client, sent } = fakeClient({ ok: false, err: 'err.invFull' });
    mount(state, client);

    // Act
    fireEvent.contextMenu(screen.getByRole('button', { name: /^Arma: / }));
    await Promise.resolve();

    // Assert
    expect(sent).toEqual([{ type: 'unequip', slot: 'weapon' }]);
    expect(toastList.value.map((x) => x.key)).toEqual(['err.invFull']);
  });

  it('no toque, segurar a peça (menu de contexto do celular) não equipa: é o começo do arrasto', () => {
    // Arrange
    const { state, item } = withBagItem();
    const { client, sent } = fakeClient();
    mount(state, client);
    const el = bagItem(item);

    // Act
    fireEvent.pointerDown(el, { pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
    fireEvent.contextMenu(el);

    // Assert
    expect(sent).toEqual([]);
  });

  it('depois de equipar pelo teclado, o foco vai para o espaço onde a peça entrou', async () => {
    // Arrange
    const { game } = hero();
    const it = makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 });
    game.char!.inventory.push(it);
    const { client } = fakeClient();
    const view = render(<RuntimeProvider value={{ client, sfx: null }}><EquipmentPanel state={buildState(game, [])} /></RuntimeProvider>);
    bagItem(it.id).focus();

    // Act
    fireEvent.keyDown(bagItem(it.id), { key: 'Enter' });
    await new Promise((r) => setTimeout(r, 0));
    game.apply({ type: 'equip', itemId: it.id });
    bagItemGone(it.id);
    view.rerender(<RuntimeProvider value={{ client, sfx: null }}><EquipmentPanel state={buildState(game, [])} /></RuntimeProvider>);

    // Assert
    expect(document.activeElement?.getAttribute('data-slot')).toBe('chest');
  });

  it('equipar com sucesso toca o som e acende o espaço e a heroína', async () => {
    // Arrange
    const { state, item, slot } = withBagItem();
    const { client } = fakeClient();
    const played: SfxName[] = [];
    mount(state, client, played);

    // Act
    fireEvent.dblClick(bagItem(item));
    await new Promise((r) => setTimeout(r, 0));

    // Assert
    expect(played).toContain('unlock');
    expect(document.querySelector(`.espaco[data-slot="${slot}"]`)!.className).toContain('pisca');
    expect(document.querySelector('.heroi-grande')!.className).toContain('brilho');
  });

  it('clicar na fornalha pede confirmação para desmanchar os Comuns e Encantados da bolsa', () => {
    // Arrange
    const { state } = withBagItem();
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Fornalha/ }));
    confirmRequest.value?.onYes();

    // Assert
    expect(sent).toEqual([{ type: 'disenchantAll', rarityMax: 1 }]);
  });
});

describe('dropCommand: o que soltar uma peça em cada lugar faz', () => {
  const bag = { id: 'x', slot: 'chest' as const, from: null };
  it.each([
    { alvo: 'hero', esperado: { type: 'equip', itemId: 'x' } },
    { alvo: 'slot:chest', esperado: { type: 'equip', itemId: 'x', slot: 'chest' } },
    { alvo: 'forja', esperado: { type: 'disenchant', itemId: 'x' } },
    { alvo: 'ouro', esperado: { type: 'sell', itemId: 'x' } },
    { alvo: 'bau', esperado: { type: 'toChest', itemId: 'x', tab: 0 } },
    { alvo: 'bag', esperado: null },
  ])('peça da bolsa solta em $alvo', ({ alvo, esperado }) => {
    // Act
    const cmd = dropCommand(alvo, bag, 0);

    // Assert
    expect(cmd).toEqual(esperado);
  });

  it('peça equipada solta na bolsa desequipa; na fornalha não faz nada (desequipe antes)', () => {
    // Arrange
    const worn = { id: 'y', slot: 'weapon' as const, from: 'weapon' as const };

    // Act
    const toBag = dropCommand('bag', worn, 0);
    const toFire = dropCommand('forja', worn, 0);

    // Assert
    expect(toBag).toEqual({ type: 'unequip', slot: 'weapon' });
    expect(toFire).toBeNull();
  });

  it('peça solta num espaço que não é o dela não faz nada', () => {
    // Act
    const cmd = dropCommand('slot:helm', { id: 'x', slot: 'chest', from: null }, 0);

    // Assert
    expect(cmd).toBeNull();
  });
});

describe('Equipamento: a bolsa', () => {
  it('marca a raridade e a peça melhor que a equipada', () => {
    // Arrange
    const { game } = hero();
    game.char!.inventory.push(makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 30 }));
    const state = buildState(game, []);
    const it = state.inventory.at(-1)!;

    // Act
    mount(state);

    // Assert
    const el = bagItem(it.id);
    expect(el.className).toContain('r2');
    expect(!!el.querySelector('.melhor')).toBe(it.cmp!.better);
  });

  it('os filtros de raridade mostram só a raridade escolhida', () => {
    // Arrange
    const { game } = hero();
    game.char!.inventory.push(makeItem({ rarity: 0, baseId: 'short_sword' }), makeItem({ rarity: 2, baseId: 'chainmail' }));
    mount(buildState(game, []));

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Primoroso' }));

    // Assert
    const shown = [...document.querySelectorAll<HTMLElement>('.bolsa-grade .item')];
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((e) => e.classList.contains('r2'))).toBe(true);
  });

  it('marca como nova a peça que chegou depois de abrir o jogo, até o mouse passar', () => {
    // Arrange
    const { game } = hero();
    primeSeen(game.char!.inventory.map((i) => i.id));
    game.char!.inventory.push(makeItem({ rarity: 1, baseId: 'short_sword' }));
    mount(buildState(game, []));
    const fresh = screen.getByRole('button', { name: /^Novo: / });

    // Act
    fireEvent.mouseEnter(fresh);

    // Assert
    expect(screen.queryByRole('button', { name: /^Novo: / })).toBeNull();
  });

  it('com a bolsa cheia, mostra quantos itens foram vendidos sozinhos (contador da F1)', () => {
    // Arrange
    const { game } = hero();
    game.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [], fallback: 'keep' } });
    while (game.char!.inventory.length < DATA.config.inventorySize) game.char!.inventory.push(makeItem({ rarity: 0, ilvl: 1 }));
    for (let i = 0; i < 3; i++) game.receiveItem(null, makeItem({ rarity: 0, ilvl: 1 }), 0, 0);

    // Act
    mount(buildState(game, []));

    // Assert
    expect(screen.getByText('3 vendidos (bolsa cheia)')).toBeTruthy();
  });

  it('com espaço na bolsa, a conta de vendidos não aparece', () => {
    // Act
    mount(hero().state);

    // Assert
    expect(screen.queryByText(/vendidos \(bolsa cheia\)/)).toBeNull();
  });
});

describe('Equipamento: a carta do item e a comparação da peça da bolsa', () => {
  it('depois de um toque lento sem o clique atrasado, o toque seguinte em outra peça ainda abre a comparação dela', async () => {
    // Arrange: duas peças; toque lento (segura 400 ms, solta sem andar) e o navegador não manda o clique depois. O worker
    // já mandou a comparação da segunda (no jogo ela chega logo depois do toque)
    const { game } = hero();
    game.char!.inventory.push(makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }), makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 20 }));
    game.apply({ type: 'compareItem', itemId: game.char!.inventory.at(-1)!.id });
    const state = buildState(game, []);
    const [a, b] = state.inventory.slice(-2);
    mount(state);
    fireEvent.pointerDown(bagItem(a!.id), { pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
    await new Promise((r) => setTimeout(r, 400));
    fireEvent.pointerUp(window, { pointerType: 'touch', clientX: 10, clientY: 10 });

    // Act: logo em seguida (bem antes de 600 ms), um toque rápido na outra peça
    fireEvent.pointerDown(bagItem(b!.id), { pointerType: 'touch', button: 0, clientX: 80, clientY: 10 });
    fireEvent.pointerUp(window, { pointerType: 'touch', clientX: 80, clientY: 10 });
    fireEvent.click(bagItem(b!.id));

    // Assert
    const title = document.querySelector<HTMLElement>(`[data-item="${b!.id}"]`)!.getAttribute('aria-label')!.replace(/ \(.*$/, '').split(' · ')[0];
    expect(document.querySelector('#cmp-painel.fixa')?.getAttribute('aria-label')).toBe(`Comparar com a peça vestida: ${title}`);
  });

  it('ao clicar, a comparação fica fixa: o veredito, a vestida e a da bolsa lado a lado, e as ações da peça', () => {
    // Arrange
    const { game } = hero();
    const worn = game.char!.equipment.weapon!;
    const bag = makeItem({ rarity: 1, baseId: worn.baseId, ilvl: 20 });
    game.char!.inventory.push(bag);
    game.apply({ type: 'compareItem', itemId: bag.id });
    const state = buildState(game, []);
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(bagItem(bag.id));
    const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
    fireEvent.click(within(panel).getByRole('button', { name: 'Travar a peça da bolsa' }));

    // Assert
    expect(panel.classList.contains('fixa')).toBe(true);
    expect(panel.querySelector('.cmp-veredito h3')?.textContent).not.toBe('');
    expect([...panel.querySelectorAll('.cmp-pecas thead .cmp-th')].map((h) => h.classList.contains(`r${worn.rarity}`) || h.classList.contains('r1'))).toEqual([true, true]);
    expect(within(panel).getByRole('button', { name: 'Equipar na Arma' })).toBeTruthy();
    expect(document.querySelector('.carta')).toBeNull();
    expect(sent[0]).toEqual({ type: 'compareItem', itemId: bag.id });
    expect(sent.filter((c) => c.type !== 'compareItem')).toEqual([{ type: 'lock', itemId: bag.id, locked: true }]);
  });

  it('as ações da comparação: Equipar no espaço, Travar o vestido e a fileira de ícones da peça, cada um com o seu comando', () => {
    // Arrange
    const { game } = hero();
    const worn = game.char!.equipment.weapon!;
    const bag = makeItem({ rarity: 1, baseId: worn.baseId, ilvl: 20 });
    game.char!.inventory.push(bag);
    game.apply({ type: 'compareItem', itemId: bag.id });
    const state = buildState(game, []);
    const it = state.inventory.at(-1)!;
    const { client, sent } = fakeClient();
    mount(state, client);
    fireEvent.click(bagItem(it.id));
    const panel = document.querySelector<HTMLElement>('#cmp-painel')!;
    const buttons = [...panel.querySelectorAll<HTMLElement>('.cmp-acoes button')];
    const names = buttons.map(accessibleName);

    // Act
    for (const b of buttons) fireEvent.click(b);

    // Assert
    expect(names).toEqual(['Equipar na Arma', 'Travar o vestido na Arma', `Vender por ${it.sell} de ouro`, `Desmanchar por ${it.ash} de Cinza Arcana`,
      'Travar a peça da bolsa', 'Guardar no baú', 'Levar à bancada', 'Fechar']);
    expect([...panel.querySelectorAll('.cmp-mais button')].every((b) => b.classList.contains('acao-ic') && b.querySelector('img'))).toBe(true);
    const cmds = sent.filter((c) => c.type !== 'compareItem');
    expect(cmds.map((c) => c.type)).toEqual(['equip', 'lock', 'sell', 'disenchant', 'lock', 'toChest', 'benchSelect']); // Fechar não manda nada
    expect(cmds[0]).toEqual({ type: 'equip', itemId: it.id, slot: 'weapon' });
    expect(cmds[1]).toEqual({ type: 'lock', itemId: worn.id, locked: true });
  });

  it('peça travada: vender e desmanchar ficam desligados, e o cadeado da peça da bolsa diz Destravar', () => {
    // Arrange
    const { game } = hero();
    const bag = { ...makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }), locked: true };
    game.char!.inventory.push(bag);
    game.apply({ type: 'compareItem', itemId: bag.id });
    const state = buildState(game, []);
    const it = state.inventory.at(-1)!;
    mount(state);

    // Act
    fireEvent.click(bagItem(it.id));
    const card = document.querySelector<HTMLElement>('#cmp-painel')!;

    // Assert
    expect((within(card).getByRole('button', { name: /^Vender por/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(card).getByRole('button', { name: /^Desmanchar por/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(card).getByRole('button', { name: 'Destravar a peça da bolsa' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(card).getByRole('button', { name: 'Destravar a peça da bolsa' }).querySelector('img')?.getAttribute('src')).toMatch(/cadeado/);
  });

  it('peça travada na bolsa mostra o cadeado de pixel art (sem emoji) e o nome acessível termina em Travado; a destravada não', () => {
    // Arrange
    const { game } = hero();
    game.char!.inventory.push({ ...makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }), locked: true });
    game.char!.inventory.push(makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 }));
    const state = buildState(game, []);
    const [locked, free] = state.inventory.slice(-2);

    // Act
    mount(state);
    const lockedEl = bagItem(locked!.id);
    const freeEl = bagItem(free!.id);

    // Assert
    const icon = lockedEl.querySelector('img.cadeado');
    expect(icon?.getAttribute('src')).toMatch(/cadeado/);
    expect(icon?.getAttribute('alt')).toBe('');
    expect(lockedEl.getAttribute('aria-label')).toMatch(/ · Travado$/);
    expect(lockedEl.textContent).not.toContain('🔒');
    expect(freeEl.querySelector('.cadeado')).toBeNull();
    expect(freeEl.getAttribute('aria-label')).not.toContain('Travado');
  });

  it('a carta de uma peça equipada mostra Desequipar e não compara', () => {
    // Arrange
    const { state } = hero();
    mount(state);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Arma: / }));

    // Assert
    const card = document.querySelector<HTMLElement>('.carta')!;
    expect(within(card).getByRole('button', { name: 'Desequipar' })).toBeTruthy();
    expect(card.querySelector('.comparar')).toBeNull();
  });
});

describe('Equipamento em pé ou no toque (achado R1: no toque, a prévia é a seleção)', () => {
  afterEach(() => document.documentElement.classList.remove('retrato'));

  it('em pé, passar o "mouse" do toque não abre carta nem prévia', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const { state, item } = withBagItem(true);
    mount(state);

    // Act
    fireEvent.mouseEnter(bagItem(item));
    fireEvent.focus(bagItem(item));

    // Assert
    expect(document.querySelector('.carta')).toBeNull();
    expect(document.querySelector('#cmp-painel')).toBeNull();
    expect(document.querySelectorAll('.numero .delta:not(.vazia)').length).toBe(0);
  });

  it('em pé, tocar escolhe a peça: a comparação abre como folha modal com fundo, e os números mostram a prévia dela', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    const { state, item } = withBagItem(true);
    mount(state);

    // Act
    fireEvent.click(bagItem(item));

    // Assert
    const sheet = document.querySelector<HTMLElement>('#cmp-painel.cmp-folha.fixa');
    expect(sheet?.getAttribute('aria-modal')).toBe('true');
    expect(document.querySelector('.cmp-fundo')).toBeTruthy();
    expect(sheet?.querySelector('.cmp-acoes .cmp-equipar')).toBeTruthy();
    expect(document.querySelectorAll('.numero .delta:not(.vazia)').length).toBeGreaterThan(0);
  });
});

// Helpers

function hero(): { game: Game; state: StateSnapshot } {
  setLang('pt-BR');
  const game = new Game(newGameState(7));
  game.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  game.apply({ type: 'skipOnboarding' });
  return { game, state: buildState(game, []) };
}

/** Uma cota de malha na bolsa; `compare`: o worker já mandou a comparação dela (no jogo, logo depois do toque). */
function withBagItem(compare = false): { state: StateSnapshot; item: string; slot: string } {
  const { game } = hero();
  const it = makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20 });
  game.char!.inventory.push(it);
  if (compare) game.apply({ type: 'compareItem', itemId: it.id });
  const state = buildState(game, []);
  return { state, item: it.id, slot: state.inventory.at(-1)!.cmp!.slot };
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

function mount(state: StateSnapshot, client: GameClient = fakeClient().client, played: SfxName[] = []): void {
  const sfx = { play: (n: SfxName) => { played.push(n); }, unlock: () => undefined };
  render(<RuntimeProvider value={{ client, sfx }}><EquipmentPanel state={state} /></RuntimeProvider>);
}

/** O nome que o leitor de tela lê: o aria-label, ou o texto sem o que é aria-hidden (a tecla "Esc" desenhada). */
function accessibleName(el: Element): string {
  const label = el.getAttribute('aria-label');
  if (label) return label;
  const walk = (n: Node): string => (n instanceof Element ? (n.getAttribute('aria-hidden') === 'true' ? '' : [...n.childNodes].map(walk).join('')) : n.textContent ?? '');
  return walk(el).trim();
}

function bagItem(id: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${id}"]`);
  if (!el) throw new Error(`item ${id} não está na bolsa`);
  return el;
}

/** Como o navegador faz quando o botão focado sai da tela: o foco volta para o body. */
function bagItemGone(id: string): void {
  if (document.activeElement?.getAttribute('data-item') === id) (document.activeElement as HTMLElement).blur();
}

function numbers(): { dano: string; vida: string; defesa: string } {
  const text = (k: string) => document.querySelector(`.numero.n-${k}`)?.textContent ?? '';
  return { dano: text('dano'), vida: text('vida'), defesa: text('defesa') };
}
