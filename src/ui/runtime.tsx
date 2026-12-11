import { createContext, type ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';
import { signal, type Signal } from '@preact/signals';
import type { Command, CommandResult } from '../bridge/protocol';
import type { FrameSnapshot, RoomView, StateSnapshot } from '../bridge/snapshots';
import type { SaveNotice } from '../bridge/client';
import type { Sfx, SfxName } from '../audio/sfx';
import { t } from '../i18n';
import { pushLocalToast } from './toasts';

/** O que a UI usa do cliente da simulação (o SimClient real ou um falso nos testes). */
export interface GameClient {
  readonly testMode: boolean;
  /** Laboratório de teste liberado (Opções mostra os botões de níveis e materiais). */
  readonly lab?: boolean;
  readonly state: Signal<StateSnapshot | null>;
  readonly hud: Signal<FrameSnapshot | null>;
  readonly errors: Signal<string[]>;
  readonly lastSaved: Signal<number | null>;
  readonly saveError: Signal<string | null>;
  /** Aviso de save com problema ao abrir (opcional nos clientes falsos dos testes). */
  readonly saveNotice?: Signal<SaveNotice | null>;
  restoreSave?(key: string): void;
  archiveSaves?(keys: string[]): void;
  readonly lastRoom: { key: string; view: RoomView } | null;
  send(cmd: Command): Promise<CommandResult>;
  onFrame(fn: (f: FrameSnapshot) => void): () => void;
  save(): void;
  wipe(): void;
  report(): Promise<string>;
}

export interface Runtime {
  client: GameClient;
  sfx: Pick<Sfx, 'play' | 'unlock'> | null;
}

const Ctx = createContext<Runtime | null>(null);

export function RuntimeProvider({ value, children }: { value: Runtime; children: ComponentChildren }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRuntime(): Runtime {
  const r = useContext(Ctx);
  if (!r) throw new Error('RuntimeProvider ausente');
  return r;
}

/** Toca um som pelo nome; `semis` sobe o tom (sequências, como os afixos revelados um a um). */
export function useSfx(): (name: SfxName, semis?: number) => void {
  const { sfx } = useRuntime();
  return (name, semis = 0) => sfx?.play(name, 0, semis);
}

// ─────────────── confirmação (só para ações difíceis de desfazer) ───────────────

export interface ConfirmRequest { message: string; onYes: () => void }
export const confirmRequest = signal<ConfirmRequest | null>(null);

export function askConfirm(message: string, onYes: () => void): void {
  confirmRequest.value = { message, onYes };
}

/**
 * Envia um comando; se o worker pedir confirmação, pergunta e reenvia com `confirm: true`. Se o worker recusar
 * (bolsa cheia, ouro insuficiente...), avisa no canto: comando recusado em silêncio parece botão quebrado.
 */
export function useAct(): (cmd: Command) => Promise<CommandResult> {
  const { client } = useRuntime();
  return async (cmd) => {
    const r = await client.send(cmd);
    if (!r.ok && r.needsConfirm && r.err) {
      const again = withConfirm(cmd);
      const params = Object.fromEntries(Object.entries(r.errParams ?? {}).map(([k, key]) => [k, t(key)]));
      if (again) askConfirm(t(r.err, params), () => void client.send(again));
    } else if (!r.ok && r.err) {
      pushLocalToast(r.err, 'warn');
    }
    return r;
  };
}

function withConfirm(cmd: Command): Command | null {
  switch (cmd.type) {
    case 'disenchant': return { ...cmd, confirm: true };
    case 'craft': return { ...cmd, confirm: true };
    case 'setInsignia': return { ...cmd, confirm: true };
    case 'recombine': return { ...cmd, confirm: true };
    default: return null;
  }
}
