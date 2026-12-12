import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render, type ComponentType } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang, t } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { Choice, Stepper } from '../../src/ui/kit';
import { isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { MerchantPanel, resetMerchant } from '../../src/ui/panels/merchant';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

/**
 * Escolhas (Choice do kit), passos (Stepper) e abas internas com a peça do botão do lote C (F10b, pendência do lote C2):
 * a moldura numa camada atrás, a 2× (escala inteira), cobrindo a caixa toda; o escolhido aceso (botao-aceso); foco à vista.
 * Capturas em art/raw/molduras (a vitrine das molduras do kit), em 1440, 1024, 768 e 360.
 */
const OUT = '../../art/raw/molduras';
const TELAS = [
  { tela: '1440', w: 1440, h: 900 },
  { tela: '1024', w: 1024, h: 768 },
  { tela: '768', w: 768, h: 1024 },
  { tela: '360', w: 360, h: 780 },
];
/** Tudo o que leva a peça: as escolhas e os passos do kit, os Círculos para o dedo dos Mapas e as fichas das Opções. */
const PECAS = '.escolha button, .passo button, .mp-poco-dedo button, .op-ficha';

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

describe('escolhas, passos e abas internas com a peça do botão (F10b)', () => {
  it.each(TELAS_DO_JOGO.flatMap((s) => TELAS.map((x) => ({ ...s, ...x }))))('$nome em $tela: cada escolha na peça, a escolhida acesa, escala inteira, clicável', async ({ nome, id, Panel, state, min, tela, w, h }) => {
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
    const pecas = await waitFor(() => { const l = visiveis(); return l.length >= min ? l : null; });
    await allFonts();
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `${OUT}/escolhas-${nome}-${tela}.png` });

    // Assert
    expect(pecas.filter((el) => frame(el) !== (escolhido(el) ? 'botao-aceso' : 'botao')).map(nomeDe)).toEqual([]);
    expect(pecas.some(escolhido)).toBe(true);
    expect(pecas.flatMap(escalaFracionaria)).toEqual([]);
    expect(pecas.flatMap(naoCobre)).toEqual([]);
    expect(inalcancaveis(pecas)).toEqual([]);
  });

  it.each(TELAS)('vitrine: escolha (comum, acesa) e passo (comum, apagado) em $tela; o foco do teclado fica à vista', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    setLang('pt-BR');
    const noop = () => undefined;

    // Act
    render(
      <div class="janela" style="position: static; padding: 24px; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; background: #0d0b10;">
        <button type="button" class="antes">{t('act.close')}</button>
        <Choice label={t('settings.damageNumbers')} value="crit" options={['all', 'crit', 'off'] as const} text={(m) => t(`settings.damageNumbers.${m}`)} onChange={noop} />
        <Choice label={t('settings.textScale')} value="1" options={['1', '2', '3'] as const} text={(k) => `${k}×`} onChange={noop} />
        <Stepper label={t('settings.textScale')} value={1} min={1} max={3} onChange={noop} />
        <Stepper label={t('settings.textScale')} value={2} min={1} max={3} onChange={noop} />
      </div>,
      host(),
    );
    await allFonts();
    (document.querySelector<HTMLElement>('.antes'))!.focus();
    await userEvent.tab();
    const focado = document.activeElement as HTMLElement;
    await page.screenshot({ path: `${OUT}/escolhas-vitrine-${tela}.png` });

    // Assert
    const pecas = visiveis();
    expect(pecas.map(frame)).toEqual(['botao', 'botao-aceso', 'botao', 'botao-aceso', 'botao', 'botao', 'botao-off', 'botao', 'botao', 'botao']);
    expect(pecas.flatMap(escalaFracionaria)).toEqual([]);
    expect(pecas.flatMap(naoCobre)).toEqual([]);
    expect(focado.getAttribute('aria-checked')).toBe('true');
    expect(focado.matches(':focus-visible')).toBe(true);
    const o = getComputedStyle(focado);
    expect(o.outlineStyle).toBe('solid');
    expect(parseFloat(o.outlineWidth)).toBeGreaterThanOrEqual(2);
  });
});

// Helpers

function visiveis(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(PECAS)].filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
}

const escolhido = (el: HTMLElement) => el.matches('.on');

const nomeDe = (el: HTMLElement) => `${el.className || el.tagName}: ${el.textContent?.trim().slice(0, 24) ?? ''} (${frame(el)})`;

/** A peça do ::before, sem o estado de passar o mouse ou apertar (o ponteiro do teste anterior pode ter ficado em cima). */
function frame(el: HTMLElement): string {
  return (getComputedStyle(el, '::before').borderImageSource.match(/([\w-]+)\.png/)?.[1] ?? 'nenhuma').replace(/-(claro|baixo)$/, '');
}

/** A moldura em escala inteira: a largura do border-image na tela dividida pela fatia da arte (7 px), com os transforms. */
function escalaFracionaria(el: HTMLElement): string[] {
  const s = getComputedStyle(el, '::before');
  const w = parseFloat(s.borderImageWidth);
  const slice = parseFloat(s.borderImageSlice);
  let k = 1;
  for (let a: Element | null = el; a; a = a.parentElement) {
    const tr = getComputedStyle(a).transform;
    if (tr && tr !== 'none') { const m = new DOMMatrixReadOnly(tr); k *= Math.hypot(m.a, m.b); }
  }
  const v = (w / slice) * k * devicePixelRatio;
  return Math.abs(v - Math.round(v)) < 0.02 && v >= 1 ? [] : [`${nomeDe(el)} ${v.toFixed(3)}×`];
}

/** A moldura cobre a caixa toda (a borda transparente incluída): o ::before recua o mesmo que a borda. */
function naoCobre(el: HTMLElement): string[] {
  const b = getComputedStyle(el);
  const p = getComputedStyle(el, '::before');
  const lados = ['Top', 'Right', 'Bottom', 'Left'] as const;
  const errado = lados.filter((l) => Math.abs(parseFloat(p[l.toLowerCase() as 'top']) + parseFloat(b[`border${l}Width`])) > 0.5);
  return errado.length ? [`${nomeDe(el)}: ${errado.join(', ')}`] : [];
}

/** Fora da tela pelos lados ou coberto no centro (o clique iria para outro); põe cada um à vista antes. */
function inalcancaveis(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.left >= 0 && r.right <= innerWidth + 1 && hit && el.contains(hit) ? [] : [nomeDe(el)];
  });
}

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
