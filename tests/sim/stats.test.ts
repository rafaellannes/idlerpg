import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { armorReduction, computeEhp, computeStats, effectiveRes } from '../../src/sim/stats';
import { attackTime, hitDamage, loadoutSkills, mainDps, packetTotal, resolveSkill } from '../../src/sim/skills';
import { skillDef } from '../../src/sim/stats';
import { makeGame, makeItem } from './helpers';

describe('stats e fórmulas', () => {
  it('armadura: retorno decrescente e teto de 75%', () => {
    const k = DATA.progression.armorConstant;
    expect(armorReduction(k * 10, 10)).toBeCloseTo(0.5, 6);
    expect(armorReduction(1e9, 1)).toBe(0.75);
    expect(armorReduction(0, 10)).toBe(0);
  });

  it('resistência efetiva aplica penalidade e teto', () => {
    const g = makeGame();
    const st = g.stats();
    st.res.fire = 200;
    expect(effectiveRes(st, 'fire', 15)).toBe(75);
    st.res.fire = 10;
    expect(effectiveRes(st, 'fire', 15)).toBe(-5);
  });

  it('atributos entram nos stats (VIT dá vida, FOR dá dano físico aumentado)', () => {
    const g = makeGame();
    const c = g.char!;
    const before = computeStats(c);
    c.attrs.vit += 10;
    c.attrs.str += 10;
    const after = computeStats(c);
    expect(after.life).toBeGreaterThan(before.life);
    expect(after.mods.physInc).toBeCloseTo(before.mods.physInc + 10 * (DATA.progression.attrEffects.str.physInc ?? 0), 6);
  });

  it('dano = base × (1+Σaumentado) × Π(1+mais); "mais" das Insígnias multiplica', () => {
    const g = makeGame();
    const st = g.stats();
    const base = resolveSkill(skillDef('cleave'), 1, [null, null]);
    const brut = resolveSkill(skillDef('cleave'), 1, ['brutality', null]);
    const a = packetTotal(hitDamage(st, base));
    const b = packetTotal(hitDamage(st, brut));
    expect(b / a).toBeCloseTo(1.3, 5);
  });

  it('Insígnia incompatível é ignorada (tags)', () => {
    const r = resolveSkill(skillDef('warcry'), 1, ['brutality', 'wide']);
    expect(r.insignias).toEqual([]);
  });

  it('ranks 5 e 10 mudam o comportamento da skill', () => {
    // Com a Sangria no marco 4 (a outra opção, Corte Largo, soma alvos), o rank 5 é quem leva a 3 alvos.
    expect(resolveSkill(skillDef('cleave'), 4, [null, null], { 4: 'cleave_bleed' }).targets).toBe(1);
    expect(resolveSkill(skillDef('cleave'), 5, [null, null], { 4: 'cleave_bleed' }).targets).toBe(3);
    expect(resolveSkill(skillDef('cleave'), 10, [null, null]).projectileEvery).toBe(3);
  });

  it('DPS e vida efetiva sobem com equipamento melhor', () => {
    const g = makeGame();
    const c = g.char!;
    const dps0 = mainDps(g.stats(), loadoutSkills(c)[0] ?? null);
    const ehp0 = computeEhp(g.stats(), 10, 0).total;
    const weapon = makeItem({ baseId: 'broadsword', rarity: 2, ilvl: 30 });
    const chest = makeItem({ baseId: 'cuirass', rarity: 2, ilvl: 30 });
    c.equipment.weapon = weapon;
    c.equipment.chest = chest;
    g.touch();
    expect(mainDps(g.stats(), loadoutSkills(c)[0] ?? null)).toBeGreaterThan(dps0);
    expect(computeEhp(g.stats(), 10, 0).total).toBeGreaterThan(ehp0);
  });

  it('tempo de ataque segue a velocidade da arma', () => {
    const g = makeGame();
    const st = g.stats();
    const s = resolveSkill(skillDef('cleave'), 1, [null, null]);
    expect(attackTime(st, s)).toBeCloseTo(1 / (st.weapon.aps * st.attackSpeedMult), 6);
  });
});
