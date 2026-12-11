import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { RoomPlanView, StateSnapshot } from '../../src/bridge/snapshots';
import { setLang, t } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, buildState } from '../../src/sim/snapshot';
import { BottomBlock, Chronicle, MenuDock, RoomTrail } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { DeathCard, Toasts } from '../../src/ui/hud';
import { Button, Modal } from '../../src/ui/kit';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { BenchPanel, BenchPocket, resetBenchTool } from '../../src/ui/panels/bench';
import { pushToasts, toastList } from '../../src/ui/toasts';
import { chronicle } from '../../src/ui/chronicle';
import { hudLayout, isPortrait } from '../../src/ui/layout';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

/**
 * Vitrine das molduras do kit (lote C da F8): botões, avisos, modal e cartão de morte, em 1440 e 360, com o CSS de
 * verdade no Chromium. Capturas em art/raw/molduras (fora do git), para a revisão antes e depois das nove-fatias.
 */
const OUT = '../../art/raw/molduras';
const TELAS = [{ tela: '1440', w: 1440, h: 900 }, { tela: '360', w: 360, h: 780 }];

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  chronicle.value = [];
  resetBenchTool();
  document.documentElement.classList.remove('retrato', 'hud-estreito');
  for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
});

describe('molduras do kit no navegador (lote C da F8)', () => {
  it.each(TELAS)('Bancada: ferramentas, Avivar, usar e fechar ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    openWindow.value = 'bench';

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}} subtitle={(id) => (id === 'bench' ? <BenchPocket state={forge()} /> : null)}>
          {(id) => (id === 'bench' ? <BenchPanel state={forge()} /> : null)}
        </HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const buttons = await settle('.bc-ferr, .bc-avivar, .acao-btn, .fechar', 8);
    document.querySelector('.tela-corpo .janela-corpo')?.scrollTo(0, 0);
    await page.screenshot({ path: `${OUT}/bancada-${tela}.png` });

    // Assert
    expect(unreachable(buttons)).toEqual([]);
    expect(labelsOnRim()).toEqual([]);
  });

  it.each(TELAS)('cartão de morte com um aviso na tela ($tela)', async ({ tela, w, h }) => {
    // Arrange
    const { c, state } = await hud(w, h);
    const dead: StateSnapshot = { ...state, death: { killer: 'skeleton', tier: 'normal', dmgType: 'phys', amount: 42, content: 'z1', failed: [], potions: 0, potionsMax: 3, tips: [] } };
    pushToasts([{ id: 9, key: 'toast.advance', kind: 'info' }], 30);

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><Chronicle /><BottomBlock state={dead} /><DeathCard state={dead} /></div><Toasts /></div>
      </RuntimeProvider>,
      host(),
    );
    const buttons = await settle('.death-card button', 1);
    await page.screenshot({ path: `${OUT}/morte-${tela}.png` });

    // Assert
    expect(unreachable(buttons)).toEqual([]);
  });

  it.each(TELAS)('avisos: bom, alerta e dica, um por vez ($tela)', async ({ tela, w, h }) => {
    // Arrange
    const { c, state } = await hud(w, h);
    const kinds = [
      { id: 11, key: 'toast.levelUp', kind: 'good', params: { level: 7 } },
      { id: 12, key: 'toast.fallback', kind: 'warn' },
      { id: 13, key: 'toast.pointsWait', kind: 'tip' },
    ] as const;
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><Chronicle /><BottomBlock state={state} /></div><Toasts /></div>
      </RuntimeProvider>,
      host(),
    );
    const seen: boolean[] = [];

    // Act
    for (const x of kinds) {
      toastList.value = [];
      pushToasts([{ ...x }], 40);
      const [el] = await settle(`.toast-${x.kind}`, 1);
      await page.screenshot({ path: `${OUT}/aviso-${x.kind}-${tela}.png` });
      seen.push(inside(el!.getBoundingClientRect()));
    }

    // Assert
    expect(seen).toEqual([true, true, true]);
  });

  it.each(TELAS)('modal de confirmação que destrói: manter em brasa, fechar comum, apagar em sangue ($tela)', async ({ tela, w, h }) => {
    // Arrange
    const { c, state } = await hud(w, h);
    const close = () => undefined;

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><BottomBlock state={state} /></div>
          <Modal title={t('settings.wipeTitle')} onClose={close} actions={<>
            <Button primary onClick={close}>{t('settings.wipeNo')}</Button>
            <Button onClick={close}>{t('act.close')}</Button>
            <Button danger onClick={close}>{t('settings.wipeYes')}</Button>
          </>}>
            <p>{t('settings.wipeText')}</p>
          </Modal>
        </div>
      </RuntimeProvider>,
      host(),
    );
    const buttons = await settle('.modal button', 4);
    await page.screenshot({ path: `${OUT}/modal-${tela}.png` });

    // Assert
    expect(unreachable(buttons)).toEqual([]);
    expect([...document.querySelectorAll<HTMLElement>('.modal-actions .btn')].map(frame)).toEqual(['botao-brasa', 'botao', 'botao-sangue']);
  });

  it.each(TELAS)('galeria de botões: comum, principal, perigo, apagado, ligado e o do Covil ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    const noop = () => undefined;

    // Act
    render(
      <div class="janela" style="padding: 24px; display: flex; flex-direction: row; flex-wrap: wrap; gap: 12px; align-items: center; background: #0d0b10;">
        <Button onClick={noop}>{t('settings.wipeNo')}</Button>
        <Button primary onClick={noop}>{t('act.close')}</Button>
        <Button danger onClick={noop}>{t('settings.wipeYes')}</Button>
        <Button disabled onClick={noop}>{t('act.close')}</Button>
        <Button pressed onClick={noop}>{t('act.close')}</Button>
        <Button small onClick={noop}>{t('act.close')}</Button>
        <div class="mp-covil"><Button primary onClick={noop}>{t('maps.lair.enter', { level: 12 })}</Button></div>
        <div class="mp-covil"><Button primary disabled onClick={noop}>{t('maps.lair.enter', { level: 12 })}</Button></div>
      </div>,
      host(),
    );
    const buttons = await settle('.btn', 8);
    await page.screenshot({ path: `${OUT}/botoes-${tela}.png` });

    // Assert: cada papel com a sua peça (a base com :is ganhava das classes de papel e tudo saía de ferro)
    expect(buttons.map(frame)).toEqual(['botao', 'botao-brasa', 'botao-sangue', 'botao-off', 'botao-aceso', 'botao', 'botao-violeta', 'botao-off']);
    expect(buttons.map((b) => getComputedStyle(b).opacity)).toEqual(Array(8).fill('1'));
  });
});

describe('abas e menu do HUD com a peça do botão (lote C2 da F8)', () => {
  it.each(TELAS)('menu do HUD: cada janela na peça do botão e a aberta acesa ($tela)', async ({ tela, w, h }) => {
    // Arrange
    const { c, state } = await hud(w, h);
    openWindow.value = 'inventory';

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz">
          <MenuDock state={state} tabs={TAB_ORDER} dots={{ skills: 'dot' }} counts={{ merchant: 2 }} />
          <BottomBlock state={state} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    const buttons = await settle('.menu button', TAB_ORDER.length);
    await page.screenshot({ path: `${OUT}/menu-${tela}.png` });

    // Assert
    expect(unreachable(buttons)).toEqual([]);
    expect(buttons.map(frame)).toEqual(TAB_ORDER.map((id) => (id === 'inventory' ? 'botao-aceso' : 'botao')));
    expect(blurred(buttons)).toEqual([]);
    expect(onRim(buttons)).toEqual([]);
    expect(badgesOut(buttons)).toEqual([]);
  });

  it.each(TELAS)('Tela do Herói: as abas do trilho na peça do botão e a aberta acesa ($tela)', async ({ tela, w, h }) => {
    // Arrange
    await arrange(w, h);
    openWindow.value = 'skills';

    // Act
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{ talents: 'dot' }} counts={{ merchant: 2 }}>
          {() => <p>{t('settings.wipeText')}</p>}
        </HeroScreen></div>
      </RuntimeProvider>,
      host(),
    );
    const buttons = await settle('.trilho button', TAB_ORDER.length);
    await page.screenshot({ path: `${OUT}/trilho-${tela}.png` });

    // Assert
    expect(unreachable(buttons)).toEqual([]);
    expect(buttons.map(frame)).toEqual(TAB_ORDER.map((id) => (id === 'skills' ? 'botao-aceso' : 'botao')));
    expect(blurred(buttons)).toEqual([]);
    expect(onRim(buttons)).toEqual([]);
    expect(badgesOut(buttons)).toEqual([]);
  });
});

describe('ícones 1× do HUD desenhados à mão (F8)', () => {
  // uma sala para cada evento de mapa (o tesouro usa o baú do cofre) e a sala de enxame com o contador de crias
  const PLAN: RoomPlanView[] = [
    { boss: false, rares: 0, events: ['coffer', 'shrine'] },
    { boss: false, rares: 1, events: ['merchant'] },
    { boss: false, rares: 0, events: ['rupture', 'ambush'] },
    { boss: false, rares: 2, events: ['marked', 'swarm'] },
    { boss: false, rares: 0, events: ['treasure'] },
    { boss: true, rares: 0, events: [] },
  ];

  it.each(TELAS)('moedas, aba do Mercador e o que há nas salas da rota no tamanho da arte ($tela)', async ({ tela, w, h }) => {
    // Arrange
    const { c, state } = await hud(w, h);
    openWindow.value = 'merchant';

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz">
          <section class="direita"><RoomTrail room={1} rooms={PLAN.length} seconds={40} kills={12} plan={PLAN} swarm={{ n: 7, of: 20 }} /></section>
          <MenuDock state={state} tabs={TAB_ORDER} dots={{}} />
        </div></div>
      </RuntimeProvider>,
      host(),
    );
    const [raiz] = await settle('.hud-raiz', 1);
    await page.screenshot({ path: `${OUT}/hud-icones-${tela}.png` });

    // Assert
    const route = [...document.querySelectorAll<HTMLImageElement>('.sala-conteudo img')].filter((i) => i.getClientRects().length > 0);
    expect(route.map((i) => i.src.match(/hud\/(sala-[\w-]+)/)?.[1])).toEqual(tela === '360' ? [] // em pé a rota esconde o conteúdo das salas
      : ['sala-coffer', 'sala-shrine', 'sala-merchant', 'sala-rupture', 'sala-ambush', 'sala-marked', 'sala-swarm', 'sala-coffer']);
    expect([...document.querySelectorAll<HTMLImageElement>('.moeda-icone, .trilha-crias img, .menu button.ativo img')].map((i) => i.src.match(/hud\/([\w-]+)/)?.[1]))
      .toEqual(['sala-swarm', 'moeda-gold', 'moeda-ash', 'moeda-shard', 'menu-merchant']);
    expect(blurred([raiz!])).toEqual([]);
  });
});

async function arrange(w: number, h: number): Promise<void> {
  await page.viewport(w, h);
  setLang('pt-BR');
  // o arranjo do HUD como o App monta (F10: escala inteira); o celular em pé com a densidade 2 dele, como no layout.test
  const { portrait, box, k, wide } = hudLayout(w, h, isPortrait(w, h) ? 2 : 1);
  const st = document.documentElement.style;
  document.documentElement.classList.toggle('retrato', portrait);
  document.documentElement.classList.toggle('hud-estreito', !wide);
  st.setProperty('--box-w', `${box.width}px`);
  st.setProperty('--box-h', `${box.height}px`);
  st.setProperty('--k', String(k));
}

async function hud(w: number, h: number): Promise<{ c: GameClient; state: StateSnapshot }> {
  await arrange(w, h);
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < 40; i++) g.tick();
  const c = client();
  c.hud.value = buildFrame(g)!;
  chronicle.value = [{ id: 1, at: 12, key: 'chron.level', params: { level: 2 }, tone: 'plain' }];
  return { c, state: buildState(g, []) };
}

let forged: StateSnapshot | null = null;
/** A Bancada da vitrine: espada Primorosa na bigorna, com calor, materiais e ouro (o mesmo estado nas duas telas). */
function forge(): StateSnapshot {
  if (forged) return forged;
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  const sword = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  sword.heat = 5;
  g.char!.equipment.weapon = sword;
  for (let i = 0; i < 12; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('reforge', 2, 'teste');
  g.eco.grant('ash', 400, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: sword.id });
  forged = buildState(g, []);
  return forged;
}

/** Espera `n` elementos, as fontes e um quadro para o layout assentar. */
async function settle(sel: string, n: number): Promise<HTMLElement[]> {
  for (let i = 0; i < 100; i++) {
    const l = [...document.querySelectorAll<HTMLElement>(sel)];
    if (l.length >= n) {
      await document.fonts.ready;
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
      await new Promise((r) => setTimeout(r, 200));
      return l;
    }
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`faltou ${sel}`);
}

/**
 * Nome e número de cada ferramenta da Bancada que passam do aro do botão (8 px de cada lado: contorno, aro e sulco) ou
 * que ficam debaixo do ícone.
 */
function labelsOnRim(): string[] {
  return [...document.querySelectorAll<HTMLElement>('.bc-ferr')].flatMap((tile) => {
    const box = tile.getBoundingClientRect();
    const icon = tile.querySelector('img')?.getBoundingClientRect();
    return [...tile.querySelectorAll<HTMLElement>('b, small')].flatMap((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      const underIcon = icon && !(r.right <= icon.left || r.left >= icon.right || r.bottom <= icon.top || r.top >= icon.bottom);
      return [
        ...(r.left < box.left + 8 || r.right > box.right - 8 ? [`${el.textContent}: ${Math.round(r.left - box.left)} a ${Math.round(box.right - r.right)} px do aro`] : []),
        ...(underIcon ? [`${el.textContent}: debaixo do ícone`] : []),
      ];
    });
  });
}

/** Ícones dos botões fora da escala inteira (a pixel art borra): a largura no layout dividida pela nativa (sem o transform do HUD, que é da F10). */
function blurred(list: HTMLElement[]): string[] {
  return list.flatMap((b) => [...b.querySelectorAll('img')].flatMap((img) => {
    const k = img.offsetWidth / img.naturalWidth;
    return Math.abs(k - Math.round(k)) > 0.01 ? [`${img.src.split('/').pop()}: ${k.toFixed(2)}×`] : [];
  }));
}

/** Ícones que passam do aro visível da peça do botão (6 px de cada lado no layout: o contorno e o aro de 3 pixels da arte a 2×). */
function onRim(list: HTMLElement[]): string[] {
  return list.flatMap((b) => {
    const box = b.getBoundingClientRect();
    const rim = 6 * (box.width / b.offsetWidth);
    return [...b.querySelectorAll('img')].flatMap((img) => {
      const r = img.getBoundingClientRect();
      return r.left < box.left + rim - 0.5 || r.right > box.right - rim + 0.5 || r.top < box.top + rim - 0.5 || r.bottom > box.bottom - rim + 0.5
        ? [`${img.src.split('/').pop()}: ${Math.round(r.left - box.left)}/${Math.round(box.right - r.right)}/${Math.round(r.top - box.top)}/${Math.round(box.bottom - r.bottom)} px`] : [];
    });
  });
}

/** Tecla, ponto e selo que saem do botão (ficam no canto, por dentro, sem cobrir o vizinho). */
function badgesOut(list: HTMLElement[]): string[] {
  return list.flatMap((b) => {
    const box = b.getBoundingClientRect();
    return [...b.querySelectorAll<HTMLElement>('kbd, .ponto, .selo')].filter((el) => el.getClientRects().length > 0).flatMap((el) => {
      const r = el.getBoundingClientRect();
      const out = r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5;
      return out ? [`${el.className || el.tagName}: ${el.textContent ?? ''}`] : [];
    });
  });
}

/**
 * A peça da moldura do botão (o arquivo do border-image do ::before), sem caminho nem extensão, e sem o estado de passar
 * o mouse ou apertar: o ponteiro do teste anterior pode ter ficado em cima de um botão (o "Apagar" saía sangue-claro).
 */
function frame(el: HTMLElement): string {
  return (getComputedStyle(el, '::before').borderImageSource.match(/([\w-]+)\.png/)?.[1] ?? 'nenhuma').replace(/-(claro|baixo)$/, '');
}

const inside = (r: DOMRect) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;

/**
 * Os botões que saem da tela pelos lados ou que não recebem o clique no centro (coberto por outro elemento). Os que
 * estão abaixo da dobra (a janela rola, como a Bancada no celular) ficam de fora da conta do clique.
 */
function unreachable(list: HTMLElement[]): string[] {
  return list.filter((el) => el.offsetParent !== null).flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.top >= innerHeight || r.bottom <= 0) return r.left < 0 || r.right > innerWidth ? [`${el.className}: fora pelos lados`] : [];
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !inside(r) || !(hit && el.contains(hit)) ? [`${el.className}: ${el.textContent?.trim().slice(0, 30)}`] : [];
  });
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
