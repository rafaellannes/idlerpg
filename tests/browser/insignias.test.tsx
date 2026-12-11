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
import { SkillsScreen, SkillsSubtitle, skillsView } from '../../src/ui/panels/skillScreen';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * A vista das Insígnias na tela de Skills, com o CSS de verdade no Chromium (esqueleto aprovado:
 * docs/auditoria/2026-12-10-ui/prototipo-insignias). Capturas em art/raw/telas2/insignias-*.png; as revisadas vão para
 * docs/auditoria/2026-12-11-f10/insignias/.
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  skillsView.value = 'ranks';
  document.documentElement.classList.remove('retrato');
});

describe('Insígnias no navegador (vista dentro da tela de Skills)', () => {
  it.each([
    { tela: '1440', w: 1440, h: 900 },
    { tela: '360', w: 360, h: 780 },
  ])('a troca de vista, a prateleira e a carta cabem, recebem o toque e escolher não mexe na prateleira ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    const state = insState();
    // a guardada que mais sobe o dano, pelo worker (o Carrasco, por exemplo, não mexe no DPS: só age em vida baixa)
    const options = state.tree!.skills.find((s) => s.id === state.tree!.loadout[0])!.insigniaOptions;
    const pick = options.toSorted((a, b) => b.preview.dps - a.preview.dps)[0]!;
    expect(pick.preview.dps, 'alguma guardada sobe o dano').toBeGreaterThan(0);
    mount(state);
    const ver = await waitFor(() => document.querySelector<HTMLElement>('.skl .ver-ins button'));
    expect(outside([ver]), 'o botão "Ver as Insígnias" fora da tela').toEqual([]);
    expect(covered([ver]), 'o botão "Ver as Insígnias" coberto').toEqual([]);

    // Act: o seletor ao lado do título leva à vista
    await userEvent.click(await waitFor(() => [...document.querySelectorAll<HTMLElement>('[role=radio]')].find((b) => b.textContent === 'Insígnias')));
    await waitFor(() => document.querySelector('.ins-corpo'));
    await allFonts();
    await Promise.all([...document.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined)));
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector('.janela-skills > .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/insignias-${tela}.png` });

    // Assert: nada mais largo que a tela; todo controle visível dentro e recebendo o clique; medalhões de 44 px ou mais
    expect(document.documentElement.scrollWidth, 'nada mais largo que a tela').toBeLessThanOrEqual(w);
    const controls = visible([...document.querySelectorAll<HTMLElement>('.ins-corpo button, .skl-vista [role=radio]')]);
    expect(controls.length).toBeGreaterThan(8);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    const small = controls.filter((b) => b.classList.contains('ins-medalhao')).filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; });
    expect(small.map((b) => b.dataset.ins), 'medalhão menor que 44 px').toEqual([]);
    const broken = visible([...document.querySelectorAll<HTMLElement>('.ins-corpo img')]).filter((i) => !((i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0));
    expect(broken.map((i) => i.getAttribute('src')), 'imagem que não carregou').toEqual([]);
    const art = document.querySelector<HTMLImageElement>(`.ins-medalhao[data-ins="${pick.id}"] img.arte`)!;
    expect(art.getAttribute('src'), 'o medalhão de verdade, não o glifo').toMatch(new RegExp(`${pick.id}-64`));
    expect([art.getBoundingClientRect().width, art.getBoundingClientRect().height], 'medalhão em escala inteira (64 px)').toEqual([64, 64]);

    // Act: escolher uma guardada que cabe
    const shelf = document.querySelector<HTMLElement>('.ins-prateleira')!;
    const before = boxes(shelf);
    await userEvent.click(document.querySelector<HTMLElement>(`.ins-medalhao[data-ins="${pick.id}"]`)!);
    const carta = await waitFor(() => document.querySelector<HTMLElement>('.ins-carta.aberta'));
    await new Promise((r) => setTimeout(r, 100));
    // as checagens de cima rolaram a vista até cada controle: a captura volta ao topo
    for (const el of document.querySelectorAll('.ins-corpo, .janela-skills > .janela-corpo')) el.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/insignias-${tela}-carta.png` });

    // Assert: a carta à vista, com a prévia e o botão que diz o que faz; no celular em pé, a folha dentro da tela
    const cr = carta.getBoundingClientRect();
    expect(cr.width, 'a carta tem largura').toBeGreaterThan(200);
    expect(cr.left >= 0 && cr.right <= w + 1, 'a carta dentro da largura').toBe(true);
    if (portrait) expect([getComputedStyle(carta).position, cr.bottom <= h + 1, cr.top >= 0], 'a folha presa embaixo, inteira na tela').toEqual(['fixed', true, true]);
    else expect(boxes(shelf), 'escolher um medalhão mudou o tamanho ou o lugar de alguma coisa na prateleira').toEqual(before);
    expect(carta.querySelector('.ins-previa'), 'a prévia em três números').toBeTruthy();
    const action = [...carta.querySelectorAll<HTMLElement>('.acao-btn')].find((b) => /^(Encaixar em|Trocar pela) /.test(b.textContent ?? ''))!;
    expect(action, 'o botão "Encaixar em <skill>" ou "Trocar pela <Insígnia>"').toBeTruthy();
    expect(action.getBoundingClientRect().height, 'o botão da carta tem 44 px').toBeGreaterThanOrEqual(44);
    const fora = visible([...carta.querySelectorAll<HTMLElement>('button')]).filter((b) => {
      const r = b.getBoundingClientRect();
      return r.left < cr.left || r.right > cr.right + 0.5 || r.top < cr.top || r.bottom > cr.bottom + 0.5;
    });
    expect(fora.map((b) => b.textContent), 'botão saindo da carta').toEqual([]);
    expect(covered(visible([...carta.querySelectorAll<HTMLElement>('button')])), 'botão da carta coberto').toEqual([]);
    // o Dano dos três números ao lado mostra a diferença da escolhida (a primeira diferença é a do dano)
    expect(document.querySelector('.skl .numeros .delta')?.classList.contains('vazia'), 'os três números mostram a prévia da escolhida').toBe(false);
  });

  // Pedido da coordenação (2026-12-11): as plaquinhas com ▲ e dois ícones em cima de quase todo medalhão pesavam a
  // coluna. Na coluna fica só o ▲ verde; os ícones do que sobe aparecem na escolhida (a carta ao lado diz o resto) e no
  // foco do teclado. O nome acessível continua dizendo o que sobe.
  it.each([
    { tela: '1440', w: 1440, h: 900 },
    { tela: '360', w: 360, h: 780 },
  ])('na coluna, só o ▲ verde; os ícones do que sobe aparecem na escolhida e no foco do teclado ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mount(insState());
    await userEvent.click(await waitFor(() => [...document.querySelectorAll<HTMLElement>('[role=radio]')].find((b) => b.textContent === 'Insígnias')));
    await waitFor(() => document.querySelector('.ins-corpo'));
    await allFonts();
    await Promise.all([...document.querySelectorAll('img')].map((im) => im.decode().catch(() => undefined)));
    const shelf = () => [...document.querySelectorAll<HTMLElement>('.ins-prateleira .ins-medalhao')];
    const icons = (m: HTMLElement) => visible([...m.querySelectorAll<HTMLElement>('.sobe img')]).length;
    const rises = shelf().filter((m) => m.querySelector('.sobe'));
    expect(rises.length, 'alguma guardada sobe algum número').toBeGreaterThan(2);
    // em pé, a coluna fica abaixo dos encaixes: rola até ela; no computador ela cabe, e a captura mostra a tela como abre
    if (isPortrait(w, h)) document.querySelector('.ins-prateleira')!.scrollIntoView({ block: 'start' });
    await new Promise((r) => setTimeout(r, 150));
    await page.screenshot({ path: `../../art/raw/telas2/insignias-setas-${tela}.png` });

    // Assert: parada, cada plaquinha é só o ▲
    expect(rises.map((m) => [m.querySelector('.sobe')!.textContent, icons(m)]), 'plaquinha com mais que o ▲').toEqual(rises.map(() => ['▲', 0]));
    expect(rises.every((m) => /Sobe: /.test(m.getAttribute('aria-label') ?? '')), 'o nome diz o que sobe').toBe(true);

    // Act: escolher uma mostra os ícones dela (e só dela)
    const i = shelf().findIndex((m, k, all) => m.querySelector('.sobe') && all[k + 1]?.querySelector('.sobe'));
    expect(i, 'duas seguidas que sobem').toBeGreaterThanOrEqual(0);
    await userEvent.click(shelf()[i]!);
    await waitFor(() => (shelf()[i]!.getAttribute('aria-pressed') === 'true' ? true : null));

    // Assert
    expect(icons(shelf()[i]!), 'a escolhida mostra os ícones').toBeGreaterThan(0);
    expect(shelf().filter((_, k) => k !== i && k !== i + 1).map(icons).every((n) => n === 0), 'só a escolhida mostra').toBe(true);

    // Act: Tab leva o foco do teclado à seguinte
    shelf()[i]!.focus();
    await userEvent.keyboard('{Tab}');
    shelf()[i]!.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 150));
    await page.screenshot({ path: `../../art/raw/telas2/insignias-setas-${tela}-foco.png` });

    // Assert
    expect(document.activeElement, 'o foco foi à seguinte').toBe(shelf()[i + 1]);
    expect(icons(shelf()[i + 1]!), 'a em foco mostra os ícones').toBeGreaterThan(0);
  });
});

/** Herói no nível 34 com a barra cheia e Insígnias das três famílias (uma que não cabe, uma que depende de choque). */
function insState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const ch = g.char!;
  ch.level = 34;
  ch.progress.cleared.push('z1', 'z2');
  g.syncSlots(ch);
  ch.skillPoints = 16;
  const main = ch.loadout[0]!;
  for (let i = 0; i < 6; i++) g.apply({ type: 'allocNode', nodeId: main });
  const skills = DATA.classes.classes.find((k) => k.id === ch.classId)!.skills;
  (['area', 'buff', 'ultimate'] as const).forEach((kind, k) => {
    const id = skills.find((x) => x.kind === kind)!.id;
    for (let i = 0; i < [2, 4, 1][k]!; i++) g.apply({ type: 'allocNode', nodeId: id });
    g.apply({ type: 'setLoadout', slot: k + 1, skillId: id });
  });
  const grant: [string, number][] = [['brutality', 2], ['wide', 1], ['execute', 1], ['haste', 3], ['conv_fire', 2], ['conv_cold', 1], ['spark', 1], ['fuse', 1], ['embers', 1], ['stun', 1]];
  for (const [id, n] of grant) g.eco.grant(`ins:${id}`, n, 'teste');
  g.apply({ type: 'setInsignia', skillId: main, index: 0, insigniaId: 'brutality' });
  return buildState(g, []);
}

function mount(state: StateSnapshot): void {
  openWindow.value = 'skills';
  render(
    <RuntimeProvider value={{ client: client(), sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={(id) => (id === 'skills' ? <SkillsSubtitle state={state} /> : null)}>
        {() => <SkillsScreen state={state} />}
      </HeroScreen></div>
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

function client(): GameClient {
  return {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (_cmd: Command): Promise<CommandResult> => Promise.resolve({ ok: true }),
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
}

/** Só os que aparecem (a folha fechada e o "Fechar" do computador ficam de fora). */
function visible(els: HTMLElement[]): HTMLElement[] {
  return els.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; });
}

/** Caixa de cada elemento, arredondada e medida a partir da própria raiz (a rolagem da vista não conta). */
function boxes(root: HTMLElement): string[] {
  const o = root.getBoundingClientRect();
  return [root, ...root.querySelectorAll('*')].map((e) => {
    const r = e.getBoundingClientRect();
    return [Math.round(r.x - o.x), Math.round(r.y - o.y), Math.round(r.width), Math.round(r.height)].join(',');
  });
}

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
