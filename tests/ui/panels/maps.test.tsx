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
import { MapsPanel } from '../../../src/ui/panels/maps';
import { RuntimeProvider, type GameClient } from '../../../src/ui/runtime';

afterEach(() => cleanup());

/** Controle mínimo do Fervor na janela de Mapas (F6), até a F10 levar o Fervor ao esqueleto novo de Mapas. */
describe('MapsPanel: Fervor', () => {
  it('não deve mostrar o Fervor antes de os Círculos abrirem', () => {
    // Arrange
    const state = snapshot({ circles: false });

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.queryByRole('group', { name: 'Fervor' })).toBeNull();
  });

  it('deve mostrar o Fervor do Círculo escolhido com controles do kit, sem controle nativo do navegador', () => {
    // Arrange
    const state = snapshot({ circles: true, fervor: 3 });

    // Act
    const { container } = renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByRole('group', { name: 'Fervor' }).textContent).toContain('3');
    expect(screen.getByRole('switch', { name: /Fervor automático/ })).toBeTruthy();
    expect(screen.getByText(/raros por mapa/)).toBeTruthy();
    expect(container.querySelectorAll('select, input').length).toBe(0);
  });

  it('deve dizer até onde o automático sobe e quantos pontos abaixo do limite da build ele fica', () => {
    // Arrange
    const state = snapshot({ circles: true, fervor: 3 });
    const f = state.maps!.fervor;

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    expect(screen.getByText(new RegExp(`${f.below} abaixo do seu limite ${f.target}`))).toBeTruthy();
  });

  it('o "+" deve pedir setFervor no Círculo escolhido com 1 ponto a mais', () => {
    // Arrange
    const state = snapshot({ circles: true, fervor: 3 });
    const { client, sent } = fakeClient();
    renderMaps(state, client);

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar Fervor' }));

    // Assert
    expect(sent).toContainEqual({ type: 'setFervor', circle: 2, level: 4 });
  });

  it('a chave deve ligar o Fervor automático de novo', () => {
    // Arrange
    const state = snapshot({ circles: true, fervor: 3 });
    const { client, sent } = fakeClient();
    renderMaps(state, client);

    // Act
    fireEvent.click(screen.getByRole('switch', { name: /Fervor automático/ }));

    // Assert
    expect(sent).toContainEqual({ type: 'setFervorAuto', on: true });
  });
});

/** Regra de cada Círculo (achado D1): o jogador vê o que muda antes de entrar. */
describe('MapsPanel: regra do Círculo', () => {
  it('deve mostrar no cartão de cada Círculo o nome e a descrição da regra, com os números dos dados', () => {
    // Arrange
    const state = snapshot({ circles: true });
    const first = DATA.circleRuleById.get(DATA.circleRules.byCircle[0]!)!;

    // Act
    renderMaps(state, fakeClient().client);

    // Assert
    const cards = screen.getAllByText(/Regra:/);
    expect(cards).toHaveLength(DATA.zones.circles.length);
    expect(cards[0]!.textContent).toContain(String(first.rally?.speed ?? ''));
    expect(cards.some((el) => /\{\w+\}/.test(el.textContent ?? ''))).toBe(false);
  });
});

// Helpers

/** Snapshot de uma heroína no Círculo II; `fervor` escolhido à mão (o que desliga o automático). */
function snapshot(opts: { circles: boolean; fervor?: number }): StateSnapshot {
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
  g.touch();
  return buildState(g, []);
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
