import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { DATA } from '../../src/sim/data';
import { HeroScreen } from '../../src/ui/heroScreen';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { FilterPanel, FilterPresets } from '../../src/ui/panels/filter';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

// Filtro (F10c) com o CSS de verdade no Chromium: portões, prévia, números e base cabem e recebem o clique.

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Filtro no navegador (portões, prévia, números)', () => {
  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1366, h: 768 },
    { tela: 'computador-1280', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('tudo cabe na largura, nada fica coberto, o título inteiro ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mount(filterState());

    // Act
    await waitFor(() => document.querySelector('.fl-it'));
    await document.fonts.ready;
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
    await new Promise((r) => setTimeout(r, 200));
    const controls = [...document.querySelectorAll<HTMLElement>('.tela-topo .fechar, .fl-prontos button, .fl-chip, .fl-acoes button, .fl-mexe button, .fl-nova, .fl-it')];
    await page.screenshot({ path: `../../art/raw/telas2/filtro-${tela}.png` });

    // Assert
    expect(controls.length).toBeGreaterThan(40);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    const title = document.querySelector<HTMLElement>('#tela-titulo')!;
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
  });

  it('o mouse num item abre a carta dentro da tela e acende a regra que decidiu', async () => {
    // Arrange
    await page.viewport(1440, 900);
    mount(filterState());
    const item = (await waitFor(() => document.querySelector<HTMLElement>('.d-keep .fl-it')))!;

    // Act
    await userEvent.hover(item);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('#carta-filtro')))!;

    // Assert
    const c = card.getBoundingClientRect();
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(document.querySelectorAll('.fl-portao.casou')).toHaveLength(1);
  });

  it('clique de ponteiro numa ficha de raridade manda o Personalizado', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    mount(filterState(), c);
    const chip = (await waitFor(() => document.querySelector<HTMLElement>('.fl-rar.r0')))!;

    // Act
    await userEvent.click(chip);

    // Assert
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'setFilter', preset: 'custom' });
  });
});

/** Equilibrado, com 30 itens de raridades variadas caindo nos três destinos. */
function filterState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setFilter', preset: 'balanced' });
  let n = 0;
  vi.spyOn(g as unknown as { isBetter: () => boolean }, 'isBetter').mockImplementation(() => ++n === 9); // um só melhor que o equipado
  const bases = ['short_sword', 'iron_helm', 'chainmail', 'leather_gloves', 'leather_boots', 'gold_ring', 'buckler', 'leather_belt'];
  for (let i = 0; i < 30; i++) {
    g.s.tick += 20 * DATA.config.tickRate;
    g.receiveItem(null, makeItem({ rarity: (i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2, baseId: bases[i % bases.length], ilvl: 2 }), 0, 0);
  }
  g.touch();
  return buildState(g, []);
}

function mount(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'filter';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => <FilterPresets state={state} />}>{() => <FilterPanel state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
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

function outside(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    const r = el.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth + 1 ? [] : [`${el.getAttribute('aria-label') ?? el.className}: ${Math.round(r.left)}–${Math.round(r.right)} de ${innerWidth}`];
  });
}

/** Controles cujo centro está coberto por outro elemento (o clique iria para o de cima); põe cada um à vista antes. */
function covered(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top && (top === el || el.contains(top)) ? [] : [`${el.getAttribute('aria-label') ?? el.className} ← ${top?.className ?? 'nada'}`];
  });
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
