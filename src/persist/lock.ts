/**
 * Trava de aba única: só uma aba simula um save; a outra mostra aviso e não simula.
 * 1º caminho: Web Locks (`navigator.locks`), presa enquanto a aba existir.
 * Fallback (navegador sem Web Locks): posse no localStorage com pulsação; posse vencida pode ser tomada.
 */
export type LockResult = 'owner' | 'busy';

export interface TabClaim { id: string; ts: number }

export interface ClaimStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function parseClaim(raw: string | null): TabClaim | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (v && typeof v === 'object' && typeof (v as TabClaim).id === 'string' && typeof (v as TabClaim).ts === 'number') return v as TabClaim;
  } catch {
    // valor corrompido = sem dono
  }
  return null;
}

/** Pode tomar a posse se não há dono, se o dono sou eu, ou se a pulsação do dono venceu. */
export function canClaim(existing: TabClaim | null, myId: string, now: number, ttlMs: number): boolean {
  if (!existing) return true;
  if (existing.id === myId) return true;
  return now - existing.ts > ttlMs || existing.ts > now + ttlMs; // relógio voltou: trata como vencida
}

export interface FallbackOpts {
  storage: ClaimStorage;
  now: () => number;
  id: string;
  key?: string;
  ttlMs?: number;
  settleMs?: number;
  wait?: (ms: number) => Promise<void>;
}

/**
 * Tenta a posse pelo localStorage. Escreve, espera um pouco e relê: se outra aba escreveu por cima no
 * mesmo instante, quem ficou gravado vence (evita duas abas simulando ao mesmo tempo).
 */
export async function claimWithStorage(o: FallbackOpts): Promise<LockResult> {
  const key = o.key ?? 'oathbrand.tab';
  const ttl = o.ttlMs ?? 5000;
  const wait = o.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  if (!canClaim(parseClaim(o.storage.getItem(key)), o.id, o.now(), ttl)) return 'busy';
  o.storage.setItem(key, JSON.stringify({ id: o.id, ts: o.now() }));
  await wait(o.settleMs ?? 250);
  return parseClaim(o.storage.getItem(key))?.id === o.id ? 'owner' : 'busy';
}

/** Mantém a posse viva (pulsação) e a libera ao fechar a aba. */
export function keepClaimAlive(o: FallbackOpts): () => void {
  const key = o.key ?? 'oathbrand.tab';
  const beat = () => o.storage.setItem(key, JSON.stringify({ id: o.id, ts: o.now() }));
  const timer = setInterval(beat, Math.max(500, (o.ttlMs ?? 5000) / 3));
  const release = () => {
    clearInterval(timer);
    if (parseClaim(o.storage.getItem(key))?.id === o.id) o.storage.removeItem(key);
  };
  addEventListener('pagehide', release);
  return release;
}

export async function acquireTabLock(name = 'oathbrand-sim'): Promise<LockResult> {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  if (locks) {
    return new Promise((resolve) => {
      void locks.request(name, { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve('busy');
          return undefined;
        }
        resolve('owner');
        return new Promise<void>(() => undefined); // presa até a aba fechar
      });
    });
  }
  let storage: ClaimStorage;
  try {
    storage = window.localStorage;
  } catch {
    return 'busy'; // sem Web Locks e sem storage: não arrisca duas simulações
  }
  const opts: FallbackOpts = { storage, now: () => Date.now(), id: crypto.randomUUID(), key: `${name}.tab` };
  const r = await claimWithStorage(opts);
  if (r === 'owner') keepClaimAlive(opts);
  return r;
}
