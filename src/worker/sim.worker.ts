/// <reference lib="webworker" />
import { commandSchema } from '../bridge/protocol';
import type { UiMessage, WorkerMessage } from '../bridge/snapshots';
import { DATA } from '../sim/data';
import { Game, newGameState } from '../sim/game';
import { buildFrame, buildState, roomView } from '../sim/snapshot';
import { RoomSender } from './roomSender';
import { archiveQuarantine, loadGame, quarantineSaves, readQuarantine, restorable, restoreFromQuarantine, saveGame, wipeSaves } from '../persist/save';
import { buildReport } from './report';

/**
 * Driver da simulação: delta de tempo real (relógio monotônico) → N ticks de passo fixo.
 * Catch-up limitado; saltos para trás são ignorados. A simulação em si só conhece ticks.
 */
const ctx = self as unknown as {
  postMessage(m: WorkerMessage): void;
  addEventListener(type: 'message', fn: (e: MessageEvent<UiMessage>) => void): void;
};
const TICK_MS = 1000 / DATA.config.tickRate;

let game: Game | null = null;
let testMode = false;
let lab = false;
let hidden = false;
let lastReal = 0;
let acc = 0;
const rooms = new RoomSender();
let lastStateRev = -1;
let lastStateAt = 0;
let lastSaveAt = 0;
let ticksSinceFrame = 0;
let saving = false;
let loop: ReturnType<typeof setInterval> | null = null;
/** Save agrupado depois de eventos importantes (equipar, craft, avanço de mapa...). */
const SAVE_DEBOUNCE_MS = 2000;
let pendingSaveAt = 0;
const errors: string[] = [];

function post(m: WorkerMessage): void {
  ctx.postMessage(m);
}

function reportError(message: string): void {
  errors.push(`${new Date().toISOString()} ${message}`);
  if (errors.length > 20) errors.shift();
  post({ type: 'error', message });
}

/** Agenda o save se a simulação pediu; o primeiro pedido fixa o prazo (agrupa rajadas de comandos). */
function scheduleSaveIfHinted(now: number): void {
  if (game?.takeSaveHint() && pendingSaveAt === 0) pendingSaveAt = now + SAVE_DEBOUNCE_MS;
}

function sendFrame(force = false): void {
  if (!game) return;
  if (!force && hidden && ticksSinceFrame < DATA.config.hiddenFrameEvery) return;
  const frame = buildFrame(game);
  ticksSinceFrame = 0;
  if (!frame) return;
  const g = game;
  rooms.attach(frame, () => roomView(g));
  post({ type: 'frame', frame });
}

function sendState(force = false): void {
  if (!game) return;
  const now = performance.now();
  const minGap = hidden ? 2000 : 250;
  if (!force && (game.rev === lastStateRev || now - lastStateAt < minGap)) return;
  const toasts = game.toasts;
  game.toasts = [];
  post({ type: 'state', state: buildState(game, toasts) });
  lastStateRev = game.rev;
  lastStateAt = now;
}

/** O `current` do banco já é válido (carregado ou escrito nesta sessão): o save pode pular a revalidação. */
let trustCurrent = false;
/** Pedido de salvar que chegou no meio de outro salvamento: roda de novo ao terminar (antes era ignorado). */
let saveAgain = false;

async function persist(): Promise<void> {
  if (!game || testMode) return;
  if (saving) { saveAgain = true; return; }
  saving = true;
  try {
    await saveGame(game.s, Date.now(), trustCurrent);
    trustCurrent = true;
    post({ type: 'saved', at: Date.now() });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    errors.push(`${new Date().toISOString()} save: ${message}`);
    post({ type: 'saveFailed', message });
  } finally {
    saving = false;
    if (saveAgain) { saveAgain = false; void persist(); }
  }
}

function step(n: number): void {
  if (!game) return;
  for (let i = 0; i < n; i++) {
    game.tick();
    ticksSinceFrame++;
  }
}

function frameLoop(): void {
  if (!game) return;
  try {
    const now = performance.now();
    const delta = now - lastReal;
    lastReal = now;
    if (delta > 0) acc += delta;
    let n = Math.floor(acc / TICK_MS);
    acc -= n * TICK_MS;
    if (n > DATA.config.maxCatchUpTicks) n = DATA.config.maxCatchUpTicks;
    if (n > 0) {
      step(n);
      sendFrame();
    }
    sendState();
    scheduleSaveIfHinted(now);
    const autosaveDue = now - lastSaveAt > DATA.config.autosaveSeconds * 1000;
    const eventSaveDue = pendingSaveAt > 0 && now >= pendingSaveAt;
    if (autosaveDue || eventSaveDue) {
      lastSaveAt = now;
      pendingSaveAt = 0;
      void persist();
    }
  } catch (e) {
    reportError(e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e));
  }
}

async function init(seed: number): Promise<void> {
  let state = newGameState(seed);
  if (!testMode) {
    const r = await loadGame();
    if (r.file) state = r.file.state;
    // Cópia que não abre vai para a quarentena antes de qualquer gravação, e o jogador fica sabendo (auditoria P8.1/P8.2).
    if (r.unreadable.length) {
      await quarantineSaves(r.unreadable);
      const lost = r.unreadable.some((u) => u.key === 'current');
      if (lost) post({ type: 'saveNotice', kind: r.file ? 'backupUsed' : 'unreadable', detail: r.error ?? '', text: JSON.stringify(r.unreadable.map((u) => u.raw)) });
    } else {
      // Cópia guardada antes (por uma aba antiga do jogo) que esta versão consegue abrir: oferece restaurar.
      const copies = restorable(await readQuarantine());
      if (copies.length) post({ type: 'saveNotice', kind: 'restorable', detail: '', text: '', copies });
    }
    trustCurrent = r.source === 'current';
    if (r.error) reportError(`Save: ${r.error} (carregado: ${r.source})`);
  }
  game = new Game(state);
  game.lab = lab;
  game.startSession();
  lastReal = performance.now();
  lastSaveAt = lastReal;
  post({ type: 'ready', testMode });
  sendFrame(true);
  sendState(true);
  if (!testMode) loop = setInterval(frameLoop, 50);
}

ctx.addEventListener('message', (e: MessageEvent<UiMessage>) => {
  const msg = e.data;
  switch (msg.type) {
    case 'init':
      testMode = msg.testMode;
      lab = msg.lab;
      void init(msg.seed);
      return;
    case 'restoreSave':
      void restoreFromQuarantine(msg.key).then((file) => {
        if (!file) { reportError(`Save: a cópia ${msg.key} não abre mais`); return; }
        game = new Game(file.state);
        game.lab = lab;
        trustCurrent = true;
        rooms.reset();
        sendFrame(true);
        sendState(true);
      });
      return;
    case 'archiveSaves':
      void archiveQuarantine(msg.keys);
      return;
    case 'cmd': {
      if (!game) return;
      const parsed = commandSchema.safeParse(msg.cmd);
      if (!parsed.success) {
        post({ type: 'cmdResult', id: msg.id, result: { ok: false, err: 'err.badCommand' } });
        return;
      }
      let result;
      try {
        result = game.apply(parsed.data);
      } catch (err) {
        reportError(err instanceof Error ? err.message : String(err));
        result = { ok: false, err: 'err.unknown' };
      }
      post({ type: 'cmdResult', id: msg.id, result });
      scheduleSaveIfHinted(performance.now());
      sendState(true);
      sendFrame(true);
      return;
    }
    case 'visibility':
      hidden = msg.hidden;
      if (hidden) void persist();
      return;
    case 'save':
      void persist();
      return;
    case 'wipe':
      if (loop) clearInterval(loop);
      void wipeSaves().then(() => {
        game = new Game(newGameState(crypto.getRandomValues(new Uint32Array(1))[0] ?? 1));
        game.lab = lab;
        rooms.reset();
        lastReal = performance.now();
        sendState(true);
        if (!testMode) loop = setInterval(frameLoop, 50);
      });
      return;
    case 'report':
      if (game) post({ type: 'report', text: buildReport(game, errors, { testMode, userAgent: navigator.userAgent }) });
      return;
    case 'advance':
      if (!game) { post({ type: 'advanced', id: msg.id }); return; } // sem jogo não anda, mas quem espera não fica preso
      step(Math.max(0, Math.min(100000, msg.ticks)));
      sendFrame(true);
      sendState(true);
      post({ type: 'advanced', id: msg.id }); // por último: quem espera o avanço já recebeu o quadro e o estado
      return;
  }
});
