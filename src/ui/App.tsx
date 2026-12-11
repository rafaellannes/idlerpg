import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { StateSnapshot } from '../bridge/snapshots';
import { t } from '../i18n';
import { Arena } from '../render/arena';
import { Button, Modal, Panel } from './kit';
import { feedChronicle, feedDrops } from './chronicle';
import { BottomBlock, Chronicle, GuideBubble, HeroCard, MenuDock, RightColumn, ZoneBoss } from './frame';
import { HeroScreen } from './heroScreen';
import { DeathCard, SaveNoticeCard, SaveWarning, Toasts, pushToasts } from './hud';
import { hudBox, hudScale, isPortrait, portraitScale } from './layout';
import { primeSeen } from './seen';
import { TAB_ORDER, closeWindow, openWindow, toggleWindow, type TabId } from './nav';
import { keyAction } from './hotkeys';
import { prefs } from './prefs';
import { confirmRequest, useRuntime } from './runtime';
import { BenchPanel, BenchPocket } from './panels/bench';
import { MerchantPanel, MerchantPocket } from './panels/merchant';
import { AttributesPanel } from './panels/attributes';
import { Heroes } from './panels/heroes';
import { FilterPanel } from './panels/filter';
import { EquipmentPanel } from './panels/equipment';
import { LeaguePanel } from './panels/league';
import { MapsPanel } from './panels/maps';
import { SettingsPanel } from './panels/settings';
import { SkillsPanel } from './panels/skills';
import { SkillsScreen } from './panels/skillScreen';

/** Abas que existem desde o início; as outras aparecem com o progresso da campanha. */
const TAB_UNLOCK: Record<TabId, string> = {
  inventory: 'inventory', character: 'character', skills: 'skills', talents: 'skills', filter: 'filter', bench: 'bench', merchant: 'bench', maps: 'maps',
  league: 'league', settings: 'settings',
};

export function App() {
  const { client, sfx } = useRuntime();
  const state = client.state.value;
  const lastRev = useRef(-1);

  // Avisos e sons vindos do estado.
  useEffect(() => {
    if (!state || state.rev === lastRev.current) return;
    lastRev.current = state.rev;
    pushToasts(state.toasts, client.hud.peek()?.map.seconds ?? 0);
    for (const x of state.toasts) if (x.key === 'toast.unlock' || x.key === 'toast.renown' || x.key.startsWith('toast.slotOpen.')) sfx?.play('unlock');
  }, [state?.rev]);

  // Sons vindos dos eventos de combate de cada frame.
  useEffect(() => {
    let wasDead = false;
    return client.onFrame((f) => {
      feedChronicle(f);
      feedDrops(f);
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
      const a = keyAction({ key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, tag: (e.target as HTMLElement | null)?.tagName ?? '' }, prefs.peek().singleKey);
      if (!a) return;
      if ('close' in a) { closeWindow(); return; }
      if (state && (state.tabs.includes(TAB_UNLOCK[a.open]) || a.open === 'settings')) toggleWindow(a.open);
    };
    const unlock = () => sfx?.unlock();
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', unlock);
    return () => { removeEventListener('keydown', onKey); removeEventListener('pointerdown', unlock); };
  }, [state?.tabs.join()]);

  if (!state) return <div class="splash"><p>{t('loading')}</p></div>;
  // O aviso do save que não abriu vale também na criação: é onde o jogador cai quando nenhuma cópia abre.
  if (!state.char) return <CreateScreen state={state} />;
  return <GameScreen state={state} />;
}

function CreateScreen({ state }: { state: StateSnapshot }) {
  return (
    <main class="create-screen">
      <h1 class="title">{t('game.title')}</h1>
      <p class="subtitle">{t('game.subtitle')}</p>
      <Panel title={t('char.create.title')}>
        <p class="muted">{t('char.create.hint')}</p>
        <p class="small">{t(`char.class.warrior`)} — {t('char.classDesc.warrior')}</p>
      </Panel>
      <Heroes state={state} />
      <ConfirmHost />
      <SaveNoticeCard />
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
    void Arena.create(el, { reduceFx: () => prefs.value.reduceFx, damageNumbers: () => prefs.value.damageNumbers, testMode: client.testMode }).then((a) => {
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
      const portrait = isPortrait(innerWidth, innerHeight);
      document.documentElement.classList.toggle('retrato', portrait);
      const b = portrait ? { width: innerWidth, height: innerHeight } : hudBox(innerWidth, innerHeight);
      const st = document.documentElement.style;
      st.setProperty('--box-w', `${b.width}px`);
      st.setProperty('--box-h', `${b.height}px`);
      st.setProperty('--k', String(portrait ? portraitScale(innerWidth) : hudScale(innerWidth, innerHeight)));
    };
    apply();
    addEventListener('resize', apply);
    return () => removeEventListener('resize', apply);
  }, []);
}

function GameScreen({ state }: { state: StateSnapshot }) {
  useHudBox();
  // O que já está na bolsa ao abrir o jogo não é "novo". Num efeito (gravar sinal durante a renderização pode
  // renderizar em ciclo); só a primeira foto conta, então roda uma vez.
  useEffect(() => { primeSeen(state.inventory.map((i) => i.id)); }, []);
  const visibleTabs = TAB_ORDER.filter((id) => state.tabs.includes(TAB_UNLOCK[id]) || id === 'settings');
  const dots: Partial<Record<TabId, 'dot' | 'good' | 'warn'>> = state.attention;
  const menuOpen = openWindow.value !== null;
  return (
    <main class={`jogo ${state.guide ? `guia-${state.guide.id}` : ''}`}>
      <h1 class="so-leitor">{t('game.title')}</h1>
      {/* Com a Tela do Herói aberta, o jogo segue rodando atrás, escurecido e inerte (fora do Tab e do leitor). */}
      <section class="mundo" aria-label={t('hud.arena')} inert={menuOpen}>
        <ArenaView />
      </section>
      <div class="hud-raiz" inert={menuOpen}>
        {/* o Mercador abre pelo trilho da Tela do Herói e pela tecla V: a barra do HUD em pé só cabe 8 botões de 44 px */}
        <MenuDock state={state} tabs={visibleTabs.filter((id) => id !== 'merchant')} dots={dots} />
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
      <HeroScreen tabs={visibleTabs} dots={dots} subtitle={(id) => subtitleOf(id, state)}>{(id) => <TabContent tab={visibleTabs.includes(id) ? id : 'inventory'} state={state} />}</HeroScreen>
      <Toasts />
      <ConfirmHost />
    </main>
  );
}

/** O que vai ao lado do nome da tela, no alto (o nível nas telas da heroína; cada tela acrescenta o seu caso). */
function subtitleOf(id: TabId, state: StateSnapshot): ComponentChildren {
  switch (id) {
    case 'character': case 'skills': case 'talents': return state.char ? t('char.level', { n: state.char.level }) : null;
    case 'bench': return <BenchPocket state={state} />;
    case 'merchant': return <MerchantPocket state={state} />;
    default: return null;
  }
}

function TabContent({ tab, state }: { tab: TabId; state: StateSnapshot }) {
  switch (tab) {
    case 'inventory': return <EquipmentPanel state={state} />;
    case 'character': return <AttributesPanel state={state} />;
    case 'skills': return <SkillsScreen state={state} />;
    case 'talents': return <SkillsPanel state={state} />;
    case 'filter': return <FilterPanel state={state} />;
    case 'bench': return <BenchPanel state={state} />;
    case 'merchant': return <MerchantPanel state={state} />;
    case 'maps': return <MapsPanel state={state} />;
    case 'league': return <LeaguePanel state={state} />;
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
