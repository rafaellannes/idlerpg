import { afterEach, describe, expect, it, onTestFailed, onTestFinished } from 'vitest';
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
import { glyphIcon, itemIcon, skillIcon } from '../../src/ui/icons';
import { Numero } from '../../src/ui/kit';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Pedidos que casam com o padrão nunca respondem (vitest.config.ts): a imagem fica carregando. */
    holdRequests: (pattern: string) => Promise<void>;
    /** Tira a rota de `holdRequests` (com ela, o cache da página fica desligado). */
    releaseRequests: (pattern: string) => Promise<void>;
  }
}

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
    const top = Math.round(emblem().getBoundingClientRect().top);
    // se falhar, a mensagem diz o que houve: quanto o dedo ficou (≥ 500 ms vira "segurar" e põe todos os pontos), quanto
    // a roda andou, o que foi mandado e se os ícones dos números já tinham chegado (chegando tarde, desciam a roda 4 px)
    const icons = iconsState();
    const at: Record<string, number> = {};
    const note = (e: Event) => { at[e.type] = performance.now(); };
    addEventListener('pointerdown', note, true);
    addEventListener('pointerup', note, true);
    let after = top;
    const why = () => `dedo ${Math.round((at.pointerup ?? NaN) - (at.pointerdown ?? NaN))} ms; top ${top} → ${after}; `
      + `enviados ${JSON.stringify(sent)}; ícones dos números ${icons} → ${iconsState()}`;
    onTestFailed(() => console.log(`Atributos, toque no emblema: ${why()}`));

    // Act
    await commands.tap('.emblema[data-attr="vit"]');
    await new Promise((r) => setTimeout(r, 100));
    removeEventListener('pointerdown', note, true);
    removeEventListener('pointerup', note, true);
    after = Math.round(emblem().getBoundingClientRect().top);

    // Assert
    expect(sent, why()).toEqual([{ type: 'allocAttr', attr: 'vit', n: 1 }]);
    expect(after, why()).toBe(top);
    expect(document.querySelector('.carta'), why()).toBeNull();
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

describe('números do kit (Dano, Vida, Defesa) com os ícones ainda carregando', () => {
  // Com a máquina ocupada, os ícones chegavam depois de a tela ser medida: a fileira crescia 4 px e, no celular em pé, a
  // roda de Atributos logo abaixo descia (causa da falha rara do toque no emblema, 2026-12-11). O computador baixo, de
  // número menor, fica de guarda: lá o texto ainda é mais alto que o ícone.
  it.each([
    ['celular em pé', 360, 780, true],
    ['computador baixo', 1280, 720, false],
  ] as const)('a fileira tem a mesma altura com os ícones carregando e carregados (%s)', async (_, w, h, portrait) => {
    // Arrange
    await page.viewport(w, h);
    document.documentElement.classList.toggle('retrato', portrait);
    setLang('pt-BR');
    await commands.holdRequests('**/__carregando__/**');
    onTestFinished(() => commands.releaseRequests('**/__carregando__/**'));
    const row = (icons: readonly (string | undefined)[]) => (
      <section class="numeros">
        <Numero k="dano" icon={icons[0]} label="Dano" value={1234} delta={0} />
        <Numero k="vida" icon={icons[1]} label="Vida" value={5678} delta={0} />
        <Numero k="defesa" icon={icons[2]} label="Defesa" value={910} delta={0} />
      </section>
    );
    render(row([skillIcon('cleave'), glyphIcon('blood'), itemIcon('tower_shield')]), host());
    await document.fonts.ready;
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
    await Promise.all([...document.querySelectorAll<HTMLImageElement>('.numeros img')].map((i) => i.decode()));
    const loaded = document.querySelector<HTMLElement>('.numeros')!.getBoundingClientRect().height;

    // Act: imagens novas num endereço que não responde (trocar o src de uma imagem pronta manteria a antiga na tela)
    render(null, host());
    render(row(['dano', 'vida', 'defesa'].map((k) => `/__carregando__/${k}.png`)), host());
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    // Assert
    expect(iconsState()).toBe('carregando/carregando/carregando');
    expect(document.querySelector<HTMLElement>('.numeros')!.getBoundingClientRect().height).toBe(loaded);
  });
});

function emblem(): HTMLElement {
  return document.querySelector<HTMLElement>('.emblema[data-attr="vit"]')!;
}

/** Estado dos ícones da fileira de números: "ok" quando a imagem chegou, "carregando" quando ainda não. */
function iconsState(): string {
  return [...document.querySelectorAll<HTMLImageElement>('.numeros img')].map((i) => (i.complete && i.naturalWidth > 0 ? 'ok' : 'carregando')).join('/');
}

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
