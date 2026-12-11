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
