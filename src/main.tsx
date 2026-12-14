import { render } from 'preact';
import './ui/styles.css';
import { SimClient } from './bridge/client';
import type { Command, CommandResult } from './bridge/protocol';
import type { FrameSnapshot, StateSnapshot } from './bridge/snapshots';
import { Sfx } from './audio/sfx';
import { t } from './i18n';
import { acquireTabLock } from './persist/lock';
import { App } from './ui/App';
import { prefs } from './ui/prefs';
import { RuntimeProvider } from './ui/runtime';
import { openTitleOnFirstState } from './ui/title';

/** Ganchos do modo de teste (`?test=1`): seed fixa, tempo congelado, avanço manual de ticks. */
interface TestHooks {
  ready: () => boolean;
  /** Resolve quando o worker já andou e mandou o quadro e o estado. */
  advance: (ticks: number) => Promise<void>;
  state: () => StateSnapshot | null;
  frame: () => FrameSnapshot | null;
  send: (cmd: Command) => Promise<CommandResult>;
  /** Retrato do estado da arena (preenchido quando a arena sobe), para depurar capturas. */
  arena?: () => Record<string, number>;
}
declare global {
  interface Window { __TEST__?: TestHooks }
}

async function boot(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) throw new Error('#app ausente');
  const params = new URLSearchParams(location.search);
  const testMode = params.get('test') === '1';

  if (!testMode) {
    const lock = await acquireTabLock();
    if (lock === 'busy') {
      render(
        <div class="splash lock-screen" role="alert">
          <h1 class="title">{t('lock.title')}</h1>
          <p>{t('lock.body')}</p>
        </div>,
        root,
      );
      return;
    }
    // Pede ao navegador para não apagar o save sob pressão de espaço (PWA não garante persistência).
    void navigator.storage?.persist?.();
  }

  const seed = testMode ? Number(params.get('seed') ?? 12345) : (crypto.getRandomValues(new Uint32Array(1))[0] ?? 1);
  // Laboratório (níveis e materiais na hora) é só para testar builds: no servidor de desenvolvimento e no modo de teste,
  // nunca no build publicado (decisão do usuário em 2026-12-10; auditoria P8.5).
  const lab = testMode || import.meta.env.DEV;
  const client = new SimClient(testMode, seed, lab);
  const sfx = new Sfx(() => prefs.value.volumes);
  // Sons em camada de cada frame (elite, raro, melhor que o equipado, Estouro, gatilhos, cadeia) e "sala limpa": o som base de cada evento sai da interface.
  client.onFrame((f) => sfx.playFrame(f));

  document.addEventListener('visibilitychange', () => client.setHidden(document.hidden));
  addEventListener('pagehide', () => client.save());

  // "Entrar direto": com um herói só, abrir o jogo leva à arena; com dois ou mais, à abertura para escolher (sem herói ela
  // já é a tela). Decide no primeiro estado do worker, com o save carregado. No modo de teste vai sempre direto ao jogo.
  openTitleOnFirstState(client.state, testMode);
  if (testMode) {
    window.__TEST__ = {
      ready: () => client.ready.value && client.state.value !== null,
      advance: (ticks) => client.advance(ticks),
      state: () => client.state.value,
      frame: () => client.hud.value,
      send: (cmd) => client.send(cmd),
    };
    document.documentElement.classList.add('test-mode');
  }

  render(
    <RuntimeProvider value={{ client, sfx }}>
      <App />
    </RuntimeProvider>,
    root,
  );
}

void boot();
