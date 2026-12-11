import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang, t } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { Button, Modal } from '../../src/ui/kit';
import { onGameKey } from '../../src/ui/keys';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { askConfirm, confirmRequest, RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/**
 * Teclado nas janelas de confirmação (Modal do kit, WCAG 2.4.3 e 2.1.2): abrir leva o foco para dentro, Tab e Shift+Tab
 * não saem da janela, Esc fecha e o foco volta ao botão que abriu. Pela confirmação de sempre (askConfirm) e pela de
 * apagar a Era (escreva APAGAR).
 */

const onKey = (e: KeyboardEvent) => onGameKey(e, () => true);

afterEach(() => {
  render(null, host());
  confirmRequest.value = null;
  removeEventListener('keydown', onKey);
});

describe('Modal: foco do teclado', () => {
  it('askConfirm: o foco entra, o Tab fica preso nos dois sentidos, Esc fecha e o foco volta ao botão', async () => {
    // Arrange: botões atrás da janela e o mesmo host de confirmação do App
    await page.viewport(1440, 900);
    setLang('pt-BR');
    addEventListener('keydown', onKey);
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><div class="janela" style={{ padding: '40px' }}>
          <Button>Atrás 1</Button> <Button onClick={() => askConfirm('Vender a peça Primorosa?', () => undefined)}>Vender</Button> <Button>Atrás 2</Button>
        </div><ConfirmHost /></div>
      </RuntimeProvider>,
      host(),
    );
    const opener = button('Vender');

    // Act
    const r = await walk(opener);

    // Assert
    expect(r).toEqual({ insideAtOpen: true, leftForward: [], leftBack: [], closed: true, back: true });
  });

  it('apagar a Era: o foco entra no campo do APAGAR, o Tab fica preso, Esc fecha e o foco volta ao botão', async () => {
    // Arrange
    await page.viewport(1440, 900);
    setLang('pt-BR');
    addEventListener('keydown', onKey);
    const g = new Game(newGameState(3));
    g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
    render(<RuntimeProvider value={{ client: client(), sfx: null }}><div class="jogo"><div class="janela"><SettingsPanel state={buildState(g, [])} /></div></div></RuntimeProvider>, host());
    const opener = button(t('settings.wipe'));

    // Act
    const r = await walk(opener);

    // Assert
    expect(r).toEqual({ insideAtOpen: true, leftForward: [], leftBack: [], closed: true, back: true });
  });
  it('clique em texto solto ou na borda de dentro da janela não tira o foco dela, e o Tab continua preso', async () => {
    // Arrange: a confirmação aberta pelo teclado
    await page.viewport(1440, 900);
    setLang('pt-BR');
    addEventListener('keydown', onKey);
    render(
      <RuntimeProvider value={{ client: client(), sfx: null }}>
        <div class="jogo"><div class="janela" style={{ padding: '40px' }}>
          <Button>Atrás 1</Button> <Button onClick={() => askConfirm('Vender a peça Primorosa?', () => undefined)}>Vender</Button> <Button>Atrás 2</Button>
        </div><ConfirmHost /></div>
      </RuntimeProvider>,
      host(),
    );
    await userEvent.keyboard('{Shift}');
    button('Vender').focus();
    await userEvent.keyboard('{Enter}');
    const modal = await waitFor(() => document.querySelector<HTMLElement>('.modal'));

    // Act: clica no texto, no título e na moldura à esquerda (dentro da janela, fora de botão); depois Tab e Shift+Tab
    const after: string[] = [];
    const left: string[] = [];
    const r = modal.getBoundingClientRect();
    const edge = document.elementFromPoint(r.left + 8, r.top + r.height / 2);
    expect(edge).toBe(modal);
    for (const [el, pos] of [[modal.querySelector('p')!, undefined], [modal.querySelector('h2')!, undefined], [modal, { x: 8, y: r.height / 2 }]] as const) {
      await userEvent.click(el, pos ? { position: pos, force: true, timeout: 3000 } : { force: true, timeout: 3000 });
      if (!document.activeElement?.closest('.modal')) after.push(`${el.tagName}: ${document.activeElement?.tagName}`);
      for (const key of ['{Tab}', '{Tab}', '{Tab}', '{Tab}', '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}']) {
        await userEvent.keyboard(key);
        if (!document.activeElement?.closest('.modal')) left.push(`${el.tagName} ${key}: ${document.activeElement?.textContent?.trim().slice(0, 20) || document.activeElement?.tagName}`);
      }
      modal.querySelector<HTMLElement>('.modal-fechar')!.focus();
    }

    // Assert
    expect({ open: !!document.querySelector('.modal'), after, left }).toEqual({ open: true, after: [], left: [] });
  });
});

/**
 * Abre pelo teclado (Enter no botão), anda 8 Tabs e 8 Shift+Tabs anotando onde o foco saiu da janela, fecha com Esc e
 * diz se o foco voltou a quem abriu.
 */
async function walk(opener: HTMLElement): Promise<{ insideAtOpen: boolean; leftForward: string[]; leftBack: string[]; closed: boolean; back: boolean }> {
  await userEvent.keyboard('{Shift}');
  opener.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => document.querySelector('.modal'));
  await new Promise((r) => setTimeout(r, 50));
  const insideAtOpen = !!document.activeElement?.closest('.modal');
  const outside = () => (document.activeElement?.closest('.modal') ? null : (document.activeElement?.textContent?.trim().slice(0, 20) || document.activeElement?.tagName || '?'));
  const leftForward: string[] = [];
  for (let i = 0; i < 8; i++) { await userEvent.keyboard('{Tab}'); const o = outside(); if (o) leftForward.push(o); }
  const leftBack: string[] = [];
  for (let i = 0; i < 8; i++) { await userEvent.keyboard('{Shift>}{Tab}{/Shift}'); const o = outside(); if (o) leftBack.push(o); }
  await userEvent.keyboard('{Escape}');
  await new Promise((r) => setTimeout(r, 50));
  return { insideAtOpen, leftForward, leftBack, closed: !document.querySelector('.modal'), back: document.activeElement === opener };
}

/** O mesmo host de confirmação do App (`ConfirmHost`): a mensagem do askConfirm num Modal com Cancelar e Confirmar. */
function ConfirmHost() {
  const req = confirmRequest.value;
  if (!req) return null;
  const close = () => { confirmRequest.value = null; };
  return (
    <Modal title={t('act.confirm')} onClose={close} actions={<>
      <Button onClick={close}>{t('act.cancel')}</Button>
      <Button primary onClick={() => { req.onYes(); close(); }}>{t('act.confirm')}</Button>
    </>}>
      <p>{req.message}</p>
    </Modal>
  );
}

function button(text: string): HTMLButtonElement {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => x.textContent?.trim() === text);
  if (!b) throw new Error(`sem o botão ${text}`);
  return b;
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
