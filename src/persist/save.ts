import { openDB, type IDBPDatabase } from 'idb';
import { makeSaveFile, migrateSave, type SaveFile } from './migrations';
import type { GameStateData } from '../sim/state';

const DB_NAME = 'oathbrand';
const STORE = 'saves';

let dbPromise: Promise<IDBPDatabase> | null = null;
function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(d) {
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      },
    });
  }
  return dbPromise;
}

export interface LoadResult { file: SaveFile | null; source: 'current' | 'backup' | 'none'; error: string | null }

/** Carrega `current`; se estiver corrompido ou inválido, cai para `backup` (última cópia boa). */
export async function loadGame(): Promise<LoadResult> {
  const d = await db();
  let error: string | null = null;
  for (const key of ['current', 'backup'] as const) {
    const raw: unknown = await d.get(STORE, key);
    if (raw === undefined) continue;
    try {
      return { file: migrateSave(raw), source: key, error };
    } catch (e) {
      error = `${key}: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return { file: null, source: 'none', error };
}

/** Salva: o `current` válido vira `backup`, o novo vira `current` (numa transação). */
/**
 * O que vira backup: o `current` anterior se ele for válido (um inválido nunca sobrescreve o backup bom).
 * `trustCurrent`: o `current` foi escrito ou carregado nesta sessão, então já se sabe que é válido; pula a validação
 * (zod no save inteiro), que atrasava a gravação e fazia a recarga da página perder os últimos segundos.
 */
export function backupToKeep(prev: unknown, trustCurrent: boolean): unknown {
  if (prev === undefined) return null;
  if (trustCurrent) return prev;
  try {
    migrateSave(prev);
    return prev;
  } catch {
    return null;
  }
}

export async function saveGame(state: GameStateData, now = Date.now(), trustCurrent = false): Promise<void> {
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  const prev: unknown = await tx.store.get('current');
  // Grava o atual primeiro (o que importa se a aba fechar agora) e depois o backup.
  const keep = backupToKeep(prev, trustCurrent);
  await tx.store.put(makeSaveFile(state, now), 'current');
  if (keep !== null) await tx.store.put(keep, 'backup');
  await tx.done;
}

export async function wipeSaves(): Promise<void> {
  const d = await db();
  await d.clear(STORE);
}
