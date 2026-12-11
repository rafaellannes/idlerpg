import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render, type ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { AttributesPanel } from '../../src/ui/panels/attributes';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

// Regra da skill game-ui: nenhuma tela mostra controle nativo do navegador (select, range, checkbox, radio, number).
// O único campo de digitação permitido é o Campo do kit (placa gravada), para nomes e a palavra APAGAR.

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

const SCREENS: { tab: TabId; panel: (s: StateSnapshot) => ComponentChildren }[] = [
  { tab: 'settings', panel: (s) => <SettingsPanel state={s} /> },
  { tab: 'filter', panel: (s) => <FilterPanel state={s} /> },
  { tab: 'maps', panel: (s) => <MapsPanel state={s} /> },
  { tab: 'character', panel: (s) => <AttributesPanel state={s} /> },
  { tab: 'inventory', panel: (s) => <EquipmentPanel state={s} /> },
];

describe('sem controle nativo do navegador nas telas', () => {
  it.each(SCREENS.flatMap((sc) => [{ ...sc, w: 1440, h: 900 }, { ...sc, w: 360, h: 780 }]))('$tab em $w px', async ({ tab, panel, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    const state = heroState();
    openWindow.value = tab;
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => null}>{() => panel(state)}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );

    // Act
    await waitFor(() => document.querySelector('.tela-corpo')?.children.length);
    const native = [...document.querySelectorAll<HTMLElement>('input, select, textarea, [contenteditable]')]
      .filter((el) => !(el instanceof HTMLInputElement && el.type === 'text' && el.closest('.campo')))
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; })
      .map((el) => `${el.tagName.toLowerCase()}${el instanceof HTMLInputElement ? `[type=${el.type}]` : ''} ${el.className}`);

    // Assert
    expect(native).toEqual([]);
  });
});

/** Herói com itens na bolsa, pontos para distribuir e alguns drops na prévia do Filtro. */
function heroState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  vi.spyOn(g as unknown as { isBetter: () => boolean }, 'isBetter').mockReturnValue(false);
  for (let i = 0; i < 6; i++) g.receiveItem(null, makeItem({ rarity: (i % 3) as 0 | 1 | 2 }), 0, 0);
  g.touch();
  return buildState(g, []);
}

async function waitFor<T>(get: () => T | null | undefined | 0, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => setTimeout(r, 30));
  }
}

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

function host(): HTMLElement {
  let el = document.getElementById('raiz-teste');
  if (!el) {
    el = document.createElement('div');
    el.id = 'raiz-teste';
    document.body.append(el);
  }
  return el;
}
