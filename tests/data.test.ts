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

  it('movimento: sem bota a heroína anda quase como o monstro mais rápido do Ato; a melhor bota é que a faz passar', () => {
    // Arrange: famílias das zonas do Ato (a Cria da Ruptura é evento, fica de fora)
    const kinds = new Set(DATA.zones.zones.flatMap((z) => z.families));
    const fastest = Math.max(...DATA.monsters.kinds.filter((k) => kinds.has(k.id)).map((k) => k.speed));
    const bootsMax = Math.max(...DATA.affixes.affixes.filter((a) => a.stat === 'moveSpeedInc').flatMap((a) => a.tiers.at(-1)!));

    // Act
    const bases = DATA.classes.classes.map((c) => c.base.moveSpeed);

    // Assert
    for (const b of bases) {
      expect(b).toBeLessThanOrEqual(fastest * 1.2);
      expect(b * (1 + bootsMax / 100)).toBeGreaterThanOrEqual(fastest * 1.45);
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
