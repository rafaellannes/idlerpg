// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { signal } from '@preact/signals';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { chronText, MenuDock } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { toastText } from '../../src/ui/hud';
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { MerchantPanel } from '../../src/ui/panels/merchant';
import { prefs } from '../../src/ui/prefs';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * Mercador Errante à vista (decisão de 2026-12-10, "quando ele aparece quase não dá para saber"): a marca acesa com o
 * número de ofertas nos botões do Mercador, o aviso que diz onde estão as ofertas e o "some em N mapas" na tela.
 */
afterEach(() => {
  cleanup();
  openWindow.value = null;
  prefs.value = { ...prefs.value, singleKey: true };
});

describe('marca acesa do Mercador Errante', () => {
  it('o botão do Mercador no trilho mostra o número de ofertas e diz isso ao leitor de tela', () => {
    // Arrange
    setLang('pt-BR');
    openWindow.value = 'inventory';

    // Act
    render(<HeroScreen tabs={TAB_ORDER} dots={{}} counts={{ merchant: 2 }}>{() => <p>x</p>}</HeroScreen>);

    // Assert
    const tab = screen.getByRole('tab', { name: 'Mercador, 2 oferta(s) do Mercador Errante' });
    expect(tab.querySelector('.selo')?.textContent).toBe('2');
    expect(screen.getByRole('tab', { name: 'Bancada' }).querySelector('.selo')).toBeNull();
  });

  it('o botão do Mercador na barra do HUD mostra o número de ofertas; sem ofertas, nenhuma marca', () => {
    // Arrange
    const { state } = wandererState();
    const { client } = fakeClient();

    // Act
    const { rerender } = render(<RuntimeProvider value={{ client, sfx: null }}><MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{ merchant: state.merchant!.left }} /></RuntimeProvider>);
    const lit = screen.getByRole('button', { name: /^Mercador, 3 oferta/ }).querySelector('.selo')?.textContent;
    rerender(<RuntimeProvider value={{ client, sfx: null }}><MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{ merchant: 0 }} /></RuntimeProvider>);

    // Assert
    expect(lit).toBe('3');
    expect(screen.getByRole('button', { name: 'Mercador' }).querySelector('.selo')).toBeNull();
    expect(document.querySelector('nav.menu')!.getAttribute('data-abas')).toBe(String(TAB_ORDER.length));
  });
});

describe('aviso do Mercador Errante', () => {
  it('diz onde estão as ofertas: na tela do Mercador, com a tecla da preferência do jogador', () => {
    // Arrange
    setLang('pt-BR');

    // Act
    const single = toastText('toast.merchant', { n: 3, shortcut: 'merchant' });
    prefs.value = { ...prefs.value, singleKey: false };
    const shift = toastText('toast.merchant', { n: 3, shortcut: 'merchant' });

    // Assert
    expect(single).toBe('Mercador Errante chegou: as ofertas ficam no Mercador por 3 mapas (tecla V)');
    expect(shift).toContain('(tecla Shift+V)');
    expect(single).not.toMatch(/Bancada/);
  });

  it('no toque, o aviso (e a linha dele na Crônica) não fala de tecla', () => {
    // Arrange
    setLang('pt-BR');
    const real = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('coarse'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;

    // Act
    const toast = toastText('toast.merchant', { n: 3, shortcut: 'merchant' });
    const chron = chronText({ id: 1, at: 0, key: 'toast.merchant', params: { n: 3, shortcut: 'merchant' }, tone: 'plain' });
    window.matchMedia = real;

    // Assert
    expect(toast).toBe('Mercador Errante chegou: as ofertas ficam no Mercador por 3 mapas (botão da moeda no menu)');
    expect(chron).toBe(toast);
  });
});

describe('Mercador: quanto tempo as ofertas do Errante ficam', () => {
  it.each([[3, 'as ofertas somem em 3 mapas'], [1, 'as ofertas somem no fim deste mapa']])('com %i mapa(s), a tela diz "%s"', (n, text) => {
    // Arrange
    const { state } = wandererState();
    const s = { ...state, merchant: { ...state.merchant!, mapsLeft: n } };
    const { client } = fakeClient();

    // Act
    render(<RuntimeProvider value={{ client, sfx: null }}><MerchantPanel state={s} /></RuntimeProvider>);

    // Assert
    expect(screen.getByText(text)).toBeTruthy();
  });
});

// Helpers

function wandererState() {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.tick();
  const m = new MerchantEvent(11, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
  m.onMapStart(g.run!);
  m.met = true;
  g.run!.events.push(m);
  g.tick();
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
