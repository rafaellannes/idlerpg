import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import { loadoutSkills, skillRankCap } from '../../src/sim/skills';
import { computeEhp, computeStats } from '../../src/sim/stats';
import type { StatKey } from '../../src/data/schemas';
import { makeGame, makeItem } from './helpers';

describe('afixos novos: cada um muda algo (regra 7 do sistema)', () => {
  it('"+rank" do item passa do teto de rank do nível', () => {
    // Arrange: amuleto com +1 em todas as skills
    const g = makeGame();
    const c = g.char!;
    const sid = c.loadout[0]!;
    const before = loadoutSkills(c)[0]!.rank;
    const amulet = makeItem({ baseId: 'bone_amulet', rarity: 1, ilvl: 1 });
    amulet.affixes = [{ id: 'rankAll', tier: 1, roll: 0 }];
    c.equipment.amulet = amulet;

    // Act
    const after = loadoutSkills(c)[0]!.rank;

    // Assert
    expect(before).toBe(Math.min(skillRankCap(c), c.tree[sid] ?? 0));
    expect(after).toBe(before + 1);
  });

  it('dano contra chefe só vale no chefe', () => {
    // Arrange
    const { run, mk } = arena({ bossDamageInc: 50 });
    const normal = mk('normal');
    const boss = mk('boss');

    // Act
    const hit = (i: number) => { const hp = run.mon.hp[i]; run.hitMonster(i, { phys: 10, fire: 0, cold: 0, light: 0 }, null, false); return hp - run.mon.hp[i]; };
    const dn = hit(normal);
    const db = hit(boss);

    // Assert: a variação de ±15% não esconde +50%
    expect(db / dn).toBeGreaterThan(1.25);
  });

  it('dano reduzido diminui o golpe recebido', () => {
    // Arrange
    const plain = arena({}).run;
    const tough = arena({ damageTakenRed: 20 }).run;

    // Act
    const taken = (r: MapRun) => { const hp = r.hero.hp; r.heroHit(100, 'fire', 'skeleton', 'normal', true, -1); return hp - r.hero.hp; };

    // Assert
    expect(taken(tough)).toBeCloseTo(taken(plain) * 0.8);
  });

  it('vida ao matar cura quando um monstro morre', () => {
    // Arrange
    const { run, mk } = arena({ lifeOnKill: 12 });
    const i = mk('normal');
    run.hero.hp = 10;

    // Act
    run.kill(i);

    // Assert
    expect(run.hero.hp).toBe(22);
  });

  it('espinhos devolvem dano a quem bate corpo a corpo', () => {
    // Arrange
    const { run } = arena({ thorns: 9 });
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 0.5, run.hero.y, 0, []);
    const hp = run.mon.hp[i];

    // Act
    run.heroHit(5, 'phys', 'skeleton', 'normal', true, i);

    // Assert
    expect(run.mon.hp[i]).toBeLessThan(hp);
  });

  it('poção: cura maior e mais cargas com os afixos do cinto', () => {
    // Arrange
    const g = makeGame();
    const base = computeStats(g.char!);

    // Act
    const s = computeStats(g.char!, { extraMods: { potionHealInc: 50, potionCharges: 1 } });

    // Assert
    expect(s.potionHeal).toBeCloseTo(base.potionHeal * 1.5);
    expect(s.potionCharges).toBe(base.potionCharges + 1);
    expect(base.potionCharges).toBe(DATA.config.potion.maxCharges);
  });
});

// Helpers

function arena(mods: Partial<Record<StatKey, number>>): { run: MapRun; mk: (tier: 'normal' | 'boss') => number } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  const c = g.char!;
  run.setStats(computeStats(c, { extraMods: mods }), loadoutSkills(c), c.ai);
  run.hero.hp = run.stats.life;
  run.mon.clear();
  return { run, mk: (tier) => run.mon.spawn('skeleton', tier, 5, 5, 5, 0, []) };
}

describe('afixos do Hero Siege aproveitados', () => {
  it('penetração ignora parte da resistência do monstro ao elemento', () => {
    // Arrange: Aparição resiste a frio
    const plain = arena({}).run;
    const pen = arena({ coldPen: 40 }).run;
    const hit = (r: MapRun) => { const i = r.mon.spawn('wraith', 'normal', 5, 5, 5, 0, []); const hp = r.mon.hp[i]; r.hitMonster(i, { phys: 0, fire: 0, cold: 2, light: 0 }, null, false); return hp - r.mon.hp[i]; };

    // Act + Assert (a variação de ±15% não esconde a diferença de 60% para 100%)
    expect(hit(pen) / hit(plain)).toBeGreaterThan(1.3);
  });

  it('dano contra monstro com doença só vale se ele estiver doente', () => {
    // Arrange
    const { run, mk } = arena({ ailingDamageInc: 60 });
    const sick = mk('normal');
    const fine = mk('normal');
    run.mon.burnT[sick] = 2;

    // Act
    const hit = (i: number) => { const hp = run.mon.hp[i]; run.hitMonster(i, { phys: 10, fire: 0, cold: 0, light: 0 }, null, false); return hp - run.mon.hp[i]; };

    // Assert
    expect(hit(sick) / hit(fine)).toBeGreaterThan(1.3);
  });

  it('% de experiência aumenta o XP de cada abate', () => {
    // Arrange
    const base = computeStats(makeGame().char!);

    // Act
    const s = computeStats(makeGame().char!, { extraMods: { xpGainInc: 10 } });

    // Assert
    expect(s.xpMult).toBeCloseTo(base.xpMult * 1.1);
  });
});

describe('vida efetiva', () => {
  it('deve contar o dano reduzido (senão "Equipar melhorias" ignora o afixo)', () => {
    // Arrange
    const c = makeGame().char!;

    // Act
    const base = computeEhp(computeStats(c), 5, 0).total;
    const red = computeEhp(computeStats(c, { extraMods: { damageTakenRed: 20 } }), 5, 0).total;

    // Assert
    expect(red / base).toBeCloseTo(1 / 0.8, 1);
  });
});
