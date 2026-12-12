import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, buildState } from '../../src/sim/snapshot';
import { BottomBlock, Chronicle, GUIDE_IDLE_MS, GuideBubble, HeroCard, MenuDock, RightColumn, ZoneBoss } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { DeathCard, Toasts } from '../../src/ui/hud';
import { hudLayout } from '../../src/ui/layout';
import { TAB_ORDER, openWindow, type TabId } from '../../src/ui/nav';
import { AttributesPanel } from '../../src/ui/panels/attributes';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { TalentsScreen } from '../../src/ui/panels/talents';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { toastList } from '../../src/ui/toasts';
import { DATA } from '../../src/sim/data';
import { generateItem } from '../../src/sim/items';
import { makeItem } from '../sim/helpers';

/**
 * Passada do tablet (achados da F10b mandados pela coordenação, 2026-12-11): com o dedo, todo controle à vista do HUD e
 * das janelas desta frente tem pelo menos 44 × 44 px (skill game-ui). No 1024 deitado as regras de toque que só valiam
 * em pé (.retrato) não chegavam: o menu do HUD tinha 28 × 28 (escala 0,5 numa tela de densidade 2), as abas do
 * Equipamento 32 de altura e as linhas dos Atributos 40. Também: o "Entendi" da dica com 32 (uma regra do lote C, mais
 * abaixo no CSS, desfazia a de toque), os ícones de raridade 40 de largura, as fichas do Filtro 34, as setas do Filtro 30
 * de altura, as peças da prévia do Filtro 38 e as escolhas das Opções 36. A Bancada e o Mercador são da F10b (tests/browser-toque/tablet.test.tsx).
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  toastList.value = [];
  document.documentElement.classList.remove('retrato', 'hud-estreito', 'hud-baixo');
  for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
});

/** Os tablets da passada (densidade 2, como o iPad: no 1024 deitado o HUD fica em 0,5) e o celular em pé e deitado. */
const TELAS = [
  { tela: 'celular em pé', w: 360, h: 780, dpr: 2 },
  { tela: 'tablet em pé', w: 768, h: 1024, dpr: 2 },
  { tela: 'tablet grande em pé', w: 820, h: 1180, dpr: 2 },
  { tela: 'tablet deitado', w: 1024, h: 768, dpr: 2 },
  { tela: 'tablet grande deitado', w: 1180, h: 820, dpr: 2 },
  { tela: 'celular deitado', w: 844, h: 390, dpr: 3 },
];
/** As janelas desta frente (a Bancada e o Mercador têm o teste da F10b). */
const JANELAS: TabId[] = ['inventory', 'character', 'skills', 'talents', 'maps', 'filter', 'settings'];
/**
 * Defeito antigo (já no master, também com mouse), relatado à coordenação em 2026-12-11 e documentado no it.fails abaixo:
 * de 901 a 1279 px e no celular deitado, as linhas da ficha de Atributos ficam mais estreitas que o número e o nome.
 */
const CONHECIDOS = '.ficha .linha';
/** O que recebe o dedo. */
const CONTROLES = 'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="slider"], input, textarea, [tabindex="0"]';

describe('alvos de toque de 44 px no HUD e nas janelas (tablet e celular, dedo de verdade)', () => {
  it.each(TELAS.flatMap((x) => (['guia', 'morte'] as const).map((cena) => ({ ...x, cena }))))('HUD em $tela ($w×$h), $cena: todo controle à vista, e o menu maior não encosta nos outros grupos', async ({ w, h, dpr, cena }) => {
    // Arrange: a primeira hora com o guia de equipar e uma dica; ou a morte com o caminho do objetivo e as melhorias
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    hudBoxFor(w, h, dpr);
    const { c, state } = hudGame(cena);
    if (cena === 'guia') toastList.value = [{ id: 7, key: 'tip.idleAuto', kind: 'tip', params: { n: 3 }, until: Date.now() + 120_000 }];

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <main class={`jogo ${cena === 'guia' ? 'guia-equip' : ''}`}>
          <section class="mundo"><div class="arena-host" /></section>
          <div class="hud-raiz">
            <MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{}} />
            {cena === 'guia' ? <GuideBubble state={state} tabs={TAB_ORDER} /> : null}
            <HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
            {cena === 'morte' ? <DeathCard state={state} /> : null}
          </div>
          <Toasts />
        </main>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.menu button') && document.querySelector(cena === 'guia' ? '.toast .btn' : '.death-card .btn'));
    await pronto();
    const jogo = document.querySelector('.jogo')!;
    const pequenos = pequenosEm(jogo);
    const vazam = vazadosEm(jogo);
    const sobre = sobrepostos();
    // (em pé o guia espera o aviso sair; sem o aviso, o "Já conheço ARPG" dele também conta)
    toastList.value = [];
    await pronto();
    const depois = pequenosEm(jogo);
    const vazamDepois = vazadosEm(jogo);

    // Assert
    expect(document.querySelectorAll('.menu button').length).toBe(TAB_ORDER.length);
    if (cena === 'guia') expect(document.querySelector('.guia-pular')).not.toBeNull();
    else expect(['.melhorias', '.objetivo-caminho', '.death-card .btn'].filter((sel) => !document.querySelector(sel))).toEqual([]);
    expect(pequenos).toEqual([]);
    expect(depois).toEqual([]);
    expect(vazam).toEqual([]);
    expect(vazamDepois).toEqual([]);
    expect(sobre).toEqual([]);
  });

  // Coordenação (35 min no master): o balão do guia parado encolhe depois de 1 minuto para uma marca com o título; com o
  // dedo, a marca é o que reabre o balão (sem passar o mouse).
  it.each(TELAS)('HUD em $tela ($w×$h), guia parado: a marca no lugar do balão tem 44 px, fica na tela e longe do menu', async ({ w, h, dpr }) => {
    // Arrange: o passo de equipar, sem aviso
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    hudBoxFor(w, h, dpr);
    const { c, state } = hudGame('guia');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      render(
        <RuntimeProvider value={{ client: c, sfx: null }}>
          <main class="jogo guia-equip">
            <section class="mundo"><div class="arena-host" /></section>
            <div class="hud-raiz">
              <MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{}} />
              <GuideBubble state={state} tabs={TAB_ORDER} />
              <HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
            </div>
          </main>
        </RuntimeProvider>,
        host(),
      );
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      // Act: um minuto sem seguir o passo
      vi.advanceTimersByTime(GUIDE_IDLE_MS);
    } finally {
      vi.useRealTimers();
    }
    const marca = await waitFor(() => document.querySelector<HTMLElement>('.guia-marca'));
    await pronto();

    // Assert
    expect(document.querySelector('.guia-balao p')).toBeNull();
    expect(pequenosEm(marca.parentElement!)).toEqual([]);
    expect(vazadosEm(marca.parentElement!)).toEqual([]);
    expect(sobrepostos()).toEqual([]);
    // nem sobre os espaços de skill, a poção e a barra de XP (reauditoria N4: em pé o aviso ficava sobre a barra)
    const m = marca.getBoundingClientRect();
    expect([...document.querySelectorAll<HTMLElement>('.bloco .hab, .bloco .xp')].filter((e) => {
      const r = e.getBoundingClientRect();
      return visivel(e) && Math.min(r.right, m.right) - Math.max(r.left, m.left) > 0.5 && Math.min(r.bottom, m.bottom) - Math.max(r.top, m.top) > 0.5;
    }).map((e) => e.getAttribute('title') ?? e.className)).toEqual([]);
  });

  it.each(TELAS.flatMap((x) => JANELAS.map((tab) => ({ ...x, tab }))))('$tab em $tela ($w×$h): todo controle à vista', async ({ w, h, dpr, tab }) => {
    // Arrange
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    hudBoxFor(w, h, dpr);
    const state = richState();

    // Act
    openWindow.value = tab;
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.tela-heroi .janela-corpo > *'));
    await pronto();
    const tela = document.querySelector<HTMLElement>('.tela-heroi')!;
    const pequenos = pequenosEm(tela);
    const vazam = vazadosEm(tela, CONHECIDOS);

    // Assert
    expect(tela.querySelectorAll(CONTROLES).length).toBeGreaterThan(5);
    expect(pequenos).toEqual([]);
    expect(vazam).toEqual([]);
  });
});

describe('defeitos antigos achados pela passada do tablet (relatados; o teste avisa quando forem corrigidos)', () => {
  it.fails('Atributos em 1024×768: armadura, esquiva, bloqueio e regeneração cabem na linha (hoje 68 px, coluna do texto 0)', async () => {
    // Arrange
    await page.viewport(1024, 768);
    await waitFor(() => (innerWidth === 1024 && innerHeight === 768 ? true : null));
    hudBoxFor(1024, 768, 2);
    const state = richState();

    // Act
    openWindow.value = 'character';
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.ficha .linha'));
    await pronto();

    // Assert
    expect(vazadosEm(document.querySelector('.ficha')!)).toEqual([]);
  });
});

/**
 * Controles à vista com menos de 44 px de alvo num dos sentidos (com a classe, o nome e o tamanho). O alvo é a área que
 * recebe o toque, medida com elementFromPoint pelo centro: a caixa, ou mais, se um ::after estende o alvo (o "Equipar
 * melhorias" cresce para baixo sem mudar o desenho). Fora da tela ou coberto no centro, a caixa.
 */
function pequenosEm(raiz: Element): string[] {
  return [...raiz.querySelectorAll<HTMLElement>(CONTROLES)].flatMap((el) => {
    if (!visivel(el)) return [];
    const { w, h } = alvo(el);
    if (w >= 43.5 && h >= 43.5) return [];
    const nome = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 20) ?? '';
    return [`${el.tagName.toLowerCase()}.${String(el.className).trim().replace(/\s+/g, '.')} "${nome}" ${w.toFixed(0)}×${h.toFixed(0)}`];
  });
}

/**
 * Controles à vista cujo texto passa da borda do próprio botão. Um min-width de 44 px troca o mínimo automático do item
 * flex (o tamanho do texto) e o botão encolhia abaixo do nome: o "Entendi" do aviso passava 9 px da borda em 1024×768.
 */
function vazadosEm(raiz: Element, ignorar = ''): string[] {
  return [...raiz.querySelectorAll<HTMLElement>(CONTROLES)].flatMap((el) => {
    if (!visivel(el) || (ignorar && el.matches(ignorar))) return [];
    const r = el.getBoundingClientRect();
    const texto = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const fora: string[] = [];
    for (let n = texto.nextNode(); n; n = texto.nextNode()) {
      if (!n.textContent?.trim() || !n.parentElement || !visivel(n.parentElement)) continue;
      // o selo de contagem fica de propósito no canto, por fora (position: absolute)
      if (getComputedStyle(n.parentElement).position === 'absolute') continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const t = range.getBoundingClientRect();
      if (t.left < r.left - 1 || t.right > r.right + 1) fora.push(`"${n.textContent.trim().slice(0, 16)}" ${(r.left - t.left).toFixed(0)}/${(t.right - r.right).toFixed(0)}`);
    }
    return fora.length ? [`${el.tagName.toLowerCase()}.${String(el.className).trim().replace(/\s+/g, '.')} ${fora.join(', ')}`] : [];
  });
}

function alvo(el: HTMLElement): { w: number; h: number } {
  const r = el.getBoundingClientRect();
  const caixa = { w: r.width, h: r.height };
  if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return caixa;
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const acerta = (x: number, y: number) => { const e = document.elementFromPoint(x, y); return !!e && el.contains(e); };
  // coberto no centro (rola por baixo do trilho da Tela do Herói, ou o cartão de morte por cima da rota): fica a caixa
  if (!acerta(cx, cy)) return caixa;
  const passos = (dx: number, dy: number) => { let n = 0; while (n < 400 && acerta(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
  return { w: Math.max(caixa.w, passos(-1, 0) + passos(1, 0) + 1), h: Math.max(caixa.h, passos(0, -1) + passos(0, 1) + 1) };
}

function visivel(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
  for (let e: Element | null = el; e; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
  }
  return true;
}

/** Fontes e imagens carregadas e as entradas animadas no fim, antes de medir. */
async function pronto(): Promise<void> {
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  await Promise.all([...document.images].map((i) => i.decode().catch(() => null)));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish();
}

/** Classe e variáveis como o useHudBox do App, com a densidade da tela do caso (o Chromium do toque tem densidade 1). */
function hudBoxFor(w: number, h: number, dpr: number): void {
  const { portrait, box, k, wide, low } = hudLayout(w, h, dpr);
  const st = document.documentElement.style;
  document.documentElement.classList.toggle('retrato', portrait);
  document.documentElement.classList.toggle('hud-estreito', !wide);
  document.documentElement.classList.toggle('hud-baixo', low);
  st.setProperty('--box-w', `${box.width}px`);
  st.setProperty('--box-h', `${box.height}px`);
  st.setProperty('--k', String(k));
}

function hudGame(cena: 'guia' | 'morte'): { c: GameClient; state: StateSnapshot } {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  if (cena === 'morte') {
    // presa no Pátio com os dois caminhos do objetivo (Reforja e compra) e dois peitos melhores na bolsa
    g.apply({ type: 'skipOnboarding' });
    g.char!.progress.cleared.push('z1');
    g.char!.awaitChecks = 'z1';
    g.char!.equipment.helm = generateItem({ id: 'elmo', seed: 11, ilvl: 1, rarity: 1, slot: 'helm', src: 'teste', tick: 0, era: 1 });
    g.eco.grant('reforge', 2, 'teste');
    g.eco.grant('gold', 100_000, 'teste');
    g.char!.inventory.push(...[20, 30].map((ilvl) => makeItem({ baseId: 'cuirass', rarity: 1, ilvl })));
  }
  for (let i = 0; i < 20; i++) g.tick();
  const c = client();
  c.hud.value = buildFrame(g);
  const state = buildState(g, []);
  return { c, state: cena === 'guia' ? { ...state, guide: { id: 'equip', target: 'inventory', first: true } } : { ...state, death: MORTE } };
}

const MORTE: NonNullable<StateSnapshot['death']> = { killer: 'skeleton', tier: 'normal', dmgType: 'phys', amount: 42, content: 'z1', failed: [], potions: 0, potionsMax: 3, tips: [] };

/** Grupos do HUD que se cobrem (o menu cresce no toque: não pode encostar na barra, no globo de Vida, na coluna da direita nem no guia). */
function sobrepostos(): string[] {
  const grupos = ['.dock', '.bloco', '.globo', '.direita', '.cronica', '.heroi', '.guia-balao', '.death-card', '.zona']
    .map((sel) => ({ sel, el: document.querySelector(sel) })).filter((x) => x.el && visivel(x.el))
    .map(({ sel, el }) => ({ sel, r: el!.getBoundingClientRect() }));
  const out: string[] = [];
  for (const g of grupos) {
    if (g.r.left < -1 || g.r.top < -1 || g.r.right > innerWidth + 1 || g.r.bottom > innerHeight + 1) out.push(`${g.sel} fora da tela`);
  }
  // o menu (dock) contra os outros; o cartão de morte fica de propósito no lugar da Crônica
  const dock = grupos.find((g) => g.sel === '.dock');
  for (const g of grupos) {
    if (!dock || g === dock) continue;
    const x = Math.min(dock.r.right, g.r.right) - Math.max(dock.r.left, g.r.left);
    const y = Math.min(dock.r.bottom, g.r.bottom) - Math.max(dock.r.top, g.r.top);
    if (x > 1 && y > 1) out.push(`.dock cobre ${g.sel} (${x.toFixed(0)}×${y.toFixed(0)})`);
  }
  return out;
}

/** Heroína com a bolsa cheia de peças de cada raridade, pontos para gastar, o filtro personalizado com duas regras e drops recentes. */
function richState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.char!.level = 12;
  g.char!.attrPoints = 3;
  g.char!.talentPoints = 2;
  for (let i = 0; i < DATA.config.inventorySize - 4; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.apply({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'keep' }, { minRarity: 2, action: 'keep' }], fallback: 'sell' } });
  // os drops recentes na prévia do Filtro (as peças de lá tinham 38 × 38)
  g.recentDrops.push(...([0, 1, 2, 0, 1, 2] as const).map((rarity) => ({ item: makeItem({ rarity }), better: false, tick: 0 })));
  return buildState(g, []);
}

function PanelOf({ id, state }: { id: TabId; state: StateSnapshot }) {
  switch (id) {
    case 'inventory': return <EquipmentPanel state={state} />;
    case 'character': return <AttributesPanel state={state} />;
    case 'skills': return <SkillsScreen state={state} />;
    case 'talents': return <TalentsScreen state={state} />;
    case 'maps': return <MapsPanel state={state} />;
    case 'filter': return <FilterPanel state={state} />;
    case 'settings': return <SettingsPanel state={state} />;
    default: return null;
  }
}

async function waitFor<T>(get: () => T | null | undefined | false, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => requestAnimationFrame(r));
  }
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
