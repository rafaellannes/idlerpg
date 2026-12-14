import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal, type Signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { AUTOMATIONS } from '../../src/sim/onboarding';
import { buildState } from '../../src/sim/snapshot';
import { makeItem } from '../sim/helpers';
import { BottomBlock, Chronicle, GuideBubble, HeroCard, MenuDock, RightColumn, ZoneBoss } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { Toasts } from '../../src/ui/hud';
import { onGameKey } from '../../src/ui/keys';
import { hudLayout } from '../../src/ui/layout';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { PlayStyleNotice } from '../../src/ui/playStyle';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * "Como você quer jogar?" e o lembrete do modo no Chromium, com o CSS de verdade e um `Game` de verdade atrás do
 * cliente (cada comando passa pelo worker de mentira e volta como snapshot): fica na pilha de avisos, fora do centro da
 * arena, recebe o clique, funciona no teclado, e o que se escolhe aparece em Opções → Modo de jogo.
 */
const TELAS = [{ tela: 'computador', w: 1440, h: 900 }, { tela: 'celular-em-pe', w: 360, h: 780 }] as const;
/** A pergunta também nas telas onde a pilha de avisos fica estreita (em 1024 as duas opções viram uma coluna). */
const TELAS_PERGUNTA = [...TELAS, { tela: 'computador-baixo', w: 1366, h: 768 }, { tela: 'notebook', w: 1280, h: 720 }, { tela: 'computador-1024', w: 1024, h: 768 }] as const;
const keys = (e: KeyboardEvent) => onGameKey(e, () => true);

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  removeEventListener('keydown', keys);
  for (const c of ['retrato', 'hud-estreito', 'hud-baixo']) document.documentElement.classList.remove(c);
  document.documentElement.style.removeProperty('--k');
});

describe('Como você quer jogar? (a pergunta do primeiro herói)', () => {
  it.each(TELAS_PERGUNTA)('fica fora do centro da arena, dentro da tela, e as três saídas recebem o clique ($tela)', async ({ w, h }) => {
    // Arrange
    const h0 = await harness(w, h, firstHero());

    // Act
    const dialog = await waitFor(() => document.querySelector<HTMLElement>('.modo-jogo'));
    await fonts();
    await page.screenshot({ path: `../../art/raw/aviso-modo/teste-pergunta-${w}.png` });
    const controls = [...dialog.querySelectorAll<HTMLElement>('.mj-opcao, .mj-depois')];

    // Assert
    expect(controls).toHaveLength(3);
    expect(outside([dialog, ...controls])).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(contains(dialog, arenaCenter())).toBe(false);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    expect(document.querySelector('.guia-balao')).toBeNull(); // o balão do guia espera a resposta
    expect(h0.sent).toEqual([]);
  });

  it('teclado: o foco começa em "Sozinha", as setas trocam, Enter escolhe "Eu cuido" e o guia volta', async () => {
    // Arrange
    const h0 = await harness(1440, 900, firstHero());
    const [auto, manual] = await waitFor(() => {
      const els = [...document.querySelectorAll<HTMLButtonElement>('.mj-opcao')];
      return els.length === 2 ? els : null;
    });

    // Act
    const focusedFirst = await waitFor(() => document.activeElement === auto, 1000).catch(() => false); // o foco vem num efeito, depois da pintura
    await userEvent.keyboard('{ArrowRight}');
    const focusedSecond = document.activeElement === manual;
    await userEvent.keyboard('{Enter}');
    await waitFor(() => !document.querySelector('.modo-jogo'));

    // Assert
    expect(focusedFirst).toBe(true);
    expect(focusedSecond).toBe(true);
    expect(h0.sent).toEqual([{ type: 'playStyle', mode: 'manual' }]);
    expect(h0.game.s.onboarding.playStyle).toBe('manual');
    await waitFor(() => document.querySelector('.guia-balao'));
  });

  it('Esc é "Decidir depois": joga como "eu cuido" e a pergunta não volta nesta sessão', async () => {
    // Arrange
    const h0 = await harness(1440, 900, firstHero());
    await waitFor(() => document.activeElement?.classList.contains('mj-auto')); // os efeitos rodaram (foco e camada do Esc)

    // Act
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !document.querySelector('.modo-jogo'));

    // Assert
    expect(h0.sent).toEqual([{ type: 'playStyle', mode: 'undecided' }]);
    expect(document.querySelector('.modo-lembrete')).toBeNull();
    expect(h0.snap.value.playStyle).toMatchObject({ mode: 'undecided', current: 'manual' });
  });

  it('clique de ponteiro em "Sozinha" liga as cinco automações, e Opções mostra "Sozinha" marcada', async () => {
    // Arrange
    const h0 = await harness(1440, 900, firstHero());
    const auto = await waitFor(() => document.querySelector<HTMLElement>('.mj-auto'));

    // Act
    await userEvent.click(auto);
    openWindow.value = 'settings';
    const radio = await waitFor(() => document.querySelector<HTMLElement>('.op-modo .escolha-auto'));

    // Assert
    expect(AUTOMATIONS.every((k) => h0.game.s.settings[k])).toBe(true);
    expect(radio.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('.op-modo .escolha-manual')!.getAttribute('aria-checked')).toBe('false');
  });
});

describe('O lembrete do modo de jogo', () => {
  it.each(TELAS)('fica fora do centro da arena, dentro da tela, e os controles recebem o clique ($tela)', async ({ w, h }) => {
    // Arrange
    await harness(w, h, nextSession('auto'));

    // Act
    const box = await waitFor(() => document.querySelector<HTMLElement>('.modo-lembrete'));
    await fonts();
    await page.screenshot({ path: `../../art/raw/aviso-modo/teste-lembrete-${w}.png` });
    const controls = [...box.querySelectorAll<HTMLElement>('.btn, .chave')];

    // Assert
    expect(box.textContent).toContain('Opções');
    expect(controls).toHaveLength(3);
    expect(outside([box, ...controls])).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(contains(box, arenaCenter())).toBe(false);
  });

  it('"Não mostrar de novo" e "Entendi": some agora, não volta na próxima sessão, e a chave de Opções fica desligada', async () => {
    // Arrange
    const h0 = await harness(1440, 900, nextSession('manual'));
    const box = await waitFor(() => document.querySelector<HTMLElement>('.modo-lembrete'));

    // Act
    await userEvent.click(box.querySelector<HTMLElement>('.chave')!);
    await userEvent.click([...box.querySelectorAll<HTMLElement>('.btn')].at(-1)!);
    await waitFor(() => !document.querySelector('.modo-lembrete'));
    const next = new Game(h0.game.s);
    next.startSession();
    openWindow.value = 'settings';
    const reminderSwitch = await waitFor(() => document.querySelector<HTMLElement>('.op-lembrete .chave'));

    // Assert
    expect(h0.sent).toEqual([{ type: 'playStyleNotice', never: true, dismiss: true }]);
    expect(buildState(next, []).playStyle.reminder).toBe(false);
    expect(reminderSwitch.getAttribute('aria-checked')).toBe('false');
  });

  it('"Abrir Opções" fecha o lembrete e abre Opções no Modo de jogo; desligar uma automação mostra "do seu jeito"', async () => {
    // Arrange
    const h0 = await harness(1440, 900, nextSession('auto'));
    const box = await waitFor(() => document.querySelector<HTMLElement>('.modo-lembrete'));

    // Act
    await userEvent.click(box.querySelector<HTMLElement>('.btn')!);
    const line = await waitFor(() => document.querySelector<HTMLElement>('.op-modo'));
    await userEvent.click(await waitFor(() => document.querySelector<HTMLElement>('.op-selo:not(.trancado) .chave[aria-checked="true"]')));
    await waitFor(() => document.querySelector('.op-modo-linha')?.textContent);
    await page.screenshot({ path: '../../art/raw/aviso-modo/teste-opcoes-misto-1440.png' });

    // Assert
    expect(openWindow.value).toBe('settings');
    expect(h0.sent[0]).toEqual({ type: 'playStyleNotice', never: false, dismiss: true });
    expect(h0.snap.value.playStyle).toMatchObject({ current: 'mixed', on: 4, total: 5 });
    expect([...line.querySelectorAll('[role=radio]')].map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'false']);
    expect(line.querySelector('[role=radio]')!.getAttribute('tabindex')).toBe('0'); // nenhuma marcada: a primeira recebe o Tab
    expect(document.querySelector('.op-modo-linha')!.textContent).toMatch(/4 de 5/);
  });
});

describe('"Sozinha" e uma melhoria que cai no meio do mapa', () => {
  it.each(TELAS)('o botão diz "Veste no fim do mapa", sem o verde aceso, recebe o clique e a lista fica na tela ($tela)', async ({ w, h }) => {
    // Arrange: escolheu "Sozinha" e caiu um peito melhor (a automação veste no fim do mapa)
    const g = firstHero();
    g.apply({ type: 'playStyle', mode: 'auto' });
    g.char!.inventory.push(makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 }));
    const h0 = await harness(w, h, g);
    const button = await waitFor(() => document.querySelector<HTMLElement>('.melhorias'));

    // Act
    await userEvent.hover(button);
    const list = await waitFor(() => document.querySelector<HTMLElement>('.melhorias-lista'));
    await fonts();
    await page.screenshot({ path: `../../art/raw/aviso-modo/teste-melhorias-auto-${w}.png` });
    const shadow = getComputedStyle(button).boxShadow; // lido antes do clique: depois dele o botão sai da tela
    const listWidth = list.getBoundingClientRect().width; // a lista abriu (mouse em cima)
    const srOnly = button.querySelector<HTMLElement>('.so-leitor')!.getBoundingClientRect().width;
    const listOut = outside([list]);
    const hidden = covered([button]);
    await userEvent.click(button);

    // Assert
    expect(button.textContent).toMatch(/Veste no fim do mapa/);
    expect(shadow).toBe('none');
    expect(listWidth).toBeGreaterThan(0);
    expect(srOnly).toBeLessThanOrEqual(1); // "clique para vestir agora" só para o leitor de tela
    expect(listOut).toEqual([]);
    expect(hidden).toEqual([]);
    expect(h0.sent).toEqual([{ type: 'equipUpgrades' }]);
  });
});

interface Harness { game: Game; snap: Signal<StateSnapshot>; sent: Command[] }

/** Monta o HUD (sem a arena) com a pilha de avisos e Opções, ligado a um `Game` de verdade. */
async function harness(w: number, h: number, game: Game): Promise<Harness> {
  await page.viewport(w, h);
  const { portrait, box, k, wide, low } = hudLayout(w, h, 1);
  const root = document.documentElement;
  root.classList.toggle('retrato', portrait);
  root.classList.toggle('hud-estreito', !wide);
  root.classList.toggle('hud-baixo', low);
  root.style.setProperty('--box-w', `${box.width}px`);
  root.style.setProperty('--box-h', `${box.height}px`);
  root.style.setProperty('--k', String(k));
  setLang('pt-BR');
  const snap = signal<StateSnapshot>(buildState(game, []));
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
  const Hud = () => {
    const state = snap.value;
    const tabs = TAB_ORDER.filter((id) => state.tabs.includes(id === 'talents' ? 'skills' : id) || id === 'settings');
    return (
      <div class={`jogo guia-${state.guide?.id}`}>
        <div class="hud-raiz">
          <MenuDock state={state} tabs={tabs} dots={{}} /><GuideBubble state={state} tabs={tabs} /><HeroCard state={state} /><ZoneBoss />
          <RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
          <Toasts lead={<PlayStyleNotice state={state} />} />
        </div>
        {openWindow.value === 'settings' ? <HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => null}>{() => <SettingsPanel state={state} />}</HeroScreen> : null}
      </div>
    );
  };
  addEventListener('keydown', keys);
  render(<RuntimeProvider value={{ client: c, sfx: null }}><Hud /></RuntimeProvider>, host());
  return { game, snap, sent };
}

function firstHero(): Game {
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.char!.attrPoints = 5; // há o que fazer: sem a pergunta, o balão já mandaria abrir Atributos
  return g;
}

/** A sessão seguinte de quem já escolheu: um `Game` novo com o mesmo save (o worker chama `startSession` no init). */
function nextSession(mode: 'auto' | 'manual'): Game {
  const g = firstHero();
  g.apply({ type: 'playStyle', mode });
  const next = new Game(g.s);
  next.startSession();
  return next;
}

/** O centro da arena: a tela inteira deitada; em pé, a faixa de cima até --arena-h. */
function arenaCenter(): { x: number; y: number } {
  if (!document.documentElement.classList.contains('retrato')) return { x: innerWidth / 2, y: innerHeight / 2 };
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:var(--arena-h)';
  document.body.append(probe);
  const ah = probe.getBoundingClientRect().height;
  probe.remove();
  return { x: innerWidth / 2, y: ah / 2 };
}

function contains(el: HTMLElement, p: { x: number; y: number }): boolean {
  const r = el.getBoundingClientRect();
  return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
}

async function fonts(): Promise<void> {
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  await new Promise((r) => setTimeout(r, 200));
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
    return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 ? [] : [`${el.className}: ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)} de ${innerWidth}×${innerHeight}`];
  });
}

/** Controles cujo centro está coberto por outro elemento (o clique iria para o de cima). */
function covered(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top && (top === el || el.contains(top)) ? [] : [`${el.className} ← ${top?.className ?? 'nada'}`];
  });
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
