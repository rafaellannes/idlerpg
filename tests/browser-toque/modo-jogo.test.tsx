import { afterEach, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { AUTOMATIONS } from '../../src/sim/onboarding';
import { buildState } from '../../src/sim/snapshot';
import { Toasts } from '../../src/ui/hud';
import { hudLayout } from '../../src/ui/layout';
import { PlayStyleNotice } from '../../src/ui/playStyle';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * "Como você quer jogar?" e o lembrete com dedo de verdade (pointer: coarse) num celular em pé: o toque chega à opção,
 * todo alvo tem 44 px ou mais, e "Não mostrar de novo" + "Entendi" valem para a próxima sessão.
 */
afterEach(() => {
  render(null, host());
  document.documentElement.classList.remove('retrato');
  document.documentElement.style.removeProperty('--k');
});

describe('Modo de jogo no celular, com toque de verdade', () => {
  it('tocar em "Sozinha" liga as cinco automações; as três saídas têm 44 px ou mais', async () => {
    // Arrange
    const h = await harness(firstHero());
    await waitFor(() => document.querySelector('.modo-jogo'));
    const sizes = [...document.querySelectorAll<HTMLElement>('.mj-opcao, .mj-depois')].map((el) => Math.round(el.getBoundingClientRect().height));

    // Act
    await commands.tap('.mj-auto');
    await waitFor(() => !document.querySelector('.modo-jogo'));

    // Assert
    expect(matchMedia('(pointer: coarse)').matches).toBe(true);
    expect(sizes).toHaveLength(3);
    expect(sizes.every((s) => s >= 44)).toBe(true);
    expect(h.sent).toEqual([{ type: 'playStyle', mode: 'auto' }]);
    expect(AUTOMATIONS.every((k) => h.game.s.settings[k])).toBe(true);
  });

  it('no lembrete, tocar em "Não mostrar de novo" e em "Entendi" fecha e não volta na próxima sessão', async () => {
    // Arrange
    const h = await harness(nextSession());
    const box = await waitFor(() => document.querySelector<HTMLElement>('.modo-lembrete'));
    const sizes = [...box.querySelectorAll<HTMLElement>('.btn, .chave')].map((el) => Math.round(el.getBoundingClientRect().height));

    // Act
    await commands.tap('.modo-lembrete .chave');
    await commands.touchGap();
    await commands.tap('.ml-acoes > .btn:last-child'); // "Entendi" ("Abrir Opções" é o primeiro)
    await waitFor(() => !document.querySelector('.modo-lembrete'));
    const next = new Game(h.game.s);
    next.startSession();

    // Assert
    expect(sizes.every((s) => s >= 44)).toBe(true);
    expect(h.sent).toEqual([{ type: 'playStyleNotice', never: true, dismiss: true }]);
    expect(buildState(next, []).playStyle.reminder).toBe(false);
  });
});

async function harness(game: Game): Promise<{ game: Game; sent: Command[] }> {
  await page.viewport(360, 780);
  const { k } = hudLayout(360, 780, 1);
  document.documentElement.classList.add('retrato');
  document.documentElement.style.setProperty('--k', String(k));
  setLang('pt-BR');
  const snap = signal(buildState(game, []));
  const sent: Command[] = [];
  const c: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => {
      sent.push(cmd);
      const r = game.apply(cmd);
      snap.value = buildState(game, []);
      return Promise.resolve(r);
    },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  const Hud = () => <div class="jogo"><div class="hud-raiz"><Toasts lead={<PlayStyleNotice state={snap.value} />} /></div></div>;
  render(<RuntimeProvider value={{ client: c, sfx: null }}><Hud /></RuntimeProvider>, host());
  return { game, sent };
}

function firstHero(): Game {
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  return g;
}

function nextSession(): Game {
  const g = firstHero();
  g.apply({ type: 'playStyle', mode: 'auto' });
  const next = new Game(g.s);
  next.startSession();
  return next;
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

async function waitFor<T>(get: () => T | null | undefined | false, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => setTimeout(r, 30));
  }
}
