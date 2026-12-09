import { gameStateSchema, type GameStateData } from '../sim/state';

/** Versão atual do save. Ao mudar o formato: incremente e adicione a migração `versão anterior → nova`. */
export const SAVE_VERSION = 1;

export interface SaveFile {
  version: number;
  savedAt: number;
  lastSeen: number;
  state: GameStateData;
}

type Json = Record<string, unknown>;
export type Migration = (state: Json) => Json;

/** migrations[n] leva um save da versão n para n+1. */
export const MIGRATIONS: Record<number, Migration> = {};

export class SaveError extends Error {}

/** Aplica migrações em sequência e valida com zod. Lança SaveError se o save for inválido. */
export function migrateSave(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS, target = SAVE_VERSION): SaveFile {
  if (!raw || typeof raw !== 'object') throw new SaveError('save vazio');
  const file = raw as { version?: unknown; savedAt?: unknown; lastSeen?: unknown; state?: unknown };
  let version = typeof file.version === 'number' ? file.version : 0;
  if (version > target) throw new SaveError(`save de versão futura (${version})`);
  let state = (file.state ?? {}) as Json;
  while (version < target) {
    const m = migrations[version];
    if (!m) throw new SaveError(`sem migração da versão ${version}`);
    state = m(structuredClone(state));
    version++;
  }
  const parsed = gameStateSchema.safeParse(state);
  if (!parsed.success) throw new SaveError(`save inválido: ${parsed.error.message.slice(0, 300)}`);
  return {
    version,
    savedAt: typeof file.savedAt === 'number' ? file.savedAt : 0,
    lastSeen: typeof file.lastSeen === 'number' ? file.lastSeen : 0,
    state: parsed.data,
  };
}

export function makeSaveFile(state: GameStateData, now: number): SaveFile {
  return { version: SAVE_VERSION, savedAt: now, lastSeen: now, state };
}
