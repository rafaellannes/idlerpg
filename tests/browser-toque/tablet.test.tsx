import { afterEach, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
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
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { BenchPanel, resetBenchTool } from '../../src/ui/panels/bench';
import { MerchantPanel, resetMerchant } from '../../src/ui/panels/merchant';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Toque de dedo do Playwright (vitest.config.ts). */
    tap: (selector: string) => Promise<void>;
  }
}

/**
 * Passada do tablet (coordenação, 2026-12-11), com toque de verdade (ponteiro grosso): na Bancada, no Crisol e no Mercador
 * todo controle tem alvo de 44 px (o × do Crisol tinha 28) e, no Mercador, tocar numa peça abre a carta presa com o
 * botão de comprar (a dica dizia "toque numa peça para ver a carta" e nenhuma carta abria: ela só existia no mouse).
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
  resetBenchTool();
  resetMerchant();
});

const TELAS = [
  { tela: 'celular-em-pe', w: 360, h: 780 },
  { tela: 'tablet-em-pe', w: 768, h: 1024 },
  { tela: 'tablet-820-em-pe', w: 820, h: 1180 },
  { tela: 'tablet-deitado', w: 1024, h: 768 },
];
const TABLETS = TELAS.filter((x) => x.w >= 700);

const ALVOS = {
  bancada: '.bc-ferr, .bc-peca, .bc-avivar, .bc-previa .acao-btn, .bc-pecas .item',
  reforja: '.bc-ferr, .bc-grampo, .bc-previa .acao-btn',
  crisol: '.cr-vaga-peca, .cr-tirar, button.cr-afixo, .cr-previa .acao-btn',
  mercador: '.mc-oferta, .mc-peca, .mc-areas button, .mc-espaco, .mercador .acao-btn, .mc-mini',
} as const;

describe('Bancada, Crisol e Mercador no tablet com toque: alvos de 44 px', () => {
  it.each(TABLETS.flatMap((x) => (Object.keys(ALVOS) as (keyof typeof ALVOS)[]).map((qual) => ({ ...x, qual }))))(
    '$qual em $tela ($w×$h): todo controle à vista tem pelo menos 44×44 px', async ({ w, h, qual }) => {
      // Arrange
      await viewport(w, h);
      if (qual === 'mercador') mountMerchant(merchantState());
      else mountBench(qual === 'crisol' ? crucibleState() : forgeState());
      await ready(qual === 'mercador' ? '.mc-comprar .acao-btn' : '.bc-ferr');
      if (qual === 'reforja') await commands.tap('.bc-ferr.f-reforge');
      if (qual === 'crisol') await commands.tap('.bc-ferr.f-crucible');
      if (qual !== 'bancada' && qual !== 'mercador') await ready(qual === 'reforja' ? '.bc-grampo' : '.cr-tirar');

      // Act
      const pequenos = [...document.querySelectorAll<HTMLElement>(ALVOS[qual])].flatMap((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return [];
        return r.width >= 43.5 && r.height >= 43.5 ? [] : [`${el.getAttribute('aria-label') ?? el.className} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`];
      });

      // Assert
      expect(document.querySelectorAll(ALVOS[qual]).length).toBeGreaterThan(qual === 'reforja' ? 6 : 3);
      expect(pequenos).toEqual([]);
    });
});

describe('Mercador com toque: a carta da peça abre no toque', () => {
  it.each(TELAS)('$tela ($w×$h): tocar numa peça do estoque abre a carta presa dentro da tela; o botão dela compra essa peça', async ({ w, h }) => {
    // Arrange
    await viewport(w, h);
    const state = merchantState();
    const sent = mountMerchant(state);
    await ready('.mc-comprar .acao-btn');
    const second = state.shop.items.filter((x) => !x.bought)[1]!;

    // Act
    await commands.tap(`.mc-peca:nth-child(${state.shop.items.indexOf(second) + 1})`);
    const card = await waitFor(() => document.querySelector<HTMLElement>('.carta.presa'));
    const c = card.getBoundingClientRect();
    const buy = card.querySelector<HTMLElement>('.acao-btn')!;
    const b = buy.getBoundingClientRect();
    const before = [...sent];
    await commands.tap('.carta.presa .acao-btn');
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    expect(before).toEqual([]);
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1).toBe(true);
    expect(b.top >= c.top && b.bottom <= c.bottom + 1 && b.height >= 43.5).toBe(true);
    expect(buy.textContent).toContain(second.price.toLocaleString('pt-BR'));
    expect(sent).toEqual([{ type: 'shopBuy', area: state.shop.area, index: second.index }]);
  });

  it('dois toques rápidos na mesma peça abrem e fecham a carta, sem comprar (dois cliques compram só com mouse)', async () => {
    // Arrange
    await viewport(768, 1024);
    const state = merchantState();
    const sent = mountMerchant(state);
    await ready('.mc-comprar .acao-btn');

    // Act
    await commands.tap('.mc-peca:not(.vendida)');
    const opened = !!(await waitFor(() => document.querySelector('.carta.presa')));
    await commands.tap('.mc-peca:not(.vendida)');
    await new Promise((r) => setTimeout(r, 150));

    // Assert
    expect(opened).toBe(true);
    expect(document.querySelector('.carta.presa')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('o × da carta presa fecha a carta e a escolha fica no botão de comprar', async () => {
    // Arrange
    await viewport(1024, 768);
    const state = merchantState();
    const sent = mountMerchant(state);
    await ready('.mc-comprar .acao-btn');
    const second = state.shop.items.filter((x) => !x.bought)[1]!;
    await commands.tap(`.mc-peca:nth-child(${state.shop.items.indexOf(second) + 1})`);
    await waitFor(() => document.querySelector('.carta.presa'));

    // Act
    await commands.tap('.carta.presa .carta-fechar');
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    expect(document.querySelector('.carta.presa')).toBeNull();
    expect(document.querySelector('.mc-comprar .acao-btn')!.textContent).toContain(second.price.toLocaleString('pt-BR'));
    expect(sent).toEqual([]);
  });
});

// Helpers

async function viewport(w: number, h: number): Promise<void> {
  await page.viewport(w, h);
  document.documentElement.classList.toggle('retrato', isPortrait(w, h));
}

function client(sent: Command[]): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

function newGame(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  return g;
}

function merchantState(): StateSnapshot {
  const g = newGame();
  g.eco.grant('gold', 20000, 'teste');
  return buildState(g, []);
}

/** A Bancada com a espada Primorosa na bigorna, materiais e peças na bolsa (como no layout.test). */
function forgeGame(): Game {
  const g = newGame();
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  w.heat = 9;
  for (let i = 0; i < 12; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('reforge', 2, 'teste');
  g.eco.grant('ash', 400, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: w.id });
  return g;
}

function forgeState(): StateSnapshot {
  return buildState(forgeGame(), []);
}

/** O Crisol montado: a espada equipada é a base, outra espada a doadora, dois afixos marcados. */
function crucibleState(): StateSnapshot {
  const g = forgeGame();
  const w = g.char!.equipment.weapon!;
  const d = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.inventory.push(d);
  g.apply({ type: 'crucibleSet', baseId: w.id, donorIds: [d.id], keep: [
    { itemId: w.id, affixId: w.affixes[0]!.id }, { itemId: d.id, affixId: d.affixes.find((a) => a.id !== w.affixes[0]!.id)!.id },
  ] });
  return buildState(g, []);
}

function mountMerchant(state: StateSnapshot): Command[] {
  const sent: Command[] = [];
  openWindow.value = 'merchant';
  render(
    <RuntimeProvider value={{ client: client(sent), sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <MerchantPanel state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
  return sent;
}

function mountBench(state: StateSnapshot): Command[] {
  const sent: Command[] = [];
  openWindow.value = 'bench';
  render(
    <RuntimeProvider value={{ client: client(sent), sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <BenchPanel state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
  return sent;
}

/** O seletor na tela e as fontes do jogo carregadas (achado da F10c: `fonts.ready` sozinho resolve cedo). */
async function ready(selector: string): Promise<void> {
  await waitFor(() => document.querySelector(selector));
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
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
