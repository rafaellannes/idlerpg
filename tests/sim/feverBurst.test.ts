import { describe, expect, it } from 'vitest';
import type { MapRun } from '../../src/sim/combat';
import { DATA } from '../../src/sim/data';
import { loadoutSkills } from '../../src/sim/skills';
import { computeStats } from '../../src/sim/stats';
import { resolveTriggers } from '../../src/sim/triggers';
import { makeGame } from './helpers';

describe('Febre de Sangue rank 5: estouro ao matar', () => {
  it('com a Febre ativa, o abate faz sangrar os vizinhos no raio, sem dano direto, e mostra o estouro', () => {
    // Arrange
    const run = feverArena(5);
    run.addBuff('bloodfever', {}, 10);
    const dead = spawn(run, 10, 6);
    const near = spawn(run, 11, 6);
    const far = spawn(run, 14, 6);
    const hp = run.mon.hp[near]!;
    run.fx = [];

    // Act
    run.kill(dead);
    run.tick();

    // Assert
    expect(run.mon.bleedT[near]).toBeGreaterThan(0);
    expect(run.mon.bleedT[far]).toBe(0);
    expect(run.mon.hp[near]).toBeGreaterThan(hp - run.mon.bleedDps[near]! * 0.11); // só o sangramento do tick
    expect(run.fx.some((f) => f.t === 'cast' && f.skill === 'fever_burst')).toBe(true);
  });

  it('vários abates no mesmo instante devem dar um estouro só, e o próximo só depois da recarga (o estouro não domina os lançamentos)', () => {
    // Arrange
    const run = feverArena(5);
    run.addBuff('bloodfever', {}, 30);
    const icd = DATA.triggerById.get('skill_fever_burst')!.icd;
    const bursts = (): number => run.fx.filter((f) => f.t === 'cast' && f.skill === 'fever_burst').length;
    spawn(run, 8.5, 7); // vizinho vivo: o estouro só aparece quando pega alguém
    run.fx = [];

    // Act: oito abates de uma vez, todos perto do vizinho; depois um abate a cada tick até passar a recarga
    for (let k = 0; k < 8; k++) run.kill(spawn(run, 8 + k * 0.1, 6.5));
    run.tick();
    const together = bursts();
    for (let t = 0; t < Math.ceil(icd * DATA.config.tickRate) + 1; t++) { run.kill(spawn(run, 9, 7)); run.tick(); }

    // Assert
    expect(icd).toBeGreaterThan(0);
    expect(together).toBe(1);
    expect(bursts()).toBe(2);
  });

  it('sem a Febre ativa, o abate não estoura', () => {
    // Arrange
    const run = feverArena(5);
    const dead = spawn(run, 10, 6);
    const near = spawn(run, 11, 6);

    // Act
    run.kill(dead);
    run.tick();

    // Assert
    expect(run.mon.bleedT[near]).toBe(0);
  });

  it('abaixo do rank 5 não estoura', () => {
    // Arrange
    const run = feverArena(4);
    run.addBuff('bloodfever', {}, 10);
    const dead = spawn(run, 10, 6);
    const near = spawn(run, 11, 6);

    // Act
    run.kill(dead);
    run.tick();

    // Assert
    expect(run.mon.bleedT[near]).toBe(0);
  });
});

// Helpers

function feverArena(rank: number): MapRun {
  const g = makeGame();
  const c = g.char!;
  c.level = 40;
  c.progress.cleared.push('z1');
  c.mapChoice = { zone: 'z2', circle: 0 };
  g.syncSlots(c);
  c.tree.bloodfever = rank;
  c.loadout = ['cleave', null, 'bloodfever', null];
  g.tick();
  const run = g.run!;
  const skills = loadoutSkills(c);
  run.setStats(computeStats(c), skills, c.ai);
  run.trig.setTriggers(resolveTriggers(c, skills));
  run.mon.clear();
  run.hero.x = 2; run.hero.y = 3;
  run.hero.buffs = [];
  return run;
}

function spawn(run: MapRun, x: number, y: number): number {
  const i = run.mon.spawn('skeleton', 'normal', 5, x, y, 0, []);
  run.mon.aggro[i] = 0;
  return i;
}
