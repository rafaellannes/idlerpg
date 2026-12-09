import { describe, expect, it } from 'vitest';
import { applyAilments, mitigate, slowMult, takenMult, tickAilments, type AilmentChances } from '../../src/sim/ailments';
import { DATA } from '../../src/sim/data';
import { MonsterPool } from '../../src/sim/monsters';
import { loadoutSkills, mainDps, resolveSkill } from '../../src/sim/skills';
import { computeStats, skillDef } from '../../src/sim/stats';
import { makeGame } from './helpers';

const A = DATA.progression.ailments;
const NONE: AilmentChances = { bleed: 0, ignite: 0, shock: 0, freeze: 0 };
const ALL: AilmentChances = { bleed: 1, ignite: 1, shock: 1, freeze: 1 };
const always = () => 0;

describe('mitigate', () => {
  it('a armadura do monstro só reduz o físico; cada elemento usa a resistência dele', () => {
    // Act
    const out = mitigate({ phys: 100, fire: 100, cold: 100, light: 100 }, 0.25, { fire: 0, cold: 0.4, light: 0 });

    // Assert
    expect(out).toEqual({ phys: 75, fire: 100, cold: 60, light: 100 });
  });
});

describe('applyAilments', () => {
  it('queimadura: o dano de fogo vira dano ao longo do tempo e a mais forte vale (não soma)', () => {
    // Arrange
    const m = pool();

    // Act
    applyAilments(m, 0, { phys: 0, fire: 100, cold: 0, light: 0 }, ALL, always);
    applyAilments(m, 0, { phys: 0, fire: 10, cold: 0, light: 0 }, ALL, always);

    // Assert
    expect(m.burnDps[0]).toBeCloseTo((A.ignite.dotFrac * 100) / A.ignite.duration);
  });

  it('sangramento acumula até o limite de acúmulos', () => {
    // Arrange
    const m = pool();

    // Act
    for (let k = 0; k < A.bleed.maxStacks + 3; k++) applyAilments(m, 0, { phys: 30, fire: 0, cold: 0, light: 0 }, ALL, always);

    // Assert
    expect(m.bleedStacks[0]).toBe(A.bleed.maxStacks);
  });

  it('frio deixa lento por acúmulo e, no máximo, pode congelar (congelado não anda)', () => {
    // Arrange
    const m = pool();

    // Act
    for (let k = 0; k < A.chill.maxStacks; k++) applyAilments(m, 0, { phys: 0, fire: 0, cold: 10, light: 0 }, NONE, always);
    const slowed = slowMult(m, 0);
    applyAilments(m, 0, { phys: 0, fire: 0, cold: 10, light: 0 }, ALL, always);

    // Assert
    expect(slowed).toBeCloseTo(1 - A.chill.slowPerStack * A.chill.maxStacks);
    expect(slowMult(m, 0)).toBe(0);
  });

  it('chefe nunca congela, só fica lento', () => {
    // Arrange
    const m = pool('boss');

    // Act
    for (let k = 0; k < A.chill.maxStacks + 2; k++) applyAilments(m, 0, { phys: 0, fire: 0, cold: 10, light: 0 }, ALL, always);

    // Assert
    expect(m.freezeT[0]).toBe(0);
    expect(slowMult(m, 0)).toBeGreaterThan(0);
  });

  it('choque aumenta o dano recebido por acúmulo, até o limite', () => {
    // Arrange
    const m = pool();

    // Act
    for (let k = 0; k < A.shock.maxStacks + 2; k++) applyAilments(m, 0, { phys: 0, fire: 0, cold: 0, light: 10 }, ALL, always);

    // Assert
    expect(takenMult(m, 0)).toBeCloseTo(1 + A.shock.takenPerStack * A.shock.maxStacks);
  });

  it('sem chance nada acontece além do frio (frio sempre esfria)', () => {
    // Arrange
    const m = pool();

    // Act
    applyAilments(m, 0, { phys: 50, fire: 50, cold: 50, light: 50 }, NONE, () => 0.99);

    // Assert
    expect([m.bleedStacks[0], m.burnDps[0], m.shockStacks[0], m.freezeT[0]]).toEqual([0, 0, 0, 0]);
    expect(m.chillStacks[0]).toBe(1);
  });
});

describe('tickAilments', () => {
  it('causa o dano ao longo do tempo e limpa os acúmulos quando o tempo acaba', () => {
    // Arrange
    const m = pool();
    applyAilments(m, 0, { phys: 0, fire: 90, cold: 0, light: 30 }, ALL, always);
    const dps = m.burnDps[0];

    // Act
    const dmg = tickAilments(m, 0, 0.5);
    for (let k = 0; k < 20; k++) tickAilments(m, 0, 0.5);

    // Assert
    expect(dmg).toBeCloseTo(dps * 0.5);
    expect([m.burnDps[0], m.shockStacks[0]]).toEqual([0, 0]);
  });
});

describe('Insígnias de conversão', () => {
  it('nenhuma deve tirar DPS do começo: o dano convertido usa os aumentos dos dois tipos', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    const stats = computeStats(c);
    const sid = c.loadout[0]!;
    const base = mainDps(stats, loadoutSkills(c)[0] ?? null);

    // Act
    const conv = DATA.insignias.insignias.filter((i) => i.convert).map((i) => ({ id: i.id, dps: mainDps(stats, resolveSkill(skillDef(sid), c.tree[sid] ?? 1, [i.id, null])) }));

    // Assert
    for (const x of conv) expect(x.dps, x.id).toBeGreaterThanOrEqual(base);
  });
});

describe('dados dos monstros', () => {
  it('a Aparição Gélida resiste a frio (a escolha de elemento passa a importar)', () => {
    // Act + Assert
    expect(DATA.monsterById.get('wraith')?.res?.cold ?? 0).toBeGreaterThan(0);
  });
});

// Helpers

function pool(tier: 'normal' | 'boss' = 'normal'): MonsterPool {
  const m = new MonsterPool(4);
  m.spawn('skeleton', tier, 5, 5, 5, 0, []);
  return m;
}
