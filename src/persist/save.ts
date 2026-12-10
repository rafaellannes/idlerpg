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

export interface UnreadableCopy { key: 'current' | 'backup'; raw: unknown; error: string }
export interface LoadResult {
  file: SaveFile | null;
  source: 'current' | 'backup' | 'none';
  error: string | null;
  /** Cópias que existem mas não abrem (versão futura, corrompidas): vão para a quarentena antes de qualquer gravação. */
  unreadable: UnreadableCopy[];
}

/**
 * Qual cópia abrir: o `current` se for legível, senão o `backup`. Toda cópia ilegível entra em `unreadable` (antes o
 * jogo abria a criação sem avisar e, dois saves depois, as cópias antigas sumiam: auditoria P8.1).
 */
export function pickLoad(current: unknown, backup: unknown): LoadResult {
  let error: string | null = null;
  let chosen: { file: SaveFile; source: 'current' | 'backup' } | null = null;
  const unreadable: UnreadableCopy[] = [];
  for (const [key, raw] of [['current', current], ['backup', backup]] as const) {
    if (raw === undefined) continue;
    try {
      const file = migrateSave(raw);
      chosen ??= { file, source: key };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      error = `${key}: ${msg}`;
      unreadable.push({ key, raw, error: msg });
    }
  }
  return { file: chosen?.file ?? null, source: chosen?.source ?? 'none', error, unreadable };
}

/** Carrega as duas cópias e escolhe (ver `pickLoad`). */
export async function loadGame(): Promise<LoadResult> {
  const d = await db();
  return pickLoad(await d.get(STORE, 'current'), await d.get(STORE, 'backup'));
}

/** A cópia existe e não abre neste jogo: não pode ser sobrescrita sem antes ir para a quarentena. */
export function unsafeToOverwrite(raw: unknown): boolean {
  if (raw === undefined) return false;
  try {
    migrateSave(raw);
    return false;
  } catch {
    return true;
  }
}

/**
 * Move cópias ilegíveis para `quarentena-<data>-<cópia>` (sai de `current`/`backup`, então o save seguinte não guarda
 * de novo). A quarentena nunca é apagada pelo jogo, nem por "Apagar save".
 */
export async function quarantineSaves(copies: readonly UnreadableCopy[], now = Date.now()): Promise<void> {
  if (copies.length === 0) return;
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  for (const c of copies) {
    await tx.store.put(c.raw, `quarentena-${now}-${c.key}`);
    await tx.store.delete(c.key);
  }
  await tx.done;
}

/** Cópia da quarentena que este jogo consegue abrir (ex.: save novo que uma aba antiga tinha guardado). */
export interface RestorableCopy { key: string; savedAt: number; name: string; level: number }

/** Das cópias da quarentena, as que abrem neste jogo, da mais nova para a mais velha, com o herói ativo de cada uma. */
export function restorable(entries: readonly { key: string; raw: unknown }[]): RestorableCopy[] {
  const stamp = (key: string) => Number(key.split('-')[1] ?? 0);
  return entries.flatMap((e) => {
    try {
      const f = migrateSave(e.raw);
      const c = f.state.characters.find((x) => x.id === f.state.active) ?? f.state.characters[0];
      return [{ key: e.key, savedAt: f.savedAt, name: c?.name ?? '', level: c?.level ?? 0 }];
    } catch {
      return [];
    }
  }).toSorted((a, b) => stamp(b.key) - stamp(a.key));
}

/** Todas as cópias na quarentena. */
export async function readQuarantine(): Promise<{ key: string; raw: unknown }[]> {
  const d = await db();
  const keys = (await d.getAllKeys(STORE)).map(String).filter((k) => k.startsWith('quarentena-'));
  return Promise.all(keys.map(async (key) => ({ key, raw: await d.get(STORE, key) as unknown })));
}

/** Tira cópias da lista de oferta (vão para `arquivo-...`): continuam guardadas, mas o jogo não pergunta de novo. */
export async function archiveQuarantine(keys: readonly string[]): Promise<void> {
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  for (const key of keys) {
    const raw: unknown = await tx.store.get(key);
    if (raw === undefined) continue;
    await tx.store.put(raw, key.replace(/^quarentena-/, 'arquivo-'));
    await tx.store.delete(key);
  }
  await tx.done;
}

/**
 * Restaura uma cópia da quarentena: o jogo atual vai antes para a quarentena (nada se perde), a cópia vira o `current` e
 * sai da lista de oferta. Devolve o save aberto, ou null se a cópia não abre mais.
 */
export async function restoreFromQuarantine(key: string, now = Date.now()): Promise<SaveFile | null> {
  const d = await db();
  const raw: unknown = await d.get(STORE, key);
  let file: SaveFile;
  try {
    file = migrateSave(raw);
  } catch {
    return null;
  }
  const tx = d.transaction(STORE, 'readwrite');
  const cur: unknown = await tx.store.get('current');
  if (cur !== undefined) await tx.store.put(cur, `arquivo-${now}-current`); // guardado, sem ser oferecido de volta
  await tx.store.put(makeSaveFile(file.state, now), 'current');
  await tx.done;
  lastWrittenAt = now;
  await archiveQuarantine([key]);
  return file;
}

/** O backup já foi conferido nesta sessão (evita validar o save inteiro a cada gravação). */
let backupChecked = false;
/** `savedAt` da última cópia que este jogo gravou em `current` nesta sessão: a única em que dá para confiar sem validar. */
let lastWrittenAt: number | null = null;

function savedAtOf(raw: unknown): unknown {
  return raw && typeof raw === 'object' ? (raw as { savedAt?: unknown }).savedAt : undefined;
}

/**
 * O que vira backup: o `current` anterior se ele for válido (um inválido nunca sobrescreve o backup bom).
 * `trustCurrent`: o worker acredita que o `current` é dele (gravado ou carregado nesta sessão). A crença só vale se o
 * `current` for mesmo a última cópia que o jogo gravou (`savedAt` igual a `ownSavedAt`): aí pula a validação (zod no save
 * inteiro, ~3 ms num save cheio), que pesa no save do `pagehide`. Qualquer outra cópia é validada, porque outra versão
 * aberta sem a trava, ou o disco, pode ter trocado o `current` com o jogo aberto (reauditoria, R4: a cópia ilegível
 * virava o backup e o backup bom se perdia).
 */
export function backupToKeep(prev: unknown, trustCurrent: boolean, ownSavedAt: number | null = lastWrittenAt): unknown {
  if (prev === undefined) return null;
  if (trustCurrent && ownSavedAt !== null && savedAtOf(prev) === ownSavedAt) return prev;
  return unsafeToOverwrite(prev) ? null : prev;
}

export async function saveGame(state: GameStateData, now = Date.now(), trustCurrent = false): Promise<void> {
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  const prev: unknown = await tx.store.get('current');
  // Uma validação só decide as duas coisas: a cópia que não abre (versão mais nova, corrompida) vai antes para a
  // quarentena e nunca vira backup.
  const keep = backupToKeep(prev, trustCurrent);
  if (prev !== undefined && keep === null) await tx.store.put(prev, `quarentena-${now}-current`);
  // Grava o atual primeiro (o que importa se a aba fechar agora) e depois o backup.
  await tx.store.put(makeSaveFile(state, now), 'current');
  if (keep !== null) {
    if (!backupChecked) {
      const oldBackup: unknown = await tx.store.get('backup');
      if (unsafeToOverwrite(oldBackup)) await tx.store.put(oldBackup, `quarentena-${now}-backup`);
      backupChecked = true;
    }
    await tx.store.put(keep, 'backup');
  }
  await tx.done;
  lastWrittenAt = now;
}

/** "Apagar save": tira o jogo atual e o backup; a quarentena fica (é a rede de segurança de quem perdeu o save). */
export async function wipeSaves(): Promise<void> {
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  await tx.store.delete('current');
  await tx.store.delete('backup');
  await tx.done;
  backupChecked = false;
  lastWrittenAt = null;
}
