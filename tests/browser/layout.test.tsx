import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { buildFrame } from '../../src/sim/snapshot';
import { BottomBlock, Chronicle, HeroCard, MenuDock, RightColumn, RoomTrail, ZoneBoss } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { Toasts } from '../../src/ui/hud';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { pushToasts } from '../../src/ui/toasts';
import { chronicle } from '../../src/ui/chronicle';
import { userEvent } from 'vitest/browser';
import { BenchPanel } from '../../src/ui/panels/bench';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { InventoryPanel } from '../../src/ui/panels/inventory';
import { isPortrait, portraitScale } from '../../src/ui/layout';
import { SkillsPanel } from '../../src/ui/panels/skills';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { LeaguePanel } from '../../src/ui/panels/league';
import { CharacterPanel } from '../../src/ui/panels/character';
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

  it.each([
    { tela: 'celular pequeno', w: 360, h: 740 },
    { tela: 'tablet em pé', w: 768, h: 1024 },
    { tela: 'computador', w: 1440, h: 900 },
  ])('a aba IA do herói com 2 vagas de poção cabe na largura e cada opção recebe o clique ($tela)', async ({ w, h }) => {
    // Arrange: cinto de 2 vagas, uma com Fúria no gatilho "vida" (mostra tipo, gatilho e limite)
    await page.viewport(w, h);
    mountSkills(hero((g) => {
      g.char!.equipment.belt = makeItem({ baseId: 'plate_belt', rarity: 0, ilvl: 30 });
      g.char!.ai = { ...g.char!.ai, potions: [{ type: 'fury', trigger: 'life', at: 0.6 }] };
      g.touch();
    }));

    // Act
    (await waitFor(() => [...document.querySelectorAll<HTMLButtonElement>('[role=tab]')].find((b) => /IA do herói/.test(b.textContent ?? ''))))!.click();
    const options = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.ai-pocoes [role=radio]')]; return l.length ? l : null; });

    // Assert: Cura (4 limites) + vaga 1 (vazia e os tipos, os gatilhos, 4 limites) + vaga 2 (vazia e os tipos)
    const types = DATA.potions.types.length + 1;
    expect(options.length).toBe(4 + types + DATA.potions.triggers.length + 4 + types);
    expect(outside(options)).toEqual([]);
    expect(covered(options)).toEqual([]);
  });

  it('no celular, a árvore de medalhões de cada skill da classe cabe na janela e cada medalhão recebe o clique', async () => {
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
    expect(tiles.length).toBe(DATA.classes.classes[0]!.skills.length);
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
    { nome: 'Ruptura', Panel: LeaguePanel },
    { nome: 'Personagem', Panel: CharacterPanel },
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

describe('inventário: boneco, quadro do herói e bolsa inteira', () => {
  afterEach(() => document.documentElement.classList.remove('retrato'));

  it.each([
    { tela: 'celular-em-pe', w: 360, h: 740 },
    { tela: 'tablet-em-pe', w: 768, h: 1024 },
    { tela: 'computador', w: 1440, h: 900 },
  ])('todas as casas da bolsa, a ordem e o boneco cabem e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    const portrait = isPortrait(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    const state = fullBagState();
    const place = portrait ? { position: 'static', maxWidth: '100vw' } : { position: 'fixed', right: '8px', top: '8px', width: '620px', maxHeight: 'calc(100vh - 16px)' };
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="janela janela-inventory" style={place}><div class="janela-corpo"><InventoryPanel state={state} /></div></div>
      </RuntimeProvider>,
      host(),
    );

    // Act
    const cells = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.bolsa .slot')]; return l.length >= state.inventorySize ? l : null; });
    const controls = [...document.querySelectorAll<HTMLElement>('.escolha button, .boneco .slot, .inv-ficha')];
    await page.screenshot({ path: `../../art/raw/telas2/inventario-${tela}.png`, element: document.querySelector<HTMLElement>('.janela')! });

    // Assert
    expect(cells).toHaveLength(state.inventorySize);
    expect(outside([...cells, ...controls])).toEqual([]);
    expect(covered(controls.filter((el) => el.tagName === 'BUTTON'))).toEqual([]);
  });
});

describe('rota do mapa no navegador', () => {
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

  it.each([
    { tela: 'celular', w: 390, h: 844 },
    { tela: 'computador', w: 1280, h: 720 },
  ])('Mercador: as trocas e a troca de Insígnias cabem na largura e recebem o clique ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await page.viewport(w, h);
    mountBench(forgeState((g) => {
      g.eco.grant('ins:brutality', 7, 'teste');
      g.eco.grant('ins:wide', 3, 'teste');
      g.eco.grant('ascension', 4, 'teste');
      g.eco.grant('shard', 260, 'teste');
      g.tick();
      const m = new MerchantEvent(11, g.run!.plan.rooms.length, 1, g.run!.roomIndex);
      m.onMapStart(g.run!);
      m.met = true;
      g.run!.events.push(m);
    }));
    const tab = await waitFor(() => [...document.querySelectorAll<HTMLElement>('.sk-aba')].find((b) => b.textContent === 'Mercador') ?? null);
    tab.click();

    // Act
    const controls = await waitFor(() => {
      const l = [...document.querySelectorAll<HTMLElement>('.bc-mercador .btn, .bc-troca-ins .escolha button, .bc-aposta .escolha button')];
      return l.length >= 10 ? l : null;
    });
    await page.screenshot({ path: `../../art/raw/telas2/mercador-${tela}.png`, element: document.querySelector<HTMLElement>('.janela-bench')! });
    document.querySelector<HTMLElement>('.bc-aposta')!.scrollIntoView({ block: 'start' });
    await page.screenshot({ path: `../../art/raw/telas2/mercador-aposta-${tela}.png`, element: document.querySelector<HTMLElement>('.bc-aposta')! });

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

/** Bolsa com metade dos itens (as casas vazias precisam aparecer) e um item novo. */
function fullBagState(): StateSnapshot {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < 30; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  return buildState(g, []);
}

function forgeState(setup: (g: Game) => void = () => undefined): StateSnapshot {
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
  setup(g);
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

  it('os botões "+" e "−" de rank têm alvo de pelo menos 24×24 px (WCAG 2.5.8)', async () => {
    // Arrange
    await page.viewport(1440, 900);
    mountSkills(hero((g) => { g.char!.level = 30; g.char!.skillPoints = 3; g.char!.tree.cleave = 4; }));

    // Act
    const buttons = await waitFor(() => { const l = [...document.querySelectorAll<HTMLElement>('.sk-mais, .sk-menos')]; return l.length ? l : null; });

    // Assert
    const small = buttons.flatMap((b) => { const r = b.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 ? [] : [`${b.getAttribute('aria-label')}: ${r.width}×${r.height}`]; });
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
    const wide = [...screenEl.querySelectorAll<HTMLElement>('*')].filter((el) => el.getBoundingClientRect().right > innerWidth + 1).map((el) => el.className);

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

function PanelOf({ id, state }: { id: TabId; state: StateSnapshot }) {
  switch (id) {
    case 'inventory': return <InventoryPanel state={state} />;
    case 'character': return <CharacterPanel state={state} />;
    case 'skills': return <SkillsPanel state={state} />;
    case 'filter': return <FilterPanel state={state} />;
    case 'bench': return <BenchPanel state={state} />;
    case 'maps': return <MapsPanel state={state} />;
    case 'league': return <LeaguePanel state={state} />;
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
