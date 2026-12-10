import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { buildFrame } from '../../src/sim/snapshot';
import { ZoneBoss } from '../../src/ui/frame';
import { BenchPanel } from '../../src/ui/panels/bench';
import { InventoryPanel } from '../../src/ui/panels/inventory';
import { isPortrait } from '../../src/ui/layout';
import { SkillsPanel } from '../../src/ui/panels/skills';
import { makeItem } from '../sim/helpers';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

// Layout com o CSS de verdade no Chromium: o que o happy-dom não mede (transbordo, botão coberto por outro).

afterEach(() => {
  render(null, host());
});

describe('janela de Skills no navegador', () => {
  it.each([
    { tela: 'celular em pé', w: 390, h: 844 },
    { tela: 'computador', w: 1280, h: 720 },
  ])('os Talentos da classe cabem na largura e todo talento recebe o clique ($tela)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountSkills(hero());

    // Act
    (await waitFor(() => [...document.querySelectorAll<HTMLButtonElement>('[role=tab]')].find((b) => /Talentos/.test(b.textContent ?? ''))))!.click();
    const talents = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.tal-no')]; return l.length ? l : null; });

    // Assert
    expect(talents.length).toBe(20);
    expect(outside(talents)).toEqual([]);
    expect(covered(talents)).toEqual([]);
  });

  it('no celular, a árvore de medalhões de cada uma das 8 skills cabe na janela e cada medalhão recebe o clique', async () => {
    // Arrange
    await page.viewport(390, 844);
    mountSkills(hero((g) => { g.char!.tree.cleave = 4; }));
    const tiles = await waitFor(() => { const l = [...document.querySelectorAll<HTMLButtonElement>('.sk-tile-ic')]; return l.length ? l : null; });
    const problems: string[] = [];

    // Act
    for (const tile of tiles) {
      tile.click();
      await new Promise((r) => setTimeout(r, 30));
      const medals = [...document.querySelectorAll<HTMLElement>('.sk-medalhao')];
      if (!medals.length) problems.push(`${tile.getAttribute('aria-label')}: sem medalhões`);
      problems.push(...outside(medals), ...covered(medals));
    }

    // Assert
    expect(tiles.length).toBe(8);
    expect(problems).toEqual([]);
  });
});

describe('inventário no navegador', () => {
  afterEach(() => document.documentElement.classList.remove('retrato'));

  it.each([
    { tela: 'celular em pé', w: 390, h: 844 },
    { tela: 'tablet em pé (iPad)', w: 768, h: 1024 },
    { tela: 'tablet em pé grande', w: 820, h: 1180 },
    { tela: 'computador', w: 1280, h: 720 },
  ])('a dica do item mostra Equipar, Vender e Desmanchar dentro da tela ($tela; auditoria P7.1)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait); // como o App faz
    const state = bagState();
    // Como no jogo: em pé a janela ocupa a largura; deitado ela fica à direita e a dica abre à esquerda dela.
    const place = portrait ? { position: 'static', maxWidth: '100vw' } : { position: 'fixed', right: '8px', top: '8px', width: '620px' };
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="janela janela-inventory" style={place}><InventoryPanel state={state} /></div>
      </RuntimeProvider>,
      host(),
    );

    // Act
    (await waitFor(() => document.querySelector<HTMLElement>('.bolsa .slot:not(.slot-empty)')))!.click();
    const actions = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.inv-dica button')]; return l.length >= 3 ? l : null; });

    // Assert
    expect(outside(actions)).toEqual([]);
    expect(covered(actions)).toEqual([]);
  });
});

describe('topo da arena no navegador', () => {
  it('o enfeite da barra do chefe não cobre o nome da área', async () => {
    // Arrange
    await page.viewport(1280, 720);
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const frame = buildFrame(g)!;
    frame.map.boss = { kind: 'frost_lady', frac: 0.7 };
    const c = client();
    c.hud.value = frame;

    // Act
    render(<RuntimeProvider value={{ client: c, sfx: null }}><div style={{ position: 'relative', height: '200px', ['--k' as string]: '1' }}><ZoneBoss /></div></RuntimeProvider>, host());
    const name = (await waitFor(() => document.querySelector<HTMLElement>('.nome-zona span')))!.getBoundingClientRect();
    const crest = (await waitFor(() => document.querySelector<HTMLElement>('.chefe-ornamento')))!.getBoundingClientRect();

    // Assert
    expect(crest.top).toBeGreaterThanOrEqual(name.bottom - 1);
  });
});

describe('bancada no navegador', () => {
  it.each([
    { tela: 'celular em pé', w: 390, h: 844 },
    { tela: 'computador', w: 1280, h: 720 },
  ])('itens, ferramentas e o botão de usar cabem na largura e recebem o clique ($tela)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountBench(forgeState());

    // Act
    const controls = await waitFor(() => {
      const l = [...document.querySelectorAll<HTMLElement>('.bc-ferramenta, .bc-previa .btn, .sk-aba')];
      return l.length >= 8 ? l : null;
    });

    // Assert
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
  });
});

// Helpers

function bagState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.char!.inventory.push(makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 5 }));
  return buildState(g, []);
}

function forgeState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  for (let i = 0; i < 12; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: w.id });
  return buildState(g, []);
}

function mountBench(state: StateSnapshot): void {
  render(
    <RuntimeProvider value={{ client: client(), sfx: null }}>
      <div class="janela janela-bench" style={{ position: 'static', maxWidth: '100vw' }}><BenchPanel state={state} /></div>
    </RuntimeProvider>,
    host(),
  );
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

function hero(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  setup(g);
  return buildState(g, []);
}

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

function mountSkills(state: StateSnapshot): void {
  render(
    <RuntimeProvider value={{ client: client(), sfx: null }}>
      <div class="janela janela-skills" style={{ position: 'static', maxWidth: '100vw' }}><SkillsPanel state={state} /></div>
    </RuntimeProvider>,
    host(),
  );
}

/** Controles que passam da largura da tela (precisariam de rolagem lateral). */
function outside(els: HTMLElement[]): string[] {
  return els.flatMap((el) => {
    const r = el.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth + 1 ? [] : [`${el.getAttribute('aria-label') ?? el.className}: ${Math.round(r.left)}–${Math.round(r.right)} de ${innerWidth}`];
  });
}

/** Controles cujo centro está coberto por outro elemento (o clique iria para o de cima). */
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
