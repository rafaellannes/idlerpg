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

  it('cada espaço tem um afixo de assinatura que só ele tem ou que pesa mais nele (docs/analise-sistemas.md, 2.3)', () => {
    // Arrange: assinatura de cada espaço
    const sig: Record<string, string> = {
      boots: 'moveSpeedInc', gloves: 'attackSpeedInc', shield: 'block', belt: 'potionHealInc',
      weapon: 'rankMain', amulet: 'rankAll', helm: 'rankArea',
    };

    // Act
    const weightIn = (stat: string, slot: string) => DATA.affixes.affixes.filter((a) => a.stat === stat && a.slots.includes(slot as never)).reduce((s, a) => s + a.weight, 0);

    // Assert
    for (const [slot, stat] of Object.entries(sig)) {
      const here = weightIn(stat, slot);
      const elsewhere = Math.max(0, ...Object.keys(DATA.items.slotWeights).filter((x) => x !== slot).map((x) => weightIn(stat, x)));
      expect(here, `${slot}: ${stat}`).toBeGreaterThan(elsewhere);
    }
  });

  it('todo stat que sai em afixo tem texto na interface', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;

    // Act
    const missing = [...new Set([...DATA.affixes.affixes, ...DATA.affixes.implicits].map((a) => a.stat))].filter((st) => !pt[`stat.${st}`]);

    // Assert
    expect(missing).toEqual([]);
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

  it('todo talento, ramo, afixo de raro e stat de talento tem texto na interface', async () => {
    // Arrange
    const pt = (await import('../src/i18n/pt-BR.json')).default as Record<string, unknown>;
    const nodes = DATA.classes.classes.flatMap((c) => c.nodes);

    // Act
    const keys = [
      ...nodes.map((n) => `node.${n.id}`),
      ...new Set(nodes.map((n) => `tree.branch.${n.branch}`)),
      ...new Set(nodes.map((n) => `tree.theme.${n.branch}`)),
      ...nodes.flatMap((n) => Object.keys(n.mods).map((st) => `stat.${st}`)),
      ...DATA.monsters.rareMods.map((r) => `rmod.${r.id}`),
    ];

    // Assert
    expect(keys.filter((k) => !pt[k])).toEqual([]);
  });

  it('afixos de raro na ordem que a arena lê nos bits da bandeira (veloz 1, em chamas 2, blindado 4, frenético 8)', () => {
    // Act
    const ids = DATA.monsters.rareMods.map((r) => r.id);

    // Assert: reordenar ou acrescentar afixo exige atualizar src/render/arena.ts (sinais do raro) e caber em 8 bits
    expect(ids).toEqual(['swift', 'burning', 'armored', 'frenzied']);
  });
});
