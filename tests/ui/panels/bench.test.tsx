// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang, t } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { MerchantEvent } from '../../../src/sim/events/merchant';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { BenchPanel, resetBenchTool } from '../../../src/ui/panels/bench';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { makeItem } from '../../sim/helpers';
import { generateUnique } from '../../../src/sim/items';
import { rarityLabel } from '../../../src/ui/format';

afterEach(() => {
  cleanup();
  resetBenchTool();
});

describe('BenchPanel: a forja (esqueleto aprovado, docs/auditoria/2026-12-10-ui/prototipo-bancada)', () => {
  it('sem peça na bigorna, a arma sobe sozinha (benchSelect)', () => {
    // Arrange
    const { state, weaponId } = forge(false);
    const { client, sent } = fakeClient();

    // Act
    renderBench(state, client);

    // Assert
    expect(sent).toContainEqual({ type: 'benchSelect', itemId: weaponId });
  });

  it('clicar numa peça embaixo a põe na bigorna (benchSelect)', () => {
    // Arrange
    const { state } = forge(true, (g) => g.char!.inventory.push(makeItem({ rarity: 1, baseId: 'hand_axe', ilvl: 12 })));
    const bagId = state.inventory[0]!.id;
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(document.querySelector<HTMLElement>(`.bc-pecas [data-item="${bagId}"]`)!);

    // Assert
    expect(sent).toContainEqual({ type: 'benchSelect', itemId: bagId });
  });

  it('as peças separam o que está na heroína do que está na bolsa, e a da bigorna fica marcada', () => {
    // Arrange
    const { state, weaponId } = forge(true, (g) => g.char!.inventory.push(makeItem({ rarity: 1, baseId: 'hand_axe', ilvl: 12 })));

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    const worn = document.querySelector<HTMLElement>('.g-heroina')!;
    const bag = document.querySelector<HTMLElement>('.g-bolsa')!;
    expect(worn.querySelector(`[data-item="${weaponId}"]`)?.getAttribute('aria-pressed')).toBe('true');
    expect(bag.querySelectorAll('.item').length).toBe(1);
  });

  it('cada ferramenta da prateleira diz o material e quanto o jogador tem', () => {
    // Arrange
    const { state } = forge();

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(screen.getByRole('radio', { name: 'Polimento: Óleo de Polimento, tem 3' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Têmpera: Cinza Arcana, tem/ })).toBeTruthy();
  });

  it('a prateleira anda com as setas, como um grupo de rádio', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);
    const polish = screen.getByRole('radio', { name: /^Polimento/ });

    // Act
    fireEvent.keyDown(polish, { key: 'ArrowDown' });

    // Assert
    expect(screen.getByRole('radio', { name: /^Têmpera/ }).getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: /^Têmpera/ }));
  });

  it('com o foco numa ferramenta, a carta dela mostra a receita (o que fazia a aba Receitas)', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);
    const temper = screen.getByRole('radio', { name: /^Têmpera/ });

    // Act
    fireEvent.focus(temper);

    // Assert
    expect(screen.getByRole('tooltip').textContent).toContain(t('recipeDesc.temper'));
    expect(temper.getAttribute('aria-describedby')).toBe('carta-bancada');
  });

  it('Polimento: a chance de cada valor subir aparece ao lado do afixo, e o botão e a peça usam o Óleo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const chance = Math.round(state.bench!.polish.find((p) => p.id === state.bench!.item.affixes[0]!.id)!.improve * 100);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Usar o Óleo de Polimento' }));
    fireEvent.click(screen.getByRole('button', { name: /^Peça na bigorna/ }));

    // Assert
    expect(document.querySelectorAll('.bc-carta .bc-chance')[state.bench!.item.implicits.length]!.textContent).toContain(`${chance}%`);
    expect(sent.filter((c) => c.type === 'craft')).toEqual([
      { type: 'craft', recipe: 'polish', itemId: weaponId },
      { type: 'craft', recipe: 'polish', itemId: weaponId },
    ]);
  });

  it('sem material, bater na peça não pede a forja e o botão fica apagado', () => {
    // Arrange
    const { state } = forge(true, (g) => g.eco.spend([{ kind: 'polish', amount: 3 }], 'teste'));
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Peça na bigorna/ }));

    // Assert
    expect(sent.filter((c) => c.type === 'craft')).toEqual([]);
    expect((screen.getByRole('button', { name: 'Usar o Óleo de Polimento' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('radio', { name: /^Polimento/ }).classList.contains('falta')).toBe(true);
  });

  it('Têmpera: mostra o dano antes e depois e a prévia nos três números (a peça está na heroína)', () => {
    // Arrange
    const { state } = forge(true, () => undefined, 'exile_blade');
    renderBench(state, fakeClient().client);
    const d = state.bench!.temper!.delta!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Têmpera/ }));

    // Assert
    expect(screen.getByText(/^Dano .* → /)).toBeTruthy();
    expect(d.dps).toBeGreaterThan(0);
    expect(document.querySelector('.n-dano .delta')!.textContent).toBe(`▲${d.dps}`);
  });

  it('o resultado da forja aparece nos três números só depois de forjar, não ao abrir a tela', () => {
    // Arrange
    const id = { v: '' };
    const g0 = forgeGame(true, () => undefined, 'exile_blade');
    id.v = g0.char!.equipment.weapon!.id;
    const before = buildState(g0, []);
    g0.apply({ type: 'craft', recipe: 'temper', itemId: id.v });
    const after = buildState(g0, []);
    const { client } = fakeClient();

    // Act
    const { rerender } = renderBench(before, client);
    const quiet = document.querySelector('.n-dano .delta')!.className;
    rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);

    // Assert
    expect(quiet).toContain('vazia');
    expect(document.querySelector('.n-dano .delta')!.textContent).toBe(`▲${after.bench!.last!.delta!.dps}`);
    expect(document.querySelector('.bc-peca-arte')!.classList.contains('golpe')).toBe(true);
  });

  it('depois de forjar, o foco do teclado fica na peça e os afixos que mudaram piscam', () => {
    // Arrange
    const g = forgeGame();
    const id = g.char!.equipment.weapon!.id;
    const before = buildState(g, []);
    g.apply({ type: 'craft', recipe: 'polish', itemId: id });
    const after = buildState(g, []);
    const { client } = fakeClient();
    const { rerender } = renderBench(before, client);
    const piece = screen.getByRole('button', { name: /^Peça na bigorna/ });
    piece.focus();

    // Act
    rerender(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={after} /></RuntimeProvider>);

    // Assert
    const changed = after.bench!.item.affixes.filter((a, i) => a.value !== before.bench!.item.affixes[i]!.value).length;
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Peça na bigorna/ }));
    expect(changed).toBeGreaterThan(0);
    expect(document.querySelectorAll('.bc-afixos .novo1').length).toBe(changed);
  });

  it('ao abrir a tela com uma forja antiga, nada pisca nem mostra ▲', () => {
    // Arrange
    const { state } = forge(true, (g) => { g.apply({ type: 'craft', recipe: 'polish', itemId: g.char!.equipment.weapon!.id }); });

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(state.bench!.last).not.toBeNull();
    expect(document.querySelector('.bc-peca-arte')!.classList.contains('golpe')).toBe(false);
    expect(document.querySelectorAll('.bc-afixos .novo0, .bc-afixos .novo1').length).toBe(0);
  });

  it('Afinar: o afixo que pode subir vira botão e um clique afina esse afixo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const target = state.bench!.refine.find((r) => r.ok)!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Afinar/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Afinar .*: T\d → T\d$/ })[state.bench!.refine.filter((r) => r.ok).indexOf(target)]!);

    // Assert
    expect(sent).toContainEqual({ type: 'craft', recipe: 'refine', itemId: weaponId, affixId: target.affixId });
    expect((screen.getByRole('button', { name: 'Escolha o afixo acima' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('Afinar: afixo no teto do nível do item não pulsa nem vira botão', () => {
    // Arrange
    const { state } = forge(true, (g) => { for (const a of g.char!.equipment.weapon!.affixes) a.tier = 3; });
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Afinar/ }));

    // Assert
    expect(screen.queryAllByRole('button', { name: /^Afinar / })).toEqual([]);
    expect(screen.getAllByText('teto').length).toBe(state.bench!.item.affixes.length);
  });

  it('Afinar: o Calor que o próximo uso pode gastar aparece listrado', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Afinar/ }));

    // Assert
    expect(document.querySelectorAll('.bc-chamas i.gasta').length).toBeGreaterThan(0);
    expect(screen.getByRole('meter').getAttribute('aria-label')).toMatch(/o próximo uso gasta até \d+/);
  });

  it('Reforja: o Grampo ao lado do afixo pede setClamp nesse afixo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const affix = state.bench!.item.affixes[1]!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Reforja/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Prender com o Grampo/ })[1]!);

    // Assert
    expect(sent).toContainEqual({ type: 'setClamp', itemId: weaponId, affixId: affix.id });
  });

  it('Reforja: o afixo preso aparece preso e a prévia diz que ele fica', () => {
    // Arrange
    const { state } = forge(true, (g) => {
      const w = g.char!.equipment.weapon!;
      g.apply({ type: 'setClamp', itemId: w.id, affixId: w.affixes[0]!.id });
    });
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Reforja/ }));

    // Assert
    expect(screen.getAllByRole('button', { name: /^Prender com o Grampo/ })[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/fica igual; os outros afixos saem/)).toBeTruthy();
  });

  it('a carta da peça mostra os espaços livres que a raridade ainda aceita', () => {
    // Arrange
    const { state } = forge();

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(screen.queryAllByText('espaço livre').length).toBe(state.bench!.maxAffixes - state.bench!.item.affixes.length);
  });

  it('Abrasado na bigorna: a etiqueta da peça, a mecânica dela e as ferramentas que ele recusa apagadas', () => {
    // Arrange
    const uid = DATA.uniques.uniques.find((u) => u.slot === 'weapon')!.id;
    const { state } = forge(true, (g) => {
      const u = generateUnique({ id: 'abrasado-teste', uniqueId: uid, seed: 7, level: 20, src: 'teste', tick: 0, era: 1 });
      g.char!.equipment.weapon = u;
      g.apply({ type: 'benchSelect', itemId: u.id });
    });

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(state.bench!.item.rarity).toBe(3);
    expect(document.querySelector('.bc-carta .carta-base')!.textContent).toContain(rarityLabel(state.bench!.item));
    expect(document.querySelector('.bc-carta .item-unique')).toBeTruthy();
    for (const tool of ['Ascensão', 'Reforja', 'Afinar']) expect(screen.getByRole('radio', { name: new RegExp(`^${tool}`) }).classList.contains('falta')).toBe(true);
    expect(screen.queryByRole('button', { name: /^Avivar por / })).toBeNull();
    expect(screen.getByText('esta peça não tem Calor')).toBeTruthy();
  });

  it('o Calor oferece Avivar com o preço quando a peça não está cheia, e pede a receita ao worker', () => {
    // Arrange
    const { state, weaponId } = forge(true, (g) => {
      g.char!.equipment.weapon!.heat = 0;
      g.eco.grant('gold', 1_000_000, 'teste');
    });
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Avivar por / }));

    // Assert
    expect(sent).toContainEqual({ type: 'craft', recipe: 'kindle', itemId: weaponId });
  });

  it('o botão Mercador abre o Mercador (provisório) e Voltar à forja volta', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);

    // Act
    openVendor();
    const vendor = !!document.querySelector('.bc-mercador');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à forja' }));

    // Assert
    expect(vendor).toBe(true);
    expect(document.querySelector('.forja')).toBeTruthy();
  });

  it('toda ferramenta tem nome, texto do botão e material com texto (chaves montadas em tempo de execução)', () => {
    // Arrange
    const tools = ['polish', 'temper', 'ascension', 'reforge', 'refine'];

    // Act
    const missing = tools.flatMap((k) => [`recipe.${k}`, `recipeDesc.${k}`, `bench.use.${k}`]).filter((k) => t(k) === k);

    // Assert
    expect(missing).toEqual([]);
  });
});

describe('BenchPanel: Mercador provisório', () => {
  it('o Mercador vende os materiais e mostra a carteira', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);

    // Act
    openVendor();

    // Assert
    expect(screen.getAllByRole('button', { name: /Comprar/ }).length).toBeGreaterThan(0);
  });

  it('o Mercador mostra a taxa fixa de cada troca e troca tudo de uma vez', () => {
    // Arrange
    const { state } = forge(false, (g) => g.eco.grant('ascension', 4, 'teste'));
    const { client, sent } = fakeClient();
    renderBench(state, client);
    openVendor();
    const row = screen.getByText('1 Pedra de Ascensão → 8 Cinza Arcana').closest('li')!;

    // Act
    fireEvent.click(within(row).getByRole('button', { name: 'Trocar tudo (4)' }));

    // Assert
    expect(sent).toContainEqual({ type: 'trade', id: 'ascensionAsh', times: 4 });
  });

  it('o Mercador mostra o estoque da área e compra a peça escolhida pelo preço dela', () => {
    // Arrange
    const { state } = forge(false);
    const second = state.shop.items[1]!;
    const { client, sent } = fakeClient();
    renderBench(state, client);
    openVendor();

    // Act
    fireEvent.click(document.querySelectorAll<HTMLElement>('.bc-estoque-grade .slot')[1]!);
    fireEvent.click(screen.getByRole('button', { name: `Comprar por ${second.price.toLocaleString('pt-BR')} Ouro` }));

    // Assert
    expect(screen.getByText('Estoque: Pátio em Cinzas')).toBeTruthy();
    expect(sent).toContainEqual({ type: 'shopBuy', area: 'z1', index: 1 });
  });

  it('o Mercador mostra as ofertas do Mercador Errante do mapa e compra a escolhida', () => {
    // Arrange
    const { state } = forge(false, (g) => {
      g.tick();
      const m = new MerchantEvent(11, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
      m.onMapStart(g.run!);
      m.met = true;
      g.run!.events.push(m);
    });
    const { client, sent } = fakeClient();
    renderBench(state, client);
    openVendor();
    const offer = state.merchant!.offers[0]!;

    // Act
    fireEvent.click(within(document.querySelector<HTMLElement>('.bc-errante')!).getAllByRole('button')[0]!);

    // Assert
    expect(screen.getByText('Mercador Errante (neste mapa)')).toBeTruthy();
    expect(sent).toContainEqual({ type: 'merchantBuy', index: offer.index });
  });

  it('a aposta mostra a chance de cada raridade antes e aposta no espaço escolhido', () => {
    // Arrange
    const { state } = forge(false, (g) => g.char!.progress.cleared.push('z1'));
    const { client, sent } = fakeClient();
    renderBench(state, client);
    openVendor();
    const box = document.querySelector<HTMLElement>('.bc-aposta')!;

    // Act
    fireEvent.click(within(box).getByRole('radio', { name: 'Anel' }));
    fireEvent.click(within(box).getByRole('button', { name: /^Apostar em Anel/ }));

    // Assert
    for (const c of state.shop.gamble!.chances) expect(within(box).getByText(`${(Math.round(c.chance * 1000) / 10).toLocaleString('pt-BR')}%`)).toBeTruthy();
    expect(sent).toContainEqual({ type: 'gamble', area: state.shop.area, slot: 'ring' });
  });

  it('a aposta mostra quantas apostas faltam para o Primoroso garantido', () => {
    // Arrange
    const { state } = forge(false, (g) => {
      g.char!.progress.cleared.push('z1');
      g.apply({ type: 'shopView', area: 'z2' });
      g.s.pity['gamble:exquisite'] = DATA.economy.gamble.exquisite.guaranteeAt - 3;
    });
    const { client } = fakeClient();

    // Act
    renderBench(state, client);
    openVendor();

    // Assert
    expect(within(document.querySelector<HTMLElement>('.bc-aposta')!).getByText('Primoroso garantido em até 3 apostas')).toBeTruthy();
  });

  it('a aposta avisa quando a próxima é a garantida e não fala em garantia no Pátio', () => {
    // Arrange
    const ready = forge(false, (g) => {
      g.char!.progress.cleared.push('z1');
      g.apply({ type: 'shopView', area: 'z2' });
      g.s.pity['gamble:exquisite'] = DATA.economy.gamble.exquisite.guaranteeAt - 1;
    }).state;
    const patio = forge(false, (g) => { g.s.pity['gamble:exquisite'] = DATA.economy.gamble.exquisite.guaranteeAt - 1; }).state;
    const { client } = fakeClient();

    // Act
    const { unmount } = renderBench(ready, client);
    openVendor();
    const now = within(document.querySelector<HTMLElement>('.bc-aposta')!).queryByText('Primoroso garantido nesta aposta');
    unmount();
    renderBench(patio, client);
    openVendor();

    // Assert
    expect(now).toBeTruthy();
    expect(within(document.querySelector<HTMLElement>('.bc-aposta')!).queryByText(/Primoroso garantido/)).toBeNull();
  });

  it('o Mercador troca 3 Insígnias iguais pela escolhida', () => {
    // Arrange
    const { state } = forge(false, (g) => g.eco.grant('ins:brutality', 5, 'teste'));
    const { client, sent } = fakeClient();
    renderBench(state, client);
    openVendor();

    // Act
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Receber 1' })).getByRole('radio', { name: 'Insígnia do Sangramento' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trocar 3 por 1' }));

    // Assert
    expect(sent).toContainEqual({ type: 'trade', id: 'insignia', times: 1, from: 'brutality', to: 'bleed' });
  });
});

describe('BenchPanel: títulos em sequência (achado A5, heading-order)', () => {
  it.each(['forja', 'Mercador'])('na tela %s nenhum título pula de nível abaixo do título da tela (h2)', (view) => {
    // Arrange
    const { state } = forge(true, (g) => { g.apply({ type: 'craft', recipe: 'temper', itemId: g.char!.equipment.weapon!.id }); });
    renderBench(state, fakeClient().client);

    // Act
    if (view === 'Mercador') openVendor();
    const levels = [2, ...[...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]))];

    // Assert
    const jumps = levels.flatMap((l, i) => (i > 0 && l > (levels[i - 1] ?? 2) + 1 ? [`h${levels[i - 1]} → h${l}`] : []));
    expect(jumps).toEqual([]);
  });
});

// Helpers

function forgeGame(select = true, after: (g: Game) => void = () => undefined, baseId = 'short_sword'): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const w = makeItem({ rarity: 2, baseId, ilvl: 20 });
  g.char!.equipment.weapon = w;
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.eco.grant('ash', 100, 'teste');
  if (select) g.apply({ type: 'benchSelect', itemId: w.id });
  after(g);
  return g;
}

function forge(select = true, after: (g: Game) => void = () => undefined, baseId = 'short_sword'): { state: StateSnapshot; weaponId: string } {
  const g = forgeGame(select, after, baseId);
  return { state: buildState(g, []), weaponId: g.char!.equipment.weapon!.id };
}

function openVendor(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Mercador' }));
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

function renderBench(state: StateSnapshot, client: GameClient) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><BenchPanel state={state} /></RuntimeProvider>);
}
