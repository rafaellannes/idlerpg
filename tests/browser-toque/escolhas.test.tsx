import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render, type ComponentType } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { MerchantPanel, resetMerchant } from '../../src/ui/panels/merchant';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

/**
 * Escolhas, passos e abas internas com a peça do botão (F10b), com ponteiro grosso: no toque cada um tem alvo de pelo
 * menos 44 × 44 px em 1024, 768 e 360 (a peça é uma camada atrás e não pode encolher o alvo).
 */
const PECAS = '.escolha button, .passo button, .mp-poco-dedo button, .op-ficha';
const TELAS = [{ tela: '1024', w: 1024, h: 768 }, { tela: '768', w: 768, h: 1024 }, { tela: '360', w: 360, h: 780 }];
const TELAS_DO_JOGO: { nome: string; id: TabId; Panel: ComponentType<{ state: StateSnapshot }>; state: () => StateSnapshot; min: number }[] = [
  { nome: 'mapas', id: 'maps', Panel: MapsPanel, state: circlesState, min: 4 },
  { nome: 'filtro', id: 'filter', Panel: FilterPanel, state: () => hero((g) => { g.apply({ type: 'setFilter', preset: 'custom' }); }), min: 6 },
  { nome: 'opcoes', id: 'settings', Panel: SettingsPanel, state: () => hero(), min: 8 },
  { nome: 'mercador', id: 'merchant', Panel: MerchantPanel, state: merchantState, min: 2 },
];

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  resetMerchant();
  document.documentElement.classList.remove('retrato');
});

describe('escolhas, passos e abas internas no toque: alvos de 44 px (F10b)', () => {
  it.each(TELAS_DO_JOGO.flatMap((s) => TELAS.map((x) => ({ ...s, ...x }))))('$nome em $tela: toda escolha à vista tem pelo menos 44×44 px', async ({ id, Panel, state, min, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    openWindow.value = id;
    const st = state();

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <Panel state={st} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const pecas = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>(PECAS)].filter((el) => el.getClientRects().length > 0); return l.length >= min ? l : null; });
    await allFonts();

    // Assert
    expect(pecas.flatMap((el) => {
      const r = el.getBoundingClientRect();
      return r.width >= 43.5 && r.height >= 43.5 ? [] : [`${el.className || el.tagName}: ${el.textContent?.trim().slice(0, 20)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`];
    })).toEqual([]);
  });
});

// Helpers

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return buildState(g, []);
}

/** Mapas com os Círculos abertos (as zonas do Círculo, o Auto-mapa e a Ruptura), como no mapas.test. */
function circlesState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const ch = g.char!;
  ch.level = 20;
  ch.progress.cleared.push('z1', 'z2');
  ch.progress.circles = true;
  ch.equipment.weapon = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.apply({ type: 'selectMap', zone: 'z1', circle: 3 });
  g.eco.grant('shard', 186, 'teste');
  g.touch();
  return buildState(g, []);
}

/** Mercador com duas áreas no estoque (as abas internas). */
function merchantState(): StateSnapshot {
  return hero((g) => {
    g.eco.grant('gold', 20000, 'teste');
    g.char!.progress.cleared.push('z1');
    g.apply({ type: 'shopView', area: 'z2' });
  });
}

/** Fontes do jogo todas carregadas: uma face que ainda não começou a carregar não entra no `fonts.ready`. */
async function allFonts(): Promise<void> {
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
}

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

async function waitFor<T>(get: () => T | null | undefined, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => setTimeout(r, 30));
  }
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
