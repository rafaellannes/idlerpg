import { useEffect, useRef, useState } from 'preact/hooks';
import type { StateSnapshot } from '../bridge/snapshots';
import { t } from '../i18n';
import { Arena } from '../render/arena';
import { Button, Modal, Panel } from './kit';
import { DeathCard, Hud, MapBar, MapReportCard, SaveWarning, StatLine, Toasts, pushToasts } from './hud';
import { SHORTCUTS, TAB_ORDER, activeTab, selectTab, type TabId } from './nav';
import { prefs } from './prefs';
import { confirmRequest, useRuntime } from './runtime';
import { BenchPanel } from './panels/bench';
import { CharacterPanel, Heroes } from './panels/character';
import { FilterPanel } from './panels/filter';
import { InventoryPanel } from './panels/inventory';
import { LeaguePanel } from './panels/league';
import { MapsPanel } from './panels/maps';
import { SettingsPanel } from './panels/settings';
import { SkillsPanel } from './panels/skills';

/** Abas que existem desde o início; as outras aparecem com o progresso da campanha. */
const TAB_UNLOCK: Record<TabId, string> = {
  inventory: 'inventory', character: 'character', skills: 'skills', filter: 'filter', bench: 'bench', maps: 'maps',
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
    pushToasts(state.toasts);
    for (const x of state.toasts) if (x.key === 'toast.unlock' || x.key === 'toast.renown') sfx?.play('unlock');
  }, [state?.rev]);

  // Sons vindos dos eventos de combate de cada frame.
  useEffect(() => {
    let wasDead = false;
    return client.onFrame((f) => {
      for (const e of f.fx) {
        switch (e.t) {
          case 'hit': if (e.who === 'm') sfx?.play(e.crit ? 'crit' : 'hit'); break;
          case 'die': if (e.tier >= 0) sfx?.play(e.tier === 3 ? 'boss' : 'kill'); break;
          case 'drop': sfx?.play(e.r === 2 ? 'drop2' : e.r === 1 ? 'drop1' : e.r < 0 ? 'material' : 'click'); break;
          case 'level': sfx?.play('level'); break;
          case 'heal': sfx?.play('heal'); break;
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
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tab = SHORTCUTS[e.key.toLowerCase()];
      if (tab && state && (state.tabs.includes(TAB_UNLOCK[tab]) || tab === 'settings')) selectTab(tab);
    };
    const unlock = () => sfx?.unlock();
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', unlock);
    return () => { removeEventListener('keydown', onKey); removeEventListener('pointerdown', unlock); };
  }, [state?.tabs.join()]);

  if (!state) return <div class="splash"><p>{t('loading')}</p></div>;
  if (!state.char) return <CreateScreen state={state} />;
  return <GameScreen state={state} />;
}

function CreateScreen({ state }: { state: StateSnapshot }) {
  return (
    <div class="create-screen">
      <h1 class="title">{t('game.title')}</h1>
      <p class="subtitle">{t('game.subtitle')}</p>
      <Panel title={t('char.create.title')}>
        <p class="muted">{t('char.create.hint')}</p>
        <p class="small">{t(`char.class.warrior`)} — {t('char.classDesc.warrior')}</p>
      </Panel>
      <Heroes state={state} />
      <ConfirmHost />
    </div>
  );
}

function ArenaView() {
  const { client } = useRuntime();
  const host = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let arena: Arena | null = null;
    let off: (() => void) | null = null;
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    void Arena.create(el, { reduceFx: () => prefs.value.reduceFx, testMode: client.testMode }).then((a) => {
      if (cancelled) { a.destroy(); return; }
      arena = a;
      const last = client.hud.value;
      const room = client.lastRoom;
      if (last) a.onFrame(!last.room && room && room.key === last.roomKey ? { ...last, room: room.view } : last);
      off = client.onFrame((f) => a.onFrame(f));
    });
    return () => { cancelled = true; off?.(); arena?.destroy(); };
  }, []);
  return <div class="arena-host" ref={host} />;
}

function GameScreen({ state }: { state: StateSnapshot }) {
  const tab = activeTab.value;
  const visibleTabs = TAB_ORDER.filter((id) => state.tabs.includes(TAB_UNLOCK[id]) || id === 'settings');
  const current = visibleTabs.includes(tab) ? tab : 'inventory';
  return (
    <div class="game">
      <header class="topbar">
        <h1 class="title">{t('game.title')}</h1>
        <StatLine state={state} />
      </header>
      <main class="stage">
        <section class="arena-wrap" aria-label="Arena">
          <ArenaView />
          <MapBar />
          <DeathCard state={state} />
          <MapReportCard state={state} />
        </section>
        <Hud state={state} />
        <SaveWarning />
      </main>
      <aside class="side">
        <nav class="tabs" role="tablist">
          {visibleTabs.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={id === current} class={`tab ${id === current ? 'tab-on' : ''}`} onClick={() => selectTab(id)}>
              {t(`tab.${id}`)}
              {id === 'character' && (state.tree?.attrPoints ?? 0) > 0 ? <span class="dot" /> : null}
              {id === 'skills' && (state.tree?.points ?? 0) > 0 ? <span class="dot" /> : null}
              {id === 'inventory' && state.upgrades > 0 ? <span class="dot dot-good" /> : null}
            </button>
          ))}
        </nav>
        <div class="tab-body" role="tabpanel">
          <TabContent tab={current} state={state} />
        </div>
      </aside>
      <Toasts />
      <ConfirmHost />
    </div>
  );
}

function TabContent({ tab, state }: { tab: TabId; state: StateSnapshot }) {
  switch (tab) {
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
