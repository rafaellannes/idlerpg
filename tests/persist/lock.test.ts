import { describe, expect, it } from 'vitest';
import { canClaim, claimWithStorage, parseClaim, type ClaimStorage } from '../../src/persist/lock';

class MemoryStorage implements ClaimStorage {
  data = new Map<string, string>();
  getItem(k: string): string | null { return this.data.get(k) ?? null; }
  setItem(k: string, v: string): void { this.data.set(k, v); }
  removeItem(k: string): void { this.data.delete(k); }
}

const noWait = () => Promise.resolve();

describe('trava de aba (fallback sem Web Locks)', () => {
  it('should claim when nobody owns the save', async () => {
    const storage = new MemoryStorage();
    expect(await claimWithStorage({ storage, now: () => 1000, id: 'a', wait: noWait })).toBe('owner');
    expect(parseClaim(storage.getItem('oathbrand.tab'))?.id).toBe('a');
  });

  it('should refuse while another tab keeps its heartbeat fresh', async () => {
    const storage = new MemoryStorage();
    storage.setItem('oathbrand.tab', JSON.stringify({ id: 'other', ts: 1000 }));
    expect(await claimWithStorage({ storage, now: () => 3000, id: 'a', ttlMs: 5000, wait: noWait })).toBe('busy');
  });

  it('should take over an expired claim (tab closed without cleanup)', async () => {
    const storage = new MemoryStorage();
    storage.setItem('oathbrand.tab', JSON.stringify({ id: 'dead', ts: 1000 }));
    expect(await claimWithStorage({ storage, now: () => 20000, id: 'a', ttlMs: 5000, wait: noWait })).toBe('owner');
  });

  it('should lose the race when another tab writes during the settle window', async () => {
    const storage = new MemoryStorage();
    const wait = () => {
      storage.setItem('oathbrand.tab', JSON.stringify({ id: 'other', ts: 1000 }));
      return Promise.resolve();
    };
    expect(await claimWithStorage({ storage, now: () => 1000, id: 'a', wait })).toBe('busy');
  });

  it('should treat a claim from the future (clock moved back) as expired', () => {
    expect(canClaim({ id: 'other', ts: 100_000 }, 'a', 1000, 5000)).toBe(true);
  });

  it('should ignore corrupted claims', () => {
    expect(parseClaim('{not json')).toBeNull();
    expect(parseClaim(JSON.stringify({ id: 3 }))).toBeNull();
    expect(canClaim(parseClaim('garbage'), 'a', 0, 5000)).toBe(true);
  });
});
