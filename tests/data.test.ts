import { describe, expect, it } from 'vitest';
import { DATA } from '../src/sim/data';

describe('dados de balanceamento', () => {
  it('carregam e passam pelo zod + integridade referencial', () => {
    expect(DATA.classes.classes.length).toBeGreaterThan(0);
    expect(DATA.zones.zones.length).toBe(5);
    expect(DATA.zones.circles.map((c) => c.n)).toEqual([1, 2, 3]);
  });

  it('todo slot tem base de item level 1 (não existe slot sem drop no início)', () => {
    for (const slot of Object.keys(DATA.items.slotWeights)) {
      expect(DATA.items.bases.some((b) => b.slot === slot && b.dl === 1 && !b.special)).toBe(true);
    }
  });

  it('cada slot tem afixos suficientes para um Primoroso (5)', () => {
    for (const slot of Object.keys(DATA.items.slotWeights)) {
      const stats = new Set(DATA.affixes.affixes.filter((a) => a.slots.includes(slot as never)).map((a) => a.stat));
      expect(stats.size).toBeGreaterThanOrEqual(5);
    }
  });

  it('cada classe tem 2 skills por tipo de slot (principal, área, buff, suprema)', () => {
    for (const c of DATA.classes.classes) {
      for (const kind of c.slotKinds) expect(c.skills.filter((s) => s.kind === kind).length).toBe(2);
      expect(c.skills.length).toBe(8);
    }
  });
});
