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
export async function saveGame(state: GameStateData, now = Date.now()): Promise<void> {
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  const prev: unknown = await tx.store.get('current');
  if (prev !== undefined) {
    try {
      migrateSave(prev);
      await tx.store.put(prev, 'backup');
    } catch {
      // `current` inválido nunca sobrescreve o backup bom.
    }
  }
  await tx.store.put(makeSaveFile(state, now), 'current');
  await tx.done;
}

export async function wipeSaves(): Promise<void> {
  const d = await db();
  await d.clear(STORE);
}
