import { afterEach, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import { setLang } from '../../src/i18n';
import { Game, newGameState } from '../../src/sim/game';
import { buildState } from '../../src/sim/snapshot';
import { HeroScreen } from '../../src/ui/heroScreen';
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { AttributesPanel } from '../../src/ui/panels/attributes';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';

/** Atributos no celular em pé com toque de verdade: tocar no emblema põe 1 ponto; tocar numa linha da ficha mostra a origem. */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Atributos no celular em pé, com toque de verdade', () => {
  it('tocar num emblema põe 1 ponto, e a roda não se mexe', async () => {
    // Arrange
    const sent = await mount();
    const top = Math.round(document.querySelector<HTMLElement>('.emblema[data-attr="vit"]')!.getBoundingClientRect().top);
    // falha rara (1 em 4 rodadas completas, teste de 4,8 s) sem causa achada: o toque guarda quanto o dedo ficou, para a
    // próxima falha dizer se foi um toque que virou "segurar" (≥ 500 ms põe todos os pontos) ou a roda que andou
    const at: Record<string, number> = {};
    const note = (e: Event) => { at[e.type] = performance.now(); };
    addEventListener('pointerdown', note, true);
    addEventListener('pointerup', note, true);

    // Act
    await commands.tap('.emblema[data-attr="vit"]');
    await new Promise((r) => setTimeout(r, 100));
    removeEventListener('pointerdown', note, true);
    removeEventListener('pointerup', note, true);
    const why = `dedo ${Math.round((at.pointerup ?? NaN) - (at.pointerdown ?? NaN))} ms`;

    // Assert
    expect(sent, why).toEqual([{ type: 'allocAttr', attr: 'vit', n: 1 }]);
    expect(Math.round(document.querySelector<HTMLElement>('.emblema[data-attr="vit"]')!.getBoundingClientRect().top), why).toBe(top);
    expect(document.querySelector('.carta')).toBeNull();
  });

  it('tocar numa linha da ficha prende a carta com a origem, dentro da tela', async () => {
    // Arrange
    await mount();

    // Act
    await commands.tap('.linha.l-crit');
    await new Promise((r) => setTimeout(r, 100));

    // Assert
    const card = document.querySelector<HTMLElement>('.carta.presa')!;
    const r = card.getBoundingClientRect();
    expect(card.textContent).toMatch(/Base/);
    expect(r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1).toBe(true);
  });
});

async function mount(): Promise<Command[]> {
  await page.viewport(360, 780);
  document.documentElement.classList.add('retrato');
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  g.char!.attrPoints = 3;
  const state = buildState(g, []);
  const sent: Command[] = [];
  const client: GameClient = {
    testMode: true, state: signal(null), hud: signal(null), errors: signal([]), lastSaved: signal(null), saveError: signal(null), lastRoom: null,
    send: (cmd: Command): Promise<CommandResult> => { sent.push(cmd); return Promise.resolve({ ok: true }); },
    onFrame: () => () => undefined, save: () => undefined, wipe: () => undefined, report: () => Promise.resolve(''),
  };
  openWindow.value = 'character';
  render(
    <RuntimeProvider value={{ client, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <AttributesPanel state={state} />}</HeroScreen></div>
    </RuntimeProvider>,
    host(),
  );
  for (let i = 0; i < 100 && !document.querySelector('.emblema'); i++) await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 100));
  // fontes carregadas antes de medir: com a máquina carregada, a troca da fonte reserva pela do jogo mexia a roda depois
  await document.fonts.ready;
  // uma face que ainda não começou a carregar não entra no fonts.ready: carrega todas antes de medir (achado da F10c)
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  return sent;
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
