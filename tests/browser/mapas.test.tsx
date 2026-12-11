import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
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
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { MapsPanel, mapsSubtitle } from '../../src/ui/panels/maps';
import { confirmRequest, RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

// Mapas (F10c) com o CSS de verdade no Chromium: rota, poço, destino, números e base cabem e recebem o clique.

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Mapas no navegador: segunda regra do Círculo valendo', () => {
  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-1280', w: 1280, h: 720 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
    { tela: 'celular-em-pe-390', w: 390, h: 844 },
  ])('o destino cabe sem rolar com as duas regras ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mount(circlesState(true));

    // Act
    await waitFor(() => document.querySelector('.mp-destino h3'));
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 200));
    const dest = document.querySelector<HTMLElement>('.mp-destino')!;
    const portrait = document.documentElement.classList.contains('retrato');
    // em pé o destino fica abaixo da dobra: a captura mostra a linha das regras
    document.querySelector<HTMLElement>('.mp-regra')?.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 100));
    await page.screenshot({ path: `../../art/raw/telas2/mapas-regra-valendo-${tela}.png` });

    // Assert
    expect(document.body.textContent).toContain('Agora também');
    expect(portrait ? 0 : dest.scrollHeight - dest.clientHeight).toBeLessThanOrEqual(1);
  });
});

describe('Mapas no navegador (rota, poço, destino, Covil)', () => {
  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1366, h: 768 },
    { tela: 'computador-1280', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('tudo cabe na largura, nada fica coberto, sem rolagem lateral ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mount(circlesState());

    // Act
    await waitFor(() => document.querySelector('.mp-destino h3'));
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 200));
    const portrait = document.documentElement.classList.contains('retrato');
    const controls = [...document.querySelectorAll<HTMLElement>(
      `.tela-topo .fechar, .mp-zona, ${portrait ? '.mp-poco-dedo button' : '.mp-anel'}, .mp-zonas button, .mp-check, .brasas-escala, .mp-fervor .chave, .mp-ir, .mp-base button`,
    )];
    await page.screenshot({ path: `../../art/raw/telas2/mapas-${tela}.png` });
    // deitado, "Ir para cá" aparece sem rolar o destino (em 1366 × 768 a linha do Abrasado o empurrava para baixo da dobra)
    const go = document.querySelector<HTMLElement>('.mp-ir')!.getBoundingClientRect();
    const dest = document.querySelector<HTMLElement>('.mp-destino')!.getBoundingClientRect();
    const goVisible = portrait || (go.top >= dest.top && go.bottom <= dest.bottom + 1 && go.bottom <= innerHeight);
    // ...e nada do destino fica escondido atrás dele: deitado, o destino cabe inteiro sem rolar (em 1366 × 768 a chave do
    // Fervor ficava atrás do botão preso)
    const destEl = document.querySelector<HTMLElement>('.mp-destino')!;
    const destOverflow = portrait ? 0 : destEl.scrollHeight - destEl.clientHeight;

    // Assert
    expect(controls.length).toBeGreaterThan(20);
    expect(goVisible).toBe(true);
    expect(destOverflow).toBeLessThanOrEqual(1);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls.filter((el) => el.tagName !== 'ellipse'))).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    const wide = [...document.querySelectorAll<HTMLElement>('.tela-heroi *')].filter((el) => el.getBoundingClientRect().right > innerWidth + 1);
    expect(wide.map((el) => el.className)).toEqual([]);
    // o nome da tela aparece inteiro (no celular ele virava "M…" para caber o subtítulo)
    const title = document.querySelector<HTMLElement>('#tela-titulo')!;
    expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
    expect(title.textContent).toBe('Mapas');
  });

  it('o mouse num check abre a carta dentro da tela, sem cobrir o check', async () => {
    // Arrange
    await page.viewport(1440, 900);
    mount(circlesState());
    const tile = (await waitFor(() => document.querySelector<HTMLElement>('.mp-check')))!;

    // Act
    await userEvent.hover(tile);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('#carta-mapas')))!;

    // Assert
    const c = card.getBoundingClientRect();
    const e = tile.getBoundingClientRect();
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(c.right <= e.left || c.left >= e.right || c.bottom <= e.top || c.top >= e.bottom).toBe(true);
  });

  it('clique de ponteiro num anel escolhe o Círculo; "Ir para cá" com check falhando pede confirmação e manda selectMap', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    mount(circlesState(), c);
    const ring = (await waitFor(() => document.querySelector<HTMLElement>('.mp-anel[aria-label^="Círculo I,"]')))!;

    // Act
    await userEvent.click(ring, { position: { x: 1, y: Math.round(ring.getBoundingClientRect().height / 2) } });
    await waitFor(() => (document.querySelector('.mp-destino h3')?.textContent === 'Círculo I' ? true : null));
    await userEvent.click(document.querySelector<HTMLElement>('.mp-ir')!);
    const ask = confirmRequest.value;
    ask?.onYes();
    confirmRequest.value = null;
    await new Promise((r) => setTimeout(r, 0));

    // Assert
    expect(ask?.message).toMatch(/check\(s\) falham neste destino/);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'selectMap', circle: 1 });
  });

  it('clique numa brasa manda setFervor no Círculo mostrado', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    mount(circlesState(), c);
    const ember = (await waitFor(() => document.querySelector<HTMLElement>('.brasas-escala .brasa[data-n="5"]')))!;

    // Act
    await userEvent.click(ember);

    // Assert
    expect(sent).toEqual([{ type: 'setFervor', circle: 3, level: 5 }]);
  });
});

/** Heroína com os Círculos abertos, no Círculo III com Fervor 2, Lascas e um Coração, e as Rupturas liberadas. */
function circlesState(lateOn = false): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3), { zoneLimit: DATA.flags.content.zoneLimit });
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const ch = g.char!;
  ch.level = 20;
  ch.progress.cleared.push('z1', 'z2');
  ch.progress.circles = true;
  ch.equipment.weapon = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  ch.equipment.chest = makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 20 });
  g.apply({ type: 'selectMap', zone: 'z1', circle: 3 });
  g.apply({ type: 'setFervor', circle: 3, level: 2 });
  ch.fervor.best['1'] = 6;
  ch.fervor.best['3'] = 4;
  g.eco.grant('shard', 186, 'teste');
  g.eco.grant('heart', 1, 'teste');
  if (lateOn) ch.progress.circleMaps['3'] = 99;
  g.touch();
  return buildState(g, []);
}

function mount(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'maps';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => mapsSubtitle(state)}>{() => <MapsPanel state={state} />}</HeroScreen></div>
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
