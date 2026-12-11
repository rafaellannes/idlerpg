import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

// Opções (F10c) com o CSS de verdade no Chromium: selos, som e tela, a Era; tudo cabe e recebe o clique.

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Opções no navegador (selos, som e tela, a Era)', () => {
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
    mount(settingsState());

    // Act
    await waitFor(() => document.querySelector('.op-selo'));
    await document.fonts.ready;
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/opcoes-${tela}.png` });
    const controls = [...document.querySelectorAll<HTMLElement>('.tela-topo .fechar, .opcoes .chave:not(:disabled), .opcoes .escolha button, .opcoes .corrente, .op-ficha, .opcoes .btn')];

    // Assert
    expect(controls.length).toBeGreaterThan(20);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    const title = document.querySelector<HTMLElement>('#tela-titulo')!;
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
    // o conteúdo começa logo abaixo do título
    const gap = document.querySelector('#op-auto')!.getBoundingClientRect().top - document.querySelector('.tela-topo')!.getBoundingClientRect().bottom;
    expect(gap).toBeLessThanOrEqual(40);
  });

  it('clique de ponteiro num interruptor de automação manda o comando ao worker', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    mount(settingsState(), c);
    const sw = await waitFor(() => document.querySelector<HTMLElement>('.op-selo:not(.trancado) .chave'));

    // Act
    await userEvent.click(sw);

    // Assert
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'setSettings' });
  });

  it('apagar a Era abre a confirmação com o campo focado, dentro da tela', async () => {
    // Arrange
    await page.viewport(360, 780);
    document.documentElement.classList.add('retrato');
    let wiped = 0;
    mount(settingsState(), { ...client(), wipe: () => { wiped++; } });
    const btn = await waitFor(() => [...document.querySelectorAll<HTMLElement>('.op-apagar .btn')][0]);
    btn.scrollIntoView({ block: 'center' });

    // Act
    await userEvent.click(btn);
    const input = await waitFor(() => document.querySelector<HTMLInputElement>('.campo input'));
    await userEvent.keyboard('APAGAR{Enter}');
    await page.screenshot({ path: '../../art/raw/telas2/opcoes-apagar.png' });

    // Assert
    const r = input.getBoundingClientRect();
    expect({ inside: r.left >= 0 && r.right <= innerWidth, wiped }).toEqual({ inside: true, wiped: 1 });
  });
});

/** Herói com duas automações livres (uma ligada), a lista de compras liberada e a Forja do Coração trancada. */
function settingsState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setSettings', settings: { autoEquip: true } });
  const s = buildState(g, []);
  s.automation.autoHeart = { unlocked: false, have: 0, need: 1 };
  s.automation.autoShop = { ...s.automation.autoShop, unlocked: true };
  return s;
}

function mount(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'settings';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => null}>{() => <SettingsPanel state={state} />}</HeroScreen></div>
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
