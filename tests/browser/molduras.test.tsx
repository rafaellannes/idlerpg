import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang, t } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, buildState } from '../../src/sim/snapshot';
import { BottomBlock, Chronicle } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { DeathCard, Toasts } from '../../src/ui/hud';
import { Button, Modal } from '../../src/ui/kit';
import { openWindow, TAB_ORDER } from '../../src/ui/nav';
import { BenchPanel, BenchPocket, resetBenchTool } from '../../src/ui/panels/bench';
import { pushToasts, toastList } from '../../src/ui/toasts';
import { chronicle } from '../../src/ui/chronicle';
import { isPortrait, portraitScale } from '../../src/ui/layout';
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
  document.documentElement.classList.remove('retrato');
  document.documentElement.style.removeProperty('--k');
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

  it.each(TELAS)('modal de confirmação com voltar, ação e perigo ($tela)', async ({ tela, w, h }) => {
    // Arrange
    const { c, state } = await hud(w, h);
    const close = () => undefined;

    // Act
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <div class="jogo"><div class="hud-raiz"><BottomBlock state={state} /></div>
          <Modal title={t('settings.wipeTitle')} onClose={close} actions={<>
            <Button onClick={close}>{t('settings.wipeNo')}</Button>
            <Button primary onClick={close}>{t('act.close')}</Button>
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
  });
});

async function arrange(w: number, h: number): Promise<void> {
  await page.viewport(w, h);
  setLang('pt-BR');
  const portrait = isPortrait(w, h);
  document.documentElement.classList.toggle('retrato', portrait);
  document.documentElement.style.setProperty('--k', String(portrait ? portraitScale(w) : 0.75));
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
