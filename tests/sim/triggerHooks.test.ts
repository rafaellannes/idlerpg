import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { triggerSchema } from '../../src/data/schemas';
import { DATA } from '../../src/sim/data';
import type { FrameFx, MapRun } from '../../src/sim/combat';
import type { ResolvedTrigger } from '../../src/sim/triggers';
import type { Game } from '../../src/sim/game';
import { makeGame } from './helpers';

describe('MapRun com gatilhos: efeitos', () => {
  it('explode ao matar: atinge quem está no raio (× área) e não quem está fora', () => {
    // Arrange: um monstro morre no meio; um vizinho perto e um longe
    const { run } = arena([trig({ id: 'boom', on: 'kill', effect: 'explode', dmg: { from: 'victimLife', eff: 0.5 }, radius: 1.5 })]);
    const dead = spawn(run, 10, 6);
    const near = spawn(run, 10.8, 6);
    const far = spawn(run, 15, 6);
    const [hpNear, hpFar] = [run.mon.hp[near]!, run.mon.hp[far]!];

    // Act
    run.kill(dead);
    run.tick();

    // Assert
    expect(run.mon.hp[near]).toBeLessThan(hpNear);
    expect(run.mon.hp[far]).toBe(hpFar);
  });

  it('arco ao acertar: salta para os mais perto, até o número de saltos, sem voltar ao alvo', () => {
    // Arrange
    const { run } = arena([trig({ id: 'zap', on: 'hit', effect: 'arc', dmg: { from: 'hit', eff: 0.5, type: 'light' }, jumps: 2, range: 3 })]);
    const target = spawn(run, 10, 6);
    const a = spawn(run, 11, 6);
    const b = spawn(run, 12, 6);
    const c = spawn(run, 13, 6);
    const before = [a, b, c].map((i) => run.mon.hp[i]!);

    // Act
    run.hitMonster(target, { phys: 5, fire: 0, cold: 0, light: 0 }, null, false);
    run.tick();

    // Assert: a e b levam, c não (2 saltos)
    const after = [a, b, c].map((i) => run.mon.hp[i]!);
    expect(after[0]).toBeLessThan(before[0]!);
    expect(after[1]).toBeLessThan(before[1]!);
    expect(after[2]).toBe(before[2]);
  });

  it('grant ao bloquear: dá Fúria até o máximo, sem dano', () => {
    // Arrange
    const { run } = arena([trig({ id: 'echo', on: 'block', effect: 'grant', grant: { fury: 1000 }, procCoef: 0 })]);
    const src = spawn(run, run.hero.x + 1, run.hero.y);
    run.hero.fury = 0;
    run.setStats({ ...run.stats, block: 100, evade: 0 }, run.skills, run.ai);

    // Act
    run.heroHit(10, 'phys', 'skeleton', 'normal', false, src);
    run.tick();

    // Assert
    expect(run.hero.fury).toBe(run.stats.furyMax);
  });

  it('os acertos de efeito num monstro saem num número só por tick, com a profundidade', () => {
    // Arrange: dois gatilhos de explosão ao acertar, no mesmo ponto
    const { run } = arena([
      trig({ id: 'e1', on: 'hit', effect: 'explode', dmg: { from: 'hit', eff: 0.2 }, radius: 2, procCoef: 0 }),
      trig({ id: 'e2', on: 'hit', effect: 'explode', dmg: { from: 'hit', eff: 0.2 }, radius: 2, procCoef: 0 }),
    ]);
    const target = spawn(run, 10, 6);
    const other = spawn(run, 10.5, 6);
    run.fx = [];

    // Act
    run.hitMonster(target, { phys: 5, fire: 0, cold: 0, light: 0 }, null, false);
    run.tick();

    // Assert: no vizinho, um número com d = 1 (a soma dos dois efeitos)
    const nums = run.fx.filter((f): f is Extract<FrameFx, { t: 'hit' }> => f.t === 'hit' && f.d !== undefined && Math.abs(f.x - run.mon.x[other]!) < 0.01);
    expect(nums).toHaveLength(1);
    expect(nums[0]!.d).toBe(1);
  });

  it('cadeia de abates: explosão ao matar que mata o vizinho encadeia até a profundidade máxima e mostra o contador', () => {
    // Arrange: uma fila de monstros de vida baixa, cada explosão alcança só o próximo
    const { run } = arena([trig({ id: 'domino', on: 'kill', effect: 'explode', dmg: { from: 'victimLife', eff: 50 }, radius: 0.8, procCoef: 1 })]);
    const row = [10, 11, 12, 13, 14, 15, 16].map((x) => spawn(run, x, 6));
    run.fx = [];

    // Act
    run.kill(row[0]!);
    for (let t = 0; t < 3; t++) run.tick();

    // Assert: morrem o 1º e mais 4 (profundidade 4); o 6º sobra
    expect(row.slice(0, 5).every((i) => !run.mon.alive[i])).toBe(true);
    expect(run.mon.alive[row[5]!]).toBe(1);
    expect(run.trig.stats.maxDepth).toBe(DATA.triggers.rules.maxDepth);
    expect(run.fx.some((f) => f.t === 'chain' && f.n === DATA.triggers.rules.maxDepth)).toBe(true);
  });
});

describe('MapRun com gatilhos: estilhaços, brasas e invocação', () => {
  it('estilhaços ao matar: leque radial com a quantidade da tabela, e acertam quem está na direção', () => {
    // Arrange
    const { run } = arena([trig({ id: 'shard', on: 'kill', effect: 'shards', dmg: { from: 'victimLife', eff: 0.5 }, count: 4, speed: 8, range: 4, pierce: 0 })]);
    const dead = spawn(run, 10, 6);
    const east = spawn(run, 12, 6);
    const hp = run.mon.hp[east]!;
    const before = run.proj.length;

    // Act
    run.kill(dead);
    run.tick();
    const shot = run.proj.length - before;
    for (let t = 0; t < 6; t++) run.tick();

    // Assert
    expect(shot).toBe(4);
    expect(run.mon.hp[east]).toBeLessThan(hp);
  });

  it('brasas ao matar: queimam quem está no círculo a cada segundo e não quem está fora', () => {
    // Arrange
    const { run } = arena([trig({ id: 'ember', on: 'kill', effect: 'embers', dmg: { from: 'victimLife', eff: 0.1 }, radius: 1.2, duration: 3 })]);
    const dead = spawn(run, 10, 6);
    const inside = spawn(run, 10.6, 6);
    const outside = spawn(run, 14, 6);
    const [hpIn, hpOut] = [run.mon.hp[inside]!, run.mon.hp[outside]!];

    // Act
    run.kill(dead);
    for (let t = 0; t < 12; t++) run.tick();

    // Assert
    expect(run.mon.hp[inside]).toBeLessThan(hpIn);
    expect(run.mon.hp[outside]).toBe(hpOut);
  });

  it('invocação some no fim da duração e a morte do lacaio dispara o seu gatilho', () => {
    // Arrange
    const { run } = arena([
      trig({ id: 'blade', on: 'kill', effect: 'summon', summon: 'wandering_blade', duration: 1, max: 1, procCoef: 1 }),
      trig({ id: 'after', on: 'minionDeath', effect: 'grant', grant: { fury: 1000 }, procCoef: 0 }),
    ]);
    const dead = spawn(run, 10, 6);
    run.hero.fury = 0;

    // Act
    run.kill(dead);
    run.tick();
    const alive = run.summons.length;
    for (let t = 0; t < 15; t++) run.tick();

    // Assert
    expect(alive).toBe(1);
    expect(run.summons).toHaveLength(0);
    expect(run.hero.fury).toBeGreaterThan(0);
  });

  it('o teto de invocações do gatilho vale: abates seguidos não passam do máximo', () => {
    // Arrange
    const { run } = arena([trig({ id: 'blades', on: 'kill', effect: 'summon', summon: 'wandering_blade', duration: 5, max: 2, procCoef: 0.4 })]);
    const row = [8, 9, 10, 11].map((x) => spawn(run, x, 9));

    // Act
    for (const i of row) run.kill(i);
    run.tick();

    // Assert
    expect(run.summons).toHaveLength(2);
  });
});

describe('MapRun com gatilhos: regras', () => {
  it('gatilho ativo que nunca dispara não muda a luta (sorteio próprio, mesma vida, mesmos efeitos)', () => {
    // Arrange: a mesma semente com e sem um gatilho de evento que não acontece aqui
    const a = makeGame(7);
    const b = makeGame(7);
    a.tick(); b.tick();
    b.run!.trig.setTriggers([trig({ id: 'never', on: 'minionDeath', effect: 'grant', grant: { fury: 1 }, procCoef: 0 })]);

    // Act
    const fa = play(a, 600);
    const fb = play(b, 600);

    // Assert
    expect(fb.fx).toEqual(fa.fx);
    expect(Array.from(b.run!.mon.hp)).toEqual(Array.from(a.run!.mon.hp));
  });

  it('mesma semente e mesmos gatilhos dão sempre a mesma luta', async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.double({ min: 0.05, max: 1, noNaN: true }), (seed, chance) => {
      // Arrange
      const list = [trig({ id: 'z', on: 'hit', effect: 'arc', dmg: { from: 'hit', eff: 0.4 }, jumps: 2, range: 3, chance, procCoef: 0.6 }),
        trig({ id: 'k', on: 'kill', effect: 'explode', dmg: { from: 'victimLife', eff: 0.3 }, radius: 1.2, chance, procCoef: 0.5 })];
      const a = makeGame(seed); const b = makeGame(seed);
      a.tick(); b.tick();
      a.run!.trig.setTriggers(list); b.run!.trig.setTriggers(list);

      // Act
      const fa = play(a, 300);
      const fb = play(b, 300);

      // Assert
      expect(fb.fx).toEqual(fa.fx);
      expect(b.run!.trig.stats).toEqual(a.run!.trig.stats);
    }), { numRuns: 25 });
  });

  it('espinhos nunca disparam nada (coeficiente 0)', () => {
    // Arrange
    const { run } = arena([trig({ id: 'any', on: 'hit', effect: 'grant', grant: { fury: 5 }, procCoef: 0 })]);
    const src = spawn(run, run.hero.x + 1, run.hero.y);
    run.hero.fury = 0;
    run.setStats({ ...run.stats, thorns: 3, block: 0, evade: 0, furyOnHit: 0 }, run.skills, run.ai);

    // Act: o golpe recebido devolve espinhos no atacante
    const hp = run.mon.hp[src]!;
    run.heroHit(1, 'phys', 'skeleton', 'normal', true, src);

    // Assert: o espinho acertou, mas nada entrou na fila
    expect(run.mon.hp[src]).toBeLessThan(hp);
    expect(run.trig.pending).toBe(0);
  });
});

// Helpers

function trig(raw: Record<string, unknown>): ResolvedTrigger {
  const def = triggerSchema.parse({ chance: 1, icd: 0, procCoef: 1, ...raw });
  return { key: `t:${def.id}`, def, icdTicks: Math.round(def.icd * DATA.config.tickRate), scopeSkill: null };
}

/** Mapa com a sala vazia e a heroína parada longe da linha dos monstros de teste, com os gatilhos dados. */
function arena(list: ResolvedTrigger[]): { g: Game; run: MapRun } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.trig.setTriggers(list);
  run.hero.x = 2; run.hero.y = 3;
  run.fx = [];
  return { g, run };
}

function spawn(run: MapRun, x: number, y: number): number {
  const i = run.mon.spawn('skeleton', 'normal', 5, x, y, 0, []);
  run.mon.aggro[i] = 0;
  return i;
}

function play(g: Game, ticks: number): { fx: FrameFx[] } {
  const fx: FrameFx[] = [];
  for (let t = 0; t < ticks && g.run; t++) {
    g.tick();
    if (g.run) { fx.push(...g.run.fx); g.run.fx = []; }
  }
  return { fx };
}
