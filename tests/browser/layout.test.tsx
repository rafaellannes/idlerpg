import { afterEach, describe, expect, it, vi } from 'vitest';
import { Assets } from 'pixi.js';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal, type Signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { GoalView, StateSnapshot } from '../../src/bridge/snapshots';
import type { MapReport } from '../../src/sim/game';
import { names, setLang, t, tList } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { EQUIP_SLOTS } from '../../src/sim/state';
import { generateItem } from '../../src/sim/items';
import { Game, newGameState } from '../../src/sim/game';
import { buildState, insigniaParams } from '../../src/sim/snapshot';
import { buildFrame, roomView } from '../../src/sim/snapshot';
import { Arena, ARENA_H, ARENA_W } from '../../src/render/arena';
import { fitViewport, PAN_KEEP, roomRect } from '../../src/render/viewport';
import arautoUrl from '../../src/assets/sprites/arauto.png';
import { RoomSender } from '../../src/worker/roomSender';
import type { FrameSnapshot } from '../../src/bridge/snapshots';
import { BottomBlock, Chronicle, GUIDE_IDLE_MS, GuideBubble, HeroCard, MenuDock, RightColumn, RoomTrail, ZoneBoss } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { subtitleOf } from '../../src/ui/heroSubtitle';
import { DeathCard, Toasts } from '../../src/ui/hud';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { pushToasts, toastList } from '../../src/ui/toasts';
import { chronicle } from '../../src/ui/chronicle';
import { userEvent } from 'vitest/browser';
import { BenchPanel, BenchPocket, REVEAL_MS, pickTool, resetBenchTool } from '../../src/ui/panels/bench';
import { MerchantPanel, MerchantPocket, resetMerchant } from '../../src/ui/panels/merchant';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { HUD_MIN_H, hudLayout, isPortrait, portraitScale } from '../../src/ui/layout';
import { TalentsScreen } from '../../src/ui/panels/talents';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { AttributesPanel } from '../../src/ui/panels/attributes';
import { Opening } from '../../src/ui/opening';
import { makeItem } from '../sim/helpers';
import { generateUnique } from '../../src/sim/items';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

// Layout com o CSS de verdade no Chromium: o que o happy-dom não mede (transbordo, botão coberto por outro).

afterEach(() => {
  render(null, host());
  // o que hudBoxFor põe no <html> não pode vazar para o teste seguinte (o --box-w de 1440 px de um teste de computador
  // deixava a caixa do HUD de um teste de celular com 1440 px, e o hud-estreito subia a barra do menu)
  document.documentElement.classList.remove('hud-estreito', 'hud-baixo');
  for (const v of ['--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
});

describe('Talentos no navegador (esqueleto aprovado: árvore, Votos, Redistribuir, tirar ponto)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it.each([
    { tela: 'celular', w: 360, h: 780 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'computador-pequeno', w: 1024, h: 768 },
    { tela: 'computador', w: 1440, h: 900 },
  ])('os 66 talentos, o "−" dos comprados e os botões do topo cabem na tela e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange: pontos nos 3 ramos e 4 livres
    await page.viewport(w, h);
    portraitFor(w, h);
    mountTalents(talentState((g) => { spend(g, 'fury', 9); spend(g, 'iron', 4); spend(g, 'blood', 2); g.char!.talentPoints = 4; }));
    await waitFor(() => document.querySelector('.tal-no'));
    await settleTalents();
    await userEvent.hover(document.querySelector<HTMLElement>('.tal-dica')!); // o ponteiro longe dos talentos: captura sem carta
    await page.screenshot({ path: `../../art/raw/telas2/talentos-com-pontos-${tela}.png` });

    // Act: em pé, um ramo por vez (passa por cada aba com um clique de verdade)
    const tabs = [...document.querySelectorAll<HTMLElement>('.tal-abas [role=tab]')];
    const seen = new Set<string>();
    const problems: string[] = [];
    const check = () => {
      const nodes = [...document.querySelectorAll<HTMLElement>('.tal-no')];
      for (const n of nodes) seen.add(n.dataset.no ?? '');
      const minus = [...document.querySelectorAll<HTMLElement>('.tal-tira')];
      problems.push(...outside([...nodes, ...minus]), ...covered([...nodes, ...minus]));
      return minus.length;
    };
    let minus = 0;
    if (tabs.length) {
      for (const tab of tabs) { await userEvent.click(tab); await settleTalents(); minus += check(); }
    } else minus = check();
    const top = [...document.querySelectorAll<HTMLElement>('.tal-topo button, .tal-abas button')];

    // Assert
    expect(isPortrait(w, h) ? tabs.length : 0).toBe(tabs.length);
    expect(seen.size).toBe(DATA.classes.classes[0]!.nodes.length);
    expect(minus).toBeGreaterThan(0);
    expect(problems).toEqual([]);
    expect(outside(top)).toEqual([]);
    expect(covered(top)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  it.each([
    { tela: 'celular pequeno', w: 360, h: 740 },
    { tela: 'tablet em pé', w: 768, h: 1024 },
    { tela: 'computador', w: 1440, h: 900 },
  ])('o botão IA do herói abre as 2 vagas de poção, que cabem na largura e recebem o clique ($tela)', async ({ w, h }) => {
    // Arrange: cinto de 2 vagas, uma com Fúria no gatilho "vida" (mostra tipo, gatilho e limite)
    await page.viewport(w, h);
    portraitFor(w, h);
    mountTalents(talentState((g) => {
      g.char!.equipment.belt = makeItem({ baseId: 'plate_belt', rarity: 0, ilvl: 30 });
      g.char!.ai = { ...g.char!.ai, potions: [{ type: 'fury', trigger: 'life', at: 0.6 }] };
      g.touch();
    }));

    // Act
    await userEvent.click((await waitFor(() => [...document.querySelectorAll<HTMLElement>('.tal-topo button')].find((b) => b.textContent === 'IA do herói')))!);
    const options = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.ai-pocoes [role=radio]')]; return l.length ? l : null; });

    // Assert: Cura (4 limites) + vaga 1 (vazia e os tipos, os gatilhos, 4 limites) + vaga 2 (vazia e os tipos)
    const types = DATA.potions.types.length + 1;
    expect(options.length).toBe(4 + types + DATA.potions.triggers.length + 4 + types);
    expect(outside(options)).toEqual([]);
    expect(covered(options)).toEqual([]);
  });

  it('capturas: árvore vazia, com Voto feito, aviso de conflito do Voto e tirar ponto bloqueado (com o motivo do worker)', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };

    // Act 1: vazia (nível 1, nenhum ponto)
    mountTalents(talentState());
    await waitFor(() => document.querySelector('.tal-no'));
    await settleTalents();
    await userEvent.hover(document.querySelector<HTMLElement>('.tal-dica')!);
    await page.screenshot({ path: '../../art/raw/telas2/talentos-vazia-computador.png' });
    const emptyPocket = document.querySelector('.tal .poco .conta')?.textContent ?? '';
    render(null, host());

    // Act 2: Voto feito (Bastião), a fraqueza à vista na lista de Votos
    mountTalents(talentState((g) => { vowReadyIn(g, 'vow_bastion'); g.apply({ type: 'allocNode', nodeId: 'vow_bastion' }); g.char!.talentPoints = 2; }));
    await waitFor(() => document.querySelector('.tal-no'));
    await settleTalents();
    await userEvent.hover(document.querySelector<HTMLElement>('.tal-dica')!);
    await page.screenshot({ path: '../../art/raw/telas2/talentos-com-voto-computador.png' });
    const vowList = document.querySelector('.tal-votos')?.textContent ?? '';
    render(null, host());

    // Act 3: Mão Firme com pontos em Crítico: a carta e a confirmação avisam o que deixa de valer
    mountTalents(talentState((g) => vowReadyIn(g, 'vow_steady_hand')), c);
    const steady = (await waitFor(() => document.querySelector<HTMLElement>('.tal-no[data-no="vow_steady_hand"]')))!;
    await settleTalents();
    await userEvent.hover(steady);
    const warnCard = (await waitFor(() => document.getElementById('carta-talento')))!;
    await page.screenshot({ path: '../../art/raw/telas2/talentos-voto-conflito-computador.png' });
    const warnText = warnCard.textContent ?? '';
    const cardBox = warnCard.getBoundingClientRect();
    await userEvent.click(steady);
    const modal = (await waitFor(() => document.querySelector<HTMLElement>('.tal-voto')))!;
    await allFonts();
    await page.screenshot({ path: '../../art/raw/telas2/talentos-voto-conflito-confirmar-computador.png' });
    const modalText = modal.textContent ?? '';
    const sentBeforeConfirm = sent.length;
    render(null, host());

    // Act 4: tirar 1 ponto de Bruto, que segura a Precisão no anel: o "−" diz por quê e nada vai ao worker
    sent.length = 0;
    mountTalents(talentState((g) => { spend(g, 'fury', 0, ['brute', 'brute', 'brute', 'precision']); }), c);
    const minus = (await waitFor(() => document.querySelector<HTMLElement>('.tal-no[data-no="brute"] + .tal-tira')))!;
    await settleTalents();
    await userEvent.hover(minus);
    await userEvent.click(minus);
    const lockCard = (await waitFor(() => document.getElementById('carta-talento')))!;
    await allFonts();
    await page.screenshot({ path: '../../art/raw/telas2/talentos-tirar-bloqueado-computador.png' });
    const lockBox = lockCard.getBoundingClientRect();
    const bruteBox = document.querySelector<HTMLElement>('.tal-no[data-no="brute"]')!.getBoundingClientRect();
    const minusBox = minus.getBoundingClientRect();

    // Assert
    expect(emptyPocket).toContain('nenhum ponto');
    expect(vowList).toContain('Bastião');
    expect(warnText).toMatch(/pontos em Crítico deixam de valer/);
    expect(cardBox.left >= 0 && cardBox.right <= innerWidth && cardBox.top >= 0 && cardBox.bottom <= innerHeight).toBe(true);
    expect(modalText).toMatch(/pontos em Crítico deixam de valer/);
    expect(sentBeforeConfirm).toBe(0);
    expect(minus.classList.contains('nao')).toBe(true);
    expect(minus.getAttribute('aria-label')).toMatch(/^Tirar 1 ponto de Bruto: O anel 1 do ramo fecharia/);
    expect(lockCard.textContent).toContain('Precisão');
    // a carta fica ao lado do "−" e do nó dele, sem cobrir nenhum dos dois, e dentro da tela
    const apart = (a: DOMRect, b: DOMRect) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
    expect(apart(lockBox, bruteBox) && apart(lockBox, minusBox)).toBe(true);
    expect(lockBox.left >= 0 && lockBox.right <= innerWidth && lockBox.top >= 0 && lockBox.bottom <= innerHeight).toBe(true);
    expect(sent).toEqual([]);
  });
});

describe('abertura e escolha do herói (F8): nada passa da tela e todo controle visível recebe o clique', () => {
  it.each([
    { w: 360, h: 640 }, { w: 360, h: 780 }, { w: 390, h: 844 }, { w: 768, h: 1024 }, { w: 820, h: 1180 },
    { w: 1024, h: 768 }, { w: 1280, h: 720 }, { w: 1440, h: 900 }, { w: 1920, h: 1080 },
  ])('$w×$h, na lista e na criação', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    for (const name of ['Isolda', 'Brígida', 'Aldegundes Brasaferro IV']) g.apply({ type: 'createChar', name, skipCampaign: false });
    const state = { ...buildState(g, []), canSkipCampaign: true };
    render(<RuntimeProvider value={{ client: client(), sfx: null }}><Opening state={state} /></RuntimeProvider>, host());
    await waitFor(() => document.querySelector('.ab-heroi'));
    await allFonts();

    // Act
    const visible = () => [...document.querySelectorAll<HTMLElement>('.abertura button:not(:disabled), .abertura input')].filter((el) => el.getClientRects().length > 0);
    const list = { outside: outside(visible()), covered: covered(visible()), wide: document.documentElement.scrollWidth };
    await userEvent.click(document.querySelector<HTMLElement>('.ab-novo')!);
    await new Promise((r) => requestAnimationFrame(r));
    const create = { outside: outside(visible()), covered: covered(visible()), wide: document.documentElement.scrollWidth };

    // Assert
    expect(list).toEqual({ outside: [], covered: [], wide: w });
    expect(create).toEqual({ outside: [], covered: [], wide: w });
  });
});

describe('modo em pé (classe .retrato no <html>)', () => {
  afterEach(() => document.documentElement.classList.remove('retrato'));

  it('a página usa a largura toda: as regras do retrato da heroína não podem valer para o <html>', async () => {
    // Arrange
    await page.viewport(768, 1024);

    // Act
    document.documentElement.classList.add('retrato'); // como o App faz no celular e no tablet em pé
    const html = document.documentElement.getBoundingClientRect().width;
    const body = document.body.getBoundingClientRect().width;

    // Assert
    expect(html).toBe(innerWidth);
    expect(body).toBe(innerWidth);
  });
});

describe('janelas sem controle nativo do navegador (skill game-ui)', () => {
  afterEach(() => document.documentElement.classList.remove('retrato'));

  it.each([
    { nome: 'Opções', Panel: SettingsPanel },
    { nome: 'Filtro', Panel: FilterPanel },
    { nome: 'Mapas', Panel: MapsPanel },
    { nome: 'Atributos', Panel: AttributesPanel },
  ])('$nome: nenhum select, caixa de marcar, rádio, range ou número, e os controles do kit cabem no celular', async ({ nome, Panel }) => {
    // Arrange
    await page.viewport(360, 740);
    document.documentElement.classList.add('retrato');
    const state = hero((g) => { g.apply({ type: 'setFilter', preset: 'custom' }); });

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="janela" style={{ position: 'static', maxWidth: '100vw' }}><div class="janela-corpo"><Panel state={state} /></div></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.janela-corpo > *'));
    const natives = document.querySelectorAll('select, input[type=checkbox], input[type=radio], input[type=range], input[type=number]');
    const controls = [...document.querySelectorAll<HTMLElement>('.escolha button, .chave, .corrente, .passo button')];
    await page.screenshot({ path: `../../art/raw/telas2/controles-${nome}.png`, element: document.querySelector<HTMLElement>('.janela')! });

    // Assert
    expect(natives.length).toBe(0);
    expect(outside(controls)).toEqual([]);
  });
});

describe('HUD no celular em pé', () => {
  afterEach(() => { document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it('a rota do mapa e o objetivo terminam acima da barra de skills (o objetivo ficava embaixo dela)', async () => {
    // Arrange
    await page.viewport(375, 812);
    document.documentElement.classList.add('retrato');
    document.documentElement.style.setProperty('--k', String(portraitScale(375)));
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const c = client();
    c.hud.value = buildFrame(g)!;
    const state = buildState(g, []);

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><RightColumn state={state} /><BottomBlock state={state} /></div></div>
      </RuntimeProvider>,
      host(),
    );
    const right = (await waitFor(() => document.querySelector<HTMLElement>('.objetivo-hud')))!.getBoundingClientRect();
    const bar = (await waitFor(() => document.querySelector<HTMLElement>('.barra-skills, .hab')))!.getBoundingClientRect();

    // Assert
    expect(right.bottom).toBeLessThanOrEqual(bar.top);
  });
});

describe('objetivo de quem está preso no Pátio (teste do usuário, 1b)', () => {
  afterEach(() => { document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it.each([
    { tela: '360-menu-2-linhas', w: 360, h: 780, retrato: true, abas: 9 },
    { tela: '360-menu-1-linha', w: 360, h: 780, retrato: true, abas: 7 },
    { tela: '390-menu-2-linhas', w: 390, h: 844, retrato: true, abas: 9 },
    { tela: '390-menu-1-linha', w: 390, h: 844, retrato: true, abas: 7 },
    { tela: '1440', w: 1440, h: 900, retrato: false, abas: 9 },
  ])('a dica e o caminho para ficar mais forte aparecem inteiros e recebem o toque, acima da barra de skills ($tela)', async ({ tela, w, h, retrato, abas }) => {
    // Arrange
    await page.viewport(w, h);
    if (retrato) {
      document.documentElement.classList.add('retrato');
      document.documentElement.style.setProperty('--k', String(portraitScale(w)));
    }
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'skipOnboarding' });
    g.char!.progress.cleared.push('z1');
    g.char!.awaitChecks = 'z1';
    // Material para a Reforja numa peça Encantada vestida e ouro para uma compra: os dois caminhos aparecem.
    g.char!.equipment.helm = generateItem({ id: 'elmo', seed: 11, ilvl: 1, rarity: 1, slot: 'helm', src: 'teste', tick: 0, era: 1 });
    g.eco.grant('reforge', 2, 'teste');
    g.eco.grant('gold', 100_000, 'teste');
    g.tick();
    const c = client();
    c.hud.value = buildFrame(g)!;
    const state = buildState(g, []);

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz">
          <MenuDock state={state} tabs={TAB_ORDER.slice(0, abas)} dots={{}} counts={{}} /><RightColumn state={state} /><BottomBlock state={state} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    const box = (await waitFor(() => document.querySelector<HTMLElement>('.objetivo-hud .objective')))!;
    const bar = (await waitFor(() => document.querySelector<HTMLElement>('.barra-skills, .hab')))!.getBoundingClientRect();
    await page.screenshot({ path: `../../art/raw/telas2/objetivo-preso-${tela}.png` });

    // Assert
    expect(state.objective.key).toBe('obj.zoneHeld');
    expect(box.textContent).toMatch(/Para ir ao Salão da Geada/);
    expect(box.textContent).toMatch(/—/);
    expect(box.scrollHeight).toBeLessThanOrEqual(box.clientHeight + 1);
    expect(document.querySelector<HTMLElement>('.objetivo-hud')!.getBoundingClientRect().bottom).toBeLessThanOrEqual(bar.top);
    // No celular, só o melhor caminho; no computador, os dois.
    const caminhos = [...document.querySelectorAll<HTMLElement>('button.objetivo-caminho')].filter((b) => b.offsetParent !== null);
    expect(caminhos).toHaveLength(retrato ? 1 : 2);
    for (const botao of caminhos) {
      const r = botao.getBoundingClientRect();
      expect(r.left).toBeGreaterThanOrEqual(0);
      expect(r.right).toBeLessThanOrEqual(w);
      expect(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')).toBe(botao);
    }
  });
});


describe('HUD no celular em pé com 9 ou mais telas (o Mercador na barra, com a marca do Errante)', () => {
  afterEach(() => { document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it.each([
    { tela: '360', w: 360, h: 780 },
    { tela: '375', w: 375, h: 812 },
    { tela: '390', w: 390, h: 844 },
  ])('a barra vira duas fileiras, todo botão cabe e recebe o toque, e a rota, a barra de skills e a barra do menu não se cobrem ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.add('retrato');
    document.documentElement.style.setProperty('--k', String(portraitScale(w)));
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.tick();
    const c = client();
    c.hud.value = buildFrame(g)!;
    const state = buildState(g, []);

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz">
          <MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{ merchant: 3 }} /><RightColumn state={state} /><BottomBlock state={state} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    await fontsLoaded();
    const buttons = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('nav.menu button')]; return l.length === TAB_ORDER.length ? l : null; });
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/hud-9-telas-${tela}.png` });
    const route = document.querySelector<HTMLElement>('.objetivo-hud')!.getBoundingClientRect();
    const bar = document.querySelector<HTMLElement>('.barra-skills, .hab')!.getBoundingClientRect();
    const dock = document.querySelector<HTMLElement>('nav.menu')!.getBoundingClientRect();
    const seal = document.querySelector<HTMLElement>('nav.menu .selo')!.getBoundingClientRect();

    // Assert
    expect(TAB_ORDER.length).toBeGreaterThanOrEqual(9);
    expect(outside(buttons)).toEqual([]);
    expect(covered(buttons)).toEqual([]);
    expect(Math.round(dock.height)).toBeGreaterThan(80);
    expect(route.bottom).toBeLessThanOrEqual(bar.top);
    expect(bar.bottom).toBeLessThanOrEqual(dock.top);
    expect(seal.right).toBeLessThanOrEqual(innerWidth);
  });
});

describe('rota do mapa no navegador', () => {
  afterEach(() => { document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it('as marcas de raro e de evento de cada sala cabem na caixa da rota', async () => {
    // Arrange
    await page.viewport(1280, 720);
    setLang('pt-BR');
    const plan = [
      { boss: false, rares: 0, events: [] },
      { boss: false, rares: 2, events: ['coffer'] },
      { boss: false, rares: 1, events: ['shrine', 'rupture'] },
      { boss: false, rares: 0, events: [] },
      { boss: true, rares: 0, events: [] },
    ];
    render(<div class="direita" style={{ position: 'fixed', right: '8px', top: '40px', ['--k' as string]: '1' }}><RoomTrail room={1} rooms={5} seconds={95} kills={31} foes={{ left: 4, total: 11 }} plan={plan} /></div>, host());

    // Act
    const box = (await waitFor(() => document.querySelector<HTMLElement>('.trilha-caixa')))!;
    const marks = [...document.querySelectorAll<HTMLElement>('.sala-conteudo img, .sala-raro')];
    await page.screenshot({ path: '../../art/raw/telas2/rota-do-mapa.png', element: box });

    // Assert
    const r = box.getBoundingClientRect();
    expect(marks.length).toBe(5);
    expect(marks.filter((m) => { const q = m.getBoundingClientRect(); return q.left < r.left || q.right > r.right; })).toEqual([]);
  });

  // Axe nas capturas do tablet deitado (aria-prohibited-attr): o nome do que há na sala ficava num <span> sem papel, que
  // não aceita aria-label (o leitor de tela pode ignorá-lo). Com role=img o nome vale.
  it('o que há em cada sala tem nome num papel que aceita nome (role=img), para o leitor de tela', async () => {
    // Arrange
    await page.viewport(1280, 720);
    setLang('pt-BR');
    const plan = [
      { boss: false, rares: 0, events: [] },
      { boss: false, rares: 2, events: ['coffer'] },
      { boss: false, rares: 1, events: ['shrine', 'rupture'] },
      { boss: true, rares: 0, events: [] },
    ];

    // Act
    render(<div class="direita" style={{ position: 'fixed', right: '8px', top: '40px', ['--k' as string]: '1' }}><RoomTrail room={2} rooms={4} seconds={95} kills={31} foes={{ left: 4, total: 11 }} plan={plan} /></div>, host());
    await waitFor(() => document.querySelector('.trilha-caixa'));
    const comNome = [...document.querySelectorAll<HTMLElement>('[aria-label]')].filter((e) => e.closest('.trilha-caixa'));
    const marcas = [...document.querySelectorAll<HTMLElement>('.sala-conteudo:not(.vazio)')];

    // Assert: toda marca com conteúdo tem nome, e nenhum nome fica num span ou div sem papel
    expect(marcas.length).toBe(2);
    expect(marcas.map((m) => [m.getAttribute('role'), (m.getAttribute('aria-label') ?? '').length > 0])).toEqual([['img', true], ['img', true]]);
    expect(comNome.filter((e) => ['SPAN', 'DIV', 'I', 'B'].includes(e.tagName) && !e.getAttribute('role')).map((e) => e.outerHTML.slice(0, 60))).toEqual([]);
  });

  // Coordenação (capturas de 1440 do master): com a sala atual vizinha da última, "Você está aqui" encostava em "Saída" e
  // virava "Você está aquiSaída"
  it.each([
    { tela: '1440×900', w: 1440, h: 900, dpr: 1 },
    { tela: '1280×720', w: 1280, h: 720, dpr: 1 },
    { tela: '360×780 em pé', w: 360, h: 780, dpr: 2 },
  ])('nenhum texto do cartão das salas encosta em outro, em qualquer sala de rotas de 2 a 6 salas ($tela)', async ({ w, h, dpr }) => {
    // Arrange
    await page.viewport(w, h);
    hudBoxFor(w, h, dpr);
    setLang('pt-BR');
    const casos = [2, 3, 4, 5, 6].flatMap((rooms) => Array.from({ length: rooms }, (_, room) => room)
      .flatMap((room) => [true, false].map((bossRoom) => ({ rooms, room, bossRoom }))));
    const juntos: string[] = [];

    // Act
    for (const { rooms, room, bossRoom } of casos) {
      const plan = Array.from({ length: rooms }, (_, i) => ({ boss: bossRoom && i === rooms - 1, rares: i % 2, events: i === 1 ? ['coffer'] : [] }));
      render(<div class="hud-raiz"><div class="direita"><RoomTrail room={room} rooms={rooms} bossRoom={bossRoom} seconds={95} kills={31} foes={{ left: 23, total: 29 }} wave={{ n: 2, of: 3 }} plan={plan} /></div></div>, host());
      await allFonts();
      const box = document.querySelector<HTMLElement>('.trilha-caixa')!;
      const textos = [...box.querySelectorAll<HTMLElement>('*')]
        .filter((e) => visivel(e) && [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== ''))
        .map((e) => { const q = document.createRange(); q.selectNodeContents(e); return { e, t: e.textContent!.trim(), r: q.getBoundingClientRect() }; });
      for (const [i, a] of textos.entries()) for (const b of textos.slice(i + 1)) {
        if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
        // menos de 4 px entre as letras na mesma altura também junta as palavras
        const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ox > -4 && oy > 0.5) juntos.push(`${rooms} salas, na ${room + 1}${bossRoom ? ' (chefe)' : ''}: "${a.t}" × "${b.t}"`);
      }
    }

    // Assert
    expect(juntos).toEqual([]);
  });

  it.each([
    { tela: '360', w: 360, h: 780, texto: 'Faltam 23 de 29' },
    { tela: '768', w: 768, h: 1024, texto: 'Onda 2 de 3 · Faltam 23 de 29 inimigos nesta sala' },
  ])('em pé, a rota mais longa (6 salas, chefe, onda) fica numa linha e o contador aparece inteiro ($tela)', async ({ w, h, texto }) => {
    // Arrange
    await page.viewport(w, h);
    portraitFor(w, h);
    setLang('pt-BR');
    const plan = Array.from({ length: 6 }, (_, i) => ({ boss: i === 5, rares: i === 3 ? 1 : 0, events: i === 1 ? ['coffer'] : [] }));

    // Act
    render(<div class="hud-raiz"><div class="direita"><RoomTrail room={2} rooms={6} seconds={95} kills={31} foes={{ left: 23, total: 29 }} wave={{ n: 2, of: 3 }} plan={plan} /></div></div>, host());
    const box = (await waitFor(() => document.querySelector<HTMLElement>('.trilha-caixa')))!;
    const meter = box.querySelector<HTMLElement>('.trilha-inimigos')!;
    await allFonts();

    // Assert
    expect(box.getBoundingClientRect().height).toBeLessThanOrEqual(36);
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth + 1);
    expect(meter.scrollWidth).toBeLessThanOrEqual(meter.clientWidth + 1);
    expect(meter.innerText.trim()).toBe(texto);
    expect(meter.getAttribute('aria-label')).toBe('Faltam 23 de 29 inimigos nesta sala');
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

describe('Bancada no navegador (prateleira, bigorna, carta, prévia, números, peças)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetBenchTool(); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-1366', w: 1366, h: 768 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('ferramentas, peça, Avivar, botão de usar e peças cabem na largura e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountBench(forgeState((g) => { g.char!.equipment.weapon!.heat = 5; }));
    await fontsLoaded();

    // Act
    const controls = await waitFor(() => {
      const l = [...document.querySelectorAll<HTMLElement>('.bc-ferr, .bc-peca, .bc-avivar, .bc-previa .acao-btn, .bc-pecas .item')];
      return l.length >= 20 ? l : null;
    });
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/bancada-${tela}.png` });

    // Assert
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(cortados(document.querySelector<HTMLElement>('.forja')!)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
  ])('Reforja: os Grampos de cada afixo cabem e recebem o clique; o botão de usar fica à vista ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountBench(forgeState((g) => { g.char!.equipment.weapon!.heat = 9; }));
    await fontsLoaded();
    const reforge = (await waitFor(() => document.querySelector<HTMLElement>('.bc-ferr.f-reforge')))!;

    // Act
    await userEvent.click(reforge);
    const clamps = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.bc-grampo')]; return l.length ? l : null; });
    await page.screenshot({ path: `../../art/raw/telas2/bancada-reforja-${tela}.png` });
    const use = document.querySelector<HTMLElement>('.bc-previa .acao-btn')!.getBoundingClientRect();

    // Assert
    expect(outside(clamps)).toEqual([]);
    expect(covered(clamps)).toEqual([]);
    expect(use.bottom).toBeLessThanOrEqual(innerHeight);
  });

  it('clique de ponteiro de verdade na peça da bigorna usa a ferramenta escolhida', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    const state = forgeState();
    mountBench(state, c);
    const piece = (await waitFor(() => document.querySelector<HTMLElement>('.bc-peca')))!;

    // Act
    await userEvent.click(piece);

    // Assert
    expect(sent).toEqual([{ type: 'craft', recipe: 'polish', itemId: state.bench!.item.id }]);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
  ])('com o mouse numa peça embaixo, a carta fica dentro da tela e não cobre a peça ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountBench(forgeState());
    const tile = (await waitFor(() => document.querySelector<HTMLElement>('.g-bolsa .item')))!;

    // Act
    await userEvent.hover(tile);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('.carta')))!;
    await page.screenshot({ path: `../../art/raw/telas2/bancada-carta-${tela}.png` });

    // Assert
    const c = card.getBoundingClientRect();
    const e = tile.getBoundingClientRect();
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(c.right <= e.left || c.left >= e.right || c.bottom <= e.top || c.top >= e.bottom).toBe(true);
  });

});

describe('Crisol no navegador (vagas, afixos para manter, prévia, peças)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetBenchTool(); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-1366', w: 1366, h: 768 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('vagas, chaves dos afixos, botão de fundir e peças cabem na largura e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange: a espada equipada como base, outra espada como doadora e dois afixos marcados
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountBench(crucibleState());
    await fontsLoaded();
    const shelf = await waitFor(() => [...document.querySelectorAll<HTMLElement>('.bc-ferr')].find((b) => b.textContent?.includes('Crisol')) ?? null);

    // Act
    shelf.click();
    const controls = await waitFor(() => {
      const l = [...document.querySelectorAll<HTMLElement>('.bc-ferr, .cr-vaga-peca, .cr-tirar, button.cr-afixo, .cr-previa .acao-btn, .bc-pecas .item')];
      return l.length >= 20 ? l : null;
    });
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/crisol-${tela}.png` });

    // Assert
    expect(document.querySelectorAll('.cr-vaga.cheia').length).toBe(2);
    expect(document.querySelectorAll('.cr-afixo.marcado').length).toBe(2);
    expect(document.querySelector('.cr-familias')?.textContent).toMatch(/O resto vem de:.*%/);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(cortados(document.querySelector<HTMLElement>('.forja')!)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('depois de fundir, a carta do resultado (veio, novo, não veio) e o botão "Fundir outra vez" cabem ($tela)', async ({ tela, w, h }) => {
    // Arrange: o Crisol montado na tela; depois a fusão de verdade no jogo e o estado novo na mesma tela
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    let g: Game | null = null;
    mountBench(crucibleState((x) => { g = x; }));
    await fontsLoaded();
    (await waitFor(() => [...document.querySelectorAll<HTMLElement>('.bc-ferr')].find((b) => b.textContent?.includes('Crisol')) ?? null)).click();
    await waitFor(() => document.querySelector('.cr-previa .acao-btn'));
    const game = g as unknown as Game;
    const sel = buildState(game, []).crucible.sel;
    expect(game.apply({ type: 'recombine', baseId: sel.baseId!, donorIds: sel.donorIds, keep: sel.keep, confirm: true }).ok).toBe(true);

    // Act
    mountBench(buildState(game, []));
    const controls = await waitFor(() => (document.querySelector('.cr-feito') ? [...document.querySelectorAll<HTMLElement>('.cr-previa .acao-btn, .cr-vaga-peca')] : null));
    await new Promise((r) => setTimeout(r, 300));
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/crisol-resultado-${tela}.png` });

    // Assert
    const fate = buildState(game, []).crucible.last!.fate;
    expect(document.querySelectorAll('.cr-feito .cr-afixo').length).toBe(fate.length);
    expect(document.querySelectorAll('.cr-feito .cr-afixo.caiu').length).toBe(fate.filter((f) => f.outcome === 'lost').length);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
  });
});

describe('peças travadas nas listas (Bancada, Crisol e Mercador): o cadeado da F8 e o motivo', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetBenchTool(); resetMerchant(); });

  /** O que está errado no cadeado: tamanho de origem, escala inteira, nitidez, dentro da peça e sem cobrir a Têmpera. */
  const lockProblems = (img: HTMLImageElement, box: HTMLElement): string[] => {
    const r = img.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const out: string[] = [];
    if (img.naturalWidth !== 16 || img.naturalHeight !== 16) out.push(`natural ${img.naturalWidth}×${img.naturalHeight}`);
    if (r.width !== r.height || r.width % 16 !== 0) out.push(`desenho ${r.width}×${r.height}`);
    if (getComputedStyle(img).imageRendering !== 'pixelated') out.push('borrado');
    if (r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom) out.push('fora');
    if (r.right > innerWidth || r.left < 0) out.push('fora da tela');
    for (const o of box.querySelectorAll<HTMLElement>('.tempera')) {
      const q = o.getBoundingClientRect();
      if (r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) out.push('cobre a Têmpera');
    }
    return out;
  };

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('Bancada e Crisol: a peça travada mostra o cadeado; no Crisol, como doadora, fica apagada com o motivo ($tela)', async ({ tela, w, h }) => {
    // Arrange: uma espada Primorosa travada e temperada na bolsa; a equipada é a base do Crisol
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    let locked = '';
    mountBench(crucibleState((g) => {
      const it = { ...makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 }), locked: true, temper: 2 };
      locked = it.id;
      g.char!.inventory.push(it);
    }));
    await fontsLoaded();
    const tile = () => document.querySelector<HTMLElement>(`.bc-pecas [data-item="${locked}"]`);
    const onBench = await waitFor(() => tile()?.querySelector<HTMLImageElement>('img.cadeado'));
    await waitFor(() => (onBench.complete ? true : null));
    tile()!.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/bancada-travada-${tela}.png` });
    const benchBad = lockProblems(onBench, tile()!);

    // Act
    (await waitFor(() => [...document.querySelectorAll<HTMLElement>('.bc-ferr')].find((b) => b.textContent?.includes('Crisol')) ?? null)).click();
    const inCr = await waitFor(() => (tile()?.classList.contains('fora') ? tile() : null));
    inCr.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/crisol-travada-${tela}.png` });

    // Assert
    expect(benchBad).toEqual([]);
    expect(lockProblems(inCr.querySelector<HTMLImageElement>('img.cadeado')!, inCr)).toEqual([]);
    expect(inCr.getAttribute('aria-label')).toContain('Travado. Peça travada: destrave para usar como doadora');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('Mercador: o desmanche em lote diz com o cadeado quantas travadas ficam, sem empurrar o botão para fora ($tela)', async ({ tela, w, h }) => {
    // Arrange: duas peças da bolsa travadas (uma Comum e uma Encantada)
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountMerchant(merchantState((g) => { g.char!.inventory[0]!.locked = true; g.char!.inventory[1]!.locked = true; }));
    await fontsLoaded();

    // Act
    const marks = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.mc-travadas')]; return l.length === 2 ? l : null; });
    await waitFor(() => (marks.every((m) => m.querySelector<HTMLImageElement>('img')!.complete) ? true : null));
    marks[0]!.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/mercador-travadas-${tela}.png` });
    const rows = marks.map((m) => m.closest<HTMLElement>('.mc-linha')!);
    const buttons = rows.map((li) => li.querySelector<HTMLElement>('button.mc-mini')!);

    // Assert
    expect(marks.map((m) => m.querySelector('.num')!.textContent)).toEqual(['1', '2']);
    expect(marks.flatMap((m) => lockProblems(m.querySelector<HTMLImageElement>('img')!, m.closest<HTMLElement>('.mc-linha')!))).toEqual([]);
    expect(outside([...marks, ...buttons])).toEqual([]);
    expect(covered(buttons)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
});

describe('Bancada: revelação da forja (skill game-feel, "Forge")', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetBenchTool(); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('Reforja: antes, e depois com os afixos novos revelados, o que saiu riscado e o T1 dourado, tudo dentro da carta ($tela)', async ({ tela, w, h }) => {
    // Arrange: a arma Primorosa na bigorna com a Reforja; depois da forja, um dos afixos novos é T1
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    pickTool('reforge');
    let game!: Game;
    const before = forgeState((g) => { game = g; });
    mountBench(before);
    await fontsLoaded();
    const card = await waitFor(() => document.querySelector<HTMLElement>('.bc-carta'));
    card.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/bancada-forja-antes-${tela}.png` });
    const cardBefore = card.getBoundingClientRect().height;
    game.apply({ type: 'craft', recipe: 'reforge', itemId: game.char!.equipment.weapon!.id });
    game.char!.equipment.weapon!.affixes[1]!.tier = 1;
    const after = buildState(game, []);
    const n = after.bench!.last!.reveal.length;

    // Act
    const t0 = performance.now();
    mountBench(after);
    await waitFor(() => (document.querySelectorAll('.bc-revela').length === n ? true : null));
    const took = performance.now() - t0;
    document.querySelector<HTMLElement>('.bc-carta')!.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 120));
    await page.screenshot({ path: `../../art/raw/telas2/bancada-forja-depois-${tela}.png` });

    // Assert
    const box = document.querySelector<HTMLElement>('.bc-carta')!.getBoundingClientRect();
    const rows = [...document.querySelectorAll<HTMLElement>('.bc-revela, .bc-saiu')];
    expect(n).toBeGreaterThan(1);
    expect(took).toBeLessThan(REVEAL_MS * n + 600);
    expect(document.querySelectorAll('.bc-revela.t1').length).toBe(1);
    expect(document.querySelectorAll('.bc-saiu').length).toBe(after.bench!.last!.gone.length > 0 ? 1 : 0);
    // a carta não cresce uma linha por afixo que saiu (eram 5 × 34 px): os que saíram são uma linha só, mais uma linha que
    // pode quebrar em duas
    expect(box.height).toBeLessThanOrEqual(cardBefore + 48);
    expect(rows.filter((r) => { const q = r.getBoundingClientRect(); return q.left < box.left - 1 || q.right > box.right + 1; })).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
});

describe('Prateleira de Insígnias no Mercador (esqueleto prototipo-insignias, "Mercador · Prateleira")', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetMerchant(); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('as três ofertas, os medalhões da troca e os botões cabem na largura, sem cortar texto, e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange: 7 Insígnias da Brutalidade guardadas (a troca aparece)
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountMerchant(merchantState());
    await fontsLoaded();

    // Act
    const shelf = await waitFor(() => document.querySelector<HTMLElement>('.mc-insignias'));
    const offers = [...shelf.querySelectorAll<HTMLElement>('.mc-ins-oferta')];
    const buttons = [...shelf.querySelectorAll<HTMLElement>('.mc-ins-comprar, .mc-ins-troca .ins-medalhao, .mc-ins-troca .btn')];
    const arts = [...shelf.querySelectorAll<HTMLImageElement>('.ins-medalhao img.arte')];
    await waitFor(() => (arts.every((a) => a.complete) ? true : null));
    offers[0]!.scrollIntoView({ block: 'start' });
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/mercador-prateleira-${tela}.png` });
    const clipped = [...shelf.querySelectorAll<HTMLElement>('.mc-ins-nome, .mc-ins-diz, .mc-ins-cabe, .mc-ins-comprar')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 && !encolhido(el)).map((el) => el.textContent);
    const offerBoxes = offers.map((o) => o.getBoundingClientRect());
    const overlap = offerBoxes.some((a, i) => offerBoxes.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    const blurry = arts.filter((a) => getComputedStyle(a).imageRendering !== 'pixelated').length;

    // Assert
    expect(offers).toHaveLength(3);
    expect(outside([...offers, ...buttons])).toEqual([]);
    expect(covered(buttons)).toEqual([]);
    expect(clipped).toEqual([]);
    expect(overlap).toBe(false);
    expect(blurry).toBe(0);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
  // Defeito de 2026-12-12 (1440 × 900, master 1d725445): o cartão da Insígnia do Estopim descia até a faixa do balcão e o
  // "Cabe em" sumia na borda. Agora, fora do retrato, a descrição para em 3 linhas e o "Cabe em" em 1, com reticências e o
  // texto inteiro no título do cartão; o clique no texto abre o resto. Ofertas: a de descrição mais longa de cada família,
  // cabendo nas skills de nome mais longo, uma por espaço da barra.
  it.each([
    { tela: '1440x900', w: 1440, h: 900, abre: true },
    { tela: '1366x768', w: 1366, h: 768, abre: false },
    { tela: '1280x720', w: 1280, h: 720, abre: false },
    { tela: '1024x768', w: 1024, h: 768, abre: false },
    { tela: '360x780', w: 360, h: 780, abre: false },
  ])('nada cortado nos cartões com o texto mais longo ($tela)', async ({ tela, w, h, abre }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    let slots = 0;
    const state = merchantState((g) => { g.run!.events.splice(0); slots = g.char!.loadout.length; });
    const desc = (id: string) => t(`ins.${id}.desc`).length;
    const longest = (['force', 'element', 'trigger'] as const).map((family) => DATA.insignias.insignias.filter((i) => i.family === family)
      .reduce((a, b) => (desc(b.id) > desc(a.id) ? b : a)));
    const fits = [...DATA.skillById.keys()].toSorted((a, b) => names.skill(b).length - names.skill(a).length).slice(0, slots);
    state.shop.shelf.offers = longest.map((i) => ({ id: i.id, family: i.family, params: insigniaParams(i.id), fits }));
    mountMerchant(state);
    await fontsLoaded();
    const column = await waitFor(() => document.querySelector<HTMLElement>('.mc-esquerda'));
    const cards = [...column.querySelectorAll<HTMLElement>('.mc-ins-oferta')];
    await waitFor(() => ([...column.querySelectorAll<HTMLImageElement>('.mc-ins-oferta img')].every((a) => a.complete) ? true : null));
    await page.screenshot({ path: `../../art/raw/telas2/mercador-prateleira-cartao-${tela}.png` });

    // Act: como abre; depois cada cartão rolado até aparecer
    const band = document.querySelector<HTMLElement>('.mc-balcao')!.getBoundingClientRect();
    const view = () => {
      const c = column.getBoundingClientRect();
      return { top: Math.max(c.top, 0), bottom: Math.min(c.bottom, band.top, innerHeight) };
    };
    const atOpen = cards.flatMap((card) => {
      const r = card.getBoundingClientRect();
      const v = view();
      return r.top >= v.top - 1 && r.bottom <= v.bottom + 1 ? [] : [`${card.querySelector('.mc-ins-nome')?.textContent}: ${Math.round(r.top)}–${Math.round(r.bottom)}, à vista ${Math.round(v.top)}–${Math.round(v.bottom)}`];
    });
    const scrolled = cards.flatMap((card) => {
      card.scrollIntoView({ block: 'nearest' });
      const r = card.getBoundingClientRect();
      const v = view();
      const inside = [...card.querySelectorAll<HTMLElement>('.ins-medalhao, .mc-ins-nome, .mc-ins-fam, .mc-ins-texto, .mc-ins-comprar')].filter((k) => {
        const b = k.getBoundingClientRect();
        return b.top < r.top + 2 || b.bottom > r.bottom - 2 || b.left < r.left + 2 || b.right > r.right - 2;
      }).map((k) => k.className);
      const cut = r.top < v.top - 1 || r.bottom > v.bottom + 1 ? [`${Math.round(r.top)}–${Math.round(r.bottom)} fora de ${Math.round(v.top)}–${Math.round(v.bottom)}`] : [];
      return [...cut, ...inside].map((x) => `${card.querySelector('.mc-ins-nome')?.textContent}: ${x}`);
    });
    if (!abre) await page.screenshot({ path: `../../art/raw/telas2/mercador-prateleira-cartao-${tela}-rolada.png` });
    // texto que não cabe só vale com reticências e o texto inteiro no título do cartão
    const hidden = cards.flatMap((card) => [...card.querySelectorAll<HTMLElement>('.mc-ins-nome, .mc-ins-fam, .mc-ins-diz, .mc-ins-cabe')].filter((el) => {
      const fits = el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
      return getComputedStyle(el).overflow !== 'visible' && !fits && !encolhido(el);
    }).map((el) => `${el.className}: ${el.textContent}`));

    // Assert
    expect(cards).toHaveLength(3);
    if (abre) expect(atOpen).toEqual([]);
    expect(scrolled).toEqual([]);
    expect(hidden).toEqual([]);

    // Act + Assert: o clique (ou toque) no texto abre a descrição inteira
    const text = cards[2]!.querySelector<HTMLElement>('.mc-ins-texto');
    expect(text).not.toBeNull();
    await userEvent.click(text!);
    const diz = cards[2]!.querySelector<HTMLElement>('.mc-ins-diz')!;
    expect({ expanded: text!.getAttribute('aria-expanded'), clamped: diz.scrollHeight > diz.clientHeight + 1 }).toEqual({ expanded: 'true', clamped: false });
  });
});

describe('Mercador no navegador (Errante, estoque, aposta, números, balcão)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetMerchant(); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-1366', w: 1366, h: 768 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('ofertas, estoque, espaços da aposta e o balcão cabem na largura e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountMerchant(merchantState());
    await fontsLoaded();

    // Act
    const controls = await waitFor(() => {
      const l = [...document.querySelectorAll<HTMLElement>('.mc-oferta, .mc-peca, .mc-areas button, .mc-espaco, .mercador .acao-btn, .mc-mini')];
      return l.length >= 30 ? l : null;
    });
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/mercador-${tela}.png` });

    // Assert
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(cortados(document.querySelector<HTMLElement>('.mercador')!)).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
  ])('com o mouse numa peça do estoque, a carta fica dentro da tela, não cobre a peça e os números mostram a prévia ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const state = merchantState();
    mountMerchant(state);
    const tile = (await waitFor(() => document.querySelector<HTMLElement>('.mc-peca:not(.vendida)')))!;

    // Act
    await userEvent.hover(tile);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('.carta')))!;
    await page.screenshot({ path: `../../art/raw/telas2/mercador-carta-${tela}.png` });

    // Assert
    const c = card.getBoundingClientRect();
    const e = tile.getBoundingClientRect();
    const d = state.shop.items.find((x) => !x.bought)!.item.cmp!.delta;
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(c.right <= e.left || c.left >= e.right || c.bottom <= e.top || c.top >= e.bottom).toBe(true);
    expect(document.querySelectorAll('.numero .delta:not(.vazia)').length).toBe([d.dps, d.life, d.ehp].filter((v) => v !== 0).length);
  });

  it.each([
    { tela: 'computador-1366', w: 1366, h: 768 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('o botão "Comprar … por N" está à vista desde o começo e recebe o clique de verdade ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    const state = merchantState();
    mountMerchant(state, c);
    await fontsLoaded();
    const first = state.shop.items.find((x) => !x.bought)!;
    const buy = (await waitFor(() => document.querySelector<HTMLElement>('.mc-comprar .acao-btn')))!;

    // Act
    const r0 = buy.getBoundingClientRect();
    const inView = isPortrait(w, h) || (r0.top >= 0 && r0.bottom <= innerHeight && r0.left >= 0 && r0.right <= innerWidth);
    buy.scrollIntoView({ block: 'center' });
    await page.screenshot({ path: `../../art/raw/telas2/mercador-comprar-${tela}.png` });
    await userEvent.click(buy);

    // Assert
    expect(inView).toBe(true);
    expect(outside([buy])).toEqual([]);
    expect(covered([buy])).toEqual([]);
    expect(sent).toEqual([{ type: 'shopBuy', area: state.shop.area, index: first.index }]);
  });

  it('clique de ponteiro de verdade escolhe a peça do estoque e o botão compra essa peça pelo preço dela', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    const state = merchantState();
    mountMerchant(state, c);
    const first = state.shop.items.find((x) => !x.bought)!;
    const tile = (await waitFor(() => document.querySelector<HTMLElement>('.mc-peca:not(.vendida)')))!;

    // Act
    await userEvent.click(tile);
    const buy = (await waitFor(() => document.querySelector<HTMLElement>('.mc-comprar .acao-btn')))!;
    await userEvent.click(buy);

    // Assert
    expect(buy.textContent).toContain(first.price.toLocaleString('pt-BR'));
    expect(sent).toEqual([{ type: 'shopBuy', area: state.shop.area, index: first.index }]);
  });
});

/**
 * Passada do tablet (coordenação, 2026-12-11): 768×1024 e 820×1180 em pé, 1024×768 deitado. Deitado, o 1024 cai entre o
 * celular e o computador: a Bancada dividia 1024 − 300 px de números em três colunas e a carta ficava com uns 200 px,
 * cortando o nome, a Reforja e o botão de usar; o Crisol cortava "Afixos para manter"; a Aposta do Mercador espremia nove
 * espaços de 25 px num painel de 283 px e o último anel passava da borda.
 */
describe('Bancada, Crisol e Mercador no tablet (lista da skill game-ui)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); resetBenchTool(); resetMerchant(); });

  const TABLETS = [
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'tablet-820-em-pe', w: 820, h: 1180 },
    { tela: 'tablet-deitado', w: 1024, h: 768 },
  ];
  const CASOS = TABLETS.flatMap((t) => (['bancada', 'reforja', 'crisol', 'mercador'] as const).map((qual) => ({ ...t, qual })));
  const CONTROLES: Record<(typeof CASOS)[number]['qual'], string> = {
    bancada: '.bc-ferr, .bc-peca, .bc-avivar, .bc-previa .acao-btn, .bc-pecas .item',
    reforja: '.bc-ferr, .bc-peca, .bc-grampo, .bc-previa .acao-btn, .bc-pecas .item',
    crisol: '.bc-ferr, .cr-vaga-peca, .cr-tirar, button.cr-afixo, .cr-previa .acao-btn, .bc-pecas .item',
    mercador: '.mc-oferta, .mc-peca, .mc-areas button, .mc-espaco, .mercador .acao-btn, .mc-mini',
  };

  it.each(CASOS)('$qual em $tela ($w×$h): nada cortado nem mais largo que a tela, todo controle recebe o clique, pixel art inteira', async ({ tela, w, h, qual }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    if (qual === 'mercador') mountMerchant(merchantState());
    else mountBench(qual === 'crisol' ? crucibleState() : forgeState((g) => { g.char!.equipment.weapon!.heat = 9; }));
    await fontsLoaded();
    if (qual === 'reforja') await userEvent.click((await waitFor(() => document.querySelector<HTMLElement>('.bc-ferr.f-reforge')))!);
    if (qual === 'crisol') (await waitFor(() => [...document.querySelectorAll<HTMLElement>('.bc-ferr')].find((b) => b.textContent?.includes('Crisol')) ?? null)).click();

    // Act
    const controls = await waitFor(() => {
      const l = [...document.querySelectorAll<HTMLElement>(CONTROLES[qual])];
      return l.length >= 20 && (qual !== 'reforja' || document.querySelector('.bc-grampo')) && (qual !== 'crisol' || document.querySelector('.cr-previa')) ? l : null;
    });
    await new Promise((r) => setTimeout(r, 200));
    await Promise.all([...document.images].map((i) => i.decode().catch(() => null)));
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `../../art/raw/telas2/tablet/${qual}-${tela}.png` });
    const raiz = document.querySelector<HTMLElement>(qual === 'mercador' ? '.mercador' : '.forja')!;

    // Assert
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    expect(cortados(raiz)).toEqual([]);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    const inteiro = (v: number) => Math.abs(v - Math.round(v)) < 0.02 && v > 0.98;
    const pecas = (await pecasPixelArt(raiz)).filter((p) => p.el.matches(PECAS_DE_ITEM));
    expect(pecas.length).toBeGreaterThan(5);
    expect(pecas.filter((p) => !(inteiro(p.sx) && inteiro(p.sy))).map((p) => `${p.nome} ${p.sx.toFixed(3)}×${p.sy.toFixed(3)}`)).toEqual([]);
  });

  it('Mercador deitado (1024×768): com o mouse numa peça, a carta fica dentro da tela e não cobre a peça', async () => {
    // Arrange
    await page.viewport(1024, 768);
    mountMerchant(merchantState());
    await fontsLoaded();
    const tile = (await waitFor(() => document.querySelector<HTMLElement>('.mc-peca:not(.vendida)')))!;

    // Act
    await userEvent.hover(tile);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('.carta')))!;

    // Assert
    const c = card.getBoundingClientRect();
    const e = tile.getBoundingClientRect();
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(c.right <= e.left || c.left >= e.right || c.bottom <= e.top || c.top >= e.bottom).toBe(true);
  });
});

/** A arte das peças (itens), das ferramentas e dos números nas três telas: a que a skill game-ui pede em escala inteira. */
const PECAS_DE_ITEM = '.bc-peca img, .cr-vaga-peca img, .item img, .mc-cela img, .bc-ferr-icone img, .numero img';

/**
 * Conteúdo cortado na horizontal: caixa que esconde ou rola com conteúdo mais largo que ela, e filho que passa da borda
 * de um quadro (texto que vaza da moldura). O teste de "controle fora da tela" não via isso: o centro do botão seguia
 * à vista e recebia o clique com metade do texto cortado.
 */
/**
 * Texto encolhido de propósito: com reticências (numa linha ou no limite de linhas) e o texto inteiro na dica (`title`) dele ou
 * de um ancestral. O limite de linhas mede uns pixels a mais de largura de rolagem sem cortar nada na largura.
 */
function encolhido(el: HTMLElement): boolean {
  const s = getComputedStyle(el);
  const reticencias = s.webkitLineClamp !== 'none' || s.textOverflow === 'ellipsis';
  return reticencias && (el.closest('[title]')?.getAttribute('title') ?? '').includes(el.textContent!.trim());
}

function cortados(raiz: HTMLElement): string[] {
  const nome = (e: Element) => `${e.tagName.toLowerCase()}.${String(e.className).trim().replace(/\s+/g, '.')}`;
  const out: string[] = [];
  for (const el of [raiz, ...raiz.querySelectorAll<HTMLElement>('*')]) {
    if (!visivel(el) || el instanceof SVGElement || el.matches(".so-leitor")) continue;
    const s = getComputedStyle(el);
    if (s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1 && !encolhido(el)) out.push(`${nome(el)} rola ${el.scrollWidth} em ${el.clientWidth}`);
    // texto mais largo que a própria caixa (vaza por cima da borda sem nada rolar): só blocos com texto direto
    const texto = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '');
    if (texto && s.display !== 'inline' && s.overflowX === 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`${nome(el)} "${el.textContent!.trim().slice(0, 24)}" vaza ${el.scrollWidth} em ${el.clientWidth}`);
  }
  for (const q of raiz.querySelectorAll<HTMLElement>('.bc-ferr, .bc-carta, .bc-previa, .cr-lista, .cr-previa, .mc-errante, .mc-oferta, .mc-aposta, .mc-espaco, .mc-balcao')) {
    if (!visivel(q)) continue;
    // a caixa de conteúdo (sem borda e sem o respiro): a moldura de ferro dos botões é desenhada no respiro de 14 px
    const s = getComputedStyle(q);
    const b = q.getBoundingClientRect();
    const r = { left: b.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), right: b.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight) };
    for (const f of q.querySelectorAll<HTMLElement>('*')) {
      if (!visivel(f) || getComputedStyle(f).position === 'absolute') continue;
      const c = f.getBoundingClientRect();
      if (c.right > r.right + 1 || c.left < r.left - 1) out.push(`${nome(f)} vaza de ${nome(q)}: ${Math.round(c.left)}–${Math.round(c.right)} em ${Math.round(r.left)}–${Math.round(r.right)}`);
    }
  }
  return out;
}

// Helpers

/** Bolsa com metade dos itens (as casas vazias precisam aparecer) e um item novo. */
function fullBagState(): StateSnapshot {
  return buildState(fullBagGame(), []);
}

/** O jogo da bolsa cheia, para montar com o worker de verdade atrás (a comparação de uma peça da bolsa vem dele). */
function fullBagGame(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  // bolsa cheia (60 casas), com as três raridades
  for (let i = 0; i < DATA.config.inventorySize; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  return g;
}

/** Bolsa com só 2 peças (como no começo do jogo: a grade era uma faixa de uma fileira). */
function smallBagState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < 2; i++) g.char!.inventory.push(makeItem({ rarity: 1 }));
  return buildState(g, []);
}

/** Bolsa com itens comuns e um Abrasado desperto (nível 2). */
// ─────────────── arena no celular em pé (cartão das salas em uma linha, objetivo em uma, retrato menor) ───────────────

const SP = DATA.events.special;
const CHANCES = { coffer: DATA.events.coffer.chance, shrine: DATA.events.shrine.chance, ambush: SP.ambush.chance, treasure: SP.treasure.chance, swarm: SP.swarm.chance };
type CenaId = 'patio' | 'enxame' | 'covil-chefe';

/** O mesmo arranjo do GameScreen (App.tsx): arena embaixo de tudo e o HUD por cima, com todas as telas na barra. */
function TelaDoJogo({ st, morte = false, guia = false }: { st: Signal<StateSnapshot>; morte?: boolean; guia?: boolean }) {
  const state = st.value;
  return (
    <main class={`jogo ${state.guide ? `guia-${state.guide.id}` : ''}`}>
      <section class="mundo"><div class="arena-host" /></section>
      <div class="hud-raiz">
        <MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{}} />
        {guia ? <GuideBubble state={state} tabs={TAB_ORDER} /> : null}
        <HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
        {morte ? <DeathCard state={state} /> : null}
      </div>
      <Toasts />
    </main>
  );
}

/** Classe e variáveis como o useHudBox do App, com a densidade da tela (`dpr`) do caso. Devolve a escala do HUD. */
function hudBoxFor(w: number, h: number, dpr = 1): number {
  const { portrait, box, k, wide, low } = hudLayout(w, h, dpr);
  const st = document.documentElement.style;
  document.documentElement.classList.toggle('retrato', portrait);
  document.documentElement.classList.toggle('hud-estreito', !wide);
  document.documentElement.classList.toggle('hud-baixo', low);
  st.setProperty('--box-w', `${box.width}px`);
  st.setProperty('--box-h', `${box.height}px`);
  st.setProperty('--k', String(k));
  return k;
}

function cenaGame(cena: CenaId): Game {
  if (cena === 'enxame') {
    DATA.events.coffer.chance = 0; DATA.events.shrine.chance = 0; SP.ambush.chance = 0; SP.treasure.chance = 0; SP.swarm.chance = 1;
  }
  const g = new Game(newGameState(cena === 'enxame' ? 31 : 5), { zoneLimit: 2 });
  g.apply({ type: 'createChar', name: 'Isolde', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.apply({ type: 'setAutoMode', mode: 'repeat' });
  const c = g.char!;
  c.level = cena === 'patio' ? 6 : 30;
  if (cena === 'enxame') { c.progress.cleared.push('z1'); c.progress.zoneMaps.z2 = 10; c.mapChoice = { zone: 'z2', circle: 0 }; }
  if (cena === 'covil-chefe') { c.progress.cleared.push('z1'); g.s.pendingLair = true; }
  g.tick();
  return g;
}

/**
 * Joga a cena até o momento da captura, com a heroína imortal: no Pátio até o primeiro bando chegar perto; no enxame até
 * as crias saírem (e ficarem vivas); no Covil até o Arauto aparecer na sala do chefe (os de antes caem com um golpe).
 */
async function playCena(cena: CenaId, g: Game, feed: (g: Game) => FrameSnapshot | null, pausa = 60): Promise<void> {
  let after = -1;
  for (let t = 0; t < 9000 && g.run && after !== 0; t++) {
    const run = g.run;
    const m = run.mon;
    const inSwarm = run.events.some((e) => e.id === 'swarm' && e.room === run.roomIndex);
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      if (cena === 'enxame') m.hp[i] = inSwarm ? m.maxHp[i]! : 0.1;
      if (cena === 'covil-chefe') m.hp[i] = run.roomIndex === run.plan.rooms.length - 1 ? m.maxHp[i]! : 0.1;
      if (cena === 'patio') m.hp[i] = m.maxHp[i]!;
    }
    run.hero.hp = run.stats.life;
    g.tick();
    const f = feed(g);
    if (!f) break;
    if (after > 0) { after--; await new Promise((r) => setTimeout(r, pausa)); continue; }
    const near = (k: number) => { for (let i = 0; i < m.n; i++) if (m.alive[i] && Math.hypot(m.x[i]! - run.hero.x, m.y[i]! - run.hero.y) < k) return true; return false; };
    if (cena === 'patio' && near(3)) after = 14;
    if (cena === 'enxame' && inSwarm && f.fx.some((e) => e.t === 'brood')) after = 24;
    if (cena === 'covil-chefe' && f.map.boss) after = 30;
  }
}

/** Zona de cada cena (a arte dela entra antes de jogar). */
const ZONA_DA_CENA: Record<CenaId, string> = { patio: 'z1', enxame: 'z2', 'covil-chefe': DATA.zones.ruptureBoss.id };

/**
 * Máquina carregada: o atlas pedido chega só depois de um atraso injetado, bem depois do kit da sala. O teste nunca
 * espera esse tempo: espera a arte chegar (loadZone). O atraso só põe o atlas por último.
 */
const ATLAS_ATRASO_MS = 2000;
function atrasarAtlas(url: string): void {
  const load = Assets.load.bind(Assets) as (u: string) => Promise<unknown>;
  const late = (u: string) => (u === url ? new Promise((r) => setTimeout(r, ATLAS_ATRASO_MS)).then(() => load(u)) : load(u));
  vi.spyOn(Assets, 'load').mockImplementation(late as unknown as typeof Assets.load);
}

/** Teto de quadros por segundo da arena (0 = sem teto), como numa máquina carregada. */
function setMaxFps(a: Arena, fps: number): void {
  (a as unknown as { app: { ticker: { maxFPS: number } } }).app.ticker.maxFPS = fps;
}

/**
 * Espera quadro a quadro (cada um anda no máximo 0,1 s de arena) até a condição valer. É uma espera por condição, não
 * por tempo. O teto só existe para o teste acabar com uma mensagem clara se a arena parar de desenhar.
 */
async function quadrosAte(ok: () => boolean, teto = 600): Promise<void> {
  for (let q = 0; !ok(); q++) {
    if (q >= teto) throw new Error(`a arena não chegou à condição em ${teto} quadros`);
    await new Promise(requestAnimationFrame);
  }
}

describe('arena no celular em pé (pedido da coordenação: a arena com pelo menos 45% da altura)', () => {
  let arena: Arena | null = null;
  afterEach(() => {
    vi.restoreAllMocks();
    arena?.destroy();
    arena = null;
    DATA.events.coffer.chance = CHANCES.coffer; DATA.events.shrine.chance = CHANCES.shrine;
    SP.ambush.chance = CHANCES.ambush; SP.treasure.chance = CHANCES.treasure; SP.swarm.chance = CHANCES.swarm;
    chronicle.value = [];
    document.documentElement.classList.remove('retrato', 'hud-estreito');
    for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
  });

  const TELAS = [{ tela: '360', w: 360, h: 780 }, { tela: '375', w: 375, h: 812 }, { tela: '768', w: 768, h: 1024 }] as const;
  const CENAS: CenaId[] = ['patio', 'enxame', 'covil-chefe'];
  const CASOS = [
    ...CENAS.flatMap((cena) => TELAS.map((t) => ({ cena, ...t, nota: '', lenta: false }))),
    // Máquina carregada: o atlas do Arauto chega depois do kit da sala, e a arena desenha a 6 quadros por segundo.
    { cena: 'covil-chefe' as CenaId, tela: '360', w: 360, h: 780, nota: ' (máquina carregada: atlas do Arauto atrasado, arena a 6 fps)', lenta: true },
  ];
  it.each(CASOS)('$cena em $tela: arena grande, sala em 2× ou mais, salas numa linha e objetivo enxuto$nota', async ({ cena, tela, w, h, lenta }) => {
    // Arrange
    await page.viewport(w, h);
    hudBoxFor(w, h);
    setLang('pt-BR');
    const g = cenaGame(cena);
    const c = client();
    const st = signal(buildState(g, []));
    c.hud.value = buildFrame(g);
    render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} /></RuntimeProvider>, host());
    const el = await waitFor(() => document.querySelector<HTMLElement>('.arena-host'));
    arena = await Arena.create(el, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
    const rooms = new RoomSender();
    const a = arena;
    let chefeAt = -1;
    const feed = (gg: Game) => {
      const f = buildFrame(gg);
      if (!f) return null;
      rooms.attach(f, () => roomView(gg));
      a.onFrame(f);
      c.hud.value = f;
      if (chefeAt < 0 && f.map.boss) chefeAt = a.debugInfo().time;
      return f;
    };
    if (lenta) atrasarAtlas(arautoUrl);
    // A arte da zona entra antes da cena, como no jogo, onde o Arauto só nasce na última sala do Covil, segundos depois
    // de a primeira pedir a arte. Aqui a cena roda sem pausa até ele aparecer. Sem esta espera, quando o kit da sala
    // chegava antes do atlas dele (máquina carregada), o Arauto ficava sem arte HD, sem clipe de morte e sem corpo, e a
    // checagem da morte falhava de vez em quando.
    await a.loadZone(ZONA_DA_CENA[cena]);

    // Act
    await playCena(cena, g, feed);
    // A câmera anda até o alvo pelo relógio da arena (5/s): com a máquina carregada há menos quadros no mesmo tempo de
    // relógio. Espera 1,5 s de arena desde que o chefe apareceu (sobra menos de 0,1 px), não um tempo fixo.
    if (chefeAt >= 0) await quadrosAte(() => a.debugInfo().time >= chefeAt + 1.5);
    st.value = buildState(g, []);
    await allFonts();
    await new Promise((r) => setTimeout(r, 700));
    await page.screenshot({ path: `../../art/raw/telas2/arena-retrato/${cena}-${tela}${lenta ? '-lenta' : ''}.png` });
    const box = (sel: string) => document.querySelector<HTMLElement>(sel)!.getBoundingClientRect();
    const mundo = box('.mundo');
    const faixa = box('.direita');
    const cartao = box('.trilha-caixa');
    const objetivo = box('.objetivo-hud .objective');
    const falta = document.querySelector('.objetivo-hud .objective-falta') !== null;
    const heroi = box('.heroi');
    const bloco = box('.bloco');
    const nome = box('.nome-zona');
    const chefe = document.querySelector<HTMLElement>('.zona .chefe');

    // Assert: arena com mais de 45% da altura e a sala em 2× (antes 40% e 1×)
    expect(mundo.height / h).toBeGreaterThanOrEqual(0.45);
    expect(a.debugInfo().view).toBeGreaterThanOrEqual(2);
    // as salas numa linha só (o cartão tinha 160 px) e o objetivo em até 2 linhas (4 quando falta algo para passar)
    expect(cartao.height).toBeLessThanOrEqual(36);
    expect(objetivo.height).toBeLessThanOrEqual(falta ? 84 : 44);
    expect(document.querySelector<HTMLElement>('.trilha-caixa')!.scrollWidth).toBeLessThanOrEqual(Math.ceil(cartao.width) + 1);
    // o cartão da heroína menor (tinha 109 px de altura no celular e 169 no tablet)
    expect(heroi.height).toBeLessThanOrEqual(w < 700 ? 76 : 112);
    // de cima para baixo: arena, nome da área na borda dela, a faixa e, logo depois, a barra de skills (sem faixa preta)
    expect(nome.top).toBeLessThan(mundo.bottom);
    expect(faixa.top).toBeGreaterThanOrEqual(nome.bottom);
    expect(faixa.bottom).toBeLessThanOrEqual(bloco.top);
    expect(bloco.top - faixa.bottom).toBeLessThanOrEqual(16);
    // a barra do chefe à vista, por cima do nome da área (antes ficava atrás do cartão das salas), e a câmera com os dois
    // em quadro, longe das bordas (o Arauto ficava cortado na borda direita, com a heroína no centro)
    if (cena === 'covil-chefe') {
      const d = a.debugInfo();
      expect(d.bossOn).toBe(1);
      expect(Math.abs(d.heroSx! - d.bossSx!)).toBeLessThanOrEqual(d.viewW! - 2 * PAN_KEEP);
      for (const sx of [d.heroSx!, d.bossSx!]) {
        expect(sx).toBeGreaterThanOrEqual(PAN_KEEP - 2);
        expect(sx).toBeLessThanOrEqual(d.viewW! - PAN_KEEP + 2);
      }
      const r = chefe!.getBoundingClientRect();
      expect(r.bottom).toBeLessThanOrEqual(nome.top + 1);
      expect(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.chefe')).toBe(chefe);
      // o Arauto com a arte HD: só ela tem o clipe de morte e vira corpo (sem ela, nada abaixo vale)
      expect(d.monstersHd).toBe(d.monsters);
      // o Arauto cai: a câmera fica com a morte dele até o fim, não volta para a heroína no meio dela
      const run = g.run!;
      for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i] && run.mon.tier[i] === 3) run.kill(i);
      g.tick();
      feed(g);
      const killedAt = a.debugInfo().time;
      if (lenta) setMaxFps(a, 6);
      // Lê depois de a câmera andar com o chefe já caído: quadro a quadro até o relógio da arena passar do instante da
      // morte. A pausa de impacto do chefe segura o relógio por 0,09 s, e dois quadros a 60 fps liam a câmera de antes
      // da morte. Cada quadro anda no máximo 0,1 s de arena, então a leitura cai dentro da morte (0,8 s) em qualquer
      // ritmo de quadros.
      await quadrosAte(() => a.debugInfo().time > killedAt);
      const morto = a.debugInfo();
      expect(morto.bossDying).toBeGreaterThan(0);
      expect(morto.bossOn).toBe(1);
      expect(morto.bossSx).toBeGreaterThanOrEqual(PAN_KEEP - 2);
      expect(morto.bossSx).toBeLessThanOrEqual(morto.viewW! - PAN_KEEP + 2);
    }
  });
});

// ─────────────── HUD em escala inteira (pedido da coordenação, achado da F8: 0,84 em 1440×900 borrava a pixel art) ───────────────

/** Uma peça de pixel art do HUD e quantos pixels CSS cada pixel da arte ocupa (com os transforms de todos os ancestrais). */
/** `de`: de onde veio a escala (tamanho natural, caixa, atributos, carregada, transforms dos ancestrais), para a falha dizer a causa. */
interface PecaPx { el: Element; nome: string; sx: number; sy: number; de: string }

/** Os transforms do elemento e dos ancestrais que têm algum (a escala acumulada vem deles). */
function transformsDe(e: Element): string {
  const out: string[] = [];
  for (let a: Element | null = e; a; a = a.parentElement) {
    const t = getComputedStyle(a).transform;
    if (t && t !== 'none') out.push(`${a.tagName.toLowerCase()}.${String(a.className).split(' ')[0]}=${t}`);
  }
  return out.join(' < ') || 'sem transform';
}

/** Escala acumulada dos transforms do elemento e dos ancestrais, sem a rotação (módulo da 1ª coluna de cada matriz). */
function escalaAcumulada(e: Element): number {
  let k = 1;
  for (let a: Element | null = e; a; a = a.parentElement) {
    const s = getComputedStyle(a);
    if (s.transform && s.transform !== 'none') { const m = new DOMMatrixReadOnly(s.transform); k *= Math.hypot(m.a, m.b); }
  }
  return k;
}

function visivel(e: Element): boolean {
  const r = e.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  for (let a: Element | null = e; a; a = a.parentElement) {
    const s = getComputedStyle(a);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
  }
  return true;
}

/** Toda pixel art visível em `raiz`: <img>, moldura (border-image) e fundo com `pixelated` (o retrato da heroína). */
async function pecasPixelArt(raiz: Element): Promise<PecaPx[]> {
  const naturais = new Map<string, Promise<[number, number]>>();
  const natural = (url: string) => {
    if (!naturais.has(url)) {
      naturais.set(url, new Promise((ok, falha) => {
        const i = new Image();
        i.addEventListener('load', () => ok([i.naturalWidth, i.naturalHeight]));
        i.addEventListener('error', () => falha(new Error(`sem imagem: ${url}`)));
        i.src = url;
      }));
    }
    return naturais.get(url)!;
  };
  const urlDe = (v: string) => /url\("?([^")]+)"?\)/.exec(v)?.[1] ?? null;
  const nomeDe = (e: Element, fonte: string) => `${e.parentElement?.className ?? ''} > ${e.tagName.toLowerCase()}.${e.className} [${fonte.split('/').pop()}]`;
  // Espera toda <img> da raiz terminar de carregar: a que ainda carregava ficava fora da conta, sem aviso (máquina
  // carregada; caso "máquina carregada" no HUD em escala inteira). Uma que não carrega nunca vira erro com o nome dela.
  const fim = performance.now() + 5000;
  for (;;) {
    const faltam = [...raiz.querySelectorAll('img')].filter((i) => !(i.complete && i.naturalWidth > 0));
    if (faltam.length === 0) break;
    if (performance.now() > fim) throw new Error(`imagens sem carregar: ${faltam.map((i) => i.getAttribute('src') ?? '(sem endereço)').join(', ')}`);
    await new Promise((r) => setTimeout(r, 30));
  }
  await new Promise((r) => requestAnimationFrame(r));
  const out: PecaPx[] = [];
  for (const e of raiz.querySelectorAll('*')) {
    if (!visivel(e)) continue;
    const s = getComputedStyle(e);
    const k = escalaAcumulada(e);
    if (e instanceof HTMLImageElement && e.complete && e.naturalWidth > 0) {
      const cw = e.offsetWidth - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth) - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      const ch = e.offsetHeight - parseFloat(s.borderTopWidth) - parseFloat(s.borderBottomWidth) - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      // object-fit contain/scale-down: a arte cabe inteira, na mesma escala nos dois eixos
      const fit = s.objectFit === 'contain' || s.objectFit === 'scale-down' ? Math.min(cw / e.naturalWidth, ch / e.naturalHeight, s.objectFit === 'scale-down' ? 1 : Infinity) : null;
      const de = `natural ${e.naturalWidth}×${e.naturalHeight}, caixa ${cw}×${ch}, atributos ${e.getAttribute('width')}×${e.getAttribute('height')}, ajuste ${s.objectFit}, ${transformsDe(e)}`;
      out.push({ el: e, nome: nomeDe(e, e.currentSrc), sx: (fit ?? cw / e.naturalWidth) * k, sy: (fit ?? ch / e.naturalHeight) * k, de });
    }
    if (s.borderImageSource && s.borderImageSource !== 'none') {
      const slice = parseFloat(s.borderImageSlice);
      const w = s.borderImageWidth.split(' ')[0]!;
      const px = w.endsWith('px') ? parseFloat(w) : parseFloat(w) * parseFloat(s.borderTopWidth);
      out.push({ el: e, nome: `${nomeDe(e, urlDe(s.borderImageSource) ?? '')} (moldura)`, sx: (px / slice) * k, sy: (px / slice) * k,
        de: `fatia ${s.borderImageSlice}, largura ${s.borderImageWidth}, ${transformsDe(e)}` });
    }
    const fundo = urlDe(s.backgroundImage);
    if (fundo && s.imageRendering === 'pixelated') {
      const [nw, nh] = await natural(fundo);
      const [bx, by] = s.backgroundSize.split(' ');
      const sx = bx?.endsWith('px') ? parseFloat(bx) / nw : 1;
      const sy = by?.endsWith('px') ? parseFloat(by) / nh : sx;
      out.push({ el: e, nome: `${nomeDe(e, fundo)} (fundo)`, sx: sx * k, sy: sy * k, de: `natural ${nw}×${nh}, tamanho ${s.backgroundSize}, ${transformsDe(e)}` });
    }
  }
  return out;
}

/* As moedas, a aba do Mercador e o conteúdo das salas na rota, que esperavam arte na densidade do HUD, ganharam ícones à
   mão em 1× (F8): agora contam como qualquer outra peça. */
/** Atraso de cada <img> no caso da máquina carregada (o teste não espera esse tempo: espera as imagens carregarem). */
const IMG_ATRASO_MS = 400;

/** Os grupos do HUD na paisagem; os globos saem da barra, então contam à parte. */
const GRUPOS_HUD = ['.heroi', '.zona', '.direita', '.cronica', '.g-vida', '.bloco', '.g-furia', '.g-mana', '.dock', '.hud-raiz .death-card', '.toast'];

describe('HUD em escala inteira (pedido da coordenação: nada de 0,75 em 1440×900; achado da F8)', () => {
  afterEach(() => {
    chronicle.value = [];
    toastList.value = [];
    document.documentElement.classList.remove('retrato', 'hud-estreito', 'hud-baixo');
    for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
  });

  // dpr: a densidade da tela (o teste roda em 1; a conta da escala usa a do caso)
  const TELAS_HUD = [
    { tela: '1280×720', w: 1280, h: 720, dpr: 1 },
    { tela: '1366×641 (notebook 1366×768 a 100%, com as barras do navegador)', w: 1366, h: 641, dpr: 1 },
    { tela: `1280×${HUD_MIN_H} (a menor janela em 1×)`, w: 1280, h: HUD_MIN_H, dpr: 1 },
    { tela: '1366×768', w: 1366, h: 768, dpr: 1 },
    { tela: '1440×900', w: 1440, h: 900, dpr: 1 },
    { tela: '1440×900 com densidade 2', w: 1440, h: 900, dpr: 2 },
    { tela: '1536×864 com densidade 1,25', w: 1536, h: 864, dpr: 1.25 },
    { tela: '1840×1035 (o menor arranjo largo: crônica e cartão ao lado do globo)', w: 1840, h: 1035, dpr: 1 },
    { tela: '1920×1080', w: 1920, h: 1080, dpr: 1 },
    { tela: '3840×2160', w: 3840, h: 2160, dpr: 1 },
    { tela: '768×1024 em pé com densidade 2', w: 768, h: 1024, dpr: 2 },
    { tela: '360×780 em pé com densidade 2', w: 360, h: 780, dpr: 2 },
    { tela: '844×390 celular deitado com densidade 2', w: 844, h: 390, dpr: 2 },
  ];
  // fim-de-mapa: o resumo do mapa (5 s) e o objetivo pequeno do mapa deixam a coluna da direita no maior tamanho
  const CENAS_HUD = ['patio', 'covil-chefe', 'morte', 'fim-de-mapa'] as const;
  const OBJETIVO: GoalView = {
    kind: 'marked', room: 1, done: false,
    rewards: [{ kind: 'material', chance: 0.4 }, { kind: 'bar', chance: 0.35 }, { kind: 'chest', chance: 0.25 }],
    materials: [{ kind: 'polish', amount: 1, chance: 1 }], bar: { have: 2, need: 5, kind: 'ascension', amount: 1 }, chestItems: 2,
  };
  const RESUMO: MapReport = { content: 'z1', ticks: 1240, kills: 41, xp: 5120, gold: 312, items: 4, rewards: [],
    best: { id: 'melhor', baseId: 'broadsword', rarity: 1, name: null, better: true, unique: null } };
  it.each(CENAS_HUD.flatMap((cena) => TELAS_HUD.map((t) => ({ cena, ...t }))))('$cena em $tela: toda pixel art do HUD em escala inteira na tela, sem grupo sobre outro', async ({ cena, tela, w, h, dpr }) => {
    // Arrange: a janela de verdade com o tamanho do caso antes de montar (as regras @media seguem ela, não o hudBoxFor)
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    const k = hudBoxFor(w, h, dpr);
    const low = document.documentElement.classList.contains('hud-baixo');
    setLang('pt-BR');
    const jogo = cena === 'morte' || cena === 'fim-de-mapa' ? 'patio' : cena;
    const g = cenaGame(jogo);
    const c = client();
    c.hud.value = buildFrame(g);
    await playCena(jogo, g, (gg) => { const f = buildFrame(gg); if (f) c.hud.value = f; return f; }, 0);
    if (cena === 'fim-de-mapa' && c.hud.value?.map) c.hud.value = { ...c.hud.value, map: { ...c.hud.value.map, goal: OBJETIVO } };
    const base = buildState(g, []);
    const st = signal<StateSnapshot>(cena === 'morte'
      ? { ...base, death: { killer: 'skeleton', tier: 'normal', dmgType: 'phys', amount: 42, content: 'z1', failed: [], potions: 0, potionsMax: 3, tips: [] } }
      : cena === 'fim-de-mapa' ? { ...base, report: RESUMO } : base);
    chronicle.value = [
      { id: 0, at: 4, key: 'chron.event.coffer', params: {}, tone: 'event' },
      { id: 1, at: 12, key: 'chron.level', params: { level: 6 }, tone: 'plain' },
      { id: 2, at: 31, key: 'chron.drop', params: { base: 'broadsword', rarity: 1 }, tone: 'encantado' },
    ];
    // os avisos mais longos (largura máxima da faixa): na caixa estreita eles não podem cobrir a crônica nem o cartão; no
    // Pátio, a dica "Seu herói luta sozinho…" com o botão Entendi, que a coordenação viu nos pés da heroína (com prazo
    // longo: em 4K a cena passa dos 4,5 s de um aviso comum antes da medida)
    toastList.value = [cena === 'patio'
      ? { id: 7, key: 'tip.idleAuto', kind: 'tip', params: { n: 3 }, until: Date.now() + 120_000 }
      : { id: 7, key: 'toast.gotChainGift', kind: 'good', params: { zone: 'z1', id: 'brutality' }, until: Date.now() + 120_000 }];

    // Act
    render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} morte={cena === 'morte'} /></RuntimeProvider>, host());
    await allFonts();
    await new Promise((r) => requestAnimationFrame(r));
    if (cena === 'fim-de-mapa') await waitFor(() => document.querySelector('.direita .report-card') && document.querySelector('.objetivo-mapa'));
    const pecas = await pecasPixelArt(document.querySelector('.hud-raiz')!);
    // as entradas (aviso, resumo do mapa: opacidade 0 → 1) terminam antes da captura e da medida; sem a captura (4K)
    // nenhum quadro passa até aqui e o aviso ainda estaria invisível
    for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish();
    if (w < 3000) await page.screenshot({ path: `../../art/raw/telas2/hud-inteiro/${cena}-${w}x${h}@${dpr}.png` });

    // Assert: cada pixel da arte vira um número inteiro de pixels da tela (k × densidade inteiro); antes, 0,84 em 1440×900
    const inteiro = (v: number) => Math.abs(v - Math.round(v)) < 0.02 && v > 0.98;
    expect(inteiro(k * dpr)).toBe(true);
    const fracionarias = pecas.filter((p) => !(inteiro(p.sx * dpr) && inteiro(p.sy * dpr)))
      .map((p) => `${p.nome} ${(p.sx * dpr).toFixed(3)}×${(p.sy * dpr).toFixed(3)} (${p.de}; janela ${innerWidth}×${innerHeight})`);
    // (falhou 1 vez em 397 na suíte inteira da F10c, sem a lista guardada; não se repetiu em 197 rodadas com a máquina
    // ocupada: a mensagem leva a origem de cada escala para a próxima vez dizer a causa)
    expect(fracionarias).toEqual([]);
    expect(pecas.length).toBeGreaterThan(cena === 'covil-chefe' ? 20 : 12);
    expect(pecas.filter((p) => p.el.matches('.moeda-icone')).length).toBe(3); // as moedas entram na conta (esperavam arte 1×)
    // nenhum aviso cruza o retângulo central da arena (a metade do meio na largura e na altura), onde a heroína luta
    const arena = document.querySelector<HTMLElement>('.mundo .arena-host')!.getBoundingClientRect();
    const centro = { left: arena.left + arena.width / 4, right: arena.right - arena.width / 4, top: arena.top + arena.height / 4, bottom: arena.bottom - arena.height / 4 };
    const avisos = [...document.querySelectorAll<HTMLElement>('.toast')].filter(visivel).map((e) => e.getBoundingClientRect());
    // (em pé e no celular deitado, com o cartão de morte, o aviso some: os dois não cabem fora da arena)
    expect(avisos.length).toBe((tela.includes('em pé') || h <= 520) && cena === 'morte' ? 0 : 1);
    expect(avisos.filter((r) => r.right > centro.left && r.left < centro.right && r.bottom > centro.top && r.top < centro.bottom)
      .map((r) => `${r.left.toFixed(0)},${r.top.toFixed(0)}-${r.right.toFixed(0)},${r.bottom.toFixed(0)}`)).toEqual([]);
    // celular deitado (até 520 px de altura): vale o arranjo dele (menu em 2 colunas no canto de baixo à esquerda, sem a
    // Crônica), não o da caixa estreita, que punha o menu em 5 colunas por cima dos globos
    if (h <= 520) {
      expect(getComputedStyle(document.querySelector('.menu')!).gridTemplateColumns.split(' ').length).toBe(2);
      expect(visivel(document.querySelector('.cronica')!)).toBe(false);
    }
    if (cena === 'fim-de-mapa') {
      // o objetivo do mapa fica dentro do cartão das salas, uma peça do kit: solto entre o cartão e o "Enquanto isso", em
      // letra miúda por cima do chão da sala e encostando no cartão de baixo (achado da coordenação, 35 min em 1440)
      const obj = document.querySelector<HTMLElement>('.objetivo-mapa')!;
      const cartao = obj.closest<HTMLElement>('.trilha-caixa');
      expect(cartao, 'o objetivo dentro do cartão das salas').not.toBeNull();
      const ro = obj.getBoundingClientRect();
      const rc = cartao!.getBoundingClientRect();
      expect([ro.left >= rc.left - 0.5, ro.right <= rc.right + 0.5, ro.top >= rc.top - 0.5, ro.bottom <= rc.bottom + 0.5]).toEqual([true, true, true, true]);
      const enquanto = document.querySelector('.objetivo-hud');
      if (enquanto && visivel(enquanto)) expect(enquanto.getBoundingClientRect().top).toBeGreaterThanOrEqual(ro.bottom);
      // o objetivo numa linha e o prêmio na outra (a chance de cada um à vista; o detalhe fica na dica), sem a escala do HUD
      const so = getComputedStyle(obj);
      const conteudo = obj.offsetHeight - parseFloat(so.paddingTop) - parseFloat(so.paddingBottom) - parseFloat(so.borderTopWidth) - parseFloat(so.borderBottomWidth);
      expect(conteudo / parseFloat(so.lineHeight)).toBeLessThanOrEqual(2.05);
      // e o resumo do mapa (5 s depois de cada mapa) não fica por cima dele: na caixa estreita o resumo cobria a caixa da
      // rota inteira, e o objetivo novo sumia nesses 5 s (achado da F10c em 1440×900). O objetivo é o que está por cima em
      // seis pontos dele.
      const cobertos = [0.1, 0.5, 0.9].flatMap((fx) => [0.25, 0.75].map((fy) => [ro.left + ro.width * fx, ro.top + ro.height * fy] as const))
        .flatMap(([x, y]) => { const e = document.elementFromPoint(x, y); return e && obj.contains(e) ? [] : [`${x.toFixed(0)},${y.toFixed(0)}: ${e?.className ?? 'nada'}`]; });
      expect(cobertos).toEqual([]);
      // nem o aviso nem o balão do guia por cima dele, pela caixa: os dois deixam o ponteiro passar (o elementFromPoint
      // acha o objetivo embaixo deles). Em pé eles ficam na linha da sala, logo acima do objetivo (reauditoria N4)
      expect([...document.querySelectorAll<HTMLElement>('.toast, .guia-balao')].filter((a) => {
        const r = a.getBoundingClientRect();
        return visivel(a) && Math.min(r.right, ro.right) - Math.max(r.left, ro.left) > 0.5 && Math.min(r.bottom, ro.bottom) - Math.max(r.top, ro.top) > 0.5;
      }).map((a) => a.className)).toEqual([]);
      // o resumo também à vista, inteiro na tela (em pé ele fica escondido, decisão de 2026-12-09)
      const resumo = document.querySelector<HTMLElement>('.direita .report-card')!;
      if (!tela.includes('em pé')) {
        expect(visivel(resumo)).toBe(true);
        resumo.getAnimations().forEach((a) => a.finish()); // a medida no fim da subida (0,3 s)
        const rr = resumo.getBoundingClientRect();
        expect([rr.left >= 0, rr.top >= 0, rr.right <= w, rr.bottom <= h]).toEqual([true, true, true, true]);
        // na caixa estreita a coluna da rota não cresce com ele (crescida, chegava ao menu): medida sem o resumo e com ele
        if (document.documentElement.classList.contains('hud-estreito') && h > 520) {
          const coluna = resumo.parentElement!;
          const comResumo = coluna.getBoundingClientRect().bottom;
          const depois = resumo.nextSibling;
          resumo.remove();
          const semResumo = coluna.getBoundingClientRect().bottom;
          coluna.insertBefore(resumo, depois);
          expect(comResumo).toBeLessThanOrEqual(semResumo + 0.5);
          // a faixa de cima da moldura da caixa (onde mora o título, que some) fica inteira por baixo dele: sem os cantos da
          // moldura aparecendo embaixo do resumo
          expect(rr.bottom).toBeGreaterThanOrEqual(rc.top + parseFloat(getComputedStyle(cartao!).borderTopWidth) - 0.5);
          // sem a caixa da rota na coluna (antes do primeiro quadro do HUD), ele não sobe nem cobre o cartão de baixo: o lugar
          // dele por cima da faixa da moldura só vale com a caixa
          const enquanto2 = coluna.querySelector<HTMLElement>(':scope > .objetivo-hud');
          const depoisCartao = cartao!.nextSibling;
          cartao!.remove();
          const [re, eq] = [resumo.getBoundingClientRect(), enquanto2?.getBoundingClientRect()];
          coluna.insertBefore(cartao!, depoisCartao);
          if (eq && eq.height > 0) expect(re.bottom <= eq.top + 0.5 || re.top >= eq.bottom - 0.5, `resumo ${re.top}–${re.bottom}, cartão ${eq.top}–${eq.bottom}`).toBe(true);
        }
        // e, por cima da caixa da rota, a borda de baixo dele não corta uma parte dela no meio: o título, as salas com os
        // rótulos, o contador, o objetivo e o tempo ficam cada um inteiro por baixo do resumo ou inteiro à vista. Em 1440 a
        // borda passava no meio da fileira "Você está aqui / Saída", e a metade de cima das letras aparecia embaixo dele.
        if (rr.top < rc.bottom && rr.bottom > rc.top) {
          const cortadas = [...cartao!.children].flatMap((p) => {
            const r = p.getBoundingClientRect();
            return r.height > 0 && r.top < rr.bottom - 0.5 && r.bottom > rr.bottom + 0.5 ? [`${p.className} ${r.top.toFixed(1)}–${r.bottom.toFixed(1)}, resumo até ${rr.bottom.toFixed(1)}`] : [];
          });
          expect(cortadas).toEqual([]);
        }
      }
    }
    if (tela.includes('em pé')) return;
    // na paisagem: os grupos não se cobrem e ficam na tela (a crônica e o menu sobem para cima dos globos quando não cabem
    // ao lado; o cartão de morte fica no lugar da crônica, por cima dela)
    const caixas = GRUPOS_HUD.map((sel) => ({ sel, el: document.querySelector(sel) })).filter((x) => x.el && visivel(x.el))
      .map(({ sel, el }) => ({ sel, el: el!, r: el!.getBoundingClientRect() }));
    const sobre: string[] = [];
    for (const a of caixas) {
      expect(a.r.left, a.sel).toBeGreaterThanOrEqual(0);
      expect(a.r.top, a.sel).toBeGreaterThanOrEqual(0);
      expect(a.r.right, a.sel).toBeLessThanOrEqual(w);
      expect(a.r.bottom, a.sel).toBeLessThanOrEqual(h);
      for (const b of caixas) {
        if (a.sel >= b.sel || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if ([a.sel, b.sel].includes('.cronica') && [a.sel, b.sel].includes('.hud-raiz .death-card')) continue;
        // no arranjo baixo o cartão de morte vai para o canto de cima à direita, por cima da rota (o mapa recomeça)
        if ((low || h <= 520) && [a.sel, b.sel].includes('.direita') && [a.sel, b.sel].includes('.hud-raiz .death-card')) continue;
        // no celular deitado o aviso cobre o cartão da heroína e a rota por uns segundos: entre os dois o mais longo dava 4
        // linhas e chegava ao meio da arena
        if (h <= 520 && [a.sel, b.sel].includes('.toast') && ([a.sel, b.sel].includes('.heroi') || [a.sel, b.sel].includes('.direita'))) continue;
        const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ox > 0.5 && oy > 0.5) sobre.push(`${a.sel} × ${b.sel}: ${ox.toFixed(0)}×${oy.toFixed(0)}`);
      }
    }
    expect(sobre).toEqual([]);
  });

  // Máquina carregada: as <img> do HUD ainda carregavam na hora da medida, e ela pulava, sem dizer, toda imagem sem
  // carregar ("morte em 768×1024" com 3 peças em 1 de 4 rodadas; a medida da escala inteira passava sem medir as imagens).
  // Aqui cada imagem recebe o endereço só depois de um atraso, como numa máquina ocupada; a medida espera todas.
  it('máquina carregada: a medida espera as imagens do HUD carregarem e mede todas', async () => {
    // Arrange
    await page.viewport(1440, 900);
    await waitFor(() => (innerWidth === 1440 && innerHeight === 900 ? true : null));
    hudBoxFor(1440, 900);
    setLang('pt-BR');
    const g = cenaGame('patio');
    const c = client();
    c.hud.value = buildFrame(g);
    await playCena('patio', g, (gg) => { const f = buildFrame(gg); if (f) c.hud.value = f; return f; }, 0);
    const st = signal<StateSnapshot>(buildState(g, []));
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
    const atraso = vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement, v: string) {
      setTimeout(() => src.set!.call(this, v), IMG_ATRASO_MS);
    });
    try {
      // Act
      render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} /></RuntimeProvider>, host());
      await allFonts();
      await new Promise((r) => requestAnimationFrame(r));
      const pecas = await pecasPixelArt(document.querySelector('.hud-raiz')!);

      // Assert: toda <img> à vista no HUD entrou na conta
      const imgs = [...document.querySelectorAll<HTMLImageElement>('.hud-raiz img')].filter(visivel);
      expect(imgs.length).toBeGreaterThan(10);
      expect(imgs.filter((i) => !pecas.some((p) => p.el === i)).map((i) => i.src.split('/').pop())).toEqual([]);
    } finally {
      atraso.mockRestore();
    }
  });
});

// Coordenação (captura hud-360-combate do play.spec): no celular em pé, o balão "Item novo" (uns 270 px) e a dica "Seu herói
// luta sozinho…" (uns 200 px) ficavam juntos sobre a arena e deixavam uma faixa de uns 250 px com a heroína, na primeira hora,
// quando quem joga decide se gosta. Em pé: um de cada vez, o aviso em uma ou duas linhas com botão curto e o balão embaixo,
// junto do menu que ele aponta, sem cobrir a heroína.
describe('em pé: balão do guia e aviso fora da arena', () => {
  afterEach(() => {
    chronicle.value = [];
    toastList.value = [];
    document.documentElement.classList.remove('retrato', 'hud-estreito', 'hud-baixo');
    for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
  });

  type Caixa = { left: number; top: number; right: number; bottom: number };
  const sobra = (a: Caixa, b: Caixa) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const MORTE: NonNullable<StateSnapshot['death']> = { killer: 'skeleton', tier: 'normal', dmgType: 'phys', amount: 42, content: 'z1', failed: [], potions: 0, potionsMax: 3, tips: [] };

  it.each([
    { tela: '360×780', w: 360, h: 780, aviso: 'tip.start' },
    { tela: '360×780', w: 360, h: 780, aviso: 'tip.idleAuto' },
    { tela: '768×1024', w: 768, h: 1024, aviso: 'tip.idleAuto' },
  ])('$tela com o guia "Item novo" e o aviso $aviso: um de cada vez, menos de 25% da arena, nunca sobre a heroína', async ({ w, h, aviso }) => {
    // Arrange: o Pátio da primeira hora, o guia de equipar ligado e a dica na tela
    await page.viewport(w, h);
    hudBoxFor(w, h, 2);
    setLang('pt-BR');
    const g = cenaGame('patio');
    const c = client();
    c.hud.value = buildFrame(g);
    await playCena('patio', g, (gg) => { const f = buildFrame(gg); if (f) c.hud.value = f; return f; }, 0);
    const base: StateSnapshot = { ...buildState(g, []), guide: { id: 'equip', target: 'inventory', first: true } };
    const st = signal<StateSnapshot>(base);
    toastList.value = [{ id: 7, key: aviso, kind: 'tip', params: { n: 3 }, until: Date.now() + 120_000 }];
    const pronto = async () => {
      await allFonts();
      await new Promise((r) => requestAnimationFrame(r));
      for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish();
    };
    // a heroína pode estar em qualquer ponto da sala (os pés vão de 2,4 a 10,6 ladrilhos e a câmera só corre na
    // horizontal): a faixa da sala na altura, a arena inteira na largura
    const medir = () => {
      const arena = document.querySelector<HTMLElement>('.mundo .arena-host')!.getBoundingClientRect();
      const sala = roomRect(fitViewport(arena.width, arena.height, ARENA_W, ARENA_H, 1, 'pan'), ARENA_W, ARENA_H);
      const heroina = { left: arena.left, right: arena.right, top: arena.top + sala.y, bottom: arena.top + sala.y + sala.h };
      const vistos = ['.guia-balao', '.toast'].filter((sel) => { const e = document.querySelector(sel); return !!e && visivel(e); });
      const caixas = vistos.map((sel) => document.querySelector(sel)!.getBoundingClientRect());
      return {
        vistos,
        arena: caixas.reduce((soma, r) => soma + sobra(r, arena), 0) / (arena.width * arena.height),
        heroina: vistos.filter((_, i) => sobra(caixas[i]!, heroina) > 0.5),
        fora: caixas.filter((r) => r.left < 0 || r.right > w || r.top < 0 || r.bottom > h).length,
        // nada sobre os 5 espaços de skill, a poção e a barra de XP (reauditoria N4: o aviso ficava sobre a barra de
        // skills, a primeira tela de quem testa no celular). Pela caixa, não pelo elementFromPoint: a faixa dos avisos
        // deixa o ponteiro passar, e ele achava o espaço embaixo do aviso.
        barra: [...document.querySelectorAll<HTMLElement>('.bloco .hab, .bloco .xp')].flatMap((e) => {
          const r = e.getBoundingClientRect();
          return vistos.filter((_, i) => sobra(caixas[i]!, r) > 0).map((sel) => `${e.getAttribute('title') ?? e.className} ← ${sel}`);
        }),
        // e o nome da área, na borda de baixo da arena, não fica cortado pela borda de cima deles: inteiro à vista ou
        // escondido enquanto eles estão ali
        nome: [...document.querySelectorAll<HTMLElement>('.nome-zona')].filter((e) => getComputedStyle(e).visibility === 'visible')
          .flatMap((e) => vistos.filter((_, i) => sobra(caixas[i]!, e.getBoundingClientRect()) > 0)),
        // as linhas da faixa da rota ficam inteiras por baixo deles ou inteiras à vista (a borda de cima do balão cortava a
        // linha da sala ao meio), e o objetivo do mapa e o da área ficam à vista: por cima da faixa inteira, o aviso do fim
        // do mapa escondia o objetivo novo
        objetivos: [...document.querySelectorAll<HTMLElement>('.direita .trilha-objetivo, .direita .objetivo-hud')].flatMap((e) => {
          const r = e.getBoundingClientRect();
          return !visivel(e) ? [`${e.className} escondido`] : vistos.filter((_, i) => sobra(caixas[i]!, r) > 0).map((sel) => `${e.className} ← ${sel}`);
        }),
        cortadas: [...document.querySelectorAll<HTMLElement>('.direita .trilha-titulo, .direita .sala, .direita .trilha-inimigos, .direita .trilha-objetivo, .direita .objective')]
          .filter((e) => visivel(e)).flatMap((e) => {
            const r = e.getBoundingClientRect();
            return vistos.filter((_, i) => { const c = caixas[i]!; return r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom && (r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5); })
              .map((sel) => `${e.className} ${r.top.toFixed(0)}–${r.bottom.toFixed(0)} ← ${sel}`);
          }),
      };
    };

    // Act 1: o guia e o aviso ao mesmo tempo
    render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} guia /></RuntimeProvider>, host());
    await pronto();
    await page.screenshot({ path: `../../art/raw/telas2/em-pe-guia/${w}x${h}-${aviso}-aviso.png` });
    const comAviso = medir();
    const toast = document.querySelector<HTMLElement>('.toast')!;
    const texto = toast.querySelector<HTMLElement>('.toast-texto')!;
    // as linhas do texto, não a altura do botão (no toque ele tem 44 px)
    const lh = parseFloat(getComputedStyle(texto).lineHeight);
    const linhas = () => Math.round(texto.querySelector('.toast-linhas')!.getBoundingClientRect().height / lh);
    const ok = toast.querySelector<HTMLElement>('.btn')!;

    // Assert 1: só o aviso (ele passa; o balão espera), compacto, fora da arena e longe da heroína
    expect(comAviso.vistos).toEqual(['.toast']);
    expect(comAviso.arena).toBeLessThan(0.25);
    expect(comAviso.heroina).toEqual([]);
    expect(comAviso.fora).toBe(0);
    expect(comAviso.barra).toEqual([]);
    expect(comAviso.nome).toEqual([]);
    expect(comAviso.cortadas).toEqual([]);
    expect(comAviso.objetivos).toEqual([]);
    expect(linhas()).toBeLessThanOrEqual(2);
    expect(ok.textContent).toBe('OK');
    expect(ok.getBoundingClientRect().width).toBeLessThanOrEqual(64);
    // o texto cortado abre num toque e mostra tudo (a Crônica, onde ele fica guardado, não aparece em pé); o que cabe
    // inteiro fica só texto
    const linhasDe = (e: HTMLElement) => e.querySelector<HTMLElement>('.toast-linhas')!;
    if (texto.tagName === 'BUTTON') {
      expect(linhasDe(texto).scrollHeight).toBeGreaterThan(linhasDe(texto).clientHeight + lh / 2);
      expect(texto.getAttribute('aria-expanded')).toBe('false');
      await userEvent.click(texto);
      await pronto();
      const aberto = toast.querySelector<HTMLElement>('.toast-texto')!;
      expect(aberto.getAttribute('aria-expanded')).toBe('true');
      expect(Math.round(linhasDe(aberto).getBoundingClientRect().height / lh)).toBeGreaterThan(2);
      expect(linhasDe(aberto).scrollHeight).toBeLessThanOrEqual(linhasDe(aberto).clientHeight + lh / 2);
      await page.screenshot({ path: `../../art/raw/telas2/em-pe-guia/${w}x${h}-${aviso}-aberto.png` });
    } else {
      expect(linhasDe(texto).scrollHeight).toBeLessThanOrEqual(linhasDe(texto).clientHeight + lh / 2);
    }

    // Act 2: o aviso vence (ou "OK") e o balão volta
    toastList.value = [];
    await pronto();
    await page.screenshot({ path: `../../art/raw/telas2/em-pe-guia/${w}x${h}-${aviso}-balao.png` });
    const soBalao = medir();
    const balao = document.querySelector<HTMLElement>('.guia-balao')!.getBoundingClientRect();

    // Assert 2: o balão embaixo, no lugar da linha da sala, sem cobrir a barra, os objetivos, a arena nem a heroína
    expect(soBalao.vistos).toEqual(['.guia-balao']);
    expect(soBalao.arena).toBeLessThan(0.25);
    expect(soBalao.heroina).toEqual([]);
    expect(soBalao.fora).toBe(0);
    expect(soBalao.barra).toEqual([]);
    expect(soBalao.nome).toEqual([]);
    expect(soBalao.cortadas).toEqual([]);
    expect(soBalao.objetivos).toEqual([]);
    expect(balao.bottom).toBeLessThanOrEqual(document.querySelector<HTMLElement>('.bloco')!.getBoundingClientRect().top);

    // Act 3: a heroína cai: o cartão de morte fica no lugar e o balão sai junto com o aviso
    st.value = { ...base, death: MORTE };
    toastList.value = [{ id: 8, key: aviso, kind: 'tip', params: { n: 3 }, until: Date.now() + 120_000 }];
    render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} guia morte /></RuntimeProvider>, host());
    await pronto();

    // Assert 3
    expect(medir().vistos).toEqual([]);
  });
});

// Coordenação (35 min no master em 1440): o balão "Bancada aberta" ficou de 10 a 35 min sobre a borda direita da arena,
// cobrindo monstros perto da heroína, porque o jogador não abria a Bancada. Depois de 1 minuto sem seguir o passo ele
// encolhe para uma placa com o título, no mesmo canto; o botão alvo segue pulsando no menu.
describe('balão do guia parado: encolhe para uma marca', () => {
  afterEach(() => {
    vi.useRealTimers();
    toastList.value = [];
    document.documentElement.classList.remove('retrato', 'hud-estreito', 'hud-baixo');
    for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
  });

  it.each([
    { tela: '1440×900', w: 1440, h: 900, dpr: 1 },
    { tela: '1366×641 (arranjo baixo)', w: 1366, h: 641, dpr: 1 },
    { tela: '1920×1080', w: 1920, h: 1080, dpr: 1 },
    { tela: '360×780 em pé', w: 360, h: 780, dpr: 2 },
    { tela: '844×390 deitado', w: 844, h: 390, dpr: 2 },
  ])('$tela: depois de 1 minuto, só a marca com o título, longe do centro da arena e na tela', async ({ w, h, dpr }) => {
    // Arrange: o passo da Bancada (o do achado), sem aviso
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    hudBoxFor(w, h, dpr);
    setLang('pt-BR');
    const g = cenaGame('patio');
    const c = client();
    c.hud.value = buildFrame(g);
    await playCena('patio', g, (gg) => { const f = buildFrame(gg); if (f) c.hud.value = f; return f; }, 0);
    const st = signal<StateSnapshot>({ ...buildState(g, []), guide: { id: 'bench', target: 'bench', first: false } });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} guia /></RuntimeProvider>, host());
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const balao = document.querySelector<HTMLElement>('.guia-balao')!.getBoundingClientRect();

    // Act: um minuto sem abrir a Bancada
    vi.advanceTimersByTime(GUIDE_IDLE_MS);
    vi.useRealTimers();
    await allFonts();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await page.screenshot({ path: `../../art/raw/telas2/guia-recolhido/${w}x${h}.png` });

    // Assert: a placa no lugar do balão, bem menor, na tela e fora do meio da arena (onde a heroína luta)
    expect(document.querySelector('.guia-balao p')).toBeNull();
    const marca = document.querySelector<HTMLElement>('.guia-marca')!;
    expect(marca.textContent).toBe('Bancada aberta');
    const r = marca.getBoundingClientRect();
    expect([r.left >= 0, r.top >= 0, r.right <= w, r.bottom <= h]).toEqual([true, true, true, true]);
    expect(r.width * r.height).toBeLessThan(0.3 * balao.width * balao.height);
    const arena = document.querySelector<HTMLElement>('.mundo .arena-host')!.getBoundingClientRect();
    const centro = { left: arena.left + arena.width / 4, right: arena.right - arena.width / 4, top: arena.top + arena.height / 4, bottom: arena.bottom - arena.height / 4 };
    expect(r.right > centro.left && r.left < centro.right && r.bottom > centro.top && r.top < centro.bottom).toBe(false);
    // nem sobre os espaços de skill, a poção e a barra de XP, nem (em pé) cortando a faixa da rota (reauditoria N4; no
    // arranjo baixo e no celular deitado o balão fica de propósito por cima da rota)
    const cobre = (e: Element) => { const q = e.getBoundingClientRect(); return visivel(e) && Math.min(q.right, r.right) - Math.max(q.left, r.left) > 0.5 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 0.5; };
    expect([...document.querySelectorAll<HTMLElement>(`.bloco .hab, .bloco .xp${w < h ? ', .direita .trilha-caixa, .direita .objetivo-hud' : ''}`)].filter(cobre).map((e) => e.getAttribute('title') ?? e.className)).toEqual([]);
    // o menu continua apontando o passo
    expect(document.querySelector('.menu button.guia-alvo')?.getAttribute('aria-label')).toMatch(/^Bancada/);
  });
});

// Coordenação (35 min no master em 1440, 06min.png): a lista do "Equipar melhorias" era uma caixa escura com borda verde
// fina, sem moldura do jogo, aberta para cima, sobre o centro e a base da arena (onde a heroína luta). Ela abre para baixo,
// sobre a barra de ferro, na moldura das peças do HUD (celula.png), e não some com o mouse indo do botão para ela.
describe('lista do "Equipar melhorias": moldura do kit, sobre a barra e fora da arena', () => {
  afterEach(() => {
    document.documentElement.classList.remove('retrato', 'hud-estreito', 'hud-baixo');
    for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
  });

  it.each([
    { tela: '1440×900', w: 1440, h: 900, dpr: 1, n: 3 },
    { tela: '1440×900, 10 trocas', w: 1440, h: 900, dpr: 1, n: 10 },
    { tela: '1366×641 (arranjo baixo)', w: 1366, h: 641, dpr: 1, n: 3 },
    { tela: '1920×1080', w: 1920, h: 1080, dpr: 1, n: 3 },
    { tela: '1024×768, 10 trocas', w: 1024, h: 768, dpr: 1, n: 10 },
    { tela: '360×780 em pé', w: 360, h: 780, dpr: 2, n: 3 },
    { tela: '360×780 em pé, 10 trocas', w: 360, h: 780, dpr: 2, n: 10 },
    { tela: '844×390 deitado, 10 trocas', w: 844, h: 390, dpr: 2, n: 10 },
  ])('$tela: abre embaixo do botão, na moldura, inteira na tela e sem subir para a arena', async ({ w, h, dpr, n }) => {
    // Arrange: o Pátio com n trocas no plano (uma peça nova por espaço, nomes de tamanhos variados)
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    hudBoxFor(w, h, dpr);
    setLang('pt-BR');
    const g = cenaGame('patio');
    const c = client();
    c.hud.value = buildFrame(g);
    await playCena('patio', g, (gg) => { const f = buildFrame(gg); if (f) c.hud.value = f; return f; }, 0);
    const baseDe = (s: string) => DATA.items.bases.find((b) => b.slot === s.replace(/\d$/, '') && !b.special)!.id;
    const novas = EQUIP_SLOTS.map((s, i) => makeItem({ baseId: baseDe(s), rarity: ([1, 2, 0] as const)[i % 3], ilvl: 20 + i }));
    g.char!.inventory.push(...novas);
    const base = buildState(g, []);
    const plan = EQUIP_SLOTS.slice(0, n).map((slot, i) => ({ slot, itemId: novas[i]!.id, dps: 0.12, ehp: -0.031 }));
    const st = signal<StateSnapshot>({ ...base, upgrades: n, upgradePlan: plan });
    render(<RuntimeProvider value={{ client: c, sfx: null }}><TelaDoJogo st={st} /></RuntimeProvider>, host());
    await allFonts();

    // Act: o teclado chega ao botão (mostra a lista como o mouse em cima)
    const botao = (await waitFor(() => document.querySelector<HTMLButtonElement>('.melhorias')))!;
    botao.focus();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await page.screenshot({ path: `../../art/raw/telas2/melhorias/${w}x${h}-${n}.png` });

    // Assert: a moldura das peças do HUD
    const lista = document.querySelector<HTMLElement>('.melhorias-lista')!;
    expect(visivel(lista)).toBe(true);
    expect(getComputedStyle(lista).borderImageSource).toMatch(/celula/);
    // cada texto com 4,5:1 contra o miolo da moldura (o azul da raridade dava 4,33 nele; na caixa preta antiga passava)
    const rgb = (c: string) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const lum = (c: string) => {
      const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const fundo = lum(getComputedStyle(lista).backgroundColor);
    const fracos = [...lista.querySelectorAll<HTMLElement>('.m-nome, .m-slot, .m-ganho')].flatMap((e) => {
      const l = lum(getComputedStyle(e).color);
      const razao = (Math.max(l, fundo) + 0.05) / (Math.min(l, fundo) + 0.05);
      return razao < 4.5 ? [`${e.className} ${getComputedStyle(e).color} ${razao.toFixed(2)}`] : [];
    });
    expect(fracos).toEqual([]);
    // inteira na tela, com todas as trocas dentro dela
    const r = lista.getBoundingClientRect();
    expect([r.left >= 0, r.top >= 0, r.right <= w, r.bottom <= h]).toEqual([true, true, true, true]);
    const itens = [...lista.querySelectorAll('li')].map((li) => li.getBoundingClientRect());
    expect(itens.length).toBe(n);
    expect(itens.filter((q) => q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.top < r.top - 0.5 || q.bottom > r.bottom + 0.5)).toEqual([]);
    // embaixo do botão, sem cobri-lo, e nada acima do topo da barra (a arena, onde a heroína luta)
    const b = botao.getBoundingClientRect();
    const bloco = document.querySelector<HTMLElement>('.bloco')!.getBoundingClientRect();
    expect(r.top).toBeGreaterThanOrEqual(b.bottom - 0.5);
    expect(r.top).toBeGreaterThanOrEqual(bloco.top - 0.5);
    // o mouse vai do botão até o meio da lista sem sair dela (WCAG 1.4.13: o que aparece ao passar o mouse aceita o mouse)
    const x = (Math.max(b.left, r.left) + Math.min(b.right, r.right)) / 2;
    const fora = [b.bottom + 0.5, (b.bottom + r.top) / 2, r.top + 1, (r.top + r.bottom) / 2]
      .filter((y) => !document.elementFromPoint(x, y)?.closest('.acoes'));
    expect(fora).toEqual([]);
  });
});

// Coordenação (capturas de 1440 do master): com uma janela aberta, o aviso ficava no alto, por cima do título e do
// subtítulo ("A heroína está em Pátio em Cinzas, Cír…" nos Mapas) e da faixa dos pontos nos Talentos. A regra da game-ui:
// o aviso nunca fica sobre uma janela aberta.
describe('avisos com a Tela do Herói aberta', () => {
  afterEach(() => { openWindow.value = null; toastList.value = []; document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  const TELAS = [
    { tela: '1440×900', w: 1440, h: 900, dpr: 1 },
    { tela: '1280×720', w: 1280, h: 720, dpr: 1 },
    { tela: '844×390 deitado', w: 844, h: 390, dpr: 2 },
    { tela: '360×780 em pé', w: 360, h: 780, dpr: 2 },
  ];
  // os dois mais longos: o presente da 1ª vitória e a dica "Seu herói luta sozinho…" (com o botão Entendi)
  const AVISOS: { aviso: string; key: string; kind: 'good' | 'tip'; params: Record<string, string | number> }[] = [
    { aviso: 'presente', key: 'toast.gotChainGift', kind: 'good', params: { zone: 'z1', id: 'brutality' } },
    { aviso: 'dica', key: 'tip.idleAuto', kind: 'tip', params: { n: 3 } },
  ];
  it.each((['maps', 'talents', 'inventory', 'bench'] as const).flatMap((tab) => TELAS.flatMap((t) => AVISOS.map((a) => ({ tab, ...t, ...a })))))(
    '$tab em $tela com o aviso $aviso: o aviso fica fora da janela (título, subtítulo, fechar, corpo e trilho)', async ({ tab, w, h, dpr, key, kind, params }) => {
      // Arrange
      await page.viewport(w, h);
      hudBoxFor(w, h, dpr);
      const { c, state } = hudGame();
      openWindow.value = tab;
      toastList.value = [{ id: 9, key, kind, params, until: Date.now() + 120_000 }];

      // Act
      render(
        <RuntimeProvider value={{ client: c, sfx: null }}>
          <main class="jogo">
            <HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={(id) => subtitleOf(id, state)}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen>
            <Toasts />
          </main>
        </RuntimeProvider>,
        host(),
      );
      await allFonts();
      await new Promise((r) => requestAnimationFrame(r));
      for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish();
      await page.screenshot({ path: `../../art/raw/telas2/aviso-na-janela/${tab}-${w}x${h}-${key.replace(/\./g, '-')}.png` });

      // Assert: um aviso só, inteiro na tela, sem cruzar nenhuma peça da janela
      const avisos = [...document.querySelectorAll<HTMLElement>('.toast')].filter(visivel);
      expect(avisos.length).toBe(1);
      const r = avisos[0]!.getBoundingClientRect();
      expect([r.left >= 0, r.top >= 0, r.right <= w, r.bottom <= h]).toEqual([true, true, true, true]);
      const pecas = [...document.querySelectorAll<HTMLElement>('.tela-topo > *, .tela-corpo, .tela-heroi .trilho')].filter(visivel);
      expect(pecas.length).toBeGreaterThanOrEqual(3);
      expect(pecas.filter((p) => {
        const q = p.getBoundingClientRect();
        return Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0.5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0.5;
      }).map((p) => p.className || p.tagName)).toEqual([]);
    });
});

function uniqueBagGame(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < 8; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  const u = generateUnique({ id: 'abrasado-1', uniqueId: 'penitent_cilice', seed: 5, level: 30, src: 'test', tick: 0, era: 1 });
  u.unique!.kills = DATA.uniques.awakenKills[1] + 300;
  g.char!.inventory.unshift(u);
  return g;
}

function forgeState(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  for (let i = 0; i < 12; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.char!.equipment.helm = makeItem({ rarity: 1, baseId: 'iron_helm', ilvl: 18 });
  g.char!.equipment.chest = makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 18 });
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('reforge', 2, 'teste');
  g.eco.grant('ash', 400, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: w.id });
  setup(g);
  return buildState(g, []);
}

/** Bancada com o Crisol montado: a espada Primorosa equipada é a base, uma espada da bolsa a doadora, dois afixos marcados. */
function crucibleState(grab: (g: Game) => void = () => undefined): StateSnapshot {
  return forgeState((g) => {
    grab(g);
    const w = g.char!.equipment.weapon!;
    const d = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
    g.char!.inventory.push(d, makeItem({ rarity: 1, baseId: 'short_sword', ilvl: 18 }));
    g.apply({ type: 'crucibleSet', baseId: w.id, donorIds: [d.id], keep: [
      { itemId: w.id, affixId: w.affixes[0]!.id }, { itemId: d.id, affixId: d.affixes.find((a) => a.id !== w.affixes[0]!.id)!.id },
    ] });
  });
}

/** As fontes do jogo carregadas de verdade antes de medir (achado da F10c: `fonts.ready` sozinho resolve cedo). */
async function fontsLoaded(): Promise<void> {
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
}

/** Mercador com o Errante no mapa, o estoque do Salão (aposta com Primoroso), materiais, Insígnias e peças na bolsa. */
function merchantState(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < 6; i++) g.char!.inventory.push(makeItem({ rarity: (i % 2) as 0 | 1 }));
  g.eco.grant('gold', 20000, 'teste');
  g.eco.grant('ins:brutality', 7, 'teste');
  g.eco.grant('ascension', 4, 'teste');
  g.eco.grant('shard', 260, 'teste');
  g.tick();
  const m = new MerchantEvent(11, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
  m.onMapStart(g.run!);
  m.met = true;
  g.run!.events.push(m);
  g.char!.progress.cleared.push('z1');
  g.apply({ type: 'shopView', area: 'z2' });
  g.s.pity['gamble:exquisite'] = 17;
  setup(g);
  return buildState(g, []);
}

function mountMerchant(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'merchant';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={(id) => (id === 'merchant' ? <MerchantPocket state={state} /> : null)}>
        {(id) => <PanelOf id={id} state={state} />}
      </HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

function mountBench(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'bench';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={(id) => (id === 'bench' ? <BenchPocket state={state} /> : null)}>
        {(id) => <PanelOf id={id} state={state} />}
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

describe('sala de enxame no HUD: o aviso com o total antes da luta e "Crias n/total" no trilho (números do quadro)', () => {
  afterEach(() => { chronicle.value = []; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular', w: 360, h: 780 },
  ])('cabe na tela e lê como o resto do HUD ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    const { c, state } = hudGame();
    const base = c.hud.value!;
    const swarm = (n: number) => ({ id: 'swarm', state: 'active', x: 13.5, y: 6, r: 0, t: 0, n, of: 52 });
    c.hud.value = { ...base, events: [] };
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz">
          <MenuDock state={state} tabs={TAB_ORDER} dots={{}} /><HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    await allFonts();

    // Act: a sala abre (nenhuma cria morta) e depois 28 caem
    c.hud.value = { ...base, events: [swarm(0)] };
    await new Promise((r) => setTimeout(r, 450));
    await page.screenshot({ path: `../../art/raw/telas2/enxame-hud-${tela}-abre.png` });
    // o anúncio fica por cima de tudo (no celular a zona desce para baixo da arena, onde ficam os cartões)
    const banner = document.querySelector<HTMLElement>('.enxame-anuncio');
    const br = banner!.getBoundingClientRect();
    const topo = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
    const bannerOnTop = !!topo && banner!.contains(topo);
    c.hud.value = { ...base, events: [swarm(28)] };
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `../../art/raw/telas2/enxame-hud-${tela}-meio.png` });

    // Assert
    const meter = document.querySelector<HTMLElement>('.trilha-crias');
    expect(meter?.getAttribute('aria-label')).toBe('Crias mortas: 28 de 52');
    expect(outside([meter!])).toEqual([]);
    expect(bannerOnTop).toBe(true);
    const t = typography(host());
    expect(t.families.filter((f) => !['Jacquard 12', 'Alegreya SC', 'Alegreya'].includes(f))).toEqual([]);
  });
});

describe('tipografia: só as fontes do jogo, numa escala curta (UI.md, metas da F10)', () => {
  const FAMILIES = ['Jacquard 12', 'Alegreya SC', 'Alegreya'];
  const SIZES = [12, 14, 16, 20, 24, 48];
  afterEach(() => { openWindow.value = null; chronicle.value = []; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular em pé', w: 360, h: 780 },
  ])('HUD: nenhum texto em fonte de sistema e todo tamanho de letra na escala ($tela)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    const { c, state } = hudGame();
    pushToasts([{ id: 1, key: 'toast.advance', kind: 'info' }], 30);

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz">
          <MenuDock state={state} tabs={TAB_ORDER} dots={{}} /><HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
        </div><Toasts /></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.cronica li'));
    const t = typography(host());

    // Assert
    expect(t.families.filter((f) => !FAMILIES.includes(f))).toEqual([]);
    expect(t.sizes.filter((x) => !SIZES.includes(x))).toEqual([]);
  });

  it.each(TAB_ORDER.map((tab) => ({ tab })))('janela $tab: fontes do jogo e no máximo 6 tamanhos de letra', async ({ tab }) => {
    // Arrange
    await page.viewport(1440, 900);
    const state = forgeState((g) => { g.apply({ type: 'setFilter', preset: 'custom' }); });
    openWindow.value = tab as TabId;

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => document.querySelector('.tela-corpo *'));
    const t = typography(host());

    // Assert
    expect(t.families.filter((f) => !FAMILIES.includes(f))).toEqual([]);
    expect(t.sizes.filter((x) => !SIZES.includes(x))).toEqual([]);
    expect(t.sizes.length).toBeLessThanOrEqual(6);
  });

  it('os números usam algarismos de largura igual (tabulares): "1111" e "8888" medem o mesmo', async () => {
    // Arrange
    render(<div class="hud-raiz"><span class="num" id="n1">1111</span><br /><span class="num" id="n8">8888</span></div>, host());
    await document.fonts.ready;

    // Act
    const w1 = document.getElementById('n1')!.getBoundingClientRect().width;
    const w8 = document.getElementById('n8')!.getBoundingClientRect().width;

    // Assert
    expect(getComputedStyle(document.getElementById('n1')!).fontFamily).toMatch(/^"?Alegreya SC/);
    expect(Math.abs(w1 - w8)).toBeLessThan(0.5);
  });
});

describe('acessibilidade no navegador (achados A2 e A6)', () => {
  afterEach(() => { openWindow.value = null; });

  it('as marcas da trilha de ranks, os medalhões e os encaixes têm alvo de pelo menos 24×24 px (WCAG 2.5.8)', async () => {
    // Arrange
    await page.viewport(1280, 720);
    mountSkillScreen(skillState());

    // Act
    const targets = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.skl .marca, .skl .medalhao, .skl .encaixe, .skl .gema')]; return l.length ? l : null; });

    // Assert
    const small = targets.flatMap((b) => { const r = b.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 ? [] : [`${b.getAttribute('aria-label')}: ${r.width}×${r.height}`]; });
    expect(small).toEqual([]);
  });

  it('o Fechar da Tela do Herói mostra o contorno de foco ao chegar pelo teclado', async () => {
    // Arrange
    await page.viewport(1440, 900);
    openWindow.value = 'settings';
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <p>…</p>}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const close = (await waitFor(() => document.querySelector<HTMLElement>('.fechar')))!;

    // Act
    document.querySelector<HTMLElement>('.trilho [aria-selected="true"]')!.focus();
    await userEvent.tab();

    // Assert
    expect(document.activeElement).toBe(close);
    const st = getComputedStyle(close);
    expect(st.outlineStyle).not.toBe('none');
    expect(parseFloat(st.outlineWidth)).toBeGreaterThanOrEqual(2);
  });
});

describe('Tela do Herói no navegador (menu de tela cheia)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador baixo', w: 1280, h: 720 },
    { tela: 'tablet em pé', w: 768, h: 1024 },
    { tela: 'celular em pé', w: 360, h: 780 },
  ])('cobre a tela toda, o trilho e o Fechar recebem o clique e nada passa da largura ($tela)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    const state = forgeState();
    openWindow.value = 'character';

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const screenEl = (await waitFor(() => document.querySelector<HTMLElement>('.tela-heroi')))!;
    const rail = screenEl.querySelector<HTMLElement>('.trilho')!.getBoundingClientRect();
    const tabs = [...screenEl.querySelectorAll<HTMLElement>('.trilho [role=tab]')];
    const close = screenEl.querySelector<HTMLElement>('.fechar')!;
    const body = screenEl.querySelector<HTMLElement>('.tela-corpo')!.getBoundingClientRect();
    const wide = [...screenEl.querySelectorAll<HTMLElement>('*')].filter((el) => el.getBoundingClientRect().right > innerWidth + 1).map((el) => `${el.tagName}.${el.className}`);

    // Assert
    const r = screenEl.getBoundingClientRect();
    expect([r.left, r.top, r.width, r.height]).toEqual([0, 0, innerWidth, innerHeight]);
    expect(tabs.length).toBe(TAB_ORDER.length);
    expect(outside([...tabs, close])).toEqual([]);
    expect(covered([...tabs, close])).toEqual([]);
    expect(wide).toEqual([]);
    if (portrait) {
      // em pé: trilho embaixo, conteúdo em coluna acima dele
      expect(Math.round(rail.bottom)).toBe(innerHeight);
      expect(body.bottom).toBeLessThanOrEqual(rail.top + 1);
    } else {
      // deitado: trilho à esquerda, conteúdo à direita dele
      expect(rail.left).toBe(0);
      expect(body.left).toBeGreaterThanOrEqual(rail.right);
    }
  });
});

describe('Equipamento no navegador (heroína, espaços, números, bolsa, fornalha)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'tablet deitado e notebook pequeno', w: 1024, h: 768 },
    { tela: 'notebook', w: 1280, h: 720 },
    { tela: 'notebook 1366', w: 1366, h: 768 },
    { tela: 'notebook 1366 com a barra do navegador', w: 1366, h: 657 },
    { tela: 'computador', w: 1440, h: 900 },
  ])('em tela baixa o boneco fica grande, os três números à vista e a bolsa rola por dentro ($w×$h; reauditoria N1)', async ({ w, h }) => {
    // Arrange: a bolsa cheia (60 peças). Em 1024×768 o boneco tinha 92 px na reauditoria de 2026-12-12 (160 aqui), as
    // peças 17–22 px, e Dano por segundo e Defesa ficavam atrás da bolsa: a bolsa em `auto` levava a altura toda.
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    // sem aviso: um aviso deixado por um teste anterior aparece na faixa da janela e tira 56 px do corpo (na suíte
    // inteira, o boneco de 1366×657 media 291 px por isso)
    toastList.value = [];
    const state = fullBagState();
    mountEquipment(state);
    await waitFor(() => document.querySelector('.bolsa-grade .item'));
    await allFonts();
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/equipamento-baixo-${w}x${h}.png` });

    // Act
    const boneco = document.querySelector<HTMLElement>('.boneco')!.getBoundingClientRect();
    const espacos = [...document.querySelectorAll<HTMLElement>('.espaco')];
    const pequenos = espacos.flatMap((e) => { const r = e.getBoundingClientRect(); return r.width >= 43.5 && r.height >= 43.5 ? [] : [`${e.getAttribute('aria-label')}: ${r.width.toFixed(1)}×${r.height.toFixed(1)}`]; });
    // o que está por cima no meio de cada número, do rótulo e do valor dele, sem rolar nada
    const escondidos = [...document.querySelectorAll<HTMLElement>('.numero, .numero small, .numero b')].flatMap((e) => {
      const r = e.getBoundingClientRect();
      const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.height > 0 && r.bottom <= innerHeight && topo && (topo === e || e.contains(topo)) ? [] : [`${e.textContent?.trim().slice(0, 20)} ← ${topo?.className ?? 'nada'}`];
    });
    const corpo = document.querySelector<HTMLElement>('.janela-inventory > .janela-corpo')!;
    const grade = document.querySelector<HTMLElement>('.bolsa-corpo')!;
    const alvos = [...document.querySelectorAll<HTMLElement>('.fornalha, .ouro')];
    const cortados = alvos.flatMap((a) => (a.scrollHeight > a.clientHeight + 1 ? [`${a.className}: ${a.scrollHeight} em ${a.clientHeight}`] : []));

    // Assert: o boneco com as peças de pelo menos 44 px (o alvo do arrasto), e os números legíveis
    const caixa = (sel: string) => { const r = document.querySelector<HTMLElement>(sel)?.getBoundingClientRect(); return r ? `${sel} ${r.top.toFixed(0)}–${r.bottom.toFixed(0)}` : `${sel} -`; };
    expect(boneco.height, [caixa('.janela-inventory > .janela-corpo'), caixa('.palco'), caixa('.bolsa'), caixa('.bolsa-topo'), `html: ${document.documentElement.className} ${document.documentElement.getAttribute('style') ?? ''}`].join(' | ')).toBeGreaterThanOrEqual(324);
    expect(pequenos).toEqual([]);
    expect(escondidos).toEqual([]);
    expect(covered(espacos)).toEqual([]);
    // a janela não rola: quem rola é a grade da bolsa, que mostra pelo menos duas fileiras e chega à última peça
    expect(corpo.scrollHeight).toBeLessThanOrEqual(corpo.clientHeight + 1);
    expect(grade.clientHeight).toBeGreaterThanOrEqual(2 * 56 + 6);
    expect(['auto', 'scroll']).toContain(getComputedStyle(grade).overflowY);
    const itens = [...document.querySelectorAll<HTMLElement>('.bolsa-grade .item')];
    expect(itens).toHaveLength(state.inventory.length);
    expect(covered([itens[0]!, itens[itens.length - 1]!])).toEqual([]);
    // a fornalha e o ouro inteiros, por cima
    expect(cortados).toEqual([]);
    expect(covered(alvos)).toEqual([]);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('os 10 espaços, a bolsa cheia, a fornalha e o ouro cabem na largura e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    const state = fullBagState();
    mountEquipment(state);

    // Act
    const slots = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.espaco')]; return l.length === 10 ? l : null; });
    const items = [...document.querySelectorAll<HTMLElement>('.bolsa-grade .item')];
    const targets = [...document.querySelectorAll<HTMLElement>('.fornalha, .ouro, .vista, .filtros button')];
    const nums = [...document.querySelectorAll<HTMLElement>('.numero')];
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `../../art/raw/telas2/equipamento-${tela}.png` });

    // Assert
    expect(items).toHaveLength(state.inventory.length);
    expect(outside([...slots, ...items, ...targets, ...nums])).toEqual([]);
    expect(covered([...slots, ...targets])).toEqual([]);
    expect(covered(items.slice(0, 3))).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  it.each([
    { tela: 'notebook', w: 1366, h: 768 },
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'monitor-grande', w: 1920, h: 1080 },
  ])('a bolsa mostra as 60 vagas, vazias apagadas, todas à vista e sem rolagem, com 2 peças ou cheia ($tela; teste do usuário P0 1c)', async ({ w, h }) => {
    for (const [nome, state] of [['poucas', smallBagState()], ['cheia', fullBagState()]] as const) {
      // Arrange
      await page.viewport(w, h);
      mountEquipment(state);
      await waitFor(() => document.querySelector('.bolsa-grade .item'));
      await allFonts();

      // Act
      await new Promise((r) => setTimeout(r, 200));
      await page.screenshot({ path: `../../art/raw/telas2/equipamento-bolsa-${nome}-${w}.png` });
      const cells = [...document.querySelectorAll<HTMLElement>('.bolsa-grade > .item, .bolsa-grade > .vaga-vazia')];
      const body = document.querySelector<HTMLElement>('.janela-inventory > .janela-corpo')!;
      const off = cells.filter((c) => { const r = c.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.right > innerWidth; }).length;

      // Assert
      expect(cells.length, nome).toBe(state.inventorySize);
      expect(off, nome).toBe(0);
      expect(body.scrollHeight, nome).toBeLessThanOrEqual(body.clientHeight + 1);
      render(null, host());
    }
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('peça travada: o cadeado de pixel art fica no canto livre da peça, em escala inteira, sem cobrir Têmpera, ▲ nem a marca de novo ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    const state = fullBagState();
    state.inventory = state.inventory.map((it, i) => (i < 6 ? { ...it, locked: true, temper: 3 } : it));
    mountEquipment(state);

    // Act
    await waitFor(() => (document.querySelectorAll('.bolsa-grade img.cadeado').length === 6 ? true : null));
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `../../art/raw/telas2/equipamento-travadas-${tela}.png` });
    const icons = [...document.querySelectorAll<HTMLImageElement>('.bolsa-grade img.cadeado')];
    const hits = (a: DOMRect, b: DOMRect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const bad = icons.flatMap((img) => {
      const r = img.getBoundingClientRect();
      const tile = img.closest<HTMLElement>('.item')!;
      const t = tile.getBoundingClientRect();
      const others = [...tile.querySelectorAll<HTMLElement>('.tempera, .melhor, .novo')].filter((o) => hits(r, o.getBoundingClientRect()));
      const out: string[] = [];
      if (img.naturalWidth !== 16 || img.naturalHeight !== 16) out.push(`natural ${img.naturalWidth}×${img.naturalHeight}`);
      if (r.width !== r.height || r.width % 16 !== 0) out.push(`desenho ${r.width}×${r.height}`);
      if (r.left < t.left || r.right > t.right || r.top < t.top || r.bottom > t.bottom) out.push('fora da peça');
      if (others.length) out.push(`cobre ${others.map((o) => o.className).join(',')}`);
      if (getComputedStyle(img).imageRendering !== 'pixelated') out.push('borrado');
      return out;
    });

    // Assert
    expect(icons).toHaveLength(6);
    expect(bad).toEqual([]);
    expect(document.querySelector('.bolsa-grade')!.textContent).not.toContain('🔒');
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'celular em pé', w: 360, h: 780 },
  ])('a heroína é desenhada do atlas, em escala inteira e sem sair do boneco ($tela)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountEquipment(fullBagState());

    // Act
    const canvas = (await waitFor(() => document.querySelector<HTMLCanvasElement>('.heroi-sprite')))!;
    await new Promise((r) => setTimeout(r, 400));
    const ctx = canvas.getContext('2d')!;
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0;
    for (let i = 3; i < px.length; i += 4) if ((px[i] ?? 0) > 0) painted++;
    const css = canvas.getBoundingClientRect();
    const box = document.querySelector<HTMLElement>('.boneco')!.getBoundingClientRect();

    // Assert
    expect(painted).toBeGreaterThan(500);
    expect(Number.isInteger(css.width / canvas.width)).toBe(true);
    expect(css.top).toBeGreaterThanOrEqual(box.top - 1);
    expect(css.bottom).toBeLessThanOrEqual(box.bottom + 1);
  });

  it.each([
    { tela: 'celular em pé', w: 390, h: 844 },
    { tela: 'tablet em pé (iPad)', w: 768, h: 1024 },
    { tela: 'computador', w: 1280, h: 720 },
  ])('a peça da bolsa, presa, mostra as ações da comparação dentro da tela ($tela; auditoria P7.1)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountEquipmentLive(fullBagGame());
    const item = (await waitFor(() => document.querySelector<HTMLElement>('.bolsa-grade .item')))!;
    item.scrollIntoView({ block: 'center' });

    // Act
    await userEvent.click(item);
    // Equipar, Travar o vestido e os ícones (Vender, Desmanchar, Travar, Guardar; a Comum não vai à bancada)
    const actions = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('#cmp-painel.fixa .cmp-acoes button')].filter(visivel); return l.length >= 6 ? l : null; });

    // Assert
    expect(outside(actions)).toEqual([]);
    expect(covered(actions)).toEqual([]);
  });

  it.each([
    { tela: 'celular', w: 390, h: 844 },
    { tela: 'computador', w: 1280, h: 720 },
  ])('a carta do Abrasado mostra nome em brasa, mecânica com números, preço e despertar, dentro da tela ($tela)', async ({ tela, w, h }) => {
    // Arrange: Cilício do Penitente no despertar 2 (a mecânica ganha a linha da cura) na bolsa
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountEquipmentLive(uniqueBagGame());
    const item = (await waitFor(() => document.querySelector<HTMLElement>('.bolsa-grade .item.r3')))!;
    item.scrollIntoView({ block: 'center' });

    // Act: a peça da bolsa abre a comparação (F10), com o bloco do Abrasado embaixo das duas peças
    await userEvent.click(item);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.fixa .item-unique')))!.closest<HTMLElement>('#cmp-painel')!;
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/equipamento-abrasado-${tela}.png` });

    // Assert
    const text = card.textContent ?? '';
    expect(text).toContain('Cilício do Penitente');
    expect(text).toContain('Abrasado');
    expect(text).not.toMatch(/\{\w+\}|unique\.|trig\.|statNeg\.|cmp\./);
    expect(card.querySelectorAll('.unique-mech li').length).toBe(2);
    expect(card.querySelector('.unique-drawback')?.textContent).toContain('carga');
    // o nome em brasa no cabeçalho da peça da bolsa (a coluna da vestida fica vazia: a heroína não veste peito)
    expect(getComputedStyle(card.querySelectorAll('.cmp-pecas thead th')[1]!.querySelector('.cmp-nome')!).color).toBe('rgb(240, 122, 36)');
    expect(outside([card])).toEqual([]);
    // as ações ficam à vista dentro do painel, sem rolar (fora da parte que rola), e recebem o clique
    const actions = [...card.querySelectorAll<HTMLElement>('.cmp-acoes button')].filter(visivel);
    const box = card.getBoundingClientRect();
    expect(actions.map((b) => b.textContent ?? '').some((x) => x.startsWith('Equipar'))).toBe(true);
    expect(actions.length).toBeGreaterThanOrEqual(6); // o Abrasado não vai à bancada
    expect(actions.filter((a) => { const r = a.getBoundingClientRect(); return r.top < box.top || r.bottom > box.bottom + 1; }).map((a) => a.getAttribute('aria-label'))).toEqual([]);
    expect(covered(actions.filter((a) => !(a as HTMLButtonElement).disabled))).toEqual([]);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
  ])('com o mouse numa peça, a comparação fica dentro da tela sem cobrir a peça e os números mostram a prévia ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountEquipmentLive(fullBagGame());
    const item = (await waitFor(() => document.querySelector<HTMLElement>('.bolsa-grade .item.r2')))!;
    await new Promise((r) => setTimeout(r, 100));

    // Act
    await userEvent.hover(item);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.previa')))!;
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/equipamento-carta-${tela}.png` });

    // Assert
    const c = card.getBoundingClientRect();
    const i = item.getBoundingClientRect();
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    const overlaps = !(c.right <= i.left || c.left >= i.right || c.bottom <= i.top || c.top >= i.bottom);
    expect(overlaps).toBe(false);
    expect(document.querySelectorAll('.numero .delta:not(.vazia)').length).toBeGreaterThan(0);
  });

  it.each([
    { tela: 'tablet em pé (iPad)', w: 768, h: 1024 },
    { tela: 'tablet em pé grande', w: 820, h: 1180 },
    { tela: 'computador', w: 1024, h: 768 },
  ])('clique de ponteiro de verdade numa peça: seleciona, mostra as ações e a bolsa não se mexe sob o ponteiro ($tela; R1/R5)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountEquipmentLive(fullBagGame());
    const item = (await waitFor(() => document.querySelector<HTMLElement>('.bolsa-grade .item')))!;
    await new Promise((r) => setTimeout(r, 100));
    // Como quem vai mexer na bolsa: fontes carregadas e a peça à vista (senão o ponteiro do Playwright rola a página para
    // alcançá-la, e a medida pegaria a rolagem, não o layout; em 768 × 1024 a 1ª peça ficava a 65 px da borda de baixo)
    await document.fonts.ready;
    item.scrollIntoView({ block: 'center' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const top = () => Math.round(item.getBoundingClientRect().top);
    const tops = [top()];

    // Act
    await userEvent.hover(item);
    for (let i = 0; i < 3; i++) { await new Promise((r) => requestAnimationFrame(r)); tops.push(top()); }
    await userEvent.click(item);
    for (let i = 0; i < 3; i++) { await new Promise((r) => requestAnimationFrame(r)); tops.push(top()); }
    const actions = [...document.querySelectorAll<HTMLElement>('#cmp-painel.fixa .cmp-acoes button')].filter(visivel);

    // Assert
    expect(new Set(tops).size).toBe(1);
    expect(actions.map((b) => b.textContent ?? '').some((x) => x.startsWith('Equipar'))).toBe(true);
    expect(actions.length).toBeGreaterThanOrEqual(6);
    expect(outside(actions)).toEqual([]);
    expect(covered(actions)).toEqual([]);
  });

  it('arrastar uma peça da bolsa até a fornalha desmancha; até a heroína, equipa', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const state = fullBagState();
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    mountEquipment(state, c);
    const first = (await waitFor(() => document.querySelector<HTMLElement>('.bolsa-grade .item')))!;
    const id = first.dataset.item!;
    await new Promise((r) => setTimeout(r, 100)); // os ouvintes do arrasto entram num efeito, depois do primeiro desenho

    // Act
    dragTo(first, document.querySelector<HTMLElement>('.fornalha')!);
    await new Promise((r) => setTimeout(r, 50));
    dragTo(document.querySelectorAll<HTMLElement>('.bolsa-grade .item')[1]!, document.querySelector<HTMLElement>('.heroi-grande')!);
    await new Promise((r) => setTimeout(r, 50));

    // Assert
    expect(sent[0]).toEqual({ type: 'disenchant', itemId: id });
    expect(sent[1]).toMatchObject({ type: 'equip' });
  });
});

// Comparar itens (esqueleto aprovado: docs/esqueletos/comparar-itens.html): o painel lado a lado no computador (sobre a
// heroína e os números, nunca sobre a bolsa) e a folha embaixo em pé. A conta é do worker: aqui um Game de verdade
// atrás do cliente, como no jogo.
describe('Comparar itens no navegador (painel no computador, folha em pé)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'notebook', w: 1280, h: 720 },
    { tela: 'tablet deitado', w: 1024, h: 768 },
  ])('passar o mouse abre o painel sem mexer na bolsa e sem cobri-la; fixo, tudo cabe e todo controle recebe o clique ($w×$h)', async ({ w, h }) => {
    // Arrange: os dois anéis vestidos e um terceiro na bolsa (a escolha do anel aparece), com a bolsa quase cheia
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    toastList.value = [];
    const { game, bag } = ringsGame(40, { minutes: 20, longNames: true });
    mountEquipmentLive(game);
    const item = (await waitFor(() => document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${bag.id}"]`)))!;
    await allFonts();
    await new Promise((r) => setTimeout(r, 150));
    const rects = () => [...document.querySelectorAll<HTMLElement>('.bolsa-grade .item, .fornalha, .ouro')].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}`; }).join('|');
    const before = rects();

    // Act
    await userEvent.hover(item);
    const preview = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.previa')))!;
    await new Promise((r) => setTimeout(r, 100));
    const during = rects();
    const bolsa = document.querySelector<HTMLElement>('.bolsa')!.getBoundingClientRect();
    const panelBox = preview.getBoundingClientRect();
    await page.screenshot({ path: `../../art/raw/telas2/comparar-previa-${w}x${h}.png` });
    await userEvent.click(item);
    const pinned = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.fixa')))!;
    await new Promise((r) => setTimeout(r, 100));
    await page.screenshot({ path: `../../art/raw/telas2/comparar-fixa-${w}x${h}.png` });
    const afterPin = rects();
    const inner = pinned.querySelector<HTMLElement>('.cmp-corpo')!;
    const scrolls = inner.scrollHeight > inner.clientHeight + 1;
    const controls = [...pinned.querySelectorAll<HTMLElement>('button')].filter(visivel);
    const small = controls.flatMap((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.width >= 44 ? [] : [`${b.getAttribute('aria-label') ?? b.textContent}: ${Math.round(r.width)}×${Math.round(r.height)}`]; });
    // um fechar por nível (captura da F10: o × da fixa ficava sob o × da janela e, em 1440, sobre a moldura): o da fixa é
    // "Fechar" no pé, dentro da moldura, longe do × da janela
    const closers = controls.filter((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith('Fechar'));
    const frame = (() => { const r = pinned.getBoundingClientRect(); const cs = getComputedStyle(pinned); return { l: r.left + parseFloat(cs.borderLeftWidth), t: r.top + parseFloat(cs.borderTopWidth), r: r.right - parseFloat(cs.borderRightWidth), b: r.bottom - parseFloat(cs.borderBottomWidth) }; })();
    const closeBox = closers[0]?.getBoundingClientRect();
    const winClose = document.querySelector<HTMLElement>('.fechar')!.getBoundingClientRect();
    // os ícones das ações da peça com o nome escrito embaixo, como no celular (não só ao passar o mouse)
    const unlabeled = semRotulo(pinned);
    // os dois cadeados se distinguem à vista: o da vestida mostra a peça dela e diz o espaço
    const wornLock = pinned.querySelector<HTMLElement>('.cmp-travar');

    // Assert
    expect(during).toBe(before);
    expect(afterPin).toBe(before); // fixa, ela cresce por cima do alto da bolsa, que não se mexe
    expect(scrolls).toBe(false); // e mostra tudo sem rolar
    expect(panelBox.bottom).toBeLessThanOrEqual(bolsa.top + 1);
    expect([panelBox.left >= 0, panelBox.right <= innerWidth + 1, panelBox.top >= 0]).toEqual([true, true, true]);
    expect(cortados(pinned)).toEqual([]);
    expect(controls.length).toBeGreaterThanOrEqual(9); // Anel I e II, Equipar, Travar o vestido, os 5 ícones e Fechar
    expect(closers.length).toBe(1);
    expect(closers[0]!.closest('.cmp-acoes')).not.toBeNull();
    expect([closeBox!.left >= frame.l, closeBox!.right <= frame.r, closeBox!.top >= frame.t, closeBox!.bottom <= frame.b]).toEqual([true, true, true, true]);
    expect(closeBox!.top - winClose.bottom).toBeGreaterThan(200);
    expect(unlabeled).toEqual([]);
    expect(escalaQuebrada(pinned)).toEqual([]);
    expect(wornLock?.querySelector('img.cmp-travar-peca')).not.toBeNull();
    expect(wornLock?.textContent).toContain('no Anel I');
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
    expect(small).toEqual([]);
  });

  it.each([
    { tela: 'celular', w: 360, h: 780 },
    { tela: 'celular grande', w: 412, h: 915 },
    { tela: 'tablet em pé', w: 768, h: 1024 },
  ])('em pé, tocar abre a folha embaixo com fundo: as ações ficam no fim, à vista, e recebem o toque ($w×$h)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    toastList.value = [];
    // vinte minutos de jogo (as quatro skills da barra, dano de três algarismos) e os nomes mais longos que existem:
    // assim a folha de 360 cortava a coluna do chefe e partia "Saqueado/r"
    const { game, bag } = ringsGame(12, { minutes: 20, longNames: true });
    mountEquipmentLive(game);
    const item = (await waitFor(() => document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${bag.id}"]`)))!;
    await allFonts();
    item.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 150));

    // Act
    await userEvent.click(item);
    const sheet = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.cmp-folha.fixa')))!;
    await new Promise((r) => setTimeout(r, 150));
    await page.screenshot({ path: `../../art/raw/telas2/comparar-folha-${w}x${h}.png` });
    const box = sheet.getBoundingClientRect();
    const actions = [...sheet.querySelectorAll<HTMLElement>('.cmp-acoes button')].filter(visivel);
    const corpo = sheet.querySelector<HTMLElement>('.cmp-corpo')!;
    corpo.scrollTop = corpo.scrollHeight;
    await new Promise((r) => setTimeout(r, 50));
    await page.screenshot({ path: `../../art/raw/telas2/comparar-folha-fim-${w}x${h}.png` });

    // Assert
    expect([box.left >= 0, box.right <= innerWidth + 1, box.bottom <= innerHeight + 1, box.top >= 0]).toEqual([true, true, true, true]);
    expect(document.querySelector('.cmp-fundo')).toBeTruthy();
    expect(cortados(sheet)).toEqual([]);
    expect(semRotulo(sheet)).toEqual([]);
    expect(escalaQuebrada(sheet)).toEqual([]);
    expect(sheet.querySelectorAll('.acao-ic img').length).toBeGreaterThanOrEqual(5); // os ícones das ações entram na conta
    expect(palavrasPartidas(sheet, '.cmp-nome, .cmp-af, .cmp-rot, .cmp-veredito li, .cmp-auto')).toEqual([]);
    expect([medirAbas(sheet).abas, medirAbas(sheet).pecas, medirAbas(sheet).build]).toEqual([[], true, true]); // em pé, sem abas
    expect(actions.length).toBe(7);
    expect(actions.every((b) => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= box.top; })).toBe(true);
    expect(covered(actions)).toEqual([]);
  });

  // Computador baixo (até 800 px de altura): o caso difícil medido no jogo (dois vetos, quatro skills, sete linhas por peça)
  // rolava 139 px dentro da fixa em 1024 × 768. O veredito e as ações ficam; o meio vira as abas "Peças" e "Na sua build"
  // (a do veredito primeiro), trocadas pelas setas com o foco à vista, e o Tab segue para a escolha do anel.
  it.each([
    { tela: 'tablet deitado', w: 1024, h: 768 },
    { tela: 'notebook', w: 1280, h: 720 },
    { tela: 'notebook comum', w: 1366, h: 768 },
  ])('computador baixo: o caso difícil cabe sem rolar; o meio vira duas abas, a do veredito primeiro, trocadas pelas setas ($w×$h)', async ({ w, h }) => {
    // Arrange
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    toastList.value = [];
    const { game, bag } = hardRingsGame();
    mountEquipmentLive(game);
    const item = (await waitFor(() => document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${bag.id}"]`)))!;
    await allFonts();
    await new Promise((r) => setTimeout(r, 150));
    await userEvent.hover(item);
    await userEvent.click(item);
    const pinned = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.fixa')))!;
    await new Promise((r) => setTimeout(r, 150));
    const start = medirAbas(pinned);
    const actionsAt = () => Math.round(pinned.querySelector<HTMLElement>('.cmp-acoes')!.getBoundingClientRect().top);
    const actionsBefore = actionsAt();
    await page.screenshot({ path: `../../art/raw/telas2/comparar-baixo-build-${w}x${h}.png` });

    // Act
    pinned.querySelector<HTMLElement>(`[role="radiogroup"][aria-label="${t('cmp.tabs')}"] [aria-checked="true"]`)!.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await new Promise((r) => setTimeout(r, 50));
    const focused = document.activeElement as HTMLElement;
    const ring = (({ outlineStyle, outlineWidth }) => ({ outlineStyle, outlineWidth }))(getComputedStyle(focused)); // o estilo vivo mudaria com o Tab
    const pieces = medirAbas(pinned);
    const actionsAfter = actionsAt();
    await page.screenshot({ path: `../../art/raw/telas2/comparar-baixo-pecas-${w}x${h}.png` });
    await userEvent.tab();
    const next = document.activeElement as HTMLElement;
    const controls = [...pinned.querySelectorAll<HTMLElement>('button')].filter(visivel);

    // Assert
    expect(start).toEqual({ abas: ['Peças', 'Na sua build'], marcada: 'Na sua build', pecas: false, build: true, rola: [] });
    expect(pieces).toEqual({ abas: ['Peças', 'Na sua build'], marcada: 'Peças', pecas: true, build: false, rola: [] });
    expect(actionsAfter).toBe(actionsBefore); // trocar de aba não mexe nas ações
    expect(focused.textContent).toBe('Peças');
    expect([ring.outlineStyle, parseFloat(ring.outlineWidth) >= 2]).toEqual(['solid', true]);
    expect(next.closest('.cmp-qual')).not.toBeNull(); // o Tab sai das abas para a escolha do anel
    expect(visivel(pinned.querySelector('#cmp-veredito')!)).toBe(true);
    expect(pinned.getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight + 1); // fixa, ela pode crescer sobre o alto da bolsa
    expect(cortados(pinned)).toEqual([]);
    expect(escalaQuebrada(pinned)).toEqual([]);
    expect(outside(controls)).toEqual([]);
    expect(covered(controls)).toEqual([]);
  });

  it('computador largo (1440×900): o caso difícil mostra as peças e a build lado a lado, sem abas e sem rolar', async () => {
    // Arrange
    await page.viewport(1440, 900);
    await waitFor(() => (innerWidth === 1440 && innerHeight === 900 ? true : null));
    toastList.value = [];
    const { game, bag } = hardRingsGame();
    mountEquipmentLive(game);
    const item = (await waitFor(() => document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${bag.id}"]`)))!;
    await allFonts();
    await new Promise((r) => setTimeout(r, 150));

    // Act
    await userEvent.hover(item);
    await userEvent.click(item);
    const pinned = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.fixa')))!;
    await new Promise((r) => setTimeout(r, 150));
    await page.screenshot({ path: '../../art/raw/telas2/comparar-dificil-1440x900.png' });

    // Assert
    expect(medirAbas(pinned)).toEqual({ abas: [], marcada: 'Na sua build', pecas: true, build: true, rola: [] });
  });
});

// Os ícones das ações da peça (ouro, Cinza, cadeado, baú, bancada, bolsa, heroína) desenhados fora da escala inteira: o teto
// de 36 px encolhia o ouro (39 px) a 0,92× e a bigorna (42 px) a 0,86×. Cada janela que os usa entra: a carta da peça vestida
// e a do baú (presa no computador, folha em pé); a comparação, fixa e folha, nos testes de cima.
describe('ícones das ações da peça em escala inteira, em toda janela que os usa', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'tablet deitado', w: 1024, h: 768 },
    { tela: 'celular', w: 360, h: 780 },
    { tela: 'tablet em pé', w: 768, h: 1024 },
  ])('a carta da peça vestida e a do baú ($w×$h)', async ({ w, h }) => {
    // Arrange: um anel Encantado vestido (Tirar e Levar à bancada) e uma peça no baú (Pegar)
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    toastList.value = [];
    const { game } = ringsGame(6);
    const stored = game.char!.inventory.at(-1)!;
    game.apply({ type: 'toChest', itemId: stored.id, tab: 0 });
    mountEquipmentLive(game);
    const slot = (await waitFor(() => document.querySelector<HTMLElement>('.espaco[data-slot="ring1"]')))!;
    await allFonts();
    await new Promise((r) => setTimeout(r, 100));

    // Act
    await userEvent.click(slot);
    const worn = await acoesCarregadas(`.carta.presa .acao-ic[aria-label="${t('act.unequip')}"]`);
    const wornScale = { n: worn.querySelectorAll('.acao-ic img').length, bad: escalaQuebrada(worn) };
    await userEvent.click(worn.querySelector<HTMLElement>('.carta-fechar')!); // em pé, a folha da carta cobre a bolsa
    await userEvent.click(document.querySelectorAll<HTMLElement>('.bolsa-vistas .vista')[1]!);
    const chestTile = (await waitFor(() => document.querySelector<HTMLElement>(`.bolsa-grade .item[data-item="${stored.id}"]`)))!;
    await userEvent.click(chestTile);
    const chest = await acoesCarregadas(`.carta.presa .acao-ic[aria-label="${t('act.fromChest')}"]`);
    const chestScale = { n: chest.querySelectorAll('.acao-ic img').length, bad: escalaQuebrada(chest) };

    // Assert
    expect(wornScale).toEqual({ n: 2, bad: [] });
    expect(chestScale).toEqual({ n: 1, bad: [] });
  });
});

/** O caso difícil (no jogo, a fixa rolava 139 px em 1024 × 768), no pior que o jogo faz: os dois anéis vestidos Primorosos
 *  com os 5 afixos de defesa e um Primoroso com 5 de ataque na bolsa, nenhum atributo em comum (11 linhas com o implícito),
 *  no tier que o ilvl 30 dá (T2). O veredito é "parece melhor, mas piora" com dois vetos (defesa e recuperação), as quatro
 *  skills da barra e os nomes mais longos. */
function hardRingsGame(): { game: Game; bag: ReturnType<typeof makeItem> } {
  const { game, bag } = ringsGame(40, { minutes: 20, longNames: true });
  const c = game.char!;
  const guard = ['life', 'resFire', 'resCold', 'resLight', 'lifeRegen'];
  for (const [slot, seed] of [['ring1', 11], ['ring2', 23]] as const) {
    const ring = makeItem({ rarity: 2, baseId: 'iron_ring', ilvl: 30, seed });
    ring.affixes = guard.map((id) => ({ id, tier: 2, roll: 0.9 }));
    ring.name = [tList('exq1').indexOf('Estandarte'), tList('exq2').indexOf('Sombrio')];
    c.equipment[slot] = ring;
  }
  bag.affixes = ['physAdd', 'attackSpeed', 'critChance', 'eleInc', 'fireAdd'].map((id) => ({ id, tier: 2, roll: 0.9 }));
  game.touch();
  return { game, bag };
}

/** As abas da comparação como se veem: os nomes (vazio se escondidas), a marcada, se as peças e a build estão à vista, e o
 *  que rola dentro da fixa (o corpo e as abas). */
function medirAbas(painel: HTMLElement): { abas: (string | null)[]; marcada: string | null; pecas: boolean; build: boolean; rola: string[] } {
  const grupo = painel.querySelector<HTMLElement>(`[role="radiogroup"][aria-label="${t('cmp.tabs')}"]`);
  const radios = grupo ? [...grupo.querySelectorAll<HTMLElement>('[role="radio"]')] : [];
  const caixas = [painel.querySelector<HTMLElement>('.cmp-corpo'), ...painel.querySelectorAll<HTMLElement>('.cmp-aba')];
  return {
    abas: grupo && visivel(grupo) ? radios.map((r) => r.textContent) : [],
    marcada: radios.find((r) => r.getAttribute('aria-checked') === 'true')?.textContent ?? null,
    pecas: visivel(painel.querySelector('.cmp-pecas')!),
    build: visivel(painel.querySelector('.cmp-skills')!),
    rola: caixas.filter((e): e is HTMLElement => !!e && visivel(e) && e.scrollHeight > e.clientHeight + 1).map((e) => `${e.className} ${e.scrollHeight - e.clientHeight}`),
  };
}

/** A carta presa que tem o botão `sel`, depois que a arte dos ícones dela carregou (sem a arte, a escala não se mede). */
async function acoesCarregadas(sel: string): Promise<HTMLElement> {
  const btn = (await waitFor(() => document.querySelector<HTMLElement>(sel)))!;
  const card = btn.closest<HTMLElement>('.carta')!;
  await waitFor(() => ([...card.querySelectorAll<HTMLImageElement>('.acao-ic img')].every((i) => i.complete && i.naturalHeight > 0) ? true : null));
  return card;
}

/** Herói com os dois anéis vestidos, um terceiro anel na bolsa e mais `extra` peças; `minutes` de jogo antes (dez ticks por
 *  segundo), e `longNames` dá às peças as palavras mais longas dos nomes ("do Saqueador", "Estandarte"). */
function ringsGame(extra: number, opts: { minutes?: number; longNames?: boolean } = {}): { game: Game; bag: ReturnType<typeof makeItem> } {
  setLang('pt-BR');
  const game = new Game(newGameState(3));
  game.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  game.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < (opts.minutes ?? 0) * 600; i++) game.tick();
  const c = game.char!;
  // sementes fixas: sem elas a semente vem do contador do arquivo, e o anel mudava com os testes que rodaram antes
  c.equipment.ring1 = makeItem({ rarity: 1, baseId: 'iron_ring', ilvl: 20, seed: 11 });
  c.equipment.ring2 = makeItem({ rarity: 2, baseId: 'iron_ring', ilvl: 24, seed: 23 });
  const bag = makeItem({ rarity: 2, baseId: 'iron_ring', ilvl: 30, seed: 37 });
  if (opts.longNames) {
    // o nome da Encantada vem do primeiro afixo: "Anel de Ferro do Saqueador" (sem repetir o afixo, se já tiver)
    const ring1 = c.equipment.ring1;
    ring1.affixes = [{ id: 'itemFind', tier: 3, roll: 0.5 }, ...ring1.affixes.filter((a) => a.id !== 'itemFind')];
    bag.name = [tList('exq1').indexOf('Estandarte'), tList('exq2').indexOf('Sombrio')];
  }
  c.inventory.push(bag);
  for (let i = 0; i < extra; i++) c.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2, seed: 1000 + i }));
  game.touch();
  return { game, bag };
}

/** Arte do painel fora da escala inteira (nem metade exata nem 1×, 2×…): a peça de 44 px reduzida a 32 em 360 borrava, e os
 *  ícones das ações do kit (os mesmos da carta) encolhiam o ouro a 0,92× e a bigorna a 0,86×. */
function escalaQuebrada(painel: HTMLElement): string[] {
  return [...painel.querySelectorAll<HTMLImageElement>('img')].flatMap((img) => {
    if (!visivel(img) || !img.naturalHeight) return [];
    const k = img.getBoundingClientRect().height / img.naturalHeight;
    const ok = Math.abs(k - 0.5) < 0.02 || (k > 0.98 && Math.abs(k - Math.round(k)) < 0.02);
    return ok ? [] : [`${img.src.split('/').pop()?.split('?')[0]} ${k.toFixed(2)}×`];
  });
}

/** Ícones das ações da peça sem o nome escrito à vista dentro do próprio botão (o nome só ao passar o mouse, ou vazando). */
function semRotulo(painel: HTMLElement): (string | null)[] {
  return [...painel.querySelectorAll<HTMLElement>('.cmp-mais .acao-ic')].flatMap((b) => {
    const l = b.querySelector<HTMLElement>('.rotulo');
    const r = l?.getBoundingClientRect();
    const box = b.getBoundingClientRect();
    return l && getComputedStyle(l).visibility === 'visible' && r && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5 ? [] : [b.getAttribute('aria-label')];
  });
}

/** Palavras partidas entre duas linhas: a quebra em qualquer ponto salva a largura, mas "Saqueado / r" não se lê. */
function palavrasPartidas(raiz: HTMLElement, sel: string): string[] {
  const out: string[] = [];
  for (const el of raiz.querySelectorAll<HTMLElement>(sel)) {
    if (!visivel(el)) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.closest('.so-leitor')) continue;
      for (const m of n.textContent!.matchAll(/\S+/g)) {
        const at = m.index ?? 0;
        const r = document.createRange();
        r.setStart(n, at);
        r.setEnd(n, at + m[0].length);
        const lines = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
        if (lines.size > 1) out.push(m[0]);
      }
    }
  }
  return out;
}

/** A Tela do Herói no Equipamento com um Game de verdade atrás do cliente: cada comando muda o jogo e o estado. */
function mountEquipmentLive(game: Game): void {
  const snap = signal(buildState(game, []));
  const c = client();
  c.send = (cmd) => { const r = game.apply(cmd); snap.value = buildState(game, []); return Promise.resolve(r); };
  openWindow.value = 'inventory';
  const Root = () => (
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={snap.value} />}</HeroScreen></div>
    </RuntimeProvider>
  );
  render(<Root />, host());
}

// Passada do tablet (achado da F10b): em pé, a caixa de 32 px dos ícones dos números encolhia a arte de 48 × 48 (dano) e
// de 22 × 44 (defesa) para 0,67 e 0,73, e o desenho borrava. A F10b corrigiu a Bancada e o Mercador no branch dela; aqui
// as outras janelas com os números.
describe('números das janelas em pé: ícones em escala inteira', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  const TELAS = [
    { tela: 'celular', w: 360, h: 780 },
    { tela: 'tablet', w: 768, h: 1024 },
    { tela: 'tablet grande', w: 820, h: 1180 },
  ];
  const JANELAS: TabId[] = ['inventory', 'character', 'skills', 'talents', 'maps', 'filter'];

  it.each(TELAS.flatMap((x) => JANELAS.map((tab) => ({ ...x, tab }))))('$tab em $tela ($w×$h)', async ({ w, h, tab }) => {
    // Arrange
    await page.viewport(w, h);
    await waitFor(() => (innerWidth === w && innerHeight === h ? true : null));
    document.documentElement.classList.add('retrato');
    const state = fullBagState();
    openWindow.value = tab;

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    await waitFor(() => (document.querySelectorAll('.numero img').length >= 2 ? true : null));
    const pecas = (await pecasPixelArt(document.querySelector('.tela-heroi')!)).filter((p) => p.el.matches('.numero img'));

    // Assert
    const inteiro = (v: number) => Math.abs(v - Math.round(v)) < 0.02 && v > 0.98;
    expect(pecas.length).toBeGreaterThanOrEqual(2);
    expect(pecas.filter((p) => !(inteiro(p.sx) && inteiro(p.sy))).map((p) => `${p.nome} ${p.sx.toFixed(3)}×${p.sy.toFixed(3)}`)).toEqual([]);
  });
});

function mountEquipment(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'inventory';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

/** Arrasto de verdade com o ponteiro: aperta no centro de `from`, anda e solta no centro de `to`. */
function dragTo(from: HTMLElement, to: HTMLElement): void {
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const at = (x: number, y: number) => ({ bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 });
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
  from.dispatchEvent(new PointerEvent('pointerdown', at(x0, y0)));
  window.dispatchEvent(new PointerEvent('pointermove', at(x0 + 20, y0 - 20)));
  window.dispatchEvent(new PointerEvent('pointermove', at(x1, y1)));
  window.dispatchEvent(new PointerEvent('pointerup', { ...at(x1, y1), buttons: 0 }));
}

describe('cartão de morte e aviso fora do centro da arena (reauditoria, top 10 item 4; P3.1)', () => {
  afterEach(() => { chronicle.value = []; document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador baixo', w: 1280, h: 720 },
    { tela: 'celular em pé', w: 360, h: 780 },
  ])('o cartão de morte fica no canto, longe do centro da arena e do altar, e recebe o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    hudBoxFor(w, h);
    const portrait = isPortrait(w, h);
    const { c, state } = hudGame();
    const dead: StateSnapshot = { ...state, death: { killer: 'skeleton', tier: 'normal', dmgType: 'phys', amount: 42, content: 'z1', failed: [], potions: 0, potionsMax: 3, tips: [] } };
    pushToasts([{ id: 9, key: 'toast.advance', kind: 'info' }], 30);

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><Chronicle /><BottomBlock state={dead} /><DeathCard state={dead} /></div><Toasts /></div>
      </RuntimeProvider>,
      host(),
    );
    const card = (await waitFor(() => document.querySelector<HTMLElement>('.death-card')))!;
    await page.screenshot({ path: `../../art/raw/telas2/morte-${tela.replace(/ /g, '-')}.png` });
    const r = card.getBoundingClientRect();
    const bar = document.querySelector<HTMLElement>('.bloco')!.getBoundingClientRect();
    const arenaCenter = portrait ? { x: innerWidth / 2, y: innerHeight * 0.23 } : { x: innerWidth / 2, y: innerHeight / 2 };
    const covers = (b: DOMRect, x: number, y: number) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    const overlaps = (a: DOMRect, b: DOMRect) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);

    // Assert
    expect(covers(r, arenaCenter.x, arenaCenter.y)).toBe(false);
    expect(overlaps(r, bar)).toBe(false);
    expect(r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight).toBe(true);
    expect(covered([...card.querySelectorAll<HTMLElement>('button')])).toEqual([]);
    for (const t of document.querySelectorAll<HTMLElement>('.toast')) expect(overlaps(t.getBoundingClientRect(), r)).toBe(false);
  });
});

describe('Skills no navegador (barra, trilha de ranks, Insígnias)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'notebook', w: 1366, h: 768 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('vagas, trilha, medalhões e Insígnias cabem na largura e recebem o clique; a heroína em escala inteira ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    mountSkillScreen(skillState());

    // Act
    const slots = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.skl-barra .vaga button')]; return l.length === 4 ? l : null; });
    await document.fonts.ready;
    await allFonts();
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `../../art/raw/telas2/skills-${tela}.png` });
    const controls = [...document.querySelectorAll<HTMLElement>('.skl .grande, .skl .irma, .skl .acao-btn, .skl .marca, .skl .medalhao, .skl .encaixe, .skl .gema, .skl .poco .acao')];
    const canvas = document.querySelector<HTMLCanvasElement>('.skl .heroi-sprite')!;
    const box = document.querySelector<HTMLElement>('.skl-heroi')!.getBoundingClientRect();
    const numbers = document.querySelector<HTMLElement>('.skl .numeros')!.getBoundingClientRect();
    const focus = document.querySelector<HTMLElement>('.skl-foco')!.getBoundingClientRect();

    // Assert
    expect(controls.length).toBeGreaterThan(20);
    expect(outside([...slots, ...controls])).toEqual([]);
    expect(covered([...slots, ...controls])).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    // as opções da vaga só ocupam o lugar das irmãs (a .opcoes solta da tela de Opções dava 3 colunas e recuo e espremia o
    // nome em duas linhas, por cima do "Opções da vaga")
    const opcoes = document.querySelector<HTMLElement>('.skl .opcoes')!.getBoundingClientRect();
    const irmas = document.querySelector<HTMLElement>('.skl .irmas')!.getBoundingClientRect();
    const nome = document.querySelector<HTMLElement>('.skl .cabeca h3')!;
    if (!portrait) expect(Math.round(opcoes.width - irmas.width), 'a coluna das opções mais larga que as irmãs').toBeLessThanOrEqual(1);
    expect(nome.getBoundingClientRect().height, 'o nome da skill numa linha só').toBeLessThan(parseFloat(getComputedStyle(nome).fontSize) * 1.6);
    expect(Number.isInteger(canvas.getBoundingClientRect().width / canvas.width)).toBe(true);
    expect(canvas.getBoundingClientRect().height).toBeLessThanOrEqual(box.height + 1);
    expect(canvas.getBoundingClientRect().width).toBeLessThanOrEqual(box.width + 1);
    if (portrait) {
      // em pé a tela rola: a 2ª captura mostra o fim (trilha e Insígnias)
      const body = document.querySelector<HTMLElement>('.janela-skills > .janela-corpo')!;
      body.scrollTop = body.scrollHeight;
      await new Promise((r) => setTimeout(r, 100));
      await page.screenshot({ path: `../../art/raw/telas2/skills-${tela}-fim.png` });
    } else {
      // no computador tudo cabe sem rolar, e o foco não passa por baixo dos três números
      expect(document.querySelector<HTMLElement>('.janela-skills > .janela-corpo')!.scrollHeight).toBeLessThanOrEqual(innerHeight);
      expect(focus.right).toBeLessThanOrEqual(numbers.left);
      expect(canvas.getBoundingClientRect().right).toBeLessThanOrEqual(focus.left);
    }
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
  ])('com o mouse na próxima marca, a carta abre embaixo dela (a trilha à vista) sem cobrir os três números, e os números mostram a prévia de +1 rank ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountSkillScreen(skillState());
    const next = (await waitFor(() => document.querySelector<HTMLElement>('.skl .marca.proxima')))!;

    // Act
    await userEvent.hover(next);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('#carta-skill')))!;
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/skills-carta-${tela}.png` });

    // Assert
    const c = card.getBoundingClientRect();
    const m = next.getBoundingClientRect();
    const n = document.querySelector<HTMLElement>('.skl .numeros')!.getBoundingClientRect();
    const apart = (a: DOMRect, b: DOMRect) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(apart(c, m)).toBe(true);
    expect(c.top).toBeGreaterThanOrEqual(m.bottom);
    expect(apart(c, n)).toBe(true);
    expect(document.querySelectorAll('.skl .numero .delta:not(.vazia)').length).toBeGreaterThan(0);
  });

  it('clique de ponteiro de verdade na próxima marca pede +1 rank (e a trilha não se mexe)', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    const state = skillState();
    mountSkillScreen(state, c);
    const next = (await waitFor(() => document.querySelector<HTMLElement>('.skl .marca.proxima')))!;
    await allFonts();
    const left = Math.round(next.getBoundingClientRect().left);

    // Act
    await userEvent.hover(next);
    await userEvent.click(next);

    // Assert
    expect(sent).toEqual([{ type: 'allocNode', nodeId: state.tree!.loadout[0] }]);
    expect(Math.round(next.getBoundingClientRect().left)).toBe(left);
  });

  it('arrastar uma opção da vaga até a vaga da barra troca a skill, e arrastar uma Insígnia até o encaixe encaixa', async () => {
    // Arrange: uma 2ª principal aprendida, fora da barra
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    const state = skillState((g) => { const other = otherMain(g); g.apply({ type: 'allocNode', nodeId: other }); });
    const other = state.tree!.skills.find((x) => x.kind === 'main' && x.rank > 0 && x.slot === null)!;
    mountSkillScreen(state, c);
    const sister = (await waitFor(() => document.querySelector<HTMLElement>(`.skl .irma[data-skill="${other.id}"]`)))!;
    await new Promise((r) => setTimeout(r, 100));

    // Act
    dragTo(sister, document.querySelector<HTMLElement>('.skl-barra [data-drop="vaga:main"] button')!);
    await new Promise((r) => setTimeout(r, 50));
    dragTo(document.querySelector<HTMLElement>('.skl .gema')!, document.querySelector<HTMLElement>('.skl [data-drop="encaixe:1"]')!);
    await new Promise((r) => setTimeout(r, 50));

    // Assert
    expect(sent[0]).toEqual({ type: 'setLoadout', slot: 0, skillId: other.id });
    expect(sent[1]).toMatchObject({ type: 'setInsignia', index: 1, skillId: other.id }); // depois da troca, a tela mostra a skill que entrou
  });
});

// F10c (axe): o <ul id="melhorias-lista" role="tooltip"> do botão "Equipar melhorias" punha num <ul> um papel que ele não
// aceita ("incompleto" com a lista escondida, violação com ela à vista).
describe('botão de melhorias: a dica tem um papel que o elemento aceita', () => {
  afterEach(() => { document.documentElement.style.removeProperty('--k'); });

  it('o alvo do aria-describedby é a dica (role=tooltip) e não é ul, ol nem li; a lista dentro dela segue sem marcador', async () => {
    // Arrange: dois peitos na bolsa, um deles melhor que o equipado
    await page.viewport(1440, 900);
    hudBoxFor(1440, 900);
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.char!.inventory.push(...[20, 30].map((ilvl) => makeItem({ baseId: 'cuirass', rarity: 1, ilvl })));
    const state = buildState(g, []);

    // Act: o teclado chega ao botão
    render(<RuntimeProvider value={{ client: client(), sfx: null }}><div class="jogo"><div class="hud-raiz"><BottomBlock state={state} /></div></div></RuntimeProvider>, host());
    const botao = (await waitFor(() => document.querySelector<HTMLButtonElement>('.melhorias')))!;
    botao.focus();
    await new Promise((r) => requestAnimationFrame(r));

    // Assert
    const dica = document.getElementById(botao.getAttribute('aria-describedby') ?? '')!;
    expect(dica).not.toBeNull();
    expect(dica.getAttribute('role')).toBe('tooltip');
    expect(['UL', 'OL', 'LI']).not.toContain(dica.tagName);
    expect(visivel(dica)).toBe(true);
    expect(dica.textContent).toMatch(/Peito/);
    const lista = dica.querySelector('ul')!;
    expect(getComputedStyle(lista).listStyleType).toBe('none');
    expect(getComputedStyle(lista).marginTop).toBe('0px');
    expect(getComputedStyle(lista).paddingLeft).toBe('0px');
    expect(dica.querySelectorAll('li').length).toBe(state.upgradePlan.length);
  });
});

describe('Ponto sem destino no navegador (teste do usuário, P0 1a)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); document.documentElement.style.removeProperty('--k'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900, todas: false },
    { tela: 'computador-largo', w: 1920, h: 1080, todas: false },
    { tela: 'computador-largo-9-telas', w: 1920, h: 1080, todas: true },
    { tela: 'computador-baixo', w: 1280, h: 720, todas: true },
    { tela: 'notebook', w: 1366, h: 641, todas: true },
    { tela: 'celular-deitado', w: 844, h: 390, todas: true, dpr: 2, soBalao: true },
    { tela: 'celular-em-pe', w: 360, h: 780, todas: false },
  ])('no nível 3 com 1 ponto: o guia aponta para Talentos e a tela de Skills diz o motivo e leva até lá ($tela)', async ({ tela, w, h, todas, dpr, soBalao }) => {
    // Arrange: heroína nova (guia ligado), nível 3, 1 ponto de skill e nenhum de atributo
    await page.viewport(w, h);
    hudBoxFor(w, h, dpr ?? 1);
    setLang('pt-BR');
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    g.apply({ type: 'playStyle', mode: 'manual' }); // a resposta de "Como você quer jogar?" (o balão espera por ela)
    g.char!.level = 3;
    g.char!.skillPoints = 1;
    g.char!.talentPoints = 1;
    g.char!.attrPoints = 0;
    g.apply({ type: 'setAi', ai: g.char!.ai }); // um comando qualquer atualiza o guia e libera Skills e Talentos, como subir de nível
    const state = buildState(g, []);
    // todas: o menu com as 9 telas (3 fileiras em 4 colunas): o balão não pode cobrir a fileira de cima nem as moedas
    const tabs = todas ? TAB_ORDER : TAB_ORDER.filter((id) => state.tabs.includes(id === 'talents' ? 'skills' : id) || id === 'settings');

    // Act: o HUD com o balão do guia
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class={`jogo guia-${state.guide?.id}`}><div class="hud-raiz">
          <MenuDock state={state} tabs={tabs} dots={{}} /><GuideBubble state={state} tabs={tabs} /><HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    const bubble = (await waitFor(() => document.querySelector<HTMLElement>('.guia-balao')))!;
    await allFonts();
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/ponto-sem-destino-guia-${tela}.png` });
    const target = document.querySelector<HTMLElement>('.menu button.guia-alvo');
    const bubbleText = bubble.textContent ?? '';
    // a ponta do balão (o ::after) fica sobre o ícone alvo, com o menu em 4 colunas (caixa larga) ou em 5 (estreita)
    const ponta = getComputedStyle(bubble, '::after');
    const kb = bubble.getBoundingClientRect().width / bubble.offsetWidth;
    const pontaX = ponta.display === 'none' ? null
      : bubble.getBoundingClientRect().left + (bubble.offsetWidth - bubble.clientLeft - parseFloat(ponta.right) - parseFloat(ponta.width) / 2 - 1) * kb;
    const alvo = target?.getBoundingClientRect();
    // no arranjo baixo e no celular deitado o balão fica em cima da rota, sem seta
    const baixo = document.documentElement.classList.contains('hud-baixo') || (!isPortrait(w, h) && h <= 520);
    const b = bubble.getBoundingClientRect();
    const cobre = ['.dock', '.heroi', '.direita', '.bloco'].filter((sel) => {
      const r = document.querySelector<HTMLElement>(sel)!.getBoundingClientRect();
      return Math.min(b.right, r.right) - Math.max(b.left, r.left) > 0.5 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 0.5;
    });
    // celular deitado: só o balão (a tela de Skills ainda não tem arranjo deitado, anotado para depois)
    if (soBalao) {
      expect(pontaX).toBeNull();
      expect(cobre.filter((sel) => sel !== '.direita')).toEqual([]);
      expect(bubbleText).toContain('Talentos');
      return;
    }
    render(null, host());
    // e a tela de Skills
    mountSkillScreen(state);
    const go = (await waitFor(() => document.querySelector<HTMLElement>('.skl .sem-destino button')))!;
    await allFonts();
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/ponto-sem-destino-skills-${tela}.png` });

    // Assert
    expect(state.guide).toMatchObject({ id: 'skillsTalents', target: 'talents' });
    expect(target?.getAttribute('aria-label')).toBe('Talentos');
    if (pontaX !== null) {
      expect(pontaX).toBeGreaterThanOrEqual(alvo!.left);
      expect(pontaX).toBeLessThanOrEqual(alvo!.right);
    }
    // o balão não cobre o menu, o cartão nem o altar; no arranjo baixo ele fica sobre a rota, sem seta (o alvo pulsa)
    if (!isPortrait(w, h)) expect(cobre.filter((sel) => !(baixo && sel === '.direita'))).toEqual([]);
    if (baixo) expect(pontaX).toBeNull();
    expect(bubbleText).toContain('Talentos');
    expect(document.querySelector('.skl .sem-destino [role=status]')?.textContent).toBe('Rank 2 no nível 4. O ponto de Talento entra na árvore: gaste em Talentos.');
    expect(outside([go])).toEqual([]);
    expect(covered([go])).toEqual([]);
    // o botão de ação do kit (como o "Pôr na barra"), não o botão pequeno que parecia link: 44 px ou mais
    expect(go.classList.contains('acao-btn')).toBe(true);
    expect(go.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  });
});

/**
 * Heroína no nível 34 com 3 pontos de skill, a principal da barra no rank 7 com uma Insígnia encaixada e outras quatro
 * guardadas (como no esqueleto aprovado).
 */
function skillState(setup: (g: Game) => void = () => undefined): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const ch = g.char!;
  ch.level = 34;
  ch.progress.cleared.push('z1', 'z2');
  g.syncSlots(ch); // as 4 vagas abertas, como depois do Ato
  ch.skillPoints = 16;
  const main = ch.loadout[0]!;
  for (let i = 0; i < 6; i++) g.apply({ type: 'allocNode', nodeId: main });
  // as outras 3 vagas com a 1ª skill de cada tipo (rank 3, 5 e 2)
  const skills = DATA.classes.classes.find((k) => k.id === ch.classId)!.skills;
  (['area', 'buff', 'ultimate'] as const).forEach((kind, k) => {
    const id = skills.find((x) => x.kind === kind)!.id;
    for (let i = 0; i < [2, 4, 1][k]!; i++) g.apply({ type: 'allocNode', nodeId: id });
    g.apply({ type: 'setLoadout', slot: k + 1, skillId: id });
  });
  for (const [id, n] of [['brutality', 1], ['conv_fire', 2], ['haste', 1], ['execute', 1], ['chain', 1]] as const) g.eco.grant(`ins:${id}`, n, 'teste');
  g.apply({ type: 'setInsignia', skillId: main, index: 0, insigniaId: 'brutality' });
  setup(g);
  return buildState(g, []);
}

/** A 1ª skill principal da classe que não está na barra. */
function otherMain(g: Game): string {
  const ch = g.char!;
  return DATA.classes.classes.find((k) => k.id === ch.classId)!.skills.find((s) => s.kind === 'main' && !ch.loadout.includes(s.id))!.id;
}

function mountSkillScreen(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'skills';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

describe('Atributos no navegador (emblemas, poço, ficha)', () => {
  afterEach(() => { openWindow.value = null; document.documentElement.classList.remove('retrato'); });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'celular-em-pe', w: 360, h: 780 },
  ])('emblemas, poço e ficha cabem na largura e recebem o clique; a heroína em escala inteira ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', isPortrait(w, h));
    mountAttributes(attrState());

    // Act
    const emblems = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.emblema')]; return l.length === 4 ? l : null; });
    const controls = [...document.querySelectorAll<HTMLElement>('.poco .acao, .poco .acao-btn, .ficha .linha')];
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `../../art/raw/telas2/atributos-${tela}.png` });
    const canvas = document.querySelector<HTMLCanvasElement>('.heroi-sprite')!;
    const centro = document.querySelector<HTMLElement>('.centro')!.getBoundingClientRect();

    // Assert
    expect(outside([...emblems, ...controls])).toEqual([]);
    expect(covered([...emblems, ...controls])).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
    expect(Number.isInteger(canvas.getBoundingClientRect().width / canvas.width)).toBe(true);
    expect(canvas.getBoundingClientRect().height).toBeLessThanOrEqual(centro.height + 1);
  });

  it.each([
    { tela: 'computador', w: 1440, h: 900 },
    { tela: 'computador-baixo', w: 1280, h: 720 },
  ])('com o mouse num emblema, a carta fica dentro da tela e os números mostram a prévia de +1 ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountAttributes(attrState());
    const vit = (await waitFor(() => document.querySelector<HTMLElement>('.emblema[data-attr="vit"]')))!;

    // Act
    await userEvent.hover(vit);
    const card = (await waitFor(() => document.querySelector<HTMLElement>('.carta')))!;
    await new Promise((r) => setTimeout(r, 200));
    await page.screenshot({ path: `../../art/raw/telas2/atributos-carta-${tela}.png` });

    // Assert
    const c = card.getBoundingClientRect();
    const e = vit.getBoundingClientRect();
    expect(c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight).toBe(true);
    expect(c.right <= e.left || c.left >= e.right || c.bottom <= e.top || c.top >= e.bottom).toBe(true);
    expect(document.querySelectorAll('.numero .delta:not(.vazia)').length).toBeGreaterThan(0);
  });

  it('clique de ponteiro de verdade num emblema põe 1 ponto (e a roda não se mexe)', async () => {
    // Arrange
    await page.viewport(1440, 900);
    const sent: Command[] = [];
    const c = client();
    c.send = (cmd) => { sent.push(cmd); return Promise.resolve({ ok: true }); };
    mountAttributes(attrState(), c);
    const str = (await waitFor(() => document.querySelector<HTMLElement>('.emblema[data-attr="str"]')))!;
    const top = Math.round(str.getBoundingClientRect().top);

    // Act
    await userEvent.hover(str);
    await userEvent.click(str);

    // Assert
    expect(sent).toEqual([{ type: 'allocAttr', attr: 'str', n: 1 }]);
    expect(Math.round(str.getBoundingClientRect().top)).toBe(top);
  });
});

function attrState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.char!.attrPoints = 3;
  g.char!.equipment.chest = makeItem({ rarity: 2, baseId: 'chainmail', ilvl: 20 });
  return buildState(g, []);
}

function mountAttributes(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'character';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

function PanelOf({ id, state }: { id: TabId; state: StateSnapshot }) {
  switch (id) {
    case 'inventory': return <EquipmentPanel state={state} />;
    case 'character': return <AttributesPanel state={state} />;
    case 'skills': return <SkillsScreen state={state} />;
    case 'talents': return <TalentsScreen state={state} />;
    case 'filter': return <FilterPanel state={state} />;
    case 'bench': return <BenchPanel state={state} />;
    case 'merchant': return <MerchantPanel state={state} />;
    case 'maps': return <MapsPanel state={state} />;
    case 'settings': return <SettingsPanel state={state} />;
  }
}

function hudGame(): { c: GameClient; state: StateSnapshot } {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < 40; i++) g.tick();
  const c = client();
  c.hud.value = buildFrame(g)!;
  chronicle.value = [{ id: 1, at: 12, key: 'chron.level', params: { level: 2 }, tone: 'plain' }];
  return { c, state: buildState(g, []) };
}

/** Famílias (a primeira de cada pilha) e tamanhos de letra de todo texto visível dentro de `root`. */
function typography(root: HTMLElement): { families: string[]; sizes: number[] } {
  const families = new Set<string>();
  const sizes = new Set<number>();
  for (const el of root.querySelectorAll('*')) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    if (!own) continue;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none') continue;
    families.add(s.fontFamily.split(',')[0]!.replace(/["']/g, '').trim());
    sizes.add(Math.round(parseFloat(s.fontSize) * 100) / 100);
  }
  return { families: [...families], sizes: [...sizes].toSorted((a, b) => a - b) };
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

function mountTalents(state: StateSnapshot, c: GameClient = client()): void {
  openWindow.value = 'talents';
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{(id) => <PanelOf id={id} state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
}

/** Heroína nova sem pontos de Talento (a não ser os que `setup` der) e sem distribuição automática. */
function talentState(setup: (g: Game) => void = () => undefined): StateSnapshot {
  return hero((g) => {
    g.apply({ type: 'setSettings', settings: { autoAllocate: false } });
    g.char!.talentPoints = 0;
    setup(g);
  });
}

/** Gasta `n` pontos no ramo, sempre no 1º talento aberto que não é Voto (ou os `ids` dados, na ordem). */
function spend(g: Game, branch: string, n: number, ids: string[] = []): void {
  const c = g.char!;
  const pool = DATA.classes.classes.find((k) => k.id === c.classId)!.nodes.filter((x) => x.branch === branch && !x.vow);
  c.talentPoints += n + ids.length;
  for (const id of ids) if (!g.apply({ type: 'allocNode', nodeId: id }).ok) throw new Error(`não comprou ${id}`);
  for (let i = 0; i < n; i++) {
    const next = pool.find((x) => g.nodeAvailability(c, x.id).ok);
    if (!next) throw new Error(`ramo ${branch} sem talento aberto`);
    g.apply({ type: 'allocNode', nodeId: next.id });
  }
}

/** Abre o Voto (pontos no ramo até o último anel); a Mão Firme leva antes 5 pontos em Crítico, para o aviso. */
function vowReadyIn(g: Game, vowId: string): void {
  const c = g.char!;
  const target = DATA.classes.classes.find((k) => k.id === c.classId)!.nodes.find((x) => x.id === vowId)!;
  if (vowId === 'vow_steady_hand') spend(g, target.branch!, 0, ['brute', 'brute', 'brute', 'precision', 'precision']);
  const pool = DATA.classes.classes.find((k) => k.id === c.classId)!.nodes.filter((x) => x.branch === target.branch && !x.vow && x.sub !== 'crit');
  c.talentPoints += 200;
  for (let i = 0; i < 200 && !g.nodeAvailability(c, vowId).ok; i++) {
    const next = pool.find((x) => g.nodeAvailability(c, x.id).ok);
    if (!next) break;
    g.apply({ type: 'allocNode', nodeId: next.id });
  }
  if (!g.nodeAvailability(c, vowId).ok) throw new Error(`${vowId} não abriu`);
  c.talentPoints = 1;
}

/** Arranjo como o App faz (classes .retrato e .hud-estreito, caixa e escala --k). */
function portraitFor(w: number, h: number): void {
  hudBoxFor(w, h);
}

/** Fontes carregadas e a mesa já medida pelo ResizeObserver (a escala muda depois do 1º quadro). */
async function settleTalents(): Promise<void> {
  await allFonts();
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 120));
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

/** Fontes do jogo todas carregadas: uma face que ainda não começou a carregar não entra no `fonts.ready`. */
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
