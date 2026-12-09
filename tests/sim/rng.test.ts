import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { Rng, hash32 } from '../../src/sim/rng';

describe('Rng', () => {
  it('mesma seed gera a mesma sequência', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.u32()).toBe(b.u32());
  });

  it('seeds diferentes divergem', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    const sa = Array.from({ length: 10 }, () => a.u32());
    const sb = Array.from({ length: 10 }, () => b.u32());
    expect(sa).not.toEqual(sb);
  });

  it('next() fica em [0,1) e int() respeita limites', () => {
    fc.assert(fc.property(fc.integer(), fc.integer({ min: -50, max: 50 }), fc.integer({ min: 0, max: 50 }), (seed, min, span) => {
      const r = new Rng(seed);
      for (let i = 0; i < 20; i++) {
        const v = r.next();
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
        const n = r.int(min, min + span);
        expect(n).toBeGreaterThanOrEqual(min);
        expect(n).toBeLessThanOrEqual(min + span);
      }
    }));
  });

  it('estado salvo e restaurado continua a mesma sequência', () => {
    const a = new Rng(7);
    a.u32(); a.u32();
    const b = Rng.fromState(a.state());
    for (let i = 0; i < 20; i++) expect(b.u32()).toBe(a.u32());
  });

  it('hash32 é estável e sensível à ordem', () => {
    expect(hash32(1, 2, 3)).toBe(hash32(1, 2, 3));
    expect(hash32(1, 2, 3)).not.toBe(hash32(3, 2, 1));
  });
});
