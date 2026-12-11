import { afterEach, describe, expect, it } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render, type ComponentChildren } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { ActionButton, Button, Modal } from '../../src/ui/kit';
import { MenuDock } from '../../src/ui/frame';
import { DeathCard, Toasts } from '../../src/ui/hud';
import { HeroScreen } from '../../src/ui/heroScreen';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { BenchPanel, resetBenchTool } from '../../src/ui/panels/bench';
import { makeItem } from '../sim/helpers';
import { pushToasts, toastList } from '../../src/ui/toasts';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Mouse apertado e segurado em cima do elemento (vitest.config.ts). */
    pressHold: (selector: string) => Promise<void>;
    pressRelease: () => Promise<void>;
  }
}

/**
 * Acessibilidade das peças de botão dos lotes C e C2 (F8): o texto de cada variante (ferro, brasa, sangue, aceso,
 * violeta e a ação) contra a face da peça que está atrás dele em cada estado (normal, mouse por cima, apertado, foco e
 * desligado), o anel de foco visível por cima da moldura nova, e o texto do aviso, do modal e do cartão de morte contra
 * a face das suas placas. As faces são cores lisas no meio de cada PNG: o teste lê o pixel central da imagem que o CSS
 * põe atrás do texto, então uma peça nova ou uma cor nova no CSS é medida de novo.
 * WCAG 2.2: texto 4,5:1 (1.4.3); contorno de foco 3:1 contra o que está em volta (1.4.11). Botão desligado é isento da
 * 1.4.3, mas o jogo pede 3:1 para o nome do botão continuar legível.
 */

afterEach(async () => {
  render(null, host());
  openWindow.value = null;
  toastList.value = [];
  await commands.pressRelease();
});

const VARIANTS: { id: string; node: (disabled: boolean) => ComponentChildren }[] = [
  { id: 'ferro', node: (d) => <Button disabled={d}>Salvar agora</Button> },
  { id: 'brasa', node: (d) => <Button primary disabled={d}>Forjar</Button> },
  { id: 'sangue', node: (d) => <Button danger disabled={d}>Apagar a Era</Button> },
  { id: 'aceso', node: (d) => <button type="button" class="btn" aria-pressed="true" disabled={d}>Ligado</button> },
  { id: 'violeta', node: (d) => <div class="mp-covil"><Button primary disabled={d}>Enfrentar o Arauto</Button></div> },
  { id: 'acao', node: (d) => <ActionButton disabled={d}>Usar o Óleo</ActionButton> },
];

describe('peças de botão: contraste do texto contra a face em cada estado', () => {
  it.each(VARIANTS)('$id', async ({ id, node }) => {
    // Arrange: dentro de uma janela, onde os botões moram
    await page.viewport(1440, 900);
    render(<div class="jogo"><div class="janela" style={{ padding: '40px' }}><span id="antes" tabIndex={0}>.</span> {node(false)} {node(true)}</div></div>, host());
    const [on, off] = [...document.querySelectorAll<HTMLButtonElement>('.janela button')];
    on!.id = 'alvo';

    // Act
    const rows: { state: string; ratio: number; color: string; face: string }[] = [];
    rows.push({ state: 'normal', ...(await measure(on!)) });
    await userEvent.hover(on!);
    rows.push({ state: 'mouse', ...(await measure(on!)) });
    await commands.pressHold('#alvo');
    rows.push({ state: 'apertado', ...(await measure(on!)) });
    await commands.pressRelease();
    await userEvent.unhover(on!);
    document.getElementById('antes')!.focus();
    await userEvent.keyboard('{Tab}');
    const focused = document.activeElement === on;
    rows.push({ state: 'foco', ...(await measure(on!)) });
    const off1 = await measure(off!);

    // Assert
    const fails = rows.filter((r) => r.ratio < 4.5).map((r) => `${id} ${r.state}: ${r.color} sobre ${r.face} = ${r.ratio.toFixed(2)}`);
    if (off1.ratio < 3) fails.push(`${id} desligado: ${off1.color} sobre ${off1.face} = ${off1.ratio.toFixed(2)}`);
    expect({ focused, fails }).toEqual({ focused: true, fails: [] });
  });
});

describe('foco visível por cima da moldura nova', () => {
  it.each(VARIANTS)('$id: contorno de foco com 3:1 contra o fundo e contra a moldura, sem ser cortado', async ({ node }) => {
    // Arrange
    await page.viewport(1440, 900);
    render(<div class="jogo"><div class="janela" style={{ padding: '40px' }}><span id="antes" tabIndex={0}>.</span> {node(false)}</div></div>, host());
    const btn = document.querySelector<HTMLButtonElement>('.janela button')!;

    // Act
    document.getElementById('antes')!.focus();
    await userEvent.keyboard('{Tab}');
    const ring = await focusRing(btn);

    // Assert
    expect(ring).toEqual({ visible: true, problems: [] });
  });

  it('menu do HUD e trilho da Tela do Herói: o foco do teclado aparece por cima da peça e não é cortado', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const state = heroState();
    const views: [string, () => ComponentChildren][] = [
      // o menu do HUD sozinho (com a Tela do Herói aberta, o HUD fica atrás e não recebe foco)
      ['.menu button', () => <div class="jogo"><div class="hud-raiz"><MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{}} /></div></div>],
      ['.trilho button', () => <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={() => null}>{() => <SettingsPanel state={state} />}</HeroScreen></div>],
    ];

    // Act
    const out: Record<string, { visible: boolean; problems: string[] }> = {};
    for (const [sel, view] of views) {
      openWindow.value = sel === '.trilho button' ? 'settings' : null;
      render(<RuntimeProvider value={{ client: client(), sfx: null }}>{view()}</RuntimeProvider>, host());
      await waitFor(() => document.querySelector(sel));
      const btns = [...document.querySelectorAll<HTMLButtonElement>(sel)];
      for (const b of [btns[0]!, btns.at(-1)!]) {
        // modo teclado (uma tecla antes) e foco no botão: o Chromium mostra :focus-visible como num Tab
        await userEvent.keyboard('{Shift}');
        b.focus();
        out[`${sel} ${b.getAttribute('aria-label') ?? ''}`] = await focusRing(b);
      }
      render(null, host());
    }

    // Assert
    const bad = Object.entries(out).filter(([, r]) => !r.visible || r.problems.length).map(([k, r]) => `${k}: ${r.visible ? r.problems.join('; ') : 'sem foco visível'}`);
    expect(bad).toEqual([]);
  });
});

describe('aviso, modal e cartão de morte: o texto contra a face das placas', () => {
  it('todo texto visível tem 4,5:1 contra a placa atrás dele', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const state = heroState();
    const dead: StateSnapshot = { ...state, death: { killer: 'skeleton', tier: 'normal', dmgType: 'phys', amount: 42, content: 'z1', failed: [], potions: 0, potionsMax: 3, tips: [] } };
    pushToasts([{ id: 9, key: 'toast.advance', kind: 'info' }, { id: 10, key: 'toast.advance', kind: 'warn' }], 30);
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><DeathCard state={dead} /></div><Toasts />
          <Modal title="Apagar a Era" onClose={() => undefined} actions={<><Button danger>Apagar</Button><Button>Manter</Button></>}><p>Todo o progresso desta Era some.</p></Modal></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.death-card') && document.querySelector('.toast') && document.querySelector('.modal'));

    // Act
    const fails: string[] = [];
    for (const [sel, img] of [['.toasts .toast', 'aviso'], ['.modal', 'janela'], ['.death-card', 'morte']] as const) {
      const box = document.querySelector<HTMLElement>(sel)!;
      const face = await faceOf(box, img);
      for (const el of textElements(box)) {
        const ratio = contrast(rgb(getComputedStyle(el).color), face);
        if (ratio < 4.5) fails.push(`${sel} ${el.tagName.toLowerCase()}.${el.className} "${el.textContent!.trim().slice(0, 24)}": ${getComputedStyle(el).color} = ${ratio.toFixed(2)}`);
      }
    }

    // Assert
    expect(fails).toEqual([]);
  });
});

describe('Bancada: o texto da lista de afixos contra o fundo atrás dele', () => {
  it('afixos e vagas livres têm 4,5:1 contra a cor ou a placa atrás', async () => {
    // Arrange: uma peça Encantada com um afixo só na bigorna (sobram vagas livres) dentro da Tela do Herói
    await page.viewport(1440, 900);
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    const w = makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 20 });
    w.affixes.length = 1;
    g.char!.equipment.weapon = w;
    g.apply({ type: 'benchSelect', itemId: w.id });
    const state = buildState(g, []);
    resetBenchTool();
    openWindow.value = 'bench';
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <BenchPanel state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const list = await waitFor(() => document.querySelector<HTMLElement>('.bc-afixos'));
    await waitFor(() => document.querySelector('.bc-afixo.livre'));

    // Act
    const fails: string[] = [];
    for (const el of textElements(list)) {
      const back = await behind(el);
      const ratio = contrast(rgb(getComputedStyle(el).color), back);
      if (ratio < 4.5) fails.push(`${el.parentElement!.className} > ${el.tagName.toLowerCase()} "${el.textContent!.trim().slice(0, 24)}": ${getComputedStyle(el).color} sobre ${hex(back)} = ${ratio.toFixed(2)}`);
    }

    // Assert
    expect(fails).toEqual([]);
  });
});

// ───────────────────────── medidas ─────────────────────────

type RGB = [number, number, number];

/** Cor do texto do botão e a face da peça atrás dele agora (a imagem do ::before), com a razão de contraste. */
async function measure(btn: HTMLElement): Promise<{ ratio: number; color: string; face: string }> {
  const color = getComputedStyle(btn).color;
  const src = getComputedStyle(btn, '::before').borderImageSource;
  const face = await centerPixel(src);
  return { ratio: contrast(rgb(color), face), color, face: hex(face) };
}

/** A face de uma placa (border-image do próprio elemento, ou a imagem com esse nome). */
async function faceOf(el: HTMLElement, name: string): Promise<RGB> {
  const src = getComputedStyle(el).borderImageSource;
  if (!src.includes(name)) throw new Error(`${name}: a placa esperada não está no CSS (${src})`);
  return centerPixel(src);
}

const pixels = new Map<string, RGB>();
async function centerPixel(cssUrl: string): Promise<RGB> {
  const url = /url\("?(.*?)"?\)/.exec(cssUrl)?.[1];
  if (!url) throw new Error(`sem imagem atrás do texto: ${cssUrl}`);
  const cached = pixels.get(url);
  if (cached) return cached;
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data;
  const v: RGB = [d[0]!, d[1]!, d[2]!];
  pixels.set(url, v);
  return v;
}

/**
 * O contorno de foco: existe, tem 2 px ou mais, 3:1 contra o fundo da janela (fora da peça) e contra a moldura quando
 * fica por dentro, e nenhum ancestral com overflow o corta.
 */
async function focusRing(el: HTMLElement): Promise<{ visible: boolean; problems: string[] }> {
  const cs = getComputedStyle(el);
  const visible = document.activeElement === el && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
  if (!visible) return { visible, problems: [] };
  const problems: string[] = [];
  const ring = rgb(cs.outlineColor);
  const offset = parseFloat(cs.outlineOffset);
  const around = rgb(backgroundOf(el.parentElement!));
  if (offset >= 0 && contrast(ring, around) < 3) problems.push(`contorno ${cs.outlineColor} contra o fundo ${hex(around)}: ${contrast(ring, around).toFixed(2)}`);
  if (offset < 0) {
    const src = getComputedStyle(el, '::before').borderImageSource;
    if (src !== 'none') {
      const rim = await rimPixel(src);
      if (contrast(ring, rim) < 3) problems.push(`contorno ${cs.outlineColor} por dentro, contra o aro ${hex(rim)}: ${contrast(ring, rim).toFixed(2)}`);
    }
  } else if (offset === 0) {
    const src = getComputedStyle(el, '::before').borderImageSource;
    if (src !== 'none') {
      const rim = await rimPixel(src);
      if (contrast(ring, rim) < 3) problems.push(`contorno ${cs.outlineColor} em cima do aro ${hex(rim)}: ${contrast(ring, rim).toFixed(2)}`);
    }
  }
  const r = el.getBoundingClientRect();
  const grow = Math.max(0, offset) + parseFloat(cs.outlineWidth);
  const box = { l: r.left - grow, t: r.top - grow, r: r.right + grow, b: r.bottom + grow };
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const ps = getComputedStyle(p);
    if (ps.overflowX === 'visible' && ps.overflowY === 'visible') continue;
    const pr = p.getBoundingClientRect();
    if (box.l < pr.left - 0.5 || box.r > pr.right + 0.5 || box.t < pr.top - 0.5 || box.b > pr.bottom + 0.5) {
      problems.push(`cortado por ${p.tagName.toLowerCase()}.${String(p.className).split(' ')[0]} (overflow ${ps.overflowX}/${ps.overflowY})`);
      break;
    }
  }
  return { visible, problems };
}

/** A cor do aro (o pixel do meio da borda de cima da peça), onde um contorno por cima ou por dentro aparece. */
async function rimPixel(cssUrl: string): Promise<RGB> {
  const url = /url\("?(.*?)"?\)/.exec(cssUrl)![1]!;
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(Math.floor(c.width / 2), 1, 1, 1).data;
  return [d[0]!, d[1]!, d[2]!];
}

/** Primeiro fundo opaco subindo a árvore. */
/** O que está atrás do texto: a primeira cor de fundo opaca dos ancestrais, ou a face da placa (border-image) mais próxima. */
async function behind(el: HTMLElement): Promise<RGB> {
  for (let p: HTMLElement | null = el; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    const bg = rgba(cs.backgroundColor);
    if (bg[3] >= 0.99) return [bg[0], bg[1], bg[2]];
    if (cs.borderImageSource.startsWith('url(')) return centerPixel(cs.borderImageSource);
  }
  return [0, 0, 0];
}

function rgba(css: string): [number, number, number, number] {
  const m = css.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m.length > 3 ? m[3]! : css.startsWith('rgba') ? 0 : 1];
}

function backgroundOf(el: HTMLElement): string {
  for (let p: HTMLElement | null = el; p; p = p.parentElement) {
    const bg = getComputedStyle(p).backgroundColor;
    if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
  }
  return 'rgb(0, 0, 0)';
}

/** Elementos com texto próprio visível (nós de texto diretos), fora dos botões que têm peça própria. */
function textElements(root: HTMLElement): HTMLElement[] {
  return [root, ...root.querySelectorAll<HTMLElement>('*')].filter((el) => {
    if (el.closest('button')) return false;
    const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    if (!own) return false;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.color !== 'rgba(0, 0, 0, 0)';
  });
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

function heroState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  return buildState(g, []);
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
