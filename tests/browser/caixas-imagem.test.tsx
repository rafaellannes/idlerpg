import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'preact';
import { signal } from '@preact/signals';
import '../../src/ui/styles.css';
import type { Command, CommandResult } from '../../src/bridge/protocol';
import type { StateSnapshot } from '../../src/bridge/snapshots';
import { setLang } from '../../src/i18n';
import { DATA } from '../../src/sim/data';
import { Game, newGameState } from '../../src/sim/game';
import { buildFrame, buildState } from '../../src/sim/snapshot';
import { MerchantEvent } from '../../src/sim/events/merchant';
import { BottomBlock, Chronicle, HeroCard, MenuDock, RightColumn, ZoneBoss } from '../../src/ui/frame';
import { HeroScreen } from '../../src/ui/heroScreen';
import { Toasts } from '../../src/ui/hud';
import { hudLayout } from '../../src/ui/layout';
import { openWindow, TAB_ORDER, type TabId } from '../../src/ui/nav';
import { chronicle } from '../../src/ui/chronicle';
import { BenchPanel, BenchPocket, resetBenchTool } from '../../src/ui/panels/bench';
import { EquipmentPanel } from '../../src/ui/panels/equipment';
import { AttributesPanel } from '../../src/ui/panels/attributes';
import { FilterPanel } from '../../src/ui/panels/filter';
import { MapsPanel } from '../../src/ui/panels/maps';
import { SettingsPanel } from '../../src/ui/panels/settings';
import { SkillsScreen } from '../../src/ui/panels/skillScreen';
import { TalentsScreen } from '../../src/ui/panels/talents';
import { MerchantPanel, MerchantPocket, resetMerchant } from '../../src/ui/panels/merchant';
import { RuntimeProvider, type GameClient } from '../../src/ui/runtime';
import { makeItem } from '../sim/helpers';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Pedidos que casam com o padrão nunca respondem: a imagem fica carregando (vitest.config.ts). */
    holdRequests: (pattern: string) => Promise<void>;
    /** Tira a rota de `holdRequests` (com ela, o cache da página fica desligado). */
    releaseRequests: (pattern: string) => Promise<void>;
  }
}

/**
 * Arte atrasada não mexe em nada clicável (pedido da coordenação, depois da falha do primeiro toque na bolsa,
 * 2026-12-11). Com a máquina carregada os ícones chegam depois da tela montada; um ícone sem caixa reservada fazia a
 * linha dele crescer quando chegava e empurrava o vizinho (a grade da bolsa descia 39 px sob o dedo). Aqui a tela é
 * medida com toda a arte carregada; depois cada <img> vira uma imagem nova num endereço que não responde (trocar o src
 * de uma imagem pronta manteria a antiga na tela) e nenhum botão, aba ou peça pode ter mudado de lugar ou de tamanho.
 */
const HELD = '**/__carregando__/**';

afterEach(() => {
  render(null, host());
  openWindow.value = null;
  chronicle.value = [];
  document.documentElement.classList.remove('retrato', 'hud-estreito');
  for (const v of ['--k', '--box-w', '--box-h']) document.documentElement.style.removeProperty(v);
});

const TELAS = [
  { tela: '1440×900', w: 1440, h: 900 },
  { tela: '360×780', w: 360, h: 780 },
] as const;
const CENAS = ['HUD', 'Equipamento', 'Bancada', 'Mercador'] as const;
/** As outras telas do menu, com um herói que já tem o que mostrar (Insígnias, pontos, mapas). */
const OUTRAS = { Atributos: 'character', Skills: 'skills', Talentos: 'talents', Mapas: 'maps', Filtro: 'filter', 'Opções': 'settings' } as const satisfies Record<string, TabId>;
type Cena = (typeof CENAS)[number] | keyof typeof OUTRAS;

describe('arte atrasada não mexe em nada clicável (imagens de UI presas carregando)', () => {
  const casos = [...CENAS, ...(Object.keys(OUTRAS) as (keyof typeof OUTRAS)[])].flatMap((cena: Cena) => TELAS.map((t) => ({ cena, ...t })));
  it.each(casos)('$cena em $tela', async ({ cena, w, h }) => {
    // Arrange: a tela montada com toda a arte carregada
    await page.viewport(w, h);
    hudBox(w, h);
    mount(cena);
    await waitFor(() => document.querySelectorAll('#raiz-teste img').length > 0);
    await fontsLoaded();
    await Promise.all([...imgs()].map((i) => i.decode().catch(() => null)));
    await frames(2);
    const loaded = clickables();
    await commands.holdRequests(HELD);
    onTestFinished(() => commands.releaseRequests(HELD));

    // Act
    for (const [i, img] of [...imgs()].entries()) {
      const late = img.cloneNode() as HTMLImageElement;
      late.src = `/__carregando__/img${i}.png`;
      img.replaceWith(late);
    }
    await frames(2);

    // Assert
    expect([...imgs()].filter((i) => i.complete && i.naturalWidth > 0)).toEqual([]);
    const late = clickables();
    const moved = [...loaded].flatMap(([k, r]) => (late.get(k) === r ? [] : [`${k}: ${r} → ${late.get(k) ?? 'sumiu'}`]));
    expect(moved).toEqual([]);
  });
});

function imgs(): NodeListOf<HTMLImageElement> {
  return document.querySelectorAll<HTMLImageElement>('#raiz-teste img');
}

const CLICAVEL = 'button, a[href], [role="button"], [role="tab"], [role="slider"], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Caixa (x, y, largura, altura em px inteiros) de cada coisa clicável visível, pela ordem no documento. */
function clickables(): Map<string, string> {
  const out = new Map<string, string>();
  for (const [i, el] of [...document.querySelectorAll<HTMLElement>(`#raiz-teste :is(${CLICAVEL})`)].entries()) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
    out.set(`${i} ${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')} "${name}"`,
      [r.left, r.top, r.width, r.height].map((v) => Math.round(v)).join(','));
  }
  return out;
}

function mount(cena: Cena): void {
  const c = client();
  if (cena === 'HUD') {
    const { state, frame } = hudGame();
    c.hud.value = frame;
    chronicle.value = [{ id: 1, at: 12, key: 'chron.level', params: { level: 2 }, tone: 'plain' }];
    render(
      <RuntimeProvider value={{ client: c, sfx: null }}>
        <main class="jogo">
          <section class="mundo"><div class="arena-host" /></section>
          <div class="hud-raiz">
            <MenuDock state={state} tabs={TAB_ORDER} dots={{}} counts={{}} />
            <HeroCard state={state} /><ZoneBoss /><RightColumn state={state} /><Chronicle /><BottomBlock state={state} />
          </div>
          <Toasts />
        </main>
      </RuntimeProvider>,
      host(),
    );
    return;
  }
  const id: TabId = cena === 'Equipamento' ? 'inventory' : cena === 'Bancada' ? 'bench' : cena === 'Mercador' ? 'merchant' : OUTRAS[cena];
  const state = cena === 'Equipamento' ? bagState() : cena === 'Bancada' ? forgeState() : cena === 'Mercador' ? merchantState() : grownState();
  if (id === 'bench') resetBenchTool();
  if (id === 'merchant') resetMerchant();
  openWindow.value = id;
  render(
    <RuntimeProvider value={{ client: c, sfx: null }}>
      <div class="jogo">
        <HeroScreen tabs={TAB_ORDER} dots={{}}
          subtitle={(t) => (t === 'bench' ? <BenchPocket state={state} /> : t === 'merchant' ? <MerchantPocket state={state} /> : null)}>
          {(t) => <PanelOf id={t} state={state} />}
        </HeroScreen>
      </div>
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

/** Herói com nível, pontos, Insígnias e a primeira área vencida: as telas mostram seus ícones. */
function grownState(): StateSnapshot {
  const g = newHero();
  g.char!.level = 12;
  g.char!.progress.cleared.push('z1');
  for (const id of ['brutality', 'wide', 'bleed']) g.eco.grant(`ins:${id}`, 2, 'teste');
  g.eco.grant('gold', 5000, 'teste');
  for (let i = 0; i < 8; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  return buildState(g, []);
}

function newHero(): Game {
  setLang('pt-BR');
  const g = new Game(newGameState(3));
  g.apply({ type: 'createChar', name: 'Ysra', skipCampaign: false });
  g.apply({ type: 'skipOnboarding' });
  return g;
}

function hudGame(): { state: StateSnapshot; frame: NonNullable<ReturnType<typeof buildFrame>> } {
  const g = newHero();
  for (let i = 0; i < 40; i++) g.tick();
  return { state: buildState(g, []), frame: buildFrame(g)! };
}

/** Bolsa cheia com as três raridades, peças equipadas (ícones nos espaços do boneco) e materiais. */
function bagState(): StateSnapshot {
  const g = newHero();
  for (let i = 0; i < DATA.config.inventorySize; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.char!.equipment.weapon = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.helm = makeItem({ rarity: 1, baseId: 'iron_helm', ilvl: 18 });
  g.eco.grant('ash', 400, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  return buildState(g, []);
}

/** Bancada com uma espada Primorosa na bigorna e todas as ferramentas na mão. */
function forgeState(): StateSnapshot {
  const g = newHero();
  const w = makeItem({ rarity: 2, baseId: 'short_sword', ilvl: 20 });
  g.char!.equipment.weapon = w;
  for (let i = 0; i < 12; i++) g.char!.inventory.push(makeItem({ rarity: (i % 3) as 0 | 1 | 2 }));
  g.char!.equipment.helm = makeItem({ rarity: 1, baseId: 'iron_helm', ilvl: 18 });
  g.eco.grant('polish', 3, 'teste');
  g.eco.grant('reforge', 2, 'teste');
  g.eco.grant('ascension', 2, 'teste');
  g.eco.grant('ash', 400, 'teste');
  g.eco.grant('gold', 10000, 'teste');
  g.apply({ type: 'benchSelect', itemId: w.id });
  return buildState(g, []);
}

/** Mercador com o Errante no mapa, o estoque do Salão, materiais, Insígnias e peças na bolsa. */
function merchantState(): StateSnapshot {
  const g = newHero();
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
  return buildState(g, []);
}

/** Classe e variáveis do HUD como o useHudBox do App (em pé no celular). */
function hudBox(w: number, h: number): void {
  const { portrait, box, k, wide } = hudLayout(w, h, 1);
  const st = document.documentElement.style;
  document.documentElement.classList.toggle('retrato', portrait);
  document.documentElement.classList.toggle('hud-estreito', !wide);
  st.setProperty('--box-w', `${box.width}px`);
  st.setProperty('--box-h', `${box.height}px`);
  st.setProperty('--k', String(k));
}

async function fontsLoaded(): Promise<void> {
  await document.fonts.ready;
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
}

async function waitFor(ok: () => boolean, teto = 300): Promise<void> {
  for (let i = 0; i < teto && !ok(); i++) await frames(1);
  if (!ok()) throw new Error('a tela não montou a tempo');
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
