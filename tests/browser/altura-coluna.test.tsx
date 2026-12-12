import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { RightColumn } from '../../src/ui/frame';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * Em pé, a altura da coluna da direita (`--direita-h`) dá a altura da arena (`--arena-h`), que tem o próprio
 * ResizeObserver. Achado da partida de 35 min da F10: ao trocar de mapa em 360, o console mostrava "ResizeObserver loop
 * completed with undelivered notifications" 38 vezes numa rodada, porque a variável era escrita dentro da entrega do
 * observador e a arena (mais rasa na árvore) mudava de tamanho no mesmo ciclo.
 */

const loops: string[] = [];
const onError = (e: ErrorEvent) => {
  if (/ResizeObserver loop/.test(e.message)) { loops.push(e.message); e.preventDefault(); e.stopImmediatePropagation(); }
};

afterEach(() => {
  render(null, host());
  removeEventListener('error', onError, true);
  loops.length = 0;
  document.documentElement.classList.remove('retrato');
  document.documentElement.style.removeProperty('--k');
});

describe('coluna da direita em pé e a altura da arena', () => {
  it('a coluna crescer e encolher muda a arena sem laço de ResizeObserver', async () => {
    // Arrange: 360 em pé como o App (classe .retrato e --k), a arena com um observador como o da arena de verdade
    await page.viewport(360, 780);
    setLang('pt-BR');
    addEventListener('error', onError, true);
    document.documentElement.classList.add('retrato');
    document.documentElement.style.setProperty('--k', '0.5');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <main class="jogo">
          <section class="mundo"><div class="arena-host" /></section>
          <div class="hud-raiz"><RightColumn state={buildState(g, [])} /></div>
        </main>
      </RuntimeProvider>,
      host(),
    );
    const arena = document.querySelector<HTMLElement>('.mundo .arena-host')!;
    const heights: number[] = [];
    const ro = new ResizeObserver(() => heights.push(Math.round(arena.clientHeight)));
    ro.observe(arena);
    await frames(4);
    const column = document.querySelector<HTMLElement>('.direita .objetivo-hud')!;
    const before = arena.clientHeight;

    // Act: a coluna cresce (objetivo do mapa novo com mais linhas) e volta, várias vezes, como na troca de mapa
    const grown: number[] = [];
    for (let i = 0; i < 6; i++) {
      column.style.paddingBottom = '90px';
      await frames(3);
      grown.push(arena.clientHeight);
      column.style.paddingBottom = '';
      await frames(3);
    }
    ro.disconnect();

    // Assert: a arena acompanhou a coluna (encolheu quando ela cresceu) e o navegador não avisou laço nenhum
    expect(grown.every((h) => h < before)).toBe(true);
    expect(arena.clientHeight).toBe(before);
    expect(loops).toEqual([]);
  });
});

function frames(n: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = (left: number) => (left === 0 ? resolve() : requestAnimationFrame(() => tick(left - 1)));
    tick(n);
  });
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
