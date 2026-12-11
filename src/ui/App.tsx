import { Component, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { StateSnapshot } from '../bridge/snapshots';
import { t } from '../i18n';
import { Arena } from '../render/arena';
import { Button, Modal, Panel } from './kit';
import { feedChronicle, feedDrops } from './chronicle';
import { BottomBlock, Chronicle, GuideBubble, HeroCard, MenuDock, RightColumn, ZoneBoss } from './frame';
import { HeroScreen } from './heroScreen';
import { DeathCard, SaveNoticeCard, SaveWarning, Toasts, pushToasts } from './hud';
import { hudLayout } from './layout';
import { primeSeen } from './seen';
import { TAB_ORDER, openWindow, type TabId } from './nav';
import { onGameKey } from './keys';
import { prefs } from './prefs';
import { confirmRequest, useRuntime } from './runtime';
import { closeTitle, titleOpen } from './title';
import { releaseHeldToasts } from './toasts';
import { BenchPanel, BenchPocket } from './panels/bench';
import { MerchantPanel, MerchantPocket } from './panels/merchant';
import { AttributesPanel } from './panels/attributes';
import { Heroes } from './panels/heroes';
import { FilterPanel, FilterPresets } from './panels/filter';
import { EquipmentPanel } from './panels/equipment';
import { MapsPanel, mapsSubtitle } from './panels/maps';
import { SettingsPanel } from './panels/settings';
import { TalentsScreen } from './panels/talents';
import { SkillsScreen, SkillsSubtitle } from './panels/skillScreen';

/** Abas que existem desde o início; as outras aparecem com o progresso da campanha. */
const TAB_UNLOCK: Record<TabId, string> = {
  inventory: 'inventory', character: 'character', skills: 'skills', talents: 'skills', filter: 'filter', bench: 'bench', merchant: 'bench', maps: 'maps',
  settings: 'settings',
};

export function App() {
  const { client, sfx } = useRuntime();
  const state = client.state.value;
  const lastRev = useRef(-1);
  // Na abertura o herói ativo segue lutando atrás (jogo idle), mas sem som de luta e sem atalhos de janela.
  const onTitle = () => titleOpen.peek() || !client.state.peek()?.char;

  // Avisos e sons vindos do estado.
  useEffect(() => {
    if (!state || state.rev === lastRev.current) return;
    lastRev.current = state.rev;
    pushToasts(state.toasts, client.hud.peek()?.map.seconds ?? 0, onTitle());
    if (!onTitle()) for (const x of state.toasts) if (x.key === 'toast.unlock' || x.key === 'toast.renown' || x.key.startsWith('toast.slotOpen.')) sfx?.play('unlock');
  }, [state?.rev]);
  // As dicas que chegaram com a abertura na tela aparecem quando o jogo entra.
  const inGame = !!state?.char && !titleOpen.value;
  useEffect(() => { if (inGame) releaseHeldToasts(); }, [inGame]);

  // Sons vindos dos eventos de combate de cada frame.
  useEffect(() => {
    let wasDead = false;
    return client.onFrame((f) => {
      feedChronicle(f);
      feedDrops(f);
      if (onTitle()) return;
      for (const e of f.fx) {
        switch (e.t) {
          case 'hit': if (e.who === 'm') sfx?.play(e.crit ? 'crit' : 'hit'); break;
          case 'die': if (e.tier >= 0) sfx?.play(e.tier === 3 ? 'boss' : 'kill'); break;
          case 'drop': sfx?.play(e.r >= 2 ? 'drop2' : e.r === 1 ? 'drop1' : e.r < 0 ? 'material' : 'click'); break; // Abrasado: drop2 até o som próprio (drop3)
          case 'level': sfx?.play('level'); break;
          case 'heal': sfx?.play('heal'); break;
          // Poção do cinto: o mesmo som do gole até a frente de efeitos dar a cada tipo o seu (a Cura já tocou no `heal`).
          case 'potion': if (e.kind !== 'heal') sfx?.play('heal'); break;
          default: break;
        }
      }
      const dead = f.phase === 'dead';
      if (dead && !wasDead) sfx?.play('death');
      wasDead = dead;
    });
  }, []);

  // Atalhos de teclado (desktop).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      sfx?.unlock();
      onGameKey(e, (tab) => !!state && (tab === 'settings' || (!onTitle() && state.tabs.includes(TAB_UNLOCK[tab]))));
    };
    const unlock = () => sfx?.unlock();
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', unlock);
    return () => { removeEventListener('keydown', onKey); removeEventListener('pointerdown', unlock); };
  }, [state?.tabs.join()]);

  if (!state) return <div class="splash"><p>{t('loading')}</p></div>;
  // Sem herói, ou ao abrir o jogo (fora do modo de teste) e por Opções → "Heróis da Era": a abertura com a escolha do herói.
  if (!state.char || titleOpen.value) return <TitleScreen state={state} />;
  return <GameScreen state={state} />;
}

type OpeningModule = typeof import('./opening');

/**
 * A abertura (ui/opening.tsx), carregada sob demanda. Se o pedaço não chegar (rede caiu no meio) ou a abertura quebrar,
 * fica a escolha simples do pacote principal: o jogador nunca fica sem como criar ou escolher o herói. Opções abre por
 * cima (a mesma Tela do Herói do jogo, só com a aba Opções), e o aviso do save que não abriu vale aqui também.
 */
function TitleScreen({ state }: { state: StateSnapshot }) {
  const [mod, setMod] = useState<OpeningModule | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    import('./opening').then((m) => { if (alive) setMod(m); }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  const simple = <SimpleTitle state={state} />;
  return (
    <>
      {mod ? <OpeningGuard fallback={simple}><mod.Opening state={state} /></OpeningGuard> : failed ? simple : <div class="splash" />}
      <HeroScreen tabs={['settings']} dots={{}}>{() => <SettingsPanel state={state} />}</HeroScreen>
      <ConfirmHost />
      <SaveNoticeCard />
    </>
  );
}

/** Abertura que lançou erro ao desenhar: troca pela escolha simples em vez de deixar a tela vazia. */
class OpeningGuard extends Component<{ fallback: ComponentChildren; children: ComponentChildren }, { failed: boolean }> {
  override state = { failed: false };

  static override getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(e: unknown): void {
    console.error('abertura falhou', e);
  }

  override render(): ComponentChildren {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** A escolha de antes (painéis do kit), só quando a abertura não está disponível. */
function SimpleTitle({ state }: { state: StateSnapshot }) {
  return (
    <main class="create-screen">
      <h1 class="title">{t('game.title')}</h1>
      <p class="subtitle">{t('game.subtitle')}</p>
      <Panel title={t('char.create.title')}>
        <p class="muted">{t('char.create.hint')}</p>
        <p class="small">{t(`char.class.warrior`)} — {t('char.classDesc.warrior')}</p>
      </Panel>
      <Heroes state={state} />
      {state.char ? <Button primary onClick={closeTitle}>{t('char.play')}</Button> : null}
    </main>
  );
}

function ArenaView() {
  const { client } = useRuntime();
  const host = useRef<HTMLDivElement | null>(null);
  // Enquanto as imagens da arena carregam, um aviso no lugar do vazio preto (o teste visual achou o HUD sobre o nada).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let arena: Arena | null = null;
    let off: (() => void) | null = null;
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    void Arena.create(el, { reduceFx: () => prefs.value.reduceFx, fxIntensity: () => prefs.value.fxIntensity, damageNumbers: () => prefs.value.damageNumbers, testMode: client.testMode }).then((a) => {
      if (cancelled) { a.destroy(); return; }
      arena = a;
      setReady(true);
      if (client.testMode && window.__TEST__) window.__TEST__.arena = () => a.debugInfo();
      const last = client.hud.value;
      const room = client.lastRoom;
      if (last) a.onFrame(!last.room && room && room.key === last.roomKey ? { ...last, room: room.view } : last);
      off = client.onFrame((f) => a.onFrame(f));
    });
    return () => { cancelled = true; off?.(); arena?.destroy(); };
  }, []);
  // O aviso fica ao lado do host, não dentro: o PixiJS põe o canvas no host e o Preact não deve mexer nele.
  return (
    <>
      <div class="arena-host" ref={host} />
      {ready ? null : <p class="arena-carregando" role="status">{t('arena.loading')}</p>}
    </>
  );
}

/** Caixa do HUD (16:9 a 4:3) e a escala dos grupos, em variáveis CSS (ver ui/layout.ts). */
function useHudBox(): void {
  useEffect(() => {
    const apply = () => {
      // Celular em pé: HUD na tela inteira, em outro arranjo (classe .retrato; regras no fim de styles.css).
      // Pixel art em escala inteira na tela (k × densidade inteiro); o que não cabe ao lado da barra sobe (arranjo estreito).
      const { portrait, box, k, wide } = hudLayout(innerWidth, innerHeight, devicePixelRatio || 1);
      document.documentElement.classList.toggle('retrato', portrait);
      document.documentElement.classList.toggle('hud-estreito', !wide);
      const st = document.documentElement.style;
      st.setProperty('--box-w', `${box.width}px`);
      st.setProperty('--box-h', `${box.height}px`);
      st.setProperty('--k', String(k));
      watchDpr();
    };
    // Levar a janela para outro monitor muda a densidade sem sempre disparar "resize".
    let dprQuery: MediaQueryList | null = null;
    const watchDpr = () => {
      dprQuery?.removeEventListener('change', apply);
      dprQuery = matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`);
      dprQuery.addEventListener('change', apply);
    };
    apply();
    addEventListener('resize', apply);
    return () => {
      removeEventListener('resize', apply);
      dprQuery?.removeEventListener('change', apply);
    };
  }, []);
}

function GameScreen({ state }: { state: StateSnapshot }) {
  useHudBox();
  // O que já está na bolsa ao abrir o jogo não é "novo". Num efeito (gravar sinal durante a renderização pode
  // renderizar em ciclo); só a primeira foto conta, então roda uma vez.
  useEffect(() => { primeSeen(state.inventory.map((i) => i.id)); }, []);
  const visibleTabs = TAB_ORDER.filter((id) => state.tabs.includes(TAB_UNLOCK[id]) || id === 'settings');
  const dots: Partial<Record<TabId, 'dot' | 'good' | 'warn'>> = state.attention;
  // marca acesa com o número de ofertas do Mercador Errante enquanto elas durarem (no trilho e na barra do HUD)
  const counts: Partial<Record<TabId, number>> = { merchant: state.merchant?.left ?? 0 };
  const menuOpen = openWindow.value !== null;
  return (
    <main class={`jogo ${state.guide ? `guia-${state.guide.id}` : ''}`}>
      <h1 class="so-leitor">{t('game.title')}</h1>
      {/* Com a Tela do Herói aberta, o jogo segue rodando atrás, escurecido e inerte (fora do Tab e do leitor). */}
      <section class="mundo" aria-label={t('hud.arena')} inert={menuOpen}>
        <ArenaView />
      </section>
      <div class="hud-raiz" inert={menuOpen}>
        <MenuDock state={state} tabs={visibleTabs} dots={dots} counts={counts} />
        <GuideBubble state={state} tabs={visibleTabs} />
        <HeroCard state={state} />
        <ZoneBoss />
        <RightColumn state={state} />
        <Chronicle />
        <BottomBlock state={state} />
        <DeathCard state={state} />
        <SaveWarning />
        <SaveNoticeCard />
      </div>
      <HeroScreen tabs={visibleTabs} dots={dots} counts={counts} subtitle={(id) => subtitleOf(id, state)}>{(id) => <TabContent tab={visibleTabs.includes(id) ? id : 'inventory'} state={state} />}</HeroScreen>
      <Toasts />
      <ConfirmHost />
    </main>
  );
}

/** O que vai ao lado do nome da tela, no alto (o nível nas telas da heroína; cada tela acrescenta o seu caso). */
function subtitleOf(id: TabId, state: StateSnapshot): ComponentChildren {
  switch (id) {
    case 'character': case 'talents': return state.char ? t('char.level', { n: state.char.level }) : null;
    case 'skills': return <SkillsSubtitle state={state} />;
    case 'bench': return <BenchPocket state={state} />;
    case 'merchant': return <MerchantPocket state={state} />;
    case 'maps': return mapsSubtitle(state);
    case 'filter': return <FilterPresets state={state} />;
    default: return null;
  }
}

function TabContent({ tab, state }: { tab: TabId; state: StateSnapshot }) {
  switch (tab) {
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

function ConfirmHost() {
  const req = confirmRequest.value;
  const [busy, setBusy] = useState(false);
  if (!req) return null;
  const close = () => { confirmRequest.value = null; setBusy(false); };
  return (
    <Modal title={t('act.confirm')} onClose={close} actions={<>
      <Button onClick={close}>{t('act.cancel')}</Button>
      <Button primary disabled={busy} onClick={() => { setBusy(true); req.onYes(); close(); }}>{t('act.confirm')}</Button>
    </>}>
      <p>{req.message}</p>
    </Modal>
  );
}
