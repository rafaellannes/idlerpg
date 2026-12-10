import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import { hitDamage, loadoutSkills, resolveSkill } from '../../src/sim/skills';
import { computeStats, skillDef } from '../../src/sim/stats';
import type { Character } from '../../src/sim/state';
import { makeGame } from './helpers';

const TICK = DATA.config.tickRate;

describe('Revide (principal): golpe que prepara o revide', () => {
  it('depois de acertar, o próximo golpe recebido sai mais fraco e o atacante leva o revide', () => {
    // Arrange
    const plain = arena(['cleave', null, null, null]);
    const a = plain.run.mon.spawn('skeleton', 'normal', 5, plain.run.hero.x + 0.8, plain.run.hero.y, 0, []);
    const rip = arena(['riposte', null, null, null]);
    const b = rip.run.mon.spawn('skeleton', 'normal', 5, rip.run.hero.x + 0.8, rip.run.hero.y, 0, []);
    rip.run.cast(0, rip.run.skills[0]!, b);
    const hpB = rip.run.mon.hp[b]!;

    // Act
    plain.run.heroHit(20, 'phys', 'skeleton', 'normal', true, a);
    rip.run.heroHit(20, 'phys', 'skeleton', 'normal', true, b);

    // Assert
    const lostPlain = plain.run.stats.life - plain.run.hero.hp;
    const lostRip = rip.run.stats.life - rip.run.hero.hp;
    expect(lostRip).toBeLessThan(lostPlain);
    expect(rip.run.mon.hp[b]).toBeLessThan(hpB);
  });

  it('o revide é gasto: o segundo golpe recebido não revida', () => {
    // Arrange
    const { run } = arena(['riposte', null, null, null]);
    const i = run.mon.spawn('skeleton', 'boss', 5, run.hero.x + 0.8, run.hero.y, 0, []);
    run.cast(0, run.skills[0]!, i);
    run.heroHit(1, 'phys', 'skeleton', 'normal', true, i);
    const hp = run.mon.hp[i]!;

    // Act
    run.heroHit(1, 'phys', 'skeleton', 'normal', true, i);

    // Assert
    expect(run.mon.hp[i]).toBe(hp);
  });

  it('depois de revidar, a guarda só arma de novo passada a recarga do revide', () => {
    // Arrange
    const { run } = arena(['riposte', null, null, null]);
    const i = run.mon.spawn('skeleton', 'boss', 5, run.hero.x + 0.8, run.hero.y, 0, []);
    run.cast(0, run.skills[0]!, i);
    run.heroHit(1, 'phys', 'skeleton', 'normal', true, i);

    // Act
    run.cast(0, run.skills[0]!, i);
    const armedTooSoon = run.hero.riposteT > 0;
    run.hero.riposteCdT = 0;
    run.cast(0, run.skills[0]!, i);

    // Assert
    expect(armedTooSoon).toBe(false);
    expect(run.hero.riposteT).toBeGreaterThan(0);
  });

  it('a chance de bloqueio aumenta o dano do Revide', () => {
    // Arrange
    const { run } = arena(['riposte', null, null, null]);
    const s = resolveSkill(skillDef('riposte'), 1, [null, null]);
    const low = hitDamage({ ...run.stats, block: 0 }, s);

    // Act
    const high = hitDamage({ ...run.stats, block: 20 }, s);

    // Assert
    expect(high.phys).toBeGreaterThan(low.phys * 1.2);
  });
});

describe('Salto Brutal (área): pula num grupo longe', () => {
  it('voa até o grupo, não leva golpe no ar e acerta todos em volta ao cair', () => {
    // Arrange
    const { run } = arena(['cleave', 'leap', null, null]);
    run.hero.x = 2;
    run.hero.y = 6;
    const pack = [0, 1, 2].map((k) => run.mon.spawn('skeleton', 'normal', 5, 8 + k * 0.4, 6 + (k - 1) * 0.5, 0, []));
    const before = pack.map((i) => run.mon.hp[i]!);

    // Act
    run.cast(1, run.skills[1]!, pack[1]!);
    const airborne = run.hero.leap !== null;
    run.heroHit(9999, 'phys', 'skeleton', 'normal', true, -1);
    const hpInAir = run.hero.hp;
    for (let t = 0; t < TICK; t++) run.tick();

    // Assert
    expect(airborne).toBe(true);
    expect(hpInAir).toBe(run.stats.life);
    expect(Math.hypot(run.hero.x - 8.4, run.hero.y - 6)).toBeLessThan(1.6);
    expect(pack.every((i, k) => run.mon.hp[i]! < before[k]! || !run.mon.alive[i])).toBe(true);
  });

  it('se a sala acaba com a heroína no ar, ela cai antes de andar até a saída', () => {
    // Arrange
    const { run } = arena(['cleave', 'leap', null, null]);
    run.hero.x = 2;
    const i = run.mon.spawn('skeleton', 'normal', 5, 8, 6, 0, []);
    run.mon.spawn('skeleton', 'normal', 5, 8.4, 6.4, 0, []);
    run.cast(1, run.skills[1]!, i);
    run.mon.clear();
    run.loadWavesForTest([]);

    // Act
    for (let t = 0; t < TICK; t++) run.tick();

    // Assert
    expect(run.hero.leap).toBeNull();
    expect(run.phase).not.toBe('fight');
  });

  it('a IA só salta para grupo longe; perto, prefere andar e bater', () => {
    // Arrange
    const { run } = arena(['cleave', 'leap', null, null]);
    run.hero.x = 5;
    run.hero.y = 6;
    for (let k = 0; k < 3; k++) run.mon.spawn('skeleton', 'normal', 5, 6 + k * 0.3, 6, 0, []);

    // Act
    run.tick();

    // Assert
    expect(run.hero.leap).toBeNull();
  });
});

describe('Febre de Sangue (buff): abates somam acúmulos e esticam', () => {
  it('liga o buff sem custar vida (pagar vida é escolha do rank 4)', () => {
    // Arrange
    const { run } = arena(['cleave', null, 'bloodfever', null]);
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 1, run.hero.y, 0, []);
    const hp = run.hero.hp;

    // Act
    run.cast(2, run.skills[2]!, i);

    // Assert
    expect(run.hero.hp).toBe(hp);
    expect(run.hasBuff('bloodfever')).toBe(true);
  });

  it('com o Pacto (rank 4), paga parte da vida atual ao ativar', () => {
    // Arrange
    const { run } = arena(['cleave', null, 'bloodfever', null], { bloodfever: 4 }, { bloodfever: { 4: 'fev_pact' } });
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 1, run.hero.y, 0, []);
    const hp = run.hero.hp;

    // Act
    run.cast(2, run.skills[2]!, i);

    // Assert
    expect(run.hero.hp).toBeCloseTo(hp * (1 - run.skills[2]!.lifeCost));
    expect(run.skills[2]!.lifeCost).toBeGreaterThan(0);
  });

  it('cada abate estica a duração e soma um acúmulo de velocidade, até os tetos', () => {
    // Arrange
    const { run } = arena(['cleave', null, 'bloodfever', null]);
    const first = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 1, run.hero.y, 0, []);
    run.cast(2, run.skills[2]!, first);
    const buff = () => run.hero.buffs.find((b) => b.id === 'bloodfever')!;
    const t0 = buff().t;
    const as0 = run.stats.attackSpeedMult;

    // Act
    for (let k = 0; k < 40; k++) run.kill(run.mon.spawn('skeleton', 'normal', 5, 9, 9, 0, []));

    // Assert
    const def = skillDef('bloodfever');
    expect(buff().t).toBeGreaterThan(t0);
    expect(buff().t).toBeLessThanOrEqual((def.duration ?? 0) * (def.extendCap ?? 1) + 1e-9);
    expect(buff().stacks).toBe(def.stackMax);
    expect(run.stats.attackSpeedMult).toBeGreaterThan(as0);
  });

  it('no rank 10, ao acabar, cura por acúmulo', () => {
    // Arrange
    const { run } = arena(['cleave', null, 'bloodfever', null], { bloodfever: 10 });
    const i = run.mon.spawn('skeleton', 'normal', 5, 15, 9, 0, []);
    run.cast(2, run.skills[2]!, i);
    for (let k = 0; k < 3; k++) run.kill(run.mon.spawn('skeleton', 'normal', 5, 9, 9, 0, []));
    run.mon.clear();
    run.hero.hp = run.stats.life * 0.5;
    const hp = run.hero.hp;

    // Act
    run.hero.buffs.find((b) => b.id === 'bloodfever')!.t = 1 / TICK;
    run.tick();

    // Assert: 3 acúmulos × 2% da vida
    expect(run.hero.hp - hp).toBeGreaterThan(run.stats.life * 0.05);
  });
});

describe('Marca Desperta (suprema): transformação com explosão no fim', () => {
  it('desperta a marca: buff ativo e o golpe principal passa a sair em parte como fogo', () => {
    // Arrange
    const { run } = arena(['cleave', null, null, 'awaken']);
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 1, run.hero.y, 0, []);
    const before = run.mainHitForTest();

    // Act
    run.cast(3, run.skills[3]!, i);
    const during = run.mainHitForTest();

    // Assert
    expect(run.hasBuff('awaken')).toBe(true);
    expect(before.fire).toBe(0);
    expect(during.fire).toBeGreaterThan(0);
  });

  it('ao acabar, a marca explode e fere quem está em volta', () => {
    // Arrange
    const { run } = arena(['cleave', null, null, 'awaken']);
    const i = run.mon.spawn('skeleton', 'boss', 5, run.hero.x + 1.2, run.hero.y, 0, []);
    run.cast(3, run.skills[3]!, i);
    run.hero.castT = 99; // fica parada: só a explosão fere
    const hp = run.mon.hp[i]!;

    // Act
    run.hero.buffs.find((b) => b.id === 'awaken')!.t = 1 / TICK;
    run.tick();

    // Assert
    expect(run.hasBuff('awaken')).toBe(false);
    expect(run.mon.hp[i]).toBeLessThan(hp);
  });
});

describe('IA usa cada skill nova num mapa de verdade', () => {
  it.each([
    ['riposte', ['riposte', null, null, null]],
    ['leap', ['cleave', 'leap', null, null]],
    ['bloodfever', ['cleave', null, 'bloodfever', null]],
    ['awaken', ['cleave', null, null, 'awaken']],
  ] as const)('%s é usada em 2 minutos de mapa', (id, loadout) => {
    // Arrange
    const g = makeGame(3);
    const c = g.char!;
    openAll(c, 10);
    g.syncSlots(c);
    c.loadout = [...loadout];
    c.mapChoice = { zone: 'z2', circle: 0 };

    // Act
    for (let t = 0; t < 120 * TICK; t++) g.tick();

    // Assert
    expect(g.skillUse[id] ?? 0).toBeGreaterThan(0);
  });
});

// Helpers

function openAll(c: Character, level: number): void {
  c.level = level;
  c.progress.cleared.push('z1');
  c.mapChoice = { zone: 'z2', circle: 0 };
}

function arena(loadout: (string | null)[], ranks: Record<string, number> = {}, branches: Record<string, Record<number, string>> = {}): { run: MapRun } {
  const g = makeGame();
  const c = g.char!;
  openAll(c, 40);
  g.syncSlots(c);
  for (const [sid, r] of Object.entries(ranks)) c.tree[sid] = r;
  for (const [sid, ch] of Object.entries(branches)) c.branches[sid] = Object.fromEntries(Object.entries(ch).map(([k, v]) => [String(k), v]));
  c.loadout = [...loadout];
  g.tick();
  const run = g.run!;
  run.setStats(computeStats(c), loadoutSkills(c), c.ai);
  run.hero.hp = run.stats.life;
  run.hero.mana = run.stats.mana;
  run.hero.leap = null; // o 1º tick do mapa pode ter saltado no grupo da sala
  run.hero.buffs = [];
  run.mon.clear();
  return { run };
}
