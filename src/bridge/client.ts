import { signal } from '@preact/signals';

/** Aviso de save com problema: `unreadable` (começou do zero) ou `backupUsed` (abriu a cópia anterior). */
export interface SaveNotice { kind: 'unreadable' | 'backupUsed' | 'restorable'; detail: string; text: string; copies?: { key: string; savedAt: number; name: string; level: number }[] }
import type { Command, CommandResult } from './protocol';
import type { FrameSnapshot, RoomView, StateSnapshot, UiMessage, WorkerMessage } from './snapshots';

/** Lado da UI da ponte: manda comandos, recebe snapshots. A UI nunca muda estado de jogo diretamente. */
export class SimClient {
  readonly state = signal<StateSnapshot | null>(null);
  readonly hud = signal<FrameSnapshot | null>(null);
  readonly ready = signal(false);
  readonly errors = signal<string[]>([]);
  readonly lastSaved = signal<number | null>(null);
  /** Aviso de save com problema ao abrir (cópia ilegível guardada na quarentena). */
  readonly saveNotice = signal<SaveNotice | null>(null);
  /** Última falha de gravação (null depois de um save bem-sucedido): a UI mostra aviso enquanto houver. */
  readonly saveError = signal<string | null>(null);
  /** Última sala recebida: a arena pode abrir no meio de uma sala (a sala só vem no 1º frame dela). */
  lastRoom: { key: string; view: RoomView } | null = null;
  private nextId = 1;
  private reportWaiters: ((text: string) => void)[] = [];
  private pending = new Map<number, (r: CommandResult) => void>();
  private advancing = new Map<number, () => void>();
  private frameListeners = new Set<(f: FrameSnapshot) => void>();
  private readonly worker: Worker;

  /** `lab`: laboratório de teste (níveis, materiais) liberado no npm run dev e no modo de teste. */
  constructor(readonly testMode: boolean, seed: number, readonly lab = false) {
    this.worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
    this.worker.addEventListener('message', (e: MessageEvent<WorkerMessage>) => this.onMessage(e.data));
    this.worker.addEventListener('error', (e) => this.pushError(`worker: ${e.message}`));
    this.post({ type: 'init', testMode, seed, lab });
  }

  /** Restaura a cópia da quarentena (o jogo atual fica guardado no arquivo). */
  restoreSave(key: string): void {
    this.post({ type: 'restoreSave', key });
  }

  /** Para de oferecer essas cópias (continuam guardadas). */
  archiveSaves(keys: string[]): void {
    this.post({ type: 'archiveSaves', keys });
  }

  private post(m: UiMessage): void {
    this.worker.postMessage(m);
  }

  private pushError(msg: string): void {
    this.errors.value = [...this.errors.value.slice(-19), `${new Date().toISOString()} ${msg}`];
    console.warn('[oathbrand]', msg);
  }

  private onMessage(m: WorkerMessage): void {
    switch (m.type) {
      case 'ready': this.ready.value = true; break;
      case 'frame':
        if (m.frame.room) this.lastRoom = { key: m.frame.roomKey, view: m.frame.room };
        this.hud.value = m.frame;
        for (const l of this.frameListeners) l(m.frame);
        break;
      case 'state': this.state.value = m.state; break;
      case 'advanced': {
        const done = this.advancing.get(m.id);
        this.advancing.delete(m.id);
        done?.();
        break;
      }
      case 'cmdResult': {
        const cb = this.pending.get(m.id);
        this.pending.delete(m.id);
        cb?.(m.result);
        break;
      }
      case 'saved':
        this.lastSaved.value = m.at;
        this.saveError.value = null;
        break;
      case 'saveFailed':
        this.saveError.value = m.message;
        this.pushError(`save: ${m.message}`);
        break;
      case 'saveNotice':
        this.saveNotice.value = { kind: m.kind, detail: m.detail, text: m.text, ...(m.copies ? { copies: m.copies } : {}) };
        this.pushError(`save: ${m.kind} (${m.detail})`);
        break;
      case 'report': {
        const waiters = this.reportWaiters;
        this.reportWaiters = [];
        for (const w of waiters) w(m.text);
        break;
      }
      case 'error': this.pushError(m.message); break;
    }
  }

  send(cmd: Command): Promise<CommandResult> {
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.post({ type: 'cmd', id, cmd });
    });
  }

  onFrame(fn: (f: FrameSnapshot) => void): () => void {
    this.frameListeners.add(fn);
    return () => this.frameListeners.delete(fn);
  }

  setHidden(hidden: boolean): void { this.post({ type: 'visibility', hidden }); }
  save(): void { this.post({ type: 'save' }); }
  wipe(): void { this.post({ type: 'wipe' }); }
  /**
   * Avanço manual do modo de teste: resolve quando o worker já andou e mandou o quadro e o estado. Antes só postava e
   * voltava, e um laço de avanços deixava o worker andando depois da "pausa" (tests/browser/avanco-teste).
   */
  advance(ticks: number): Promise<void> {
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.advancing.set(id, resolve);
      this.post({ type: 'advance', id, ticks });
    });
  }

  /** Relatório de bug local (seed, tick, últimos comandos e erros) para o jogador copiar. */
  report(): Promise<string> {
    return new Promise((resolve) => {
      this.reportWaiters.push((text) => resolve(`${text}\n\n--- erros da interface ---\n${this.errors.value.join('\n')}`));
      this.post({ type: 'report' });
    });
  }
}
