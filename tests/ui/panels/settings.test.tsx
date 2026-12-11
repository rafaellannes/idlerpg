// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import { setLang } from '../../../src/i18n';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { Heroes } from '../../../src/ui/panels/heroes';
import { SettingsPanel } from '../../../src/ui/panels/settings';
import { openWindow } from '../../../src/ui/nav';
import { prefs, setPrefs } from '../../../src/ui/prefs';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';
import { titleOpen } from '../../../src/ui/title';

afterEach(() => cleanup());

describe('SettingsPanel: laboratório de teste', () => {
  it('com o laboratório ligado, +5 níveis pede o comando ao worker', () => {
    // Arrange
    const { client, sent } = fakeClient(true);
    renderSettings(client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: /\+5 níveis/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'lab', what: 'levels' });
  });

  it('sem o laboratório, os botões não aparecem', () => {
    // Arrange
    const { client } = fakeClient(false);

    // Act
    renderSettings(client);

    // Assert
    expect(screen.queryByText('Laboratório de teste')).toBeNull();
  });
});

describe('SettingsPanel: automações', () => {
  it('deve mostrar a forja do Coração travada, com o que falta para liberar', () => {
    // Arrange
    const { client } = fakeClient(false);

    // Act
    renderSettings(client);

    // Assert
    expect(screen.getByText(/Para liberar: forje um Coração à mão em Mapas \(0 de 1\)/)).toBeTruthy();
    const sw = screen.getByRole('switch', { name: /Forja do Coração/ });
    expect(sw.hasAttribute('disabled')).toBe(true);
    expect(sw.closest('.op-selo')!.classList.contains('trancado')).toBe(true);
  });

  it('deve mostrar as regras da lista de compras com os limites dos dados', () => {
    // Arrange
    const { client } = fakeClient(false);

    // Act
    renderSettings(client, (g) => g.apply({ type: 'skipOnboarding' }));

    // Assert: fichas curtas que ligam e desligam, com a frase inteira no título
    const chip = screen.getByRole('button', { name: `Lascas acima de ${DATA.economy.shopList.shardReserve} em Cinza` });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(chip.title).toBe(`Lascas acima de ${DATA.economy.shopList.shardReserve} viram Cinza Arcana (o Coração sai delas)`);
  });

  it('desligar uma ficha da lista de compras manda a lista com ela desligada', () => {
    // Arrange
    const { client, sent } = fakeClient(false);
    renderSettings(client, (g) => g.apply({ type: 'skipOnboarding' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: /^Lascas acima de/ }));

    // Assert
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'setSettings', settings: { shopList: { shards: false, stock: true } } });
  });

  it('a automação ligada acende o selo; o critério de melhor é uma escolha do kit', () => {
    // Arrange
    const { client, sent } = fakeClient(false);
    const { container } = renderSettings(client, (g) => { g.apply({ type: 'skipOnboarding' }); g.apply({ type: 'setSettings', settings: { autoEquip: true } }); });

    // Act
    fireEvent.click(screen.getByRole('radio', { name: 'Mais dano' }));

    // Assert
    expect(screen.getByRole('switch', { name: /Equipar melhorias sozinho/ }).closest('.op-selo')!.classList.contains('ligado')).toBe(true);
    expect(sent).toEqual([{ type: 'setSettings', settings: { equipCriterion: 'dps' } }]);
    expect(container.querySelectorAll('input[type=checkbox], input[type=range], select').length).toBe(0);
  });
});

describe('SettingsPanel: apagar a Era', () => {
  it('só apaga depois de escrever APAGAR (maiúsculas ou minúsculas); Manter fecha sem apagar', () => {
    // Arrange
    let wiped = 0;
    const { client } = fakeClient(false);
    const c: GameClient = { ...client, wipe: () => { wiped++; } };
    renderSettings(c);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Apagar a Era e começar outra' }));
    const yes = screen.getByRole('button', { name: 'Apagar' });
    const disabledAtStart = yes.hasAttribute('disabled');
    fireEvent.input(screen.getByRole('textbox', { name: 'Para confirmar, escreva APAGAR' }), { target: { value: 'apaga' } });
    const disabledHalfway = screen.getByRole('button', { name: 'Apagar' }).hasAttribute('disabled');
    fireEvent.input(screen.getByRole('textbox', { name: 'Para confirmar, escreva APAGAR' }), { target: { value: 'apagar ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));

    // Assert
    expect({ disabledAtStart, disabledHalfway, wiped, open: screen.queryByRole('dialog') !== null }).toEqual({ disabledAtStart: true, disabledHalfway: true, wiped: 1, open: false });
  });

  it('Manter fecha a confirmação sem apagar', () => {
    // Arrange
    let wiped = 0;
    const { client } = fakeClient(false);
    renderSettings({ ...client, wipe: () => { wiped++; } });

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Apagar a Era e começar outra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manter' }));

    // Assert
    expect({ wiped, open: screen.queryByRole('dialog') !== null }).toEqual({ wiped: 0, open: false });
  });
});

describe('SettingsPanel: heróis da Era (escolher, criar e excluir ficam na abertura, F8)', () => {
  afterEach(() => { titleOpen.value = false; openWindow.value = null; });

  it('Opções mostra quantos heróis a Era tem, e "Ir para a abertura" fecha a janela e abre a abertura', () => {
    // Arrange
    const { client, sent } = fakeClient(false);
    openWindow.value = 'settings';
    const { container } = renderSettings(client);
    const text = container.querySelector('.op-herois p')?.textContent;

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Ir para a abertura' }));

    // Assert
    expect({
      text, gone: container.querySelector('.op-herois'),
      field: screen.queryByRole('textbox', { name: 'Nome do herói' }),
      title: titleOpen.value, window: openWindow.value, sent,
    }).toEqual({ text: expect.stringMatching(/^1 de \d+ heróis nesta Era\. Escolher, criar e excluir ficam na abertura\.$/), gone: null, field: null, title: true, window: null, sent: [] });
  });

  it('com Opções aberta por cima da abertura, o bloco some (a abertura já está atrás)', () => {
    // Arrange
    const { client } = fakeClient(false);
    titleOpen.value = true;

    // Act
    renderSettings(client);

    // Assert
    expect(screen.queryByRole('button', { name: 'Ir para a abertura' })).toBeNull();
  });
});

describe('Heroes (a escolha simples, plano B da abertura)', () => {
  it('o nome do herói novo usa o Campo do kit, e Enter cria o herói', () => {
    // Arrange
    const { client, sent } = fakeClient(false);
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    const { container } = render(<RuntimeProvider value={{ client, sfx: null }}><Heroes state={buildState(g, [])} /></RuntimeProvider>);
    const field = screen.getByRole('textbox', { name: 'Nome do herói' });

    // Act
    fireEvent.input(field, { target: { value: 'Brann' } });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nome do herói' }), { key: 'Enter' });

    // Assert
    expect(field.closest('.campo')).toBeTruthy();
    expect(container.querySelectorAll('input.input').length).toBe(0);
    expect(sent).toEqual([{ type: 'createChar', name: 'Brann', skipCampaign: false }]);
  });
});

describe('SettingsPanel: intensidade dos efeitos (pedido da F3)', () => {
  afterEach(() => setPrefs({ fxIntensity: 1 }));

  it('a corrente começa em 100% e as setas descem de 10 em 10 nas preferências (a arena lê fxIntensity)', () => {
    // Arrange
    const { client } = fakeClient(false);
    renderSettings(client);
    const slider = screen.getByRole('slider', { name: 'Intensidade dos efeitos' });
    const start = slider.getAttribute('aria-valuenow');

    // Act
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Intensidade dos efeitos' }), { key: 'ArrowLeft' });

    // Assert
    expect({ start, now: prefs.value.fxIntensity }).toEqual({ start: '100', now: 0.8 });
  });
});

describe('SettingsPanel: atalhos de uma tecla (achado A3, WCAG 2.1.4)', () => {
  afterEach(() => setPrefs({ singleKey: true }));

  it('a chave começa ligada e desligá-la guarda a escolha nas preferências', () => {
    // Arrange
    const { client } = fakeClient(false);
    renderSettings(client);
    const sw = screen.getByRole('switch', { name: /Atalhos de uma tecla/ });

    // Act
    fireEvent.click(sw);

    // Assert
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(prefs.value.singleKey).toBe(false);
  });
});

// Helpers

function fakeClient(lab: boolean): { client: GameClient; sent: Command[] } {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, lab, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  return { client, sent };
}

function renderSettings(client: GameClient, setup: (g: Game) => void = () => undefined) {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  setup(g);
  return render(<RuntimeProvider value={{ client, sfx: null }}><SettingsPanel state={buildState(g, [])} /></RuntimeProvider>);
}
