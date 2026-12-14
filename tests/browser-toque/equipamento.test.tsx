import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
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
import { TAB_ORDER, openWindow } from '../../src/ui/nav';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Toque de dedo do Playwright (vitest.config.ts). */
    tap: (selector: string) => Promise<void>;
    /** Toque num ponto do elemento (`x`, `y` a partir do canto dele), como no fundo fora da folha. */
    tapAt: (selector: string, x: number, y: number) => Promise<void>;
    /** Dedo parado `ms` sobre o seletor e solto, sem mexer (CDP). */
    touchHold: (selector: string, ms: number) => Promise<void>;
    /** Segura `holdMs` sobre `from`, anda até `to` e solta (CDP). */
    touchDrag: (from: string, to: string, holdMs: number) => Promise<void>;
    /** Pedidos que casam com o padrão nunca respondem: a imagem fica carregando (vitest.config.ts). */
    holdRequests: (pattern: string) => Promise<void>;
    /** Tira a rota de `holdRequests` (com ela, o cache da página fica desligado). */
    releaseRequests: (pattern: string) => Promise<void>;
    /** Espera `afterMs` e prende o laço de eventos do Node por `ms` (máquina carregada; vitest.config.ts). */
    nodeBusy: (afterMs: number, ms: number) => Promise<void>;
    /** Gesto em partes (CDP): o dedo encosta no centro do seletor e fica. */
    touchDown: (selector: string) => Promise<void>;
    /** O dedo na tela anda até o centro do seletor. */
    touchMoveTo: (selector: string) => Promise<void>;
    /** O dedo na tela sai. */
    touchUp: () => Promise<void>;
  }
}

/**
 * Achado R1 da reauditoria (2026-12-10): no celular em pé, tocar num item da bolsa não o selecionava. A prévia ligava
 * pelo "mouse" de compatibilidade do toque, mexia na altura do que estava acima da bolsa e o item saía de baixo do dedo.
 * O teste antigo clicava pelo DOM e passava com o defeito. Aqui o toque é o do Playwright, com o contexto em modo toque.
 * Desde a F10 (comparar itens), o toque numa peça da bolsa abre a comparação numa folha embaixo, com as ações no fim; a
 * peça vestida ainda abre a carta.
 */
afterEach(() => {
  render(null, host());
  openWindow.value = null;
  document.documentElement.classList.remove('retrato');
});

describe('Equipamento no celular em pé, com toque de verdade (R1)', () => {
  it('o primeiro toque numa peça da bolsa seleciona e abre a comparação em folha, com as ações dentro da tela', async () => {
    // Arrange
    const sent = await mount();
    const before = itemTop(0);

    // Act
    await commands.tap('.bolsa-grade .item >> nth=0');
    const sheet = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.cmp-folha.fixa')))!;

    // Assert
    const actions = [...sheet.querySelectorAll<HTMLElement>('.cmp-acoes button')];
    // Equipar, Travar o vestido e os ícones (a Comum não vai à bancada)
    expect(actions.map((b) => b.textContent ?? '').some((x) => x.startsWith('Equipar'))).toBe(true);
    expect(actions.length).toBeGreaterThanOrEqual(6);
    const fora = actions.flatMap((b) => {
      const r = b.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 ? [] : [`${b.textContent} ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)}`];
    });
    expect(fora).toEqual([]);
    // o toque só escolhe: se um clique atrasado equipasse a peça, a dica de cima sumia e a grade subia 39 px (falha rara
    // vista pela F10c antes da correção do clique do toque lento); assim a causa aparece direto, e não como deslocamento
    expect(acts(sent)).toEqual([]);
    expect(itemTop(0)).toBe(before);
    expect(document.querySelector('.carta')).toBeNull(); // nem a carta pequena nem uma prévia
  });

  // Causa achada (F10, 2026-12-10): o clique que o navegador manda depois do toque lento caía na carta recém-aberta
  // sob o dedo (no × ela fechava; num ícone, equipava). Agora esse clique é engolido; ver o teste abaixo.
  it('um toque lento (dedo parado 450 ms, sem mexer) também seleciona a peça e abre a comparação', async () => {
    // Arrange
    await mount();

    // Act: 450 ms no relógio da página (entre os 350 que armam o arrasto e os 500 do modo Marcar)
    await segurar('.bolsa-grade .item >> nth=0', 450);
    await waitFor(() => document.querySelector('#cmp-painel.cmp-folha'));

    // Assert
    expect(document.querySelectorAll('#cmp-painel').length).toBe(1);
    expect(document.querySelector('.arrasto')).toBeNull();
  });

  // Falha instável (F10b: 2 em 9 com a máquina carregada; barrou a integração do 08cb0f4c): a espera do toque lento corria
  // no relógio do Node, que atrasa com a máquina carregada. A página já via 460–476 ms num toque de "450" com tudo parado,
  // a 24–40 ms dos 500 que entram no modo Marcar; com o Node ocupado, o dedo saía depois dos 500 e a carta não abria
  // (reproduzido 3 de 3 com este teste). Agora o tempo do dedo parado corre no relógio da página (`segurar`).
  it('toque lento de 450 ms com o Node ocupado 250 ms no fim do gesto: ainda seleciona a peça e abre a comparação', async () => {
    // Arrange
    const sent = await mount();

    // Act
    await segurar('.bolsa-grade .item >> nth=0', 450, 250);
    await waitFor(() => document.querySelector('#cmp-painel.cmp-folha'));

    // Assert
    expect(document.querySelectorAll('#cmp-painel').length).toBe(1);
    expect(document.querySelector('.equip.marcando')).toBeNull();
    expect(acts(sent)).toEqual([]);
  });

  // Decisão do usuário (2026-12-11): segurar meio segundo parado entra no modo Marcar com a peça marcada; antes, até
  // 700 ms ainda era "toque lento" e abria a carta. O clique atrasado do toque não pode desmarcar nem abrir a comparação
  // (marcando, nem o pedido de comparar sai).
  // (no relógio do Node de propósito: o atraso dele só alonga o toque, longe dos 500; prova os temporizadores de verdade)
  it.each([600, 700])('segurar %i ms parado numa peça entra no modo Marcar com ela marcada (uma vez só), sem carta nem arrasto', async (ms) => {
    // Arrange
    const sent = await mount();
    const id = document.querySelector<HTMLElement>('.bolsa-grade .item')!.dataset.item;

    // Act
    await commands.touchHold('.bolsa-grade .item >> nth=0', ms);
    await waitFor(() => document.querySelector('.equip.marcando'));
    await new Promise((r) => setTimeout(r, 300));

    // Assert
    expect(sent).toEqual([{ type: 'bagMark', toggle: id }]);
    expect(document.querySelector('.carta.presa, #cmp-painel')).toBeNull();
    expect(document.querySelector('.arrasto')).toBeNull();
  });

  it.each([450])('toque lento (%i ms) numa peça que fica sob as ações da folha: o clique que vem depois não aciona nada e a folha fica', async (ms) => {
    // Arrange: abre a folha uma vez para saber onde ficam as ações, fecha, e acha uma peça embaixo delas
    const sent = await mount();
    await commands.tap('.bolsa-grade .item >> nth=0');
    const row = (await waitFor(() => document.querySelector<HTMLElement>('#cmp-painel.fixa .cmp-acoes')))!.getBoundingClientRect();
    await commands.tap('#cmp-painel .cmp-fechar');
    await waitFor(() => (document.querySelector('#cmp-painel') ? null : true));
    const items = [...document.querySelectorAll<HTMLElement>('.bolsa-grade .item')];
    const k = items.findIndex((el) => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return x > row.left && x < row.right && y > row.top && y < row.bottom; });
    const id = items[k]?.dataset.item;

    // Act
    await segurar(`.bolsa-grade .item >> nth=${k}`, ms);
    await waitFor(() => document.querySelector('#cmp-painel.cmp-folha'));
    await new Promise((r) => setTimeout(r, 300));

    // Assert: a folha aberta é a da peça tocada, e nenhuma ação saiu
    expect(k).toBeGreaterThanOrEqual(0);
    expect(acts(sent)).toEqual([]);
    expect([...document.querySelectorAll<HTMLElement>('.bolsa-grade .item.aberto')].map((e) => e.dataset.item)).toEqual([id]);
    expect(document.querySelector('#cmp-painel.cmp-folha')).not.toBeNull();
    expect(id).toBeTruthy();
  });

  it('segurar e arrastar com o dedo até a fornalha desmancha a peça (a fornalha fica à vista com a bolsa cheia)', async () => {
    // Arrange
    const sent = await mount();
    const id = document.querySelector<HTMLElement>('.bolsa-grade .item')!.dataset.item;

    // Act
    await segurar('.bolsa-grade .item >> nth=0', 450, 0, '.fornalha');
    await waitFor(() => (sent.length ? sent : null));

    // Assert
    expect(sent).toEqual([{ type: 'disenchant', itemId: id }]);
  });

  // A folha é modal: com ela aberta, o toque cai no fundo escuro e fecha; o toque seguinte abre a outra peça.
  it('com a folha aberta, tocar no fundo fecha; o toque seguinte, em outra peça, abre a comparação dela', async () => {
    // Arrange
    await mount();
    await commands.tap('.bolsa-grade .item >> nth=0');
    await waitFor(() => document.querySelector('#cmp-painel.cmp-folha'));
    const second = document.querySelectorAll<HTMLElement>('.bolsa-grade .item')[1]!;

    // Act
    await commands.tapAt('.cmp-fundo', 20, 20);
    await waitFor(() => (document.querySelector('#cmp-painel') ? null : true));
    await commands.tap('.bolsa-grade .item >> nth=1');
    await waitFor(() => (second.classList.contains('aberto') && document.querySelector('#cmp-painel.cmp-folha')) || null);

    // Assert: a folha agora descreve a segunda peça, e só ela
    const first = document.querySelectorAll<HTMLElement>('.bolsa-grade .item')[0]!;
    expect(document.querySelectorAll('.bolsa-grade .item.aberto').length).toBe(1);
    expect(second.getAttribute('aria-describedby')).toBe('cmp-veredito');
    expect(first.getAttribute('aria-describedby')).toBeNull();
  });

  it('tocar no espaço da arma mostra a carta com Desequipar', async () => {
    // Arrange
    await mount();

    // Act
    await commands.tap('.espaco[data-slot="weapon"]');
    await frames(2);

    // Assert
    const card = document.querySelector<HTMLElement>('.carta.presa');
    expect([...card!.querySelectorAll('button')].some((b) => b.textContent === 'Desequipar')).toBe(true);
  });

  it('nada acima da bolsa muda de altura com o toque (a bolsa fica parada sob o dedo)', async () => {
    // Arrange
    await mount();
    const tops = [itemTop(0)];

    // Act
    await commands.tap('.bolsa-grade .item >> nth=0');
    for (let i = 0; i < 4; i++) { await frames(1); tops.push(itemTop(0)); }

    // Assert
    expect(new Set(tops).size).toBe(1);
  });
});

describe('Fornalha e ouro com os ícones ainda carregando (máquina carregada)', () => {
  // Causa da falha rara do primeiro toque (barrou o lote C da F8, 2026-12-11): em pé, a fileira da fornalha e do ouro fica
  // entre as abas e a grade, e os ícones (Cinza 42 × 21, ouro 44 × 39) não tinham caixa reservada. Chegando depois da
  // medida, a fileira crescia 39 px (nenhum carregado) ou 18 px (só a Cinza) e a grade descia sob o dedo.
  it('a grade da bolsa fica no mesmo lugar com os ícones carregando e carregados', async () => {
    // Arrange
    await mount();
    await Promise.all([...document.querySelectorAll<HTMLImageElement>('.alvos img')].map((i) => i.decode()));
    const loaded = itemTop(0);
    await commands.holdRequests('**/__carregando__/**');
    onTestFinished(() => commands.releaseRequests('**/__carregando__/**'));

    // Act: imagens novas num endereço que não responde (trocar o src de uma imagem pronta manteria a antiga na tela)
    for (const [i, img] of [...document.querySelectorAll<HTMLImageElement>('.alvos img')].entries()) {
      const late = img.cloneNode() as HTMLImageElement;
      late.src = `/__carregando__/alvo${i}.png`;
      img.replaceWith(late);
    }
    await frames(2);

    // Assert
    expect([...document.querySelectorAll<HTMLImageElement>('.alvos img')].map((i) => (i.complete && i.naturalWidth > 0 ? 'ok' : 'carregando')))
      .toEqual(['carregando', 'carregando']);
    expect(itemTop(0)).toBe(loaded);
  });
});

async function mount(): Promise<Command[]> {
  await page.viewport(360, 780);
  document.documentElement.classList.add('retrato');
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  for (let i = 0; i < DATA.config.inventorySize; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  const snap = signal<StateSnapshot>(buildState(g, []));
  openWindow.value = 'inventory';
  const sent: Command[] = [];
  const c = client();
  // o pedido de comparar só lê: o jogo de verdade responde (a folha desenha o `compare` do worker); o resto fica anotado
  c.send = (cmd: Command): Promise<CommandResult> => {
    sent.push(cmd);
    if (cmd.type === 'compareItem') { g.apply(cmd); snap.value = buildState(g, []); }
    return Promise.resolve({ ok: true });
  };
  const Root = () => (
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo"><HeroScreen tabs={TAB_ORDER} dots={{}}>{() => <EquipmentPanel state={snap.value} />}</HeroScreen></div>
    </RuntimeProvider>
  );
  render(<Root />, host());
  for (let i = 0; i < 100 && !document.querySelector('.bolsa-grade .item'); i++) await frames(1);
  await new Promise((r) => setTimeout(r, 100)); // ouvintes do arrasto entram num efeito
  // Fontes carregadas antes de medir (a troca da fonte reserva pela do jogo mexe o layout) e rola até a bolsa como quem
  // vai mexer nela: assim o toque não precisa rolar a página e "a bolsa parada" mede só o layout.
  await document.fonts.ready;
  // uma face que ainda não começou a carregar não entra no fonts.ready: carrega todas antes de medir (achado da F10c)
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
  document.querySelector<HTMLElement>('.bolsa')!.scrollIntoView({ block: 'start' });
  await frames(2);
  return sent;
}

/**
 * Dedo parado `ms` sobre o seletor e solto; com `ate`, anda até lá antes de soltar. O tempo parado corre no relógio da
 * página: o setTimeout dela fica falso durante o gesto, e os limiares do Equipamento (350 ms arma o arrasto, 500 entram
 * no modo Marcar) contam esse tempo, sem a espera do Node, que atrasa com a máquina carregada. `carga`: o Node fica
 * ocupado esse tanto no meio do gesto.
 */
async function segurar(selector: string, ms: number, carga = 0, ate?: string): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    await commands.touchDown(selector);
    await frames(2); // a página recebe o aperto e liga os temporizadores
    if (carga) await commands.nodeBusy(0, carga);
    vi.advanceTimersByTime(ms);
    if (ate) await commands.touchMoveTo(ate);
    await commands.touchUp();
    await frames(10); // o clique que o navegador manda depois do toque chega (e a página o engole)
    vi.advanceTimersByTime(1000); // o prazo de engolir o clique e o resto dos temporizadores do gesto
  } finally {
    vi.useRealTimers();
  }
}

/** Os comandos que mudam o jogo (o pedido de comparar só lê). */
function acts(sent: Command[]): Command[] {
  return sent.filter((c) => c.type !== 'compareItem');
}

/** Espera o estado (não um tempo fixo): a carta aparece depois do toque, quando a página processar o clique. */
async function waitFor<T>(get: () => T | null | undefined, ms = 3000): Promise<T> {
  const end = performance.now() + ms;
  for (;;) {
    const v = get();
    if (v) return v;
    if (performance.now() > end) throw new Error('não apareceu a tempo');
    await frames(1);
  }
}

function itemTop(i: number): number {
  return Math.round(document.querySelectorAll<HTMLElement>('.bolsa-grade .item')[i]!.getBoundingClientRect().top);
}

function frames(n: number): Promise<void> {
  return new Promise((res) => {
    const step = (k: number) => (k <= 0 ? res() : requestAnimationFrame(() => step(k - 1)));
    step(n);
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
