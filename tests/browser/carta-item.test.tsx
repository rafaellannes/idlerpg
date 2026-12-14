import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { Game, newGameState } from '../../src/sim/game';
import { generateUnique } from '../../src/sim/items';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { hudLayout, isPortrait } from '../../src/ui/layout';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { BenchPanel, BenchPocket, resetBenchTool } from '../../src/ui/panels/bench';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { MerchantPanel, MerchantPocket, resetMerchant } from '../../src/ui/panels/merchant';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

/**
 * Vitrine da carta do item (F8): a moldura de ferro e bronze de cada raridade (■ Comum, ◆ Encantado, ★ Primoroso,
 * ⬟ Abrasado) em todas as telas onde a carta aparece (baú, Bancada, Mercador), em 1440×900 e 360×780, com o CSS de
 * verdade no Chromium. Em cada carta: a peça certa da raridade em escala inteira, a carta dentro da tela sem nada
 * vazando para o lado, e o contraste de cada texto medido contra o que está atrás dele. A peça da bolsa abre a
 * comparação lado a lado (F10): nela, a cor da raridade no cabeçalho da peça, o painel dentro da tela e o contraste.
 * Capturas (fora do git): art/raw/carta-item/<caso>-<largura>.png.
 */
const OUT = '../../art/raw/carta-item';
const TELAS = [{ tela: '1440', w: 1440, h: 900 }, { tela: '360', w: 360, h: 780 }];
const RAR = ['comum', 'encantado', 'primoroso', 'abrasado'] as const;

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  resetBenchTool();
  resetMerchant();
  document.documentElement.classList.remove('retrato', 'hud-estreito');
  for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
});

describe('carta do item: moldura por raridade em todas as telas', () => {
  it.each(TELAS)('bolsa: Primoroso melhor que o equipado, na comparação lado a lado ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    mountPanel('inventory', bagState('carta-primoroso'));

    // Act
    const panel = await openCompare('[data-item="carta-primoroso"]', w);
    await shoot(panel, `bolsa-primoroso-${tela}`);

    // Assert
    expect(panel.classList.contains('cmp-better')).toBe(true);
    expect(await panelProblems(panel, 2)).toEqual([]);
  });

  it.each(TELAS)('bolsa: Comum, na comparação ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    mountPanel('inventory', bagState('carta-comum'));

    // Act
    const panel = await openCompare('[data-item="carta-comum"]', w);
    await shoot(panel, `bolsa-comum-${tela}`);

    // Assert
    expect(await panelProblems(panel, 0)).toEqual([]);
  });

  it.each(TELAS)('bolsa: Abrasado desperto, na comparação ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    mountPanel('inventory', bagState('abrasado-1'));

    // Act
    const panel = await openCompare('[data-item="abrasado-1"]', w);
    await shoot(panel, `bolsa-abrasado-${tela}`);

    // Assert
    expect(panel.querySelector('.item-unique')).not.toBeNull();
    expect(await panelProblems(panel, 3)).toEqual([]);
  });

  it.each(TELAS)('baú: Encantado ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    mountPanel('inventory', bagState());
    await userEvent.click((await waitFor(() => document.querySelectorAll<HTMLElement>('.vista')[1]))!);

    // Act
    const card = await openCard('[data-item="carta-encantado"]', w);
    await shoot(card, `bau-encantado-${tela}`);

    // Assert
    expect(await cardProblems(card, 1)).toEqual([]);
  });

  it.each(TELAS)('Bancada: a carta da peça na bigorna e, com o mouse, a carta da peça da bolsa ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    mountPanel('bench', forgeState());
    const anvil = (await waitFor(() => document.querySelector<HTMLElement>('.bc-carta')))!;
    await fonts();

    // Act: no computador, o mouse numa peça Encantada da bolsa da Bancada (em pé não há passar o mouse)
    const hover = w > 900 ? await hoverCard('.g-bolsa .item.r1') : null;
    if (!hover) anvil.scrollIntoView({ block: 'center' });
    await shoot(anvil, `bancada-${tela}`);
    if (hover) await page.screenshot({ element: hover, path: `${OUT}/carta-bancada-bolsa-${tela}.png` });

    // Assert
    expect(await cardProblems(anvil, 2)).toEqual([]);
    if (hover) expect(await cardProblems(hover, 1)).toEqual([]);
  });

  it.each(TELAS)('Mercador: a carta da peça à venda, com a comparação ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    mountPanel('merchant', merchantState());
    const tile = (await waitFor(() => document.querySelector<HTMLElement>('.mc-peca:not(.vendida)')))!;
    await fonts();

    // Act
    if (w > 900) await userEvent.hover(tile);
    else await userEvent.click(tile);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('#carta-item')))!;
    await settle();
    await shoot(card, `mercador-${tela}`);

    // Assert
    const r = Number(/\br(\d)\b/.exec(card.className)?.[1]);
    expect(await cardProblems(card, r)).toEqual([]);
  });
});

// ───────────────────────── montagem ─────────────────────────

/** A tela inteira e só a carta (a vitrine de antes e depois). */
async function shoot(card: HTMLElement, name: string): Promise<void> {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.screenshot({ element: card, path: `${OUT}/carta-${name}.png` });
}

async function arrange(w: number, h: number): Promise<void> {
  await page.viewport(w, h);
  setLang('pt-BR');
  // o arranjo do HUD como o App monta (o celular em pé com a densidade 2 dele, como no layout.test)
  const { portrait, box, k, wide } = hudLayout(w, h, isPortrait(w, h) ? 2 : 1);
  const st = document.documentElement.style;
  document.documentElement.classList.toggle('retrato', portrait);
  document.documentElement.classList.toggle('hud-estreito', !wide);
  st.setProperty('--box-w', `${box.width}px`);
  st.setProperty('--box-h', `${box.height}px`);
  st.setProperty('--k', String(k));
}

function mountPanel(id: TabId, state: StateSnapshot): void {
  openWindow.value = id;
  const pocket = (tab: TabId) => (tab === 'bench' ? <BenchPocket state={state} /> : tab === 'merchant' ? <MerchantPocket state={state} /> : null);
  render(
    <RuntimeProvider value={{ client: client(), sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={pocket}>
        {(tab) => (tab === 'inventory' ? <EquipmentPanel state={state} /> : tab === 'bench' ? <BenchPanel state={state} /> : tab === 'merchant' ? <MerchantPanel state={state} /> : null)}
      </HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

/** Abre a carta da peça: no computador o mouse em cima; em pé o toque (a carta presa vira folha embaixo). */
async function openCard(sel: string, w: number): Promise<HTMLElement> {
  const tile = (await waitFor(() => document.querySelector<HTMLElement>(sel)))!;
  await fonts();
  tile.scrollIntoView({ block: 'center' });
  if (w > 900) await userEvent.hover(tile);
  else await userEvent.click(tile);
  const card = (await waitFor(() => document.querySelector<HTMLElement>('#carta-item')))!;
  await settle();
  return card;
}

/** Abre a comparação da peça da bolsa: no computador a prévia com o mouse em cima; em pé o toque abre a folha. */
async function openCompare(sel: string, w: number): Promise<HTMLElement> {
  const tile = (await waitFor(() => document.querySelector<HTMLElement>(sel)))!;
  await fonts();
  tile.scrollIntoView({ block: 'center' });
  if (w > 900) await userEvent.hover(tile);
  else await userEvent.click(tile);
  const panel = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel')))!;
  await settle();
  return panel;
}

async function hoverCard(sel: string): Promise<HTMLElement> {
  const tile = (await waitFor(() => document.querySelector<HTMLElement>(sel)))!;
  await userEvent.hover(tile);
  const card = (await waitFor(() => document.querySelector<HTMLElement>('#carta-item')))!;
  await settle();
  return card;
}

/** Espada Encantada equipada; na bolsa uma Primorosa melhor, uma Comum e um Abrasado desperto; no baú uma Encantada.
 *  `compare`: a peça cuja comparação o worker já fez (o cliente do teste não responde ao `compareItem`). */
function bagState(compare?: string): StateSnapshot {
  const g = hero();
  g.char!.equipment.weapon = makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 8 });
  const better = { ...makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 30, seed: 7 }), id: 'carta-primoroso' };
  const plain = { ...makeItem({ rarity: 0, baseId: 'iron_helm', ilvl: 12, seed: 3 }), id: 'carta-comum' };
  const u = generateUnique({ id: 'abrasado-1', uniqueId: 'penitent_cilice', seed: 5, level: 30, src: 'test', tick: 0, era: 1 });
  u.unique!.kills = DATA.uniques.awakenKills[1] + 300;
  g.char!.inventory.push(better, plain, u);
  for (let i = 0; i < 6; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2, seed: 20 + i }));
  if (!g.s.chest.length) g.s.chest.push([]);
  g.s.chest[0]!.push({ ...makeItem({ rarity: 1, baseId: 'chainmail', ilvl: 20, seed: 11 }), id: 'carta-encantado' });
  if (compare) g.apply({ type: 'compareItem', itemId: compare });
  return buildState(g, []);
}

/** A Bancada: espada Primorosa na bigorna, com calor e materiais, e peças das três raridades na bolsa. */
function forgeState(): StateSnapshot {
  const g = hero();
  const sword = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  sword.heat = 5;
  g.char!.equipment.weapon = sword;
  for (let i = 0; i < 12; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('reforge', 2, 'teste');
  g.eco.grant('ash', 400, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: sword.id });
  return buildState(g, []);
}

/** O Mercador com o Errante no mapa e o estoque do Salão (o mesmo do layout.test). */
function merchantState(): StateSnapshot {
  const g = hero();
  for (let i = 0; i < 6; i++) g.char!.inventory.push(makeItem({ rarity: (i % 2) as 0 | 1 }));
  g.eco.grant('gold', 20000, 'teste');
  g.tick();
  const m = new MerchantEvent(11, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
  m.onMapStart(g.run!);
  m.met = true;
  g.run!.events.push(m);
  g.char!.progress.cleared.push('z1');
  g.apply({ type: 'shopView', area: 'z2' });
  return buildState(g, []);
}

function hero(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  return g;
}

// ───────────────────────── medidas ─────────────────────────

/**
 * O que está errado numa carta: a peça da moldura não é a da raridade, a moldura fora da escala inteira (a borda na
 * tela dividida pela fatia da arte), a carta fora da tela ou com texto vazando para o lado, e o texto abaixo do contraste.
 */
async function cardProblems(card: HTMLElement, rarity: number): Promise<string[]> {
  const cs = getComputedStyle(card);
  const out: string[] = [];
  const want = `carta-${RAR[rarity]}.png`;
  if (!cs.borderImageSource.includes(want)) out.push(`moldura: esperada ${want}, está ${cs.borderImageSource.match(/[\w-]+\.png/)?.[0] ?? cs.borderImageSource}`);
  else {
    const slice = parseFloat(cs.borderImageSlice);
    const scale = card.getBoundingClientRect().width / card.offsetWidth;
    for (const [side, bw] of [['cima', cs.borderTopWidth], ['direita', cs.borderRightWidth], ['baixo', cs.borderBottomWidth], ['esquerda', cs.borderLeftWidth]] as const) {
      const iw = cs.borderImageWidth.split(' ')[0]!;
      const drawn = (iw.endsWith('px') ? parseFloat(iw) : parseFloat(iw) * parseFloat(bw)) * scale;
      const k = drawn / slice;
      if (!(k >= 1) || Math.abs(k - Math.round(k)) > 0.01) out.push(`moldura ${side}: ${drawn.toFixed(2)} px na tela para a fatia de ${slice} px (${k.toFixed(2)}×)`);
    }
  }
  const r = card.getBoundingClientRect();
  if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
    out.push(`fora da tela: ${Math.round(r.left)},${Math.round(r.top)} a ${Math.round(r.right)},${Math.round(r.bottom)} de ${innerWidth}×${innerHeight}`);
  }
  if (card.scrollWidth > card.clientWidth + 1) out.push(`texto vaza para o lado: ${card.scrollWidth} de ${card.clientWidth} px`);
  for (const m of await textContrasts(card)) if (m.ratio < m.min) out.push(`${m.what}: ${m.color} sobre ${m.behind} = ${m.ratio.toFixed(2)} (mín. ${m.min})`);
  return out;
}

/** O que está errado na comparação: o cabeçalho da peça da bolsa sem a cor da raridade, o painel fora da tela ou com
 *  texto vazando para o lado, e o texto abaixo do contraste (o mesmo pixel atrás da letra que a carta mede). */
async function panelProblems(panel: HTMLElement, rarity: number): Promise<string[]> {
  const out: string[] = [];
  const head = panel.querySelectorAll<HTMLElement>('.cmp-pecas thead th.cmp-th')[1];
  if (!head?.classList.contains(`r${rarity}`)) out.push(`cabeçalho da peça: esperado r${rarity}, está ${head?.className ?? 'nenhum'}`);
  const r = panel.getBoundingClientRect();
  if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
    out.push(`fora da tela: ${Math.round(r.left)},${Math.round(r.top)} a ${Math.round(r.right)},${Math.round(r.bottom)} de ${innerWidth}×${innerHeight}`);
  }
  const corpo = panel.querySelector<HTMLElement>('.cmp-corpo')!;
  if (corpo.scrollWidth > corpo.clientWidth + 1) out.push(`texto vaza para o lado: ${corpo.scrollWidth} de ${corpo.clientWidth} px`);
  for (const m of await textContrasts(panel)) if (m.ratio < m.min) out.push(`${m.what}: ${m.color} sobre ${m.behind} = ${m.ratio.toFixed(2)} (mín. ${m.min})`);
  return out;
}

type RGB = [number, number, number];
type Contrast = { what: string; color: string; behind: string; ratio: number; min: number };

/**
 * Cada texto à vista da carta contra o pior pixel atrás dele, com a opacidade aplicada à letra. 4,5:1; 3:1 se grande (24 px,
 * ou 18,66 em negrito) ou num botão desligado.
 */
async function textContrasts(root: HTMLElement): Promise<Contrast[]> {
  const out: Contrast[] = [];
  for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
    const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    // texto transparente é o caractere que a arte substitui (o × do fechar dá lugar ao X de osso desenhado)
    if (!own || box.width <= 1 || box.height <= 1 || cs.visibility === 'hidden' || rgba(cs.color)[3] < 0.1) continue;
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (Number(cs.fontWeight) >= 700 && size >= 18.66);
    const off = el.closest('button')?.disabled ?? false;
    // a opacidade do texto e dos pais (o número apagado de uma ação desligada): a letra fica misturada com o fundo
    let op = 1;
    for (let p: HTMLElement | null = el; p && p !== root.parentElement; p = p.parentElement) op *= parseFloat(getComputedStyle(p).opacity);
    const fg = rgb(cs.color);
    let worst: RGB = [0, 0, 0];
    let ratio = Infinity;
    for (const b of await pixelsBehind(el)) {
      const seen = [0, 1, 2].map((i) => Math.round(b[i]! * (1 - op) + fg[i]! * op)) as RGB;
      const c = contrast(seen, b);
      if (c < ratio) [ratio, worst] = [c, b];
    }
    out.push({ what: label(el), color: hex(fg), behind: hex(worst), ratio, min: large || off ? 3 : 4.5 });
  }
  return out;
}

/**
 * Os pixels atrás do texto, subindo a árvore: a cor de fundo opaca, as cores de um degradê (cada parada é candidata), o
 * miolo da peça do botão (border-image do ::before) ou da própria peça. Fundo translúcido no caminho é composto por cima.
 */
async function pixelsBehind(el: HTMLElement): Promise<RGB[]> {
  const veils: [RGB, number][] = [];
  const over = (base: RGB[]): RGB[] => base.map((px) => veils.reduceRight<RGB>((c, [v, a]) => [0, 1, 2].map((i) => Math.round(c[i]! * (1 - a) + v[i]! * a)) as RGB, px));
  for (let p: HTMLElement | null = el; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.backgroundImage.includes('gradient')) {
      const stops = colorsIn(cs.backgroundImage);
      if (stops.every((s) => s[3] >= 0.99)) return over(stops.map((s) => [s[0], s[1], s[2]]));
      throw new Error(`${label(p)}: degradê translúcido que o teste não sabe medir (${cs.backgroundImage})`);
    }
    const bg = rgba(cs.backgroundColor);
    if (bg[3] >= 0.99) return over([[bg[0], bg[1], bg[2]]]);
    if (bg[3] > 0) veils.push([[bg[0], bg[1], bg[2]], bg[3]]);
    if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url(')) throw new Error(`${label(p)}: fundo que o teste não sabe medir (${cs.backgroundImage})`);
    const before = getComputedStyle(p, '::before');
    if (before.content !== 'none' && before.borderImageSource.startsWith('url(')) return over(await slicePixels(before.borderImageSource, before.borderImageSlice));
    if (cs.borderImageSource.startsWith('url(') && cs.borderImageSlice.includes('fill')) return over(await slicePixels(cs.borderImageSource, cs.borderImageSlice));
  }
  throw new Error(`${label(el)}: nada atrás do texto`);
}

/** As cores de um valor de CSS: rgb()/rgba() e color(srgb …) (o que o Chrome devolve para color-mix). */
function colorsIn(css: string): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const m of css.matchAll(/rgba?\(([^)]*)\)|color\(srgb ([^)]*)\)/g)) {
    if (m[1] !== undefined) {
      const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      out.push([v[0]!, v[1]!, v[2]!, v[3] ?? 1]);
    } else {
      const v = m[2]!.split(/[\s/]+/).filter(Boolean).map(Number);
      out.push([Math.round(v[0]! * 255), Math.round(v[1]! * 255), Math.round(v[2]! * 255), v[3] ?? 1]);
    }
  }
  return out;
}

const slices = new Map<string, RGB[]>();
/** As cores do miolo de uma peça nine-slice (o que fica atrás do texto, esticado). */
async function slicePixels(cssUrl: string, slice: string): Promise<RGB[]> {
  const url = /url\("?(.*?)"?\)/.exec(cssUrl)?.[1];
  const s = parseFloat(slice);
  if (!url || !(s > 0)) throw new Error(`peça sem imagem ou corte: ${cssUrl} ${slice}`);
  const key = `${url}#${s}`;
  const cached = slices.get(key);
  if (cached) return cached;
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(s, s, c.width - 2 * s, c.height - 2 * s).data;
  const seen = new Map<number, RGB>();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]! >= 250) seen.set((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!, [d[i]!, d[i + 1]!, d[i + 2]!]);
  const colors = [...seen.values()];
  if (!colors.length) throw new Error(`miolo transparente: ${url}`);
  slices.set(key, colors);
  return colors;
}

function label(el: HTMLElement): string {
  const cls = typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '';
  return `${el.tagName.toLowerCase()}${cls} "${(el.textContent ?? '').trim().slice(0, 32)}"`;
}

function rgba(css: string): [number, number, number, number] {
  return colorsIn(css)[0] ?? [0, 0, 0, 0];
}

function rgb(css: string): RGB {
  const c = colorsIn(css)[0];
  if (!c) throw new Error(`cor sem rgb: ${css}`);
  return [c[0], c[1], c[2]];
}

function lum([r, g, b]: RGB): number {
  const f = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: RGB, b: RGB): number {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function hex(c: RGB): string {
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// ───────────────────────── espera ─────────────────────────

async function fonts(): Promise<void> {
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
}

async function settle(): Promise<void> {
  await fonts();
  await waitFor(() => [...document.querySelectorAll('img')].every((img) => img.complete) || null);
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
}

async function waitFor<T>(get: () => T | null | undefined, ms = 5000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await new Promise((r) => setTimeout(r, 30));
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
