// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../../src/bridge/protocol';
import type { StateSnapshot } from '../../../src/bridge/snapshots';
import { setLang } from '../../../src/i18n';
import { Game, newGameState } from '../../../src/sim/game';
import { buildState } from '../../../src/sim/snapshot';
import { AttributesPanel } from '../../../src/ui/panels/attributes';
import { RuntimeProvider, confirmRequest, type GameClient } from '../../../src/ui/runtime';

afterEach(() => { cleanup(); confirmRequest.value = null; document.documentElement.classList.remove('retrato'); });

const NAMES = ['Força', 'Destreza', 'Inteligência', 'Vitalidade'];

describe('Atributos: os quatro emblemas', () => {
  it('mostram o total de cada atributo, com o nome', () => {
    // Arrange
    const state = hero();

    // Act
    mount(state);

    // Assert
    for (const [i, k] of (['str', 'dex', 'int', 'vit'] as const).entries()) {
      const el = screen.getByRole('button', { name: new RegExp(`^${NAMES[i]} ${state.stats!.attrs[k]}\\b`) });
      expect(el.textContent).toContain(String(state.stats!.attrs[k]));
    }
  });

  it('clicar põe 1 ponto; Shift + clique põe todos', () => {
    // Arrange
    const state = hero((g) => { g.char!.attrPoints = 4; });
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(emblem('Força'));
    fireEvent.click(emblem('Vitalidade'), { shiftKey: true });

    // Assert
    expect(sent).toEqual([{ type: 'allocAttr', attr: 'str', n: 1 }, { type: 'allocAttr', attr: 'vit', n: 4 }]);
  });

  it('no toque, segurar o emblema põe todos os pontos (o clique que vem depois não põe mais um)', async () => {
    // Arrange
    const state = hero((g) => { g.char!.attrPoints = 3; });
    const { client, sent } = fakeClient();
    mount(state, client);
    const el = emblem('Força');

    // Act
    fireEvent.pointerDown(el, { pointerType: 'touch', button: 0 });
    await new Promise((r) => setTimeout(r, 600));
    fireEvent.pointerUp(el, { pointerType: 'touch' });
    fireEvent.click(el);

    // Assert
    expect(sent).toEqual([{ type: 'allocAttr', attr: 'str', n: 3 }]);
  });

  it('sem ponto livre, o clique não manda nada e o emblema balança', () => {
    // Arrange
    const state = hero();
    const { client, sent } = fakeClient();
    mount(state, client);

    // Act
    fireEvent.click(emblem('Força'));

    // Assert
    expect(sent).toEqual([]);
    expect(emblem('Força').className).toContain('nega');
  });

  it('com o mouse num emblema: carta com os pontos seus e dos itens, o que cada ponto dá, e a prévia de +1 nos três números', () => {
    // Arrange
    const state = hero((g) => { g.char!.attrPoints = 2; });
    mount(state);

    // Act
    fireEvent.mouseEnter(emblem('Vitalidade'));

    // Assert
    const card = document.querySelector<HTMLElement>('.carta')!;
    const s = state.stats!;
    expect(card.textContent).toContain(`${s.attrSplit.vit.own} seus`);
    expect(card.textContent).toContain('+25 de vida máxima');
    const d = s.attrPreview.vit;
    expect(d.life).toBeGreaterThan(0);
    expect(document.querySelector('.numero.n-vida')!.textContent).toContain(`▲${d.life}`);
  });

  it('a Inteligência avisa quando +1 ponto não muda o dano por segundo (build física)', () => {
    // Arrange
    const state = hero((g) => { g.char!.attrPoints = 1; });

    // Act
    mount(state);
    fireEvent.mouseEnter(emblem('Inteligência'));

    // Assert
    expect(state.stats!.attrPreview.int.dps).toBe(0);
    expect(document.querySelector('.carta')!.textContent).toMatch(/não muda o seu dano/);
  });
});

describe('Atributos: o poço de pontos, a sugestão e o Redistribuir', () => {
  it('a sugestão mostra os pontos fantasmas da build e o clique aplica só nos atributos', () => {
    // Arrange
    const state = hero((g) => { g.char!.attrPoints = 3; });
    const { client, sent } = fakeClient();
    mount(state, client);
    const sug = screen.getByRole('button', { name: /Sugestão/ });

    // Act
    fireEvent.mouseEnter(sug);
    const ghosts = [...document.querySelectorAll<HTMLElement>('.emblema .fantasma')].map((e) => e.textContent);
    fireEvent.click(sug);

    // Assert
    const plan = state.tree!.attrSuggest;
    expect(ghosts.filter(Boolean).length).toBe(Object.values(plan).filter((v) => v > 0).length);
    expect(sent).toEqual([{ type: 'suggest', only: 'attrs' }]);
  });

  it('Redistribuir pede confirmação com o preço e devolve os pontos', () => {
    // Arrange
    const g = game((x) => { x.char!.attrPoints = 2; x.apply({ type: 'allocAttr', attr: 'str', n: 2 }); });
    const { client, sent } = fakeClient();
    mount(buildState(g, []), client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Redistribuir · 1 grátis nesta Era' }));
    const msg = confirmRequest.value?.message ?? '';
    confirmRequest.value?.onYes();

    // Assert
    expect(msg).toMatch(/2 pontos/);
    expect(msg).toMatch(/Grátis/);
    expect(sent).toEqual([{ type: 'resetAttrs' }]);
  });

  it('sem pontos distribuídos, Redistribuir fica desligado', () => {
    // Act
    mount(hero());

    // Assert
    expect((screen.getByRole('button', { name: 'Redistribuir · 1 grátis nesta Era' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Atributos: a ficha com a origem de cada número', () => {
  it('a linha do crítico abre a carta com a parte da Destreza e o teto', () => {
    // Arrange
    const state = hero((g) => { g.char!.attrs.dex += 5; });
    mount(state);

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Crítico/ }));

    // Assert
    const card = document.querySelector<HTMLElement>('.carta')!;
    expect(card.textContent).toMatch(/Destreza: \+\d+(,\d+)?% de chance de crítico aumentada/);
    expect(card.textContent).toContain(`Teto ${state.stats!.caps.crit}%`);
  });

  it('a resistência mostra a parte comida pela penalidade da área, com o nome dela', () => {
    // Arrange
    const state = hero();
    state.stats!.res.fire = 30;
    state.stats!.resEff.fire = 19;
    state.stats!.resZone = { zone: 'z1', circle: 7, penalty: 11 };
    mount(state);

    // Act
    const line = screen.getByRole('button', { name: /Resistência a fogo/ });
    fireEvent.mouseEnter(line);

    // Assert
    expect(line.querySelectorAll('.gomo.cheio').length).toBe(4);
    expect(line.querySelectorAll('.gomo.comido').length).toBe(2);
    expect(line.querySelector('b')!.className).toContain('buraco');
    expect(document.querySelector('.carta')!.textContent).toMatch(/Círculo VII: −11%/);
  });

  it('o dano adicionado sai com vírgula decimal (auditoria P7.4)', () => {
    // Arrange
    const state = hero();
    state.stats!.origin.weapon = [{ src: 'items', stat: 'physAdd', v: 1.5 }];
    mount(state);

    // Act
    fireEvent.mouseEnter(screen.getByRole('button', { name: /^Dano da arma/ }));

    // Assert
    expect(document.querySelector('.carta')!.textContent).toContain('1,5');
    expect(document.querySelector('.carta')!.textContent).not.toContain('1.5');
  });

  it('a Defesa diz que conta a cura esperada das poções', () => {
    // Act
    mount(hero());

    // Assert
    expect(document.querySelector('.numero.n-defesa')!.getAttribute('title')).toMatch(/cura esperada das poções/);
  });
});

describe('Atributos em pé ou no toque', () => {
  it('passar o "mouse" do toque não abre carta; tocar numa linha da ficha prende a carta', () => {
    // Arrange
    document.documentElement.classList.add('retrato');
    mount(hero());
    const line = screen.getByRole('button', { name: /^Esquiva/ });

    // Act
    fireEvent.mouseEnter(line);
    const before = document.querySelector('.carta');
    fireEvent.click(line);

    // Assert
    expect(before).toBeNull();
    expect(document.querySelector('.carta.presa')).toBeTruthy();
  });
});

// Helpers

function game(setup: (g: Game) => void = () => undefined): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return g;
}

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  return buildState(game(setup), []);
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

function mount(state: StateSnapshot, client: GameClient = fakeClient().client): void {
  render(<RuntimeProvider value={{ client, sfx: null }}><AttributesPanel state={state} /></RuntimeProvider>);
}

function emblem(name: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${name} \\d`) });
}

