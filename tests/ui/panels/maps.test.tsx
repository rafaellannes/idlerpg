// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { has, setLang, t } from '../../../src/i18n';
import { roman } from '../../../src/ui/format';
import { DATA } from '../../../src/sim/data';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { GLYPH_ICON } from '../../../src/ui/icons';
import { MapsPanel, mapsSubtitle, RULE_GLYPH } from '../../../src/ui/panels/maps';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

/** Tela de Mapas (F10c): rota, poço, destino com checks e Fervor, Covil e Rupturas (a antiga janela da Ruptura). */
describe('MapsPanel: Fervor do destino', () => {
  it('não deve mostrar o Fervor antes de os Círculos abrirem', () => {
    // Arrange
    const { state } = hero({ circles: false });

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.queryByRole('slider', { name: 'Fervor' })).toBeNull();
  });

  it('deve mostrar o Fervor do Círculo escolhido em brasas, com a chave do automático, sem controle nativo do navegador', () => {
    // Arrange
    const { state } = hero({ circles: true, fervor: 3 });

    // Act
    const { container } = renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByRole('slider', { name: 'Fervor' }).getAttribute('aria-valuenow')).toBe('3');
    expect(screen.getByRole('switch', { name: /Fervor automático/ })).toBeTruthy();
    expect(screen.getByText(/raro\(s\) por mapa/)).toBeTruthy();
    expect(container.querySelectorAll('select, input').length).toBe(0);
  });

  it('a seta para a direita nas brasas deve pedir setFervor com 1 ponto a mais no Círculo mostrado', () => {
    // Arrange
    const { state } = hero({ circles: true, fervor: 3 });
    const { client, sent } = fakeClient();
    renderMaps(state, client);

    // Act
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Fervor' }), { key: 'ArrowRight' });

    // Assert
    expect(sent).toContainEqual({ type: 'setFervor', circle: 2, level: 4 });
  });

  it('a chave deve ligar o Fervor automático de novo', () => {
    // Arrange
    const { state } = hero({ circles: true, fervor: 3 });
    const { client, sent } = fakeClient();
    renderMaps(state, client);

    // Act
    fireEvent.click(screen.getByRole('switch', { name: /Fervor automático/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'setFervorAuto', on: true });
  });

  it('o limite e a margem do automático vêm do worker, por Círculo', () => {
    // Arrange
    const { state } = hero({ circles: true, fervor: 0 });
    const b = state.maps!.fervor.byCircle.find((x) => x.n === 2)!;
    b.target = 7; // números do worker (a tela só mostra): limite 7, o automático 2 abaixo
    b.autoCap = 5;
    state.maps!.fervor.below = 2;

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/aguenta até o Fervor 7\. O automático para em 5, 2 abaixo/)).toBeTruthy();
  });
});

describe('MapsPanel: destino', () => {
  it('os checks mostram vida, dano e a resistência que o worker apontou como a pior', () => {
    // Arrange
    const { state } = hero({ circles: true });
    const card = state.maps!.circles.find((c) => c.n === 2)!.zones.find((z) => z.zone === 'z1')!;

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    const tiles = screen.getAllByRole('button', { name: /tem .*, precisa/ });
    const names = { resFire: 'Fogo', resCold: 'Frio', resLight: 'Raio' } as const;
    expect(card.worst).not.toBeNull();
    expect(tiles.map((b) => b.getAttribute('aria-label')!.split(':')[0])).toEqual(['Vida', 'Dano', names[card.worst!]]);
  });

  it('escolher outro anel mostra aquele Círculo e "Ir para cá" pede a confirmação quando um check falha', () => {
    // Arrange
    const { state } = hero({ circles: true });
    const { client } = fakeClient();
    renderMaps(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Círculo X,/ }));

    // Assert
    expect(screen.getByRole('heading', { name: 'Círculo X' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar mesmo assim.*A build falha em \d+ checks?: risco de morrer/ })).toBeTruthy();
  });

  it('mostra a chance de Abrasado do chefe do destino que vem do worker', () => {
    // Arrange
    const { state } = hero({ circles: true });
    const card = state.maps!.circles.find((c) => c.n === 2)!.zones.find((z) => z.zone === 'z1')!;
    card.unique = { chance: 0.125, guaranteeIn: 9, ids: ['x'] };

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/^Abrasado: 12,5% por vitória, garantido em até 9$/)).toBeTruthy();
  });

  it('o subtítulo diz onde a heroína está, com o Círculo e o Fervor', () => {
    // Arrange
    const { state } = hero({ circles: true, fervor: 3 });

    // Act
    const sub = mapsSubtitle(state);

    // Assert
    expect(sub).toBe('a heroína está em Pátio em Cinzas, Círculo II, Fervor 3');
  });
});

/** Regra de cada Círculo (achado D1, F4): o jogador vê o que muda antes de entrar. */
describe('MapsPanel: regra do Círculo', () => {
  it('o destino de cada Círculo mostra o nome e a descrição da regra, com os números dos dados e sem chave crua', () => {
    // Arrange
    const { state } = hero({ circles: true });
    renderMaps(state, fakeClient().client);

    for (const c of state.maps!.circles.filter((x) => x.rule)) {
      // Act
      fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^Círculo ${roman(c.n)},`) }));

      // Assert
      const line = screen.getByText(/^Regra:/);
      expect(line.textContent).toContain(t(`rule.${c.rule!}`));
      expect(line.textContent).not.toMatch(/\{\w+\}/);
    }
  });
});

describe('MapsPanel: segunda regra do Círculo', () => {
  it('mostra a segunda regra com quantos mapas faltam, e passa a dizer que já vale', () => {
    // Arrange
    const { state } = hero({ circles: true });
    const c = state.maps!.circles.find((x) => x.late)!;
    c.late = { ...c.late!, mapsLeft: 3 };
    const { unmount } = renderMaps(state, fakeClient().client);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^Círculo ${roman(c.n)},`) }));

    // Assert: falta
    const soon = screen.getByText(/Em mais 3 mapas:/).closest('p')!;
    expect(soon.textContent).toContain(t(`rule.${c.late.rule}`));
    expect(soon.textContent).not.toMatch(/\{\w+\}/);
    unmount();

    // Act: já vale
    c.late = { ...c.late, mapsLeft: 0 };
    renderMaps(state, fakeClient().client);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^Círculo ${roman(c.n)},`) }));

    // Assert
    expect(screen.getByText(/^Também:/).closest('p')!.textContent).not.toMatch(/\{\w+\}/);
  });

  it('não mostra segunda regra num Círculo que não tem', () => {
    const { state } = hero({ circles: true });
    const first = state.maps!.circles[0]!;
    renderMaps(state, fakeClient().client);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^Círculo ${roman(first.n)},`) }));

    expect(screen.queryByText(/^Também:|^Em mais \d+ mapas:|^No próximo mapa:/)).toBeNull();
  });
});

describe('MapsPanel: Covil e Rupturas (antiga janela da Ruptura)', () => {
  it('antes de as Rupturas abrirem, diz que vêm mais adiante, sem botões do Covil', () => {
    // Arrange
    const { state } = hero({ circles: false });

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/As Rupturas aparecem mais adiante/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Forjar Coração/ })).toBeNull();
  });

  it('com as Rupturas abertas, escolher "Ignorar" manda a opção ao worker', () => {
    // Arrange
    const { state } = hero({ circles: true });
    const { client, sent } = fakeClient();
    renderMaps(state, client);

    // Act
    fireEvent.click(screen.getByRole('radio', { name: /^Ignorar/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'setSettings', settings: { ruptureChoice: 'ignore' } });
  });

  it('deve dizer em quantos mapas o modo avançar pode voltar ao Covil', () => {
    // Arrange
    const { state } = hero({ circles: true, setup: (g) => { g.char!.lairWait = 7; } });

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/pode voltar sozinha daqui a 7 mapa/)).toBeTruthy();
  });

  it('deve dizer que no modo repetir a heroína só entra à mão', () => {
    // Arrange
    const { state } = hero({ circles: true, setup: (g) => { g.apply({ type: 'setAutoMode', mode: 'repeat' }); } });

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByText(/só entra quando você usar o Coração/)).toBeTruthy();
  });
});

describe('MapsPanel: poço em degraus', () => {
  it('toda regra de Círculo dos dados tem ícone no degrau, e o ícone existe', () => {
    // Arrange
    const rules = DATA.circleRules.byCircle;

    // Act
    const missing = rules.filter((r) => !RULE_GLYPH[r] || !GLYPH_ICON[RULE_GLYPH[r]]);

    // Assert
    expect(missing).toEqual([]);
  });

  it('cada degrau diz no nome o Círculo, o nível, a regra e o estado da build, e só o escolhido fica marcado', () => {
    // Arrange
    const { state } = hero({ circles: true });
    renderMaps(state, fakeClient().client);

    // Act
    const radios = screen.getAllByRole('radio', { name: /^Círculo / });

    // Assert
    expect(radios).toHaveLength(10);
    expect(radios.filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.getAttribute('aria-label'))).toEqual([
      expect.stringMatching(/^Círculo II, nível \d+, .+, a heroína está aqui$/),
    ]);
    expect(radios.every((r) => /^Círculo [IVX]+, nível \d+, [^,]+, (a heroína está aqui|a build passa nos checks|a build falha em \d+ check\(s\))$/.test(r.getAttribute('aria-label') ?? ''))).toBe(true);
  });
});

describe('textos montados em tempo de execução', () => {
  it('toda chave de estado, check, modo e escolha da tela existe em pt-BR', () => {
    // Arrange
    setLang('pt-BR');
    const keys = [
      ...['cleared', 'open', 'locked', 'soon'].map((s) => `maps.state.${s}`),
      ...['cleared', 'open', 'locked'].map((s) => `maps.dest.${s}`),
      ...['life', 'dps', 'resFire', 'resCold', 'resLight'].map((k) => `maps.checkName.${k}`),
      'maps.checkHelp.life', 'maps.checkHelp.dps',
      ...['advance', 'repeat'].flatMap((k) => [`maps.autoShort.${k}`, `maps.autoDesc.${k}`]),
      ...['enter', 'ignore'].flatMap((k) => [`maps.rupture.${k}`, `maps.rupture.desc.${k}`]),
      ...['here', 'pass', 'fail', 'locked'].flatMap((k) => [`maps.step.${k}`, `maps.step.aria.${k}`]),
      ...['advance', 'repeat'].map((k) => `maps.risk.${k}`),
    ];

    // Act / Assert
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });
});

// Helpers

/** Heroína; com `circles`, no Círculo II, Salão vencido (Rupturas abertas); `fervor` escolhido à mão. */
function hero(opts: { circles: boolean; fervor?: number; setup?: (g: Game) => void }): { g: Game; state: StateSnapshot } {
  setLang('pt-BR');
  const g = new Game(newGameState(3), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const c = g.char!;
  if (opts.circles) {
    c.progress.cleared.push('z1', 'z2');
    c.progress.circles = true;
    c.mapChoice = { zone: 'z1', circle: 2 };
    if (opts.fervor !== undefined) g.apply({ type: 'setFervor', circle: 2, level: opts.fervor });
  }
  opts.setup?.(g);
  g.touch();
  return { g, state: buildState(g, []) };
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

function renderMaps(state: StateSnapshot, client: GameClient) {
  return render(<RuntimeProvider value={{ client, sfx: null }}><MapsPanel state={state} /></RuntimeProvider>);
}
