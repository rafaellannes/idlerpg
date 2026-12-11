// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { fmt, names, setLang, t } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { MerchantEvent } from '../../../src/sim/events/merchant';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { MerchantPanel, MerchantPocket, resetMerchant } from '../../../src/ui/panels/merchant';
import { confirmRequest, RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { makeItem } from '../../sim/helpers';

afterEach(() => {
  cleanup();
  resetMerchant();
  confirmRequest.value = null;
});

describe('MerchantPanel: estoque e Mercador Errante (esqueleto aprovado, docs/auditoria/2026-12-10-ui/prototipo-mercador)', () => {
  it('um clique escolhe a peça do estoque e o botão compra essa peça pelo preço dela', () => {
    // Arrange
    const { state } = shop();
    const second = state.shop.items[1]!;
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const tiles = document.querySelectorAll<HTMLElement>('.mc-peca');

    // Act
    fireEvent.click(tiles[1]!);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Comprar .* por ${second.price.toLocaleString('pt-BR')}$`) }));

    // Assert
    expect(tiles[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(sent).toEqual([{ type: 'shopBuy', area: state.shop.area, index: second.index }]);
  });

  it('o botão de comprar fica à vista desde o começo, com a primeira peça à venda e o preço dela', () => {
    // Arrange
    const { state } = shop();
    const first = state.shop.items.find((e) => !e.bought)!;
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const buy = screen.getByRole('button', { name: new RegExp(`^Comprar .* por ${first.price.toLocaleString('pt-BR')}$`) });

    // Act
    fireEvent.click(buy);

    // Assert
    expect(sent).toEqual([{ type: 'shopBuy', area: state.shop.area, index: first.index }]);
  });

  it('sem ouro, o botão de comprar fica apagado e diz o motivo', () => {
    // Arrange
    const { state } = shop((g) => g.eco.spend([{ kind: 'gold', amount: g.eco.balance('gold') }], 'teste'));

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    const buy = document.querySelector<HTMLButtonElement>('.mc-comprar .acao-btn')!;
    expect(buy.disabled).toBe(true);
    expect(document.querySelector('.mc-falta')?.textContent).toBe('Falta ouro: você tem 0');
    expect(buy.getAttribute('aria-label')).toMatch(/\. Falta ouro: você tem 0$/);
  });

  it('a dica combina com o aparelho: dois cliques no computador, o botão no toque', () => {
    // Arrange
    const { state } = shop();
    const real = window.matchMedia;

    // Act
    const { unmount } = renderMerchant(state, fakeClient().client);
    const mouse = screen.getByText(/dois cliques compram direto/).textContent;
    unmount();
    window.matchMedia = ((q: string) => ({ matches: q.includes('coarse') || q.includes('hover: none'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
    renderMerchant(state, fakeClient().client);
    const touch = document.querySelector('.mc-comprar .mc-sub')?.textContent ?? '';
    window.matchMedia = real;

    // Assert
    expect(mouse).toBe('Clique numa peça para escolher; dois cliques compram direto.');
    expect(touch).toBe('Toque numa peça para ver a carta e os números; o botão compra.');
  });

  it('a peça de reserva do botão não liga a prévia nos três números; a escolhida liga', () => {
    // Arrange
    const { state } = shop();
    const i = state.shop.items.findIndex((e) => !e.bought && e.item.cmp !== null && e.item.cmp.delta.dps !== 0);
    renderMerchant(state, fakeClient().client);
    const before = document.querySelector('.n-dano .delta')!.className;

    // Act
    fireEvent.click(document.querySelectorAll<HTMLElement>('.mc-peca')[i]!);

    // Assert
    expect(i).toBeGreaterThanOrEqual(0);
    expect(before).toContain('vazia');
    expect(document.querySelector('.n-dano .delta')!.className).not.toContain('vazia');
  });

  it('dois cliques numa peça do estoque compram direto', () => {
    // Arrange
    const { state } = shop();
    const first = state.shop.items[0]!;
    const { client, sent } = fakeClient();
    renderMerchant(state, client);

    // Act
    fireEvent.dblClick(document.querySelectorAll<HTMLElement>('.mc-peca')[0]!);

    // Assert
    expect(sent).toContainEqual({ type: 'shopBuy', area: state.shop.area, index: first.index });
  });

  it('a peça do estoque diz o nome, a raridade e o preço; a vendida diz que foi vendida', () => {
    // Arrange
    const { state } = shop();
    const sold = { ...state, shop: { ...state.shop, items: state.shop.items.map((e, i) => (i === 0 ? { ...e, bought: true } : e)) } };

    // Act
    renderMerchant(sold, fakeClient().client);

    // Assert
    const tiles = document.querySelectorAll<HTMLElement>('.mc-peca');
    expect(tiles[0]!.getAttribute('aria-label')).toMatch(/, vendida$/);
    expect(tiles[1]!.getAttribute('aria-label')).toMatch(/\(Encantado|Primoroso|Comum\), [\d.]+ de ouro$/);
  });

  it('o estoque mostra quando renova e troca de área pelas abas', () => {
    // Arrange
    const { state } = shop((g) => g.char!.progress.cleared.push('z1'));
    const { client, sent } = fakeClient();
    renderMerchant(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Salão da Geada' }));

    // Assert
    expect(screen.getByText(`renova em ${state.shop.refreshIn} mapas`)).toBeTruthy();
    expect(sent).toContainEqual({ type: 'shopView', area: 'z2' });
  });

  it('o Mercador Errante aparece com as ofertas e, com mouse, um clique compra a oferta', () => {
    // Arrange
    const { state } = shop(withWanderer);
    const offer = state.merchant!.offers[0]!;
    const { client, sent } = fakeClient();
    renderMerchant(state, client);

    // Act
    fireEvent.click(within(document.querySelector<HTMLElement>('.mc-errante')!).getAllByRole('button')[0]!);

    // Assert
    expect(screen.getByRole('heading', { name: 'Mercador Errante' })).toBeTruthy();
    expect(sent).toContainEqual({ type: 'merchantBuy', index: offer.index });
  });

  it('sem o Errante no mapa, a seção dele não aparece', () => {
    // Arrange
    const { state } = shop();

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    expect(state.merchant).toBeNull();
    expect(document.querySelector('.mc-errante')).toBeNull();
  });

  it('a peça sob o mouse mostra a carta e a prévia nos três números (a do worker)', () => {
    // Arrange
    const { state } = shop();
    const e = state.shop.items.find((x) => x.item.cmp && x.item.cmp.delta.dps !== 0) ?? state.shop.items[0]!;
    renderMerchant(state, fakeClient().client);
    const tile = document.querySelectorAll<HTMLElement>('.mc-peca')[state.shop.items.indexOf(e)]!;

    // Act
    fireEvent.mouseEnter(tile);

    // Assert
    const d = e.item.cmp!.delta;
    expect(screen.getByRole('tooltip')).toBeTruthy();
    const shown = document.querySelector('.n-dano .delta')!;
    expect(shown.textContent).toBe(d.dps === 0 ? '▲0' : `${d.dps > 0 ? '▲' : '▼'}${Math.abs(d.dps).toLocaleString('pt-BR')}`);
  });
});

describe('MerchantPanel: aposta', () => {
  it('mostra a chance de cada raridade do espaço escolhido e aposta nele', () => {
    // Arrange
    const { state } = shop((g) => g.char!.progress.cleared.push('z1'));
    const gb = state.shop.gamble!;
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const box = document.querySelector<HTMLElement>('.mc-aposta')!;

    // Act
    fireEvent.click(within(box).getByRole('radio', { name: 'Anel' }));
    fireEvent.click(within(box).getByRole('button', { name: `Apostar ${gb.price.toLocaleString('pt-BR')} num Anel` }));

    // Assert
    const table = gb.bySlot.ring?.chances ?? gb.chances;
    for (const c of table) expect(within(box).getByText(`${(Math.round(c.chance * 1000) / 10).toLocaleString('pt-BR')}%`)).toBeTruthy();
    expect(sent).toContainEqual({ type: 'gamble', area: state.shop.area, slot: 'ring' });
  });

  it('os espaços andam com as setas, como um grupo de rádio', () => {
    // Arrange
    const { state } = shop();
    renderMerchant(state, fakeClient().client);
    const weapon = screen.getByRole('radio', { name: 'Arma' });

    // Act
    fireEvent.keyDown(weapon, { key: 'ArrowRight' });

    // Assert
    const next = screen.getByRole('radio', { name: t(`slot.${state.shop.gamble!.slots[1]}`) });
    expect(next.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(next);
  });

  it('a garantia de Primoroso aparece em gomos com quantas apostas faltam', () => {
    // Arrange
    const { state } = shop((g) => {
      g.char!.progress.cleared.push('z1');
      g.apply({ type: 'shopView', area: 'z2' });
      g.s.pity['gamble:exquisite'] = DATA.economy.gamble.exquisite.guaranteeAt - 3;
    });

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/garantido em 3/)).toBeTruthy();
    expect(document.querySelectorAll('.mc-gomos i.cheio').length).toBe(DATA.economy.gamble.exquisite.guaranteeAt - 3);
  });

  it('avisa quando a próxima é a garantida, e no Pátio diz que ali não sai Primoroso', () => {
    // Arrange
    const ready = shop((g) => {
      g.char!.progress.cleared.push('z1');
      g.apply({ type: 'shopView', area: 'z2' });
      g.s.pity['gamble:exquisite'] = DATA.economy.gamble.exquisite.guaranteeAt - 1;
    }).state;
    const patio = shop().state;

    // Act
    const { unmount } = renderMerchant(ready, fakeClient().client);
    const now = screen.queryByText(/garantido nesta aposta/);
    unmount();
    renderMerchant(patio, fakeClient().client);

    // Assert
    expect(now).toBeTruthy();
    expect(screen.getByText('Nesta área não sai Primoroso.')).toBeTruthy();
  });

  it('ao abrir a tela depois de uma aposta, a peça antiga não gira de novo', () => {
    // Arrange
    const g = shopGame((x) => x.char!.progress.cleared.push('z1'));
    g.apply({ type: 'gamble', area: 'z1', slot: 'weapon' });

    // Act
    renderMerchant(buildState(g, []), fakeClient().client);

    // Assert
    expect(buildState(g, []).shop.gamble!.last).not.toBeNull();
    expect(screen.getByText('A peça aparece aqui')).toBeTruthy();
  });

  it('a peça sorteada gira e para na raridade que o worker sorteou', async () => {
    // Arrange
    const g = shopGame((x) => x.char!.progress.cleared.push('z1'));
    const before = buildState(g, []);
    const { client } = fakeClient();
    const { rerender } = renderMerchant(before, client);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Apostar / })); });
    g.apply({ type: 'gamble', area: before.shop.area, slot: 'weapon' });
    g.touch(); // o worker conta uma revisão nova depois do comando
    const after = buildState(g, []);
    const item = after.shop.gamble!.last!.item;

    // Act
    await act(async () => { rerender(<RuntimeProvider value={{ client, sfx: null }}><MerchantPanel state={after} /></RuntimeProvider>); });
    const spinning = document.querySelector('.mc-resultado')!.className;
    await act(async () => { await new Promise((r) => setTimeout(r, 1000)); });

    // Assert
    expect(spinning).toContain('gira');
    expect(document.querySelector('.mc-resultado')!.className).toContain(`r${item.rarity}`);
    expect(screen.getByRole('img', { name: new RegExp(item.rarity === 0 ? 'Comum' : item.rarity === 1 ? 'Encantad' : 'Primoros') })).toBeTruthy();
  });
});

describe('MerchantPanel: balcão', () => {
  it('compra um material pelo preço do botão', () => {
    // Arrange
    const { state } = shop();
    const { client, sent } = fakeClient();
    renderMerchant(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Comprar Óleo de Polimento por 600 de ouro' }));

    // Assert
    expect(sent).toContainEqual({ type: 'buy', id: 'polish' });
  });

  it('mostra a taxa fixa de cada troca e troca tudo de uma vez', () => {
    // Arrange
    const { state } = shop((g) => g.eco.grant('ascension', 4, 'teste'));
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const row = screen.getByText('1 Pedra de Ascensão → 8 Cinza Arcana').closest('li')!;

    // Act
    fireEvent.click(within(row).getByRole('button', { name: 'Tudo ×4' }));

    // Assert
    expect(sent).toContainEqual({ type: 'trade', id: 'ascensionAsh', times: 4 });
  });

  it('troca 3 Insígnias iguais pela escolhida na prateleira, com os medalhões do kit (dar 3 → receber 1)', () => {
    // Arrange
    const { state } = shop((g) => g.eco.grant('ins:brutality', 5, 'teste'));
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const give = screen.getByRole('group', { name: 'Dar 3' });
    const get = screen.getByRole('group', { name: 'Receber 1' });
    const before = screen.getByRole('button', { name: 'Escolha o que receber' }) as HTMLButtonElement;
    const beforeDisabled = before.disabled;

    // Act
    fireEvent.click(get.querySelector<HTMLElement>('[data-ins="bleed"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar 3 × Insígnia da Brutalidade por Insígnia do Sangramento' }));

    // Assert
    expect(beforeDisabled).toBe(true);
    expect(give.querySelector('[data-ins="brutality"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(get.querySelector('[data-ins="brutality"]')).toBeNull();
    expect(get.querySelectorAll('.ins-medalhao')).toHaveLength(state.trades.insignia.all.length - 1);
    expect(sent).toContainEqual({ type: 'trade', id: 'insignia', times: 1, from: 'brutality', to: 'bleed' });
    expect(screen.queryByRole('button', { name: 'Escolher' })).toBeNull();
  });

  it('sem 3 iguais, a troca diz o que falta e não mostra medalhões', () => {
    // Arrange
    const { state } = shop((g) => g.eco.grant('ins:brutality', 2, 'teste'));

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    expect(screen.getByText('Junte 3 Insígnias iguais para trocar por uma à escolha.')).toBeTruthy();
    expect(document.querySelector('.mc-ins-troca .ins-medalhao')).toBeNull();
  });

  it('prateleira de Insígnias: uma oferta de cada família com o que faz e "Cabe em" pelas skills da barra (vindo do worker); comprar manda buyShelf', () => {
    // Arrange
    const { state } = shop();
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const offers = [...document.querySelectorAll<HTMLElement>('.mc-ins-oferta')];
    const second = state.shop.shelf.offers[1]!;

    // Act
    fireEvent.click(within(offers[1]!).getByRole('button', { name: new RegExp(`^Comprar ${names.ins(second.id)} por ${fmt(state.shop.shelf.price)} de ouro$`) }));

    // Assert
    expect(offers.map((o) => o.className.match(/fam-(\w+)/)?.[1])).toEqual(['force', 'element', 'trigger']);
    state.shop.shelf.offers.forEach((o, i) => {
      expect(offers[i]!.querySelector('.mc-ins-nome')?.textContent).toBe(names.ins(o.id));
      expect(offers[i]!.querySelector('.mc-ins-cabe')?.textContent).toBe(o.fits.length ? `Cabe em: ${o.fits.map((s) => names.skill(s)).join(', ')}` : 'Não cabe em nenhuma skill da sua barra');
      expect(offers[i]!.querySelector('.mc-ins-diz')?.textContent).not.toMatch(/\{|ins\./);
    });
    expect(sent).toEqual([{ type: 'buyShelf', index: 1 }]);
  });

  it('prateleira: depois de levar a da rodada, as três ficam apagadas dizendo que já levou; sem ouro, apagadas com o motivo', () => {
    // Arrange
    const sold = shop((g) => { g.apply({ type: 'buyShelf', index: 0 }); }).state;
    const poor = shop((g) => { g.eco.spend([{ kind: 'gold', amount: g.eco.balance('gold') }], 'teste'); }).state;

    // Act
    renderMerchant(sold, fakeClient().client);
    const soldButtons = [...document.querySelectorAll<HTMLButtonElement>('.mc-ins-comprar')];
    cleanup();
    renderMerchant(poor, fakeClient().client);
    const poorButtons = [...document.querySelectorAll<HTMLButtonElement>('.mc-ins-comprar')];

    // Assert
    expect(sold.shop.shelf.sold).toBe(true);
    expect(soldButtons.every((b) => b.disabled && b.textContent === 'Levou a da rodada' && b.getAttribute('aria-label')!.endsWith('. Levou a da rodada'))).toBe(true);
    expect(poorButtons.every((b) => b.disabled && b.getAttribute('aria-label')!.includes('Falta ouro'))).toBe(true);
  });

  it('a venda antiga "Insígnia aleatória" saiu do balcão (as Insígnias vêm da prateleira)', () => {
    // Arrange
    const { state } = shop();

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    expect(state.vendor.map((v) => v.id)).toEqual(['polish', 'reforge', 'ascension']);
    expect(screen.queryByText(/Insígnia aleatória/)).toBeNull();
  });

  it('desmanchar em lote mostra quantas peças e a Cinza que rendem, e pede confirmação antes', () => {
    // Arrange
    const { state } = shop((g) => { for (let i = 0; i < 3; i++) g.char!.inventory.push(makeItem({ rarity: 0 })); });
    const b = state.disenchantBatch.find((x) => x.rarityMax === 0)!;
    const { client, sent } = fakeClient();
    renderMerchant(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: `Desmanchar Comuns da bolsa: ${b.count} peças, +${b.ash} Cinza` }));
    const asked = confirmRequest.value?.message ?? '';
    confirmRequest.value?.onYes();

    // Assert
    expect(b.count).toBe(3);
    expect(asked).toContain(`${b.ash} Cinza Arcana`);
    expect(sent).toContainEqual({ type: 'disenchantAll', rarityMax: 0 });
  });

  it('desmanchar em lote: as travadas da faixa ficam, e a linha mostra o cadeado com quantas (o número vem do worker)', () => {
    // Arrange: 2 Comuns soltas, 2 Comuns travadas e 1 Encantada travada
    const { state } = shop((g) => {
      for (let i = 0; i < 4; i++) g.char!.inventory.push({ ...makeItem({ rarity: 0 }), locked: i >= 2 });
      g.char!.inventory.push({ ...makeItem({ rarity: 1 }), locked: true });
    });
    const { client, sent } = fakeClient();
    renderMerchant(state, client);
    const [commons, magic] = [...document.querySelectorAll<HTMLElement>('.mc-linha')].filter((li) => li.textContent?.includes('Comuns da bolsa') || li.textContent?.includes('Encantados também'));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Desmanchar Comuns da bolsa: 2 peças, +'
      + `${state.disenchantBatch[0]!.ash} Cinza. 2 peças travadas ficam na bolsa` }));
    confirmRequest.value?.onYes();

    // Assert
    expect(state.disenchantBatch.map((b) => b.locked)).toEqual([2, 3]);
    expect(commons!.querySelector('.mc-travadas img')?.getAttribute('src')).toMatch(/cadeado/);
    expect(commons!.querySelector('.mc-travadas .so-leitor')?.textContent).toBe('2 peças travadas ficam na bolsa');
    expect(magic!.querySelector('.mc-travadas .num')?.textContent).toBe('3');
    expect(sent).toContainEqual({ type: 'disenchantAll', rarityMax: 0 });
  });

  it('sem travada na faixa, a linha do desmanche não mostra cadeado', () => {
    // Arrange
    const { state } = shop((g) => { g.char!.inventory.push(makeItem({ rarity: 0 })); });

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    expect(document.querySelector('.mc-travadas')).toBeNull();
    expect(screen.getByRole('button', { name: /^Desmanchar Comuns da bolsa: 1 peça, / }).getAttribute('aria-label')).not.toContain('travad');
  });

  it('sem peça para desmanchar, o botão fica apagado', () => {
    // Arrange
    const { state } = shop();

    // Act
    renderMerchant(state, fakeClient().client);

    // Assert
    expect(state.disenchantBatch.every((x) => x.count === 0)).toBe(true);
    for (const btn of screen.getAllByRole('button', { name: /^Desmanchar / })) expect((btn as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('MerchantPocket: carteira ao lado do título', () => {
  it('diz cada material com a quantidade e pisca o que mudou', () => {
    // Arrange
    const g = shopGame();
    const before = buildState(g, []);
    g.eco.grant('ash', 50, 'teste');
    const after = { ...buildState(g, []), rev: before.rev + 1 };
    const { client } = fakeClient();

    // Act
    const { rerender } = render(<RuntimeProvider value={{ client, sfx: null }}><MerchantPocket state={before} /></RuntimeProvider>);
    rerender(<RuntimeProvider value={{ client, sfx: null }}><MerchantPocket state={after} /></RuntimeProvider>);

    // Assert
    expect(screen.getByRole('list', { name: 'Carteira' })).toBeTruthy();
    const moved = [...document.querySelectorAll('.mc-bolso-mat.mexeu')].map((el) => el.textContent ?? '');
    expect(moved.length).toBe(1);
    expect(moved[0]).toContain('Cinza Arcana');
  });
});

describe('MerchantPanel: textos montados em tempo de execução e títulos', () => {
  it('todo espaço de aposta, material à venda e lote de desmanche tem texto', () => {
    // Arrange
    const slots = Object.keys(DATA.items.slotWeights);

    // Act
    const keys = [
      ...slots.flatMap((s) => [`merchant.gamble.do.${s}`, `slot.${s}`]),
      ...DATA.economy.vendor.map((v) => `vendor.${v.id}`),
      'merchant.scrap.0', 'merchant.scrap.1',
    ];

    // Assert
    expect(keys.filter((k) => t(k) === k)).toEqual([]);
  });

  it('nenhum título pula de nível abaixo do título da tela (h2)', () => {
    // Arrange
    const { state } = shop(withWanderer);

    // Act
    renderMerchant(state, fakeClient().client);
    const levels = [2, ...[...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]))];

    // Assert
    const jumps = levels.flatMap((l, i) => (i > 0 && l > (levels[i - 1] ?? 2) + 1 ? [`h${levels[i - 1]} → h${l}`] : []));
    expect(jumps).toEqual([]);
  });
});

// Helpers

function shopGame(after: (g: Game) => void = () => undefined): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.eco.grant('gold', 10000, 'teste');
  after(g);
  return g;
}

function shop(after: (g: Game) => void = () => undefined): { state: StateSnapshot } {
  return { state: buildState(shopGame(after), []) };
}

function withWanderer(g: Game): void {
  g.tick();
  const m = new MerchantEvent(11, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
  m.onMapStart(g.run!);
  m.met = true;
  g.run!.events.push(m);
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

function renderMerchant(state: StateSnapshot, client: GameClient) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><MerchantPanel state={state} /></RuntimeProvider>);
}
