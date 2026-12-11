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
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { MerchantPanel, resetMerchant } from '../../src/ui/panels/merchant';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/** Mercador no celular em pé com toque de verdade: a dica fala de tocar, o toque escolhe a peça e o botão compra. */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
  resetMerchant();
});

describe('Mercador no celular em pé, com toque de verdade', () => {
  it('a dica fala do toque (não de dois cliques) e o botão de comprar recebe o toque', async () => {
    // Arrange
    const { sent, state } = await mount();
    const first = state.shop.items.find((x) => !x.bought)!;

    // Act
    const hint = document.querySelector('.mc-comprar .mc-sub')?.textContent ?? '';
    await commands.tap('.mc-comprar .acao-btn');
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    expect(hint).toBe('Toque numa peça para ver a carta e os números; o botão compra.');
    expect(sent).toEqual([{ type: 'shopBuy', area: state.shop.area, index: first.index }]);
  });

  it('o primeiro toque numa peça do estoque só escolhe (não compra) e o botão passa a ser dela', async () => {
    // Arrange
    const { sent, state } = await mount();
    const second = state.shop.items.filter((x) => !x.bought)[1]!;

    // Act
    await commands.tap(`.mc-peca:nth-child(${state.shop.items.indexOf(second) + 1})`);
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    expect(sent).toEqual([]);
    expect(document.querySelector('.mc-comprar .acao-btn')!.textContent).toContain(second.price.toLocaleString('pt-BR'));
  });
});

async function mount(): Promise<{ sent: Command[]; state: StateSnapshot }> {
  await page.viewport(360, 780);
  document.documentElement.classList.add('retrato');
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.eco.grant('gold', 20000, 'teste');
  const state = buildState(g, []);
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  openWindow.value = 'merchant';
  render(
    <RuntimeProvider value={{ client, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <MerchantPanel state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
  for (let i = 0; i < 100 && !document.querySelector('.mc-comprar .acao-btn'); i++) await new Promise((r) => requestAnimationFrame(r));
  // fontes carregadas antes de tocar (achado da F10c: `fonts.ready` sozinho resolve cedo)
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  return { sent, state };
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
