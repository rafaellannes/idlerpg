import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { Opening } from '../../src/ui/opening';
import { MARK, logoRect, openingLayout } from '../../src/ui/openingLayout';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { titleOpen } from '../../src/ui/title';

/**
 * Abertura e escolha do herói no Chromium, com o CSS de verdade, em 1440×900 e 360×780 (o esqueleto aprovado): primeira
 * vez, com heróis, criar, excluir e Jogar. Em cada uma: a cena pintada, nada fora da tela, todo controle visível recebe o
 * clique, alvos de 44 px, e o que cada botão manda ao worker. Capturas (vitrine, fora do git):
 * art/raw/fx-vitrine/abertura-<estado>-<largura>.png.
 */

const OUT = '../../art/raw/fx-vitrine';
const TELAS = [{ w: 1440, h: 900 }, { w: 360, h: 780 }] as const;

afterEach(() => {
  render(null, host());
  titleOpen.value = false;
});

describe.each(TELAS)('abertura em $w×$h', ({ w, h }) => {
  it('primeira vez: "Desperte um herói", a placa é o campo do nome, e o letreiro tem respiro até a cabeça', async () => {
    // Arrange
    await page.viewport(w, h);
    const sent = await mount(stateWith([]));

    // Act
    const input = document.querySelector<HTMLInputElement>('.ab-placa input')!;
    await page.screenshot({ path: `${OUT}/abertura-primeira-${w}.png` });
    const before = problems(controls());
    const room = headRoom();
    await userEvent.click(input);
    await userEvent.keyboard('Isolda{Enter}');

    // Assert
    expect(document.querySelector('.ab-cab h2')?.textContent).toBe('Desperte um herói');
    expect(before).toEqual([]);
    expect(room).toBeGreaterThanOrEqual(16);
    expect(sent).toEqual([{ type: 'createChar', name: 'Isolda', skipCampaign: false }]);
  });

  it('com heróis: a lista com zona e Círculo, Jogar e Excluir à vista, a placa com o nome do escolhido, nada sobreposto', async () => {
    // Arrange
    await page.viewport(w, h);
    await mount(threeHeroes());

    // Act
    await page.screenshot({ path: `${OUT}/abertura-lista-${w}.png` });
    const plate = rect('.ab-placa');
    const column = rect('.ab-coluna');
    const logo = rect('.ab-titulo img');

    // Assert
    expect([...document.querySelectorAll('.ab-onde')].map((e) => e.textContent)).toEqual(['Salão da Geada · Círculo II', 'Pátio em Cinzas · Círculo I', 'Forja Profana · Campanha']);
    expect(document.querySelector('.ab-placa b')?.textContent).toBe('Maren');
    expect(problems(controls())).toEqual([]);
    expect(overlap(plate, column)).toBe(false);
    expect(overlap(logo, column)).toBe(false);
    expect(overlap(logo, plate)).toBe(false);
    expect(rect('.ab-jogar').bottom).toBeLessThanOrEqual(innerHeight);
    expect(headRoom()).toBeGreaterThanOrEqual(16);
  });

  it('criar: "Novo herói" abre a criação com as classes trancadas e a chave de pular a campanha; Voltar volta', async () => {
    // Arrange
    await page.viewport(w, h);
    await mount({ ...threeHeroes(), canSkipCampaign: true });

    // Act
    await userEvent.click(document.querySelector<HTMLElement>('.ab-novo')!);
    await settle();
    await page.screenshot({ path: `${OUT}/abertura-criar-${w}.png` });
    const inCreate = problems(controls());
    const locked = [...document.querySelectorAll<HTMLButtonElement>('.ab-classe')].map((b) => b.disabled);
    const toggle = document.querySelector('.ab-corpo .chave[role=switch]');
    await userEvent.click(byText('button', 'Voltar'));

    // Assert
    expect(inCreate).toEqual([]);
    expect(locked).toEqual([false, true, true, true]);
    expect(toggle).toBeTruthy();
    expect(document.querySelector('.ab-cab h2')?.textContent).toBe('Heróis da Era');
  });

  it('excluir: pergunta na moldura das janelas com "Manter" em foco, e exclui o escolhido', async () => {
    // Arrange
    await page.viewport(w, h);
    const st = threeHeroes();
    const sent = await mount(st);
    await userEvent.click(document.querySelectorAll<HTMLElement>('.ab-heroi')[0]!);

    // Act
    await userEvent.click(document.querySelector<HTMLElement>('.ab-excluir')!);
    await settle();
    await page.screenshot({ path: `${OUT}/abertura-excluir-${w}.png` });
    const focused = document.activeElement?.textContent;
    const inside = problems([...document.querySelectorAll<HTMLElement>('.modal .btn')]);
    await userEvent.click(byText('button', 'Excluir para sempre'));

    // Assert
    expect(focused).toBe('Manter');
    expect(inside).toEqual([]);
    expect(sent).toEqual([{ type: 'deleteChar', id: st.characters[0]!.id }]);
  });

  it('Jogar: troca o herói ativo pelo comando e acende a marca da Era atrás da heroína, com a frase da zona', async () => {
    // Arrange
    await page.viewport(w, h);
    const st = threeHeroes();
    const sent = await mount(st);
    await userEvent.click(document.querySelectorAll<HTMLElement>('.ab-heroi')[0]!);
    const before = markLight();

    // Act
    await userEvent.click(document.querySelector<HTMLElement>('.ab-jogar')!);
    const status = await waitFor(() => document.querySelector('[role=status]'));
    const after = markLight();
    await page.screenshot({ path: `${OUT}/abertura-jogar-${w}.png` });

    // Assert
    expect(sent).toEqual([{ type: 'selectChar', id: st.characters[0]!.id }]);
    expect(status.textContent).toBe('Isolda volta ao Salão da Geada, no Círculo II.');
    expect(document.querySelector('.ab-placa b')?.textContent).toBe('Isolda');
    expect(after).toBeGreaterThan(before * 1.15);
  });
});

/**
 * Pedido da coordenação (achado em abertura-primeira-360): em pé, a carta do Guerreiro inteira à vista, sem rolar. A
 * descrição não some no meio da linha e as 4 skills aparecem, também com "Pular a campanha" e Voltar na coluna.
 */
const CRIACAO_EM_PE = [{ w: 360, h: 760 }, { w: 390, h: 844 }] as const;

describe.each(CRIACAO_EM_PE)('criação em pé em $w×$h', ({ w, h }) => {
  it('primeira vez: nenhum texto da carta cortado, as 4 skills à vista e nada a rolar', async () => {
    // Arrange
    await page.viewport(w, h);
    await mount(stateWith([]));

    // Act
    await page.screenshot({ path: `${OUT}/abertura-criar-pe-${w}x${h}.png` });

    // Assert
    expect(cut('.ab-carta')).toEqual([]);
    expect(visibleSkills()).toBe(4);
    expect(scrolls('.ab-corpo')).toBe(false);
    expect(problems(controls())).toEqual([]);
  });

  it('"Novo herói" com a campanha concluída: a carta inteira também com a chave de pular e o Voltar', async () => {
    // Arrange
    await page.viewport(w, h);
    await mount({ ...threeHeroes(), canSkipCampaign: true });

    // Act
    await userEvent.click(document.querySelector<HTMLElement>('.ab-novo')!);
    await settle();
    await page.screenshot({ path: `${OUT}/abertura-criar-pe-${w}x${h}-pular.png` });

    // Assert
    expect(cut('.ab-carta')).toEqual([]);
    expect(cut('.ab-corpo .chave')).toEqual([]);
    expect(visibleSkills()).toBe(4);
    expect(scrolls('.ab-corpo')).toBe(false);
    expect(problems(controls())).toEqual([]);
  });
});

describe('criação em pé numa tela muito baixa (360×640)', () => {
  it('a criação rola com "Mais abaixo" à vista, que some no fim; "Criar herói" fica fixo embaixo', async () => {
    // Arrange
    await page.viewport(360, 640);
    await mount({ ...threeHeroes(), canSkipCampaign: true });
    await userEvent.click(document.querySelector<HTMLElement>('.ab-novo')!);
    await settle();
    const corpo = document.querySelector<HTMLElement>('.ab-corpo')!;
    const signBefore = document.querySelector('.ab-mais-sinal')?.getClientRects().length ?? 0;
    const create = rect('.ab-rodape .ab-jogar');
    await page.screenshot({ path: `${OUT}/abertura-criar-pe-360x640.png` });

    // Act
    corpo.scrollTop = corpo.scrollHeight;
    await settle();

    // Assert
    expect({ rola: scrolls('.ab-corpo'), signBefore, signAfter: document.querySelector('.ab-mais-sinal') }).toEqual({ rola: true, signBefore: 1, signAfter: null });
    expect(create.bottom).toBeLessThanOrEqual(innerHeight);
    expect(rect('.ab-rodape .ab-jogar').top).toBe(create.top);
  });
});

/**
 * Acessibilidade (o axe da F10 achou `region` e `color-contrast` na abertura, 2026-12-11), medida aqui sem o axe: todo
 * conteúdo dentro de um ponto de referência (um só main, nenhum complementar dentro de outro, nomes sem repetir), e o
 * contraste de cada texto à vista contra o que está de fato atrás dele: a cor de fundo, o miolo da peça (border-image) ou
 * os pixels da cena no canvas. 4,5:1 para texto, 3:1 para texto grande (24 px, ou 18,66 px em negrito) e, regra do jogo,
 * para o nome de um botão desligado (o WCAG o dispensa).
 */
const ESTADOS = ['primeira', 'lista', 'criar', 'excluir'] as const;

describe.each(TELAS)('abertura acessível em $w×$h', ({ w, h }) => {
  it.each(ESTADOS)('%s: todo conteúdo num ponto de referência, um só main, nenhum complementar dentro de outro', async (estado) => {
    // Arrange
    await page.viewport(w, h);

    // Act
    await openState(estado);

    // Assert
    expect(outsideLandmarks()).toEqual([]);
    expect(document.querySelectorAll('main, [role="main"]').length).toBe(1);
    expect(nestedLandmarks()).toEqual([]);
    expect(repeatedNames()).toEqual([]);
  });

  it.each(ESTADOS)('%s: cada texto à vista com o contraste mínimo contra o que está atrás dele', async (estado) => {
    // Arrange
    await page.viewport(w, h);

    // Act
    await openState(estado);
    const measured = await textContrasts();

    // Assert
    expect(measured.length).toBeGreaterThan(3);
    expect(measured.filter((m) => m.ratio < m.min).map(show)).toEqual([]);
  });
});

type HeroSpec = [name: string, level: number, zone: string, circle: number];

function stateWith(heroes: HeroSpec[]): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  for (const [name, level, zone, circle] of heroes) {
    g.apply({ type: 'createChar', name, skipCampaign: false });
    g.char!.level = level;
    g.char!.mapChoice = { zone, circle };
  }
  return buildState(g, []);
}

function threeHeroes(): StateSnapshot {
  return stateWith([['Isolda', 23, 'z2', 2], ['Brígida', 8, 'z1', 1], ['Maren', 41, 'z4', 0]]);
}

async function mount(state: StateSnapshot): Promise<Command[]> {
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(state), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  render(<RuntimeProvider value={{ client, sfx: null }}><Opening state={state} /></RuntimeProvider>, host());
  const canvas = await waitFor(() => document.querySelector<HTMLCanvasElement>('.ab-cena'));
  await waitFor(() => { const img = document.querySelector<HTMLImageElement>('.ab-titulo img'); return img?.complete && img.naturalWidth ? img : null; });
  await waitFor(() => (heroinePixel(canvas) > 40 ? true : null));
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  await settle();
  return sent;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
}

/** Brilho de um pixel no peito da heroína (a cena já pintada). */
function heroinePixel(canvas: HTMLCanvasElement): number {
  const l = openingLayout(innerWidth, innerHeight, devicePixelRatio);
  const x = Math.round(l.ox + 160 * l.k);
  const y = Math.round(l.oy + 120 * l.k);
  const d = canvas.getContext('2d')?.getImageData(x, y, 1, 1).data;
  return d ? (d[0] ?? 0) + (d[1] ?? 0) + (d[2] ?? 0) : 0;
}

/** Soma do brilho na área da marca (atrás da heroína), em pixels do aparelho. */
function markLight(): number {
  const canvas = document.querySelector<HTMLCanvasElement>('.ab-cena')!;
  const l = openingLayout(innerWidth, innerHeight, devicePixelRatio);
  const x = Math.max(0, l.ox + MARK.x * l.k);
  const y = Math.max(0, l.oy + MARK.y * l.k);
  const d = canvas.getContext('2d')!.getImageData(x, y, MARK.size * l.k, MARK.size * l.k).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += (d[i] ?? 0) + (d[i + 1] ?? 0);
  return sum;
}

/** Respiro entre o letreiro (com o subtítulo, se aparece) e a cabeça da heroína, em px do CSS. */
function headRoom(): number {
  const l = openingLayout(innerWidth, innerHeight, devicePixelRatio);
  const sub = document.querySelector('.ab-sub');
  const bottom = sub ? sub.getBoundingClientRect().bottom : rect('.ab-titulo img').bottom;
  expect(Math.abs(bottom - logoRect(l).bottom)).toBeLessThanOrEqual(2);
  return l.heroine.top - bottom;
}

function controls(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.abertura button:not(:disabled), .abertura input')].filter((el) => el.getClientRects().length > 0);
}

/** Controle fora da tela, coberto por outro (o clique iria para o de cima) ou menor que 44 px. */
function problems(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.className;
    const out: string[] = [];
    if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) out.push(`${name}: fora (${Math.round(r.left)},${Math.round(r.top)})–(${Math.round(r.right)},${Math.round(r.bottom)})`);
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!top || !(top === el || el.contains(top) || top.closest('label')?.contains(el))) out.push(`${name}: coberto por ${top?.className ?? 'nada'}`);
    if (Math.min(r.width, r.height) < 44) out.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)}`);
    // O contorno do foco (2 px, a 2 px do controle) não pode ser cortado por uma caixa que rola (a lista, o corpo da criação).
    for (let a = el.parentElement; a && !a.classList.contains('abertura'); a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = a.getBoundingClientRect();
      const left = b.left + a.clientLeft, top = b.top + a.clientTop;
      if (r.left - 4 < left - 0.5 || r.right + 4 > left + a.clientWidth + 0.5 || r.top - 4 < top - 0.5 || r.bottom + 4 > top + a.clientHeight + 0.5) {
        out.push(`${name}: foco cortado por .${a.className}`);
      }
    }
    return out;
  });
}

/**
 * Textos e ícones dentro de `sel` que não aparecem inteiros: fora da tela, cortados por uma caixa que rola, esconde ou
 * esmaece a borda (mask), ou com reticências. O que está escondido de propósito (display: none, ou só para o leitor de
 * tela, com clip-path) não conta.
 */
function cut(sel: string): string[] {
  const root = document.querySelector<HTMLElement>(sel);
  if (!root) return [`sem ${sel}`];
  const items = [root, ...root.querySelectorAll<HTMLElement>('*')].filter((el) =>
    el instanceof HTMLImageElement || [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()));
  return items.flatMap((el) => {
    if (el.getClientRects().length === 0) return [];
    for (let a: HTMLElement | null = el; a; a = a.parentElement) if (getComputedStyle(a).clipPath !== 'none') return [];
    const r = el.getBoundingClientRect();
    const name = el instanceof HTMLImageElement ? `ícone ${el.alt || el.src.split('/').pop()}` : `"${el.textContent?.trim().slice(0, 32)}"`;
    const out: string[] = [];
    if (r.top < 0 || r.left < 0 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5) out.push(`${name}: fora da tela`);
    for (let a = el.parentElement; a && !a.classList.contains('abertura'); a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible' && cs.maskImage === 'none') continue;
      const b = a.getBoundingClientRect();
      const left = b.left + a.clientLeft, top = b.top + a.clientTop;
      if (r.left < left - 0.5 || r.right > left + a.clientWidth + 0.5 || r.top < top - 0.5 || r.bottom > top + a.clientHeight + 0.5) {
        out.push(`${name}: cortado por .${a.className}`);
      } else if (cs.maskImage !== 'none') out.push(`${name}: sob o esmaecido de .${a.className}`);
    }
    if (!(el instanceof HTMLImageElement) && getComputedStyle(el).overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`${name}: reticências`);
    return out;
  });
}

function visibleSkills(): number {
  return [...document.querySelectorAll<HTMLImageElement>('.ab-skills img')].filter((img) => img.getClientRects().length > 0 && img.complete && img.naturalWidth > 0).length;
}

/** A caixa tem mais conteúdo do que mostra (precisaria rolar). */
function scrolls(sel: string): boolean {
  const el = document.querySelector<HTMLElement>(sel);
  return !!el && el.scrollHeight > el.clientHeight + 1;
}

function rect(sel: string): DOMRect {
  return document.querySelector(sel)!.getBoundingClientRect();
}

function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function byText(sel: string, text: string): HTMLElement {
  const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.textContent?.trim() === text);
  if (!el) throw new Error(`sem ${sel} "${text}"`);
  return el;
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

function host(): HTMLElement {
  let el = document.getElementById('raiz-teste');
  if (!el) {
    el = document.createElement('div');
    el.id = 'raiz-teste';
    document.body.append(el);
  }
  return el;
}

// ───────────────────────── acessibilidade ─────────────────────────

async function openState(estado: (typeof ESTADOS)[number]): Promise<void> {
  if (estado === 'primeira') {
    await mount(stateWith([]));
    return;
  }
  await mount({ ...threeHeroes(), canSkipCampaign: estado === 'criar' });
  if (estado === 'criar') await userEvent.click(document.querySelector<HTMLElement>('.ab-novo')!);
  if (estado === 'excluir') {
    await userEvent.click(document.querySelector<HTMLElement>('.ab-excluir')!);
    await waitFor(() => document.querySelector('.ab-excluir-modal'));
  }
  await waitFor(() => [...document.querySelectorAll('img')].every((img) => img.complete) || null);
  await settle();
}

/** Papéis de ponto de referência (landmark) do ARIA: main, navigation, complementary, banner, contentinfo, search, e region e form com nome. */
const LANDMARK = ['main', 'nav', 'aside', 'section[aria-label]', 'section[aria-labelledby]', 'form[aria-label]', 'form[aria-labelledby]',
  '[role="main"]', '[role="navigation"]', '[role="complementary"]', '[role="banner"]', '[role="contentinfo"]', '[role="search"]',
  '[role="region"][aria-label]', '[role="region"][aria-labelledby]'].join(', ');

/** O que o leitor de tela lê na abertura: texto próprio, imagem com alt, campos, botões (fora do que tem aria-hidden). */
function readable(): HTMLElement[] {
  const root = document.querySelector<HTMLElement>('.abertura')!;
  return [root, ...root.querySelectorAll<HTMLElement>('*')].filter((el) => {
    if (el.closest('[aria-hidden="true"]') || !el.getClientRects().length) return false;
    const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    return own || (el instanceof HTMLImageElement ? el.alt !== '' : el.matches('input, button, select, textarea'));
  });
}

function outsideLandmarks(): string[] {
  return readable().filter((el) => !el.closest(LANDMARK)).map(label);
}

/** main, complementar, banner e contentinfo ficam no alto: nenhum dentro de outro ponto de referência. */
function nestedLandmarks(): string[] {
  const top = 'main, aside, [role="main"], [role="complementary"], [role="banner"], [role="contentinfo"]';
  return [...document.querySelectorAll<HTMLElement>(top)].filter((el) => el.parentElement?.closest(LANDMARK)).map(label);
}

/** Dois pontos de referência do mesmo papel com o mesmo nome não se distinguem na lista do leitor de tela. */
function repeatedNames(): string[] {
  const roles: Record<string, string> = { MAIN: 'main', NAV: 'navigation', ASIDE: 'complementary', SECTION: 'region', FORM: 'form' };
  const seen = new Map<string, number>();
  for (const el of document.querySelectorAll<HTMLElement>(LANDMARK)) {
    const by = el.getAttribute('aria-labelledby');
    const name = by ? by.split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ') : el.getAttribute('aria-label') ?? '';
    const key = `${el.getAttribute('role') ?? roles[el.tagName] ?? el.tagName} "${name}"`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return [...seen].filter(([, n]) => n > 1).map(([k, n]) => `${k} ×${n}`);
}

type RGB = [number, number, number];
type Contrast = { what: string; color: string; behind: string; ratio: number; min: number };

/** Cada texto à vista (e o placeholder do campo vazio) contra o pior pixel atrás dele. */
async function textContrasts(): Promise<Contrast[]> {
  const root = document.querySelector<HTMLElement>('.abertura')!;
  const out: Contrast[] = [];
  for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
    const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    // texto transparente é o caractere que a arte substitui (o × do fechar dá lugar ao X de osso desenhado)
    if (!own || r.width <= 1 || r.height <= 1 || cs.visibility === 'hidden' || rgba(cs.color)[3] < 0.1) continue;
    out.push(await measureText(el, cs.color, label(el)));
  }
  const input = root.querySelector<HTMLInputElement>('input');
  if (input && !input.value && input.placeholder) out.push(await measureText(input, getComputedStyle(input, '::placeholder').color, `${label(input)} (placeholder)`));
  return out;
}

async function measureText(el: HTMLElement, color: string, what: string): Promise<Contrast> {
  const cs = getComputedStyle(el);
  const size = parseFloat(cs.fontSize);
  const large = size >= 24 || (Number(cs.fontWeight) >= 700 && size >= 18.66);
  const off = el.closest('button')?.disabled ?? false;
  const fg = rgb(color);
  let worst: RGB = [0, 0, 0];
  let ratio = Infinity;
  for (const b of await pixelsBehind(el)) {
    const c = contrast(fg, b);
    if (c < ratio) [ratio, worst] = [c, b];
  }
  return { what, color: hex(fg), behind: hex(worst), ratio, min: large || off ? 3 : 4.5 };
}

/**
 * Os pixels atrás do texto, subindo a árvore: a cor de fundo opaca, o miolo da peça do botão (a border-image do ::before),
 * o miolo da placa ou da moldura (border-image do próprio elemento), ou, chegando à raiz, a cena pintada no canvas. Um
 * fundo translúcido no caminho (a penumbra do nome da Era) é composto por cima do que está embaixo dele.
 */
async function pixelsBehind(el: HTMLElement): Promise<RGB[]> {
  const veils: [RGB, number][] = [];
  const over = (base: RGB[]): RGB[] => base.map((px) => veils.reduceRight<RGB>((c, [v, a]) => [0, 1, 2].map((i) => Math.round(c[i]! * (1 - a) + v[i]! * a)) as RGB, px));
  for (let p: HTMLElement | null = el; p; p = p.parentElement) {
    if (p.classList.contains('abertura')) return over(scenePixels(el.getBoundingClientRect()));
    const cs = getComputedStyle(p);
    if (parseFloat(cs.opacity) < 0.99) throw new Error(`${label(p)}: opacidade ${cs.opacity} que o teste não sabe medir`);
    const bg = rgba(cs.backgroundColor);
    if (bg[3] >= 0.99) return over([[bg[0], bg[1], bg[2]]]);
    if (bg[3] > 0) veils.push([[bg[0], bg[1], bg[2]], bg[3]]);
    if (cs.backgroundImage !== 'none') throw new Error(`${label(p)}: fundo com imagem que o teste não sabe medir (${cs.backgroundImage})`);
    const before = getComputedStyle(p, '::before');
    if (before.content !== 'none' && before.borderImageSource.startsWith('url(')) return over(await slicePixels(before.borderImageSource, before.borderImageSlice));
    if (cs.borderImageSource.startsWith('url(')) return over(await slicePixels(cs.borderImageSource, cs.borderImageSlice));
  }
  throw new Error(`${label(el)}: nada atrás do texto`);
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
  const colors = opaque(g.getImageData(s, s, c.width - 2 * s, c.height - 2 * s).data);
  if (!colors.length) throw new Error(`miolo transparente: ${url}`);
  slices.set(key, colors);
  return colors;
}

/** Os pixels da cena (canvas) sob a caixa do texto. */
function scenePixels(r: DOMRect): RGB[] {
  const canvas = document.querySelector<HTMLCanvasElement>('.ab-cena')!;
  const box = canvas.getBoundingClientRect();
  const [sx, sy] = [canvas.width / box.width, canvas.height / box.height];
  const x = Math.max(0, Math.floor((r.left - box.left) * sx));
  const y = Math.max(0, Math.floor((r.top - box.top) * sy));
  const wd = Math.min(canvas.width - x, Math.ceil(r.width * sx));
  const ht = Math.min(canvas.height - y, Math.ceil(r.height * sy));
  return opaque(canvas.getContext('2d')!.getImageData(x, y, wd, ht).data);
}

function opaque(d: Uint8ClampedArray): RGB[] {
  const seen = new Map<number, RGB>();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]! >= 250) seen.set((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!, [d[i]!, d[i + 1]!, d[i + 2]!]);
  return [...seen.values()];
}

function label(el: HTMLElement): string {
  const cls = typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : '';
  const text = el instanceof HTMLImageElement ? el.alt : el instanceof HTMLInputElement ? el.placeholder : el.textContent ?? '';
  return `${el.tagName.toLowerCase()}${cls} "${text.trim().slice(0, 32)}"`;
}

function show(m: Contrast): string {
  return `${m.what}: ${m.color} sobre ${m.behind} = ${m.ratio.toFixed(2)} (mín. ${m.min})`;
}

function rgba(css: string): [number, number, number, number] {
  const m = css.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m.length > 3 ? m[3]! : 1];
}

function rgb(css: string): RGB {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  if (!m) throw new Error(`cor sem rgb: ${css}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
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
