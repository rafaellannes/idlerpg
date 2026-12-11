import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { generateUnique } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import type { Item, Rarity } from '../../src/sim/state';
import { HeroScreen } from '../../src/ui/heroScreen';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

/**
 * Marcar várias peças na bolsa, com o CSS de verdade no Chromium (esqueleto aprovado:
 * docs/auditoria/2026-12-10-ui/prototipo-marcar). O cliente aplica os comandos num Game: a marca, o ouro, a Cinza e a
 * confirmação vêm do worker. Capturas em art/raw/telas2/marcar-*.png; as revisadas vão para
 * docs/auditoria/2026-12-11-f10/marcar/.
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Marcar várias peças no navegador', () => {
  it.each([
    { tela: '1440', w: 1440, h: 900 },
    { tela: '360', w: 360, h: 780 },
  ])('o modo, a barra e a confirmação cabem e recebem o clique; vender só as outras deixa as de risco ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    const game = bagGame();
    mount(game);
    await waitFor(() => document.querySelector('.bolsa-grade .item'));
    await allFonts();
    await Promise.all([...document.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined)));

    // Act: entra pelo botão, "Todos os Comuns", um Primoroso à mão e a travada recusada
    await userEvent.click(button('Marcar'));
    await waitFor(() => document.querySelector('.equip.marcando'));
    await userEvent.click(button('Todos os Comuns'));
    await waitFor(() => document.querySelector('.item.marcado'));
    const exquisite = game.char!.inventory.find((i) => i.rarity === 2 && !i.locked)!;
    await userEvent.click(tile(exquisite.id));
    const locked = game.char!.inventory.find((i) => i.locked)!;
    await userEvent.click(tile(locked.id));
    await waitFor(() => document.querySelector('.lote-msg.nao'));
    await userEvent.hover(document.querySelector<HTMLElement>('.lote-conta')!); // ponteiro fora das peças: sem carta na captura
    document.querySelector<HTMLElement>('.bolsa')!.scrollIntoView({ block: 'start' });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: `../../art/raw/telas2/marcar-${tela}.png` });

    // Assert: nada mais largo que a tela; os controles da bolsa e da barra dentro dela e recebendo o clique
    expect(document.documentElement.scrollWidth, 'nada mais largo que a tela').toBeLessThanOrEqual(w);
    const bar = document.querySelector<HTMLElement>('.lote-barra')!;
    const controls = visible([...document.querySelectorAll<HTMLElement>('.bolsa-topo button, .lote-barra button')]);
    expect(controls.length).toBeGreaterThan(8);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect([...document.querySelectorAll<HTMLButtonElement>('.fornalha, .ouro')].map((b) => b.disabled), 'marcando, a fornalha e o ouro ficam desligados').toEqual([true, true]);
    const marked = [...document.querySelectorAll<HTMLElement>('.item.marcado')];
    expect(marked.length).toBe(buildState(game, []).bagMarked!.ids.length);
    expect(marked.every((el) => el.querySelector('.selo-marca')), 'toda marcada tem o selo').toBe(true);
    if (portrait) {
      // em pé, a barra toma o lugar do trilho, presa embaixo; a última fileira da bolsa rola para cima dela
      expect(visible([...document.querySelectorAll<HTMLElement>('.trilho')]), 'o trilho sai enquanto se marca').toEqual([]);
      expect(Math.round(bar.getBoundingClientRect().bottom)).toBe(h);
      expect(bar.getBoundingClientRect().height, 'a barra cabe no espaço reservado').toBeLessThanOrEqual(176);
      const last = [...document.querySelectorAll<HTMLElement>('.bolsa-grade .item')].at(-1)!;
      document.querySelector('.janela-corpo')!.scrollTo(0, 1e6);
      await new Promise((r) => setTimeout(r, 50));
      expect(last.getBoundingClientRect().bottom, 'a última peça não fica embaixo da barra').toBeLessThanOrEqual(bar.getBoundingClientRect().top);
    }

    // Act: Vender com Primoroso no meio abre a confirmação
    const view = buildState(game, []).bagMarked!;
    await userEvent.click(button(`Vender ${view.ids.length}`));
    const dialog = await waitFor(() => document.querySelector<HTMLElement>('.modal[role=dialog]'));
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/marcar-${tela}-confirmar.png` });

    // Assert: a janela cabe e os três botões recebem o clique
    const dr = dialog.getBoundingClientRect();
    expect([dr.left >= 0, dr.right <= w, dr.top >= 0, dr.bottom <= h], 'a confirmação dentro da tela').toEqual([true, true, true, true]);
    const choices = visible([...dialog.querySelectorAll<HTMLElement>('.modal-actions button')]);
    expect(choices.map((b) => b.textContent)).toEqual(['Voltar', `Vender só as outras ${view.safe.count}`, `Vender as ${view.ids.length}`]);
    expect(covered(choices)).toEqual([]);
    expect(dialog.textContent).toContain('Primoroso');

    // Act: só as outras
    await userEvent.click(choices[1]!);
    await waitFor(() => document.querySelector('.lote-msg.feito'));
    await new Promise((r) => setTimeout(r, 700)); // o contador do ouro anima por 450 ms
    await page.screenshot({ path: `../../art/raw/telas2/marcar-${tela}-vendido.png` });

    // Assert: as de risco continuam marcadas e à vista; a barra diz o ganho
    expect(document.querySelector('.modal')).toBeNull();
    const left = buildState(game, []).bagMarked!;
    expect(left.ids.toSorted()).toEqual(view.risky.map((r) => r.id).toSorted());
    expect(document.querySelectorAll('.item.marcado').length).toBe(left.ids.length);
    expect(document.querySelector('.lote-msg')!.textContent).toMatch(new RegExp(`^${view.safe.count} vendidas: \\+`));
  });
});

/** Bolsa com 34 peças como no esqueleto: Comuns, Encantados, Primorosos, um Abrasado, uma travada e duas temperadas. */
function bagGame(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(5));
  g.apply({ type: 'createChar', name: 'Isolde', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  // equipamento forte em todos os espaços: quase nada da bolsa é "melhor", e o lote tem peças seguras e de risco
  const gear = [['short_sword'], ['iron_helm'], ['chainmail'], ['leather_gloves'], ['leather_boots'], ['leather_belt'], ['bone_amulet'], ['tower_shield'], ['iron_ring', 'ring1'], ['iron_ring', 'ring2']] as const;
  for (const [baseId, slot] of gear) {
    const it = makeItem({ rarity: 2, baseId, ilvl: 70 });
    g.char!.inventory.push(it);
    g.apply(slot ? { type: 'equip', itemId: it.id, slot } : { type: 'equip', itemId: it.id });
  }
  const rar: Rarity[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 0, 1, 1, 0, 0];
  const items: Item[] = rar.map((r, i) => makeItem({ rarity: r, ilvl: 8 + (i % 20) }));
  items.splice(29, 0, generateUnique({ id: 'u-marcar', uniqueId: DATA.uniques.uniques[0]!.id, seed: 3, level: 20, src: 'test', tick: 0, era: 1 }));
  items[16]!.locked = true;
  items[8]!.temper = 2;
  items[33]!.temper = 1;
  g.char!.inventory.length = 0;
  g.char!.inventory.push(...items.slice(0, 34));
  return g;
}

function mount(game: Game): void {
  const snap = signal(buildState(game, []));
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { const r = game.apply(cmd); snap.value = buildState(game, []); return Promise.resolve(r); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  openWindow.value = 'inventory';
  const Root = () => (
    <RuntimeProvider value={{ client, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <EquipmentPanel state={snap.value} />}</HeroScreen></div>
    </RuntimeProvider>
  );
  render(<Root />, host());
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

function button(name: string): HTMLElement {
  const b = [...document.querySelectorAll<HTMLElement>('button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent?.replace(/\s*(X|Shift\+X|Esc)$/, '').trim()) === name);
  if (!b) throw new Error(`sem botão "${name}"`);
  return b;
}

function tile(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${id}"]`)!;
}

function visible(els: HTMLElement[]): HTMLElement[] {
  return els.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; });
}

function outside(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    const r = el.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth + 1 ? [] : [`${el.getAttribute('aria-label') ?? el.textContent}: ${Math.round(r.left)}–${Math.round(r.right)} de ${innerWidth}`];
  });
}

/** Controles cujo centro está coberto por outro elemento (o clique iria para o de cima). */
function covered(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top && (top === el || el.contains(top)) ? [] : [`${el.getAttribute('aria-label') ?? el.textContent} ← ${top?.className ?? 'nada'}`];
  });
}

async function allFonts(): Promise<void> {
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
