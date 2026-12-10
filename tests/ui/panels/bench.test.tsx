// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { MerchantEvent } from '../../../src/sim/events/merchant';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { BenchPanel, resetBenchTool } from '../../../src/ui/panels/bench';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { makeItem } from '../../sim/helpers';

afterEach(() => {
  cleanup();
  resetBenchTool();
});

describe('BenchPanel', () => {
  it('deve separar a bancada em Forjar, Mercador e Receitas', () => {
    // Arrange
    const { state } = forge();

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    for (const tab of ['Forjar', 'Mercador', 'Receitas']) expect(screen.getByRole('tab', { name: tab })).toBeTruthy();
  });

  it('escolher um item na coluna da esquerda pede benchSelect', () => {
    // Arrange
    const { state, weaponId } = forge(false);
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /Espada Curta/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'benchSelect', itemId: weaponId });
  });

  it('cada ferramenta mostra quanto o jogador tem do material', () => {
    // Arrange
    const { state } = forge();

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(screen.getByRole('radio', { name: /Polimento.*tem 3/ })).toBeTruthy();
  });

  it('escolher o Polimento mostra a chance de cada afixo subir e o botão usa a ferramenta escolhida', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /Polimento/ }));
    fireEvent.click(screen.getByRole('button', { name: /Usar Polimento/ }));

    // Assert
    expect(screen.getByText(/Chance de subir/)).toBeTruthy();
    expect(sent).toContainEqual({ type: 'craft', recipe: 'polish', itemId: weaponId });
  });

  it('a Têmpera mostra o dano base antes e depois', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /Têmpera/ }));

    // Assert
    expect(screen.getByText(/Dano .* → /)).toBeTruthy();
  });

  it('depois de forjar mostra o antes e depois com o ganho de DPS do item equipado', () => {
    // Arrange
    const { state } = forge(true, (g) => {
      g.apply({ type: 'craft', recipe: 'polish', itemId: g.char!.equipment.weapon!.id });
    });

    // Act
    renderBench(state, fakeClient().client);

    // Assert
    expect(screen.getByText('Antes')).toBeTruthy();
    expect(screen.getByText('Depois')).toBeTruthy();
    expect(screen.getByText(/DPS [+−±-]/)).toBeTruthy();
  });

  it('Afinar: escolher o afixo na lista do item e usar pede a forja com esse afixo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const affix = state.bench!.item.affixes[0]!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /Afinar/ }));
    fireEvent.click(screen.getAllByRole('radio', { name: /T\d → T\d|T\d/ }).find((b) => b.closest('.bc-afixos'))!);
    fireEvent.click(screen.getByRole('button', { name: /Usar Afinar/ }));

    // Assert
    expect(screen.getByText(/Calor/, { selector: '.bc-calor span' })).toBeTruthy();
    expect(sent).toContainEqual({ type: 'craft', recipe: 'refine', itemId: weaponId, affixId: affix.id });
  });

  it('Afinar: afixo já no teto do nível do item aparece como teto, não como subida', () => {
    // Arrange
    const { state } = forge(true, (g) => { for (const a of g.char!.equipment.weapon!.affixes) a.tier = 3; });
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /Afinar/ }));

    // Assert
    expect(screen.getAllByText('T3 · teto').length).toBe(state.bench!.item.affixes.length);
    expect(screen.queryByText(/T3 → T2/)).toBeNull();
  });

  it('Reforja: Prender um afixo pede o Grampo nesse afixo', () => {
    // Arrange
    const { state, weaponId } = forge();
    const { client, sent } = fakeClient();
    renderBench(state, client);
    const affix = state.bench!.item.affixes[1]!;

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /Reforja/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Prender' })[1]!);

    // Assert
    expect(sent).toContainEqual({ type: 'setClamp', itemId: weaponId, affixId: affix.id });
  });

  it('o Mercador vende os materiais e mostra a carteira', () => {
    // Arrange
    const { state } = forge();
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));

    // Assert
    expect(screen.getAllByRole('button', { name: /Comprar/ }).length).toBeGreaterThan(0);
  });

  it('o Mercador mostra a taxa fixa de cada troca e troca tudo de uma vez', () => {
    // Arrange
    const { state } = forge(false, (g) => g.eco.grant('ascension', 4, 'teste'));
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));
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
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));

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
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));
    const offer = state.merchant!.offers[0]!;

    // Act
    fireEvent.click(within(document.querySelector<HTMLElement>('.bc-errante')!).getAllByRole('button')[0]!);

    // Assert
    expect(screen.getByText('Mercador Errante (neste mapa)')).toBeTruthy();
    expect(sent).toContainEqual({ type: 'merchantBuy', index: offer.index });
  });

  it('a barra de Calor oferece Avivar com o preço quando o item não está cheio, e pede a receita ao worker', () => {
    // Arrange
    const { state, weaponId } = forge(true, (g) => {
      const w = g.char!.equipment.weapon!;
      w.heat = 0;
      g.eco.grant('gold', 1_000_000, 'teste');
    });
    const { client, sent } = fakeClient();
    renderBench(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Avivar \(/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'craft', recipe: 'kindle', itemId: weaponId });
  });

  it('a aposta mostra a chance de cada raridade antes e aposta no espaço escolhido', () => {
    // Arrange
    const { state } = forge(false, (g) => g.char!.progress.cleared.push('z1'));
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));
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
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));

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
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));
    const now = within(document.querySelector<HTMLElement>('.bc-aposta')!).queryByText('Primoroso garantido nesta aposta');
    unmount();
    renderBench(patio, client);
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));

    // Assert
    expect(now).toBeTruthy();
    expect(within(document.querySelector<HTMLElement>('.bc-aposta')!).queryByText(/Primoroso garantido/)).toBeNull();
  });

  it('o Mercador troca 3 Insígnias iguais pela escolhida', () => {
    // Arrange
    const { state } = forge(false, (g) => g.eco.grant('ins:brutality', 5, 'teste'));
    const { client, sent } = fakeClient();
    renderBench(state, client);
    fireEvent.click(screen.getByRole('tab', { name: 'Mercador' }));

    // Act
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Receber 1' })).getByRole('radio', { name: 'Insígnia do Sangramento' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trocar 3 por 1' }));

    // Assert
    expect(sent).toContainEqual({ type: 'trade', id: 'insignia', times: 1, from: 'brutality', to: 'bleed' });
  });
});

describe('BenchPanel: títulos em sequência (achado A5, heading-order)', () => {
  it.each(['Forjar', 'Mercador', 'Receitas'])('na aba %s nenhum título pula de nível abaixo do título da janela (h2)', (tab) => {
    // Arrange
    const { state } = forge(true, (g) => { g.apply({ type: 'craft', recipe: 'temper', itemId: g.char!.equipment.weapon!.id }); });
    renderBench(state, fakeClient().client);

    // Act
    fireEvent.click(screen.getByRole('tab', { name: tab }));
    const levels = [2, ...[...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]))];

    // Assert
    const jumps = levels.flatMap((l, i) => (i > 0 && l > (levels[i - 1] ?? 2) + 1 ? [`h${levels[i - 1]} → h${l}`] : []));
    expect(jumps).toEqual([]);
  });
});

// Helpers

function forge(select = true, after: (g: Game) => void = () => undefined): { state: StateSnapshot; weaponId: string } {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.eco.grant('ash', 100, 'teste');
  if (select) g.apply({ type: 'benchSelect', itemId: w.id });
  after(g);
  return { state: buildState(g, []), weaponId: w.id };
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
