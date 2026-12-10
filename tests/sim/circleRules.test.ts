import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { CircleRuleDef } from '../../src/data/schemas';
import type { MapRun } from '../../src/sim/combat';
import { circleRule, ruleParams } from '../../src/sim/circleRules';
import { makeGame } from './helpers';
import ptBR from '../../src/i18n/pt-BR.json';

const DT = 1 / DATA.config.tickRate;
const R = (id: string): CircleRuleDef => DATA.circleRuleById.get(id)!;

describe('regras dos Círculos (dados)', () => {
  it('should give every Circle its own rule, all different', () => {
    // Act
    const ids = DATA.zones.circles.map((c) => circleRule({ circle: c.n, lair: false })?.id);

    // Assert
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(DATA.zones.circles.length);
  });

  it('should have the text of every rule (name, description and the notice)', () => {
    // Act
    const keys = DATA.circleRules.rules.flatMap((r) => [`rule.${r.id}`, `rule.${r.id}.desc`, `toast.rule.${r.id}`]);

    // Assert
    expect(keys.filter((k) => !(k in ptBR))).toEqual([]);
  });
});

describe('ruleParams', () => {
  it('should give every number the rule description asks for', () => {
    for (const r of DATA.circleRules.rules) {
      // Arrange
      const desc = String((ptBR as Record<string, unknown>)[`rule.${r.id}.desc`] ?? '');
      const asked = [...desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);

      // Act
      const params = ruleParams(r);

      // Assert
      expect(asked.filter((k) => !(k in params)), r.id).toEqual([]);
    }
  });
});

describe('circleRule', () => {
  it('should leave the campaign and the lair without a rule', () => {
    // Act + Assert
    expect(circleRule({ circle: 0, lair: false })).toBeNull();
    expect(circleRule({ circle: 0, lair: true })).toBeNull();
  });

  it('should pick the rule of the Circle from the data', () => {
    // Act
    const r = circleRule({ circle: 3, lair: false });

    // Assert
    expect(r?.id).toBe(DATA.circleRules.byCircle[2]);
  });
});

describe('MapRun: efeitos das regras', () => {
  it('should speed up the neighbours of a monster that dies (vengeance)', () => {
    // Arrange
    const { run } = ruleRun('vengeful');
    const near = spawnAt(run, 'skeleton', 6, 6);
    const far = spawnAt(run, 'skeleton', 16, 6);
    const dead = spawnAt(run, 'skeleton', 6.5, 6);

    // Act
    run.kill(dead);

    // Assert
    expect(run.mon.rallyT[near]).toBeGreaterThan(0);
    expect(run.mon.rallyT[far]).toBe(0);
  });

  it('should make a monster that dies leave a warning that hurts the heroine standing there (volatile)', () => {
    // Arrange
    const { run } = ruleRun('volatile', { deathBurst: { ...R('volatile').deathBurst!, chance: 1 } });
    const i = spawnAt(run, 'skeleton', run.hero.x, run.hero.y);
    const hp = run.hero.hp;

    // Act
    run.kill(i);
    const warned = run.telegraphs.length;
    for (let k = 0; k <= Math.ceil(R('volatile').deathBurst!.delay / DT); k++) run.tickTelegraphsForTest();

    // Assert
    expect(warned).toBe(1);
    expect(run.hero.hp).toBeLessThan(hp);
  });

  it('should make a monster that dies leave a fire pool on the floor (embers)', () => {
    // Arrange
    const { run } = ruleRun('embers', { deathPool: { ...R('embers').deathPool!, chance: 1 } });
    const i = spawnAt(run, 'skeleton', 6, 6);

    // Act
    run.kill(i);
    for (let k = 0; k <= Math.ceil(R('embers').deathPool!.delay / DT); k++) run.tickTelegraphsForTest();

    // Assert
    expect(run.hazards).toHaveLength(1);
    expect(run.hazards[0]!.type).toBe('fire');
  });

  it('should never keep more fire pools than the cap, even when many monsters die at once', () => {
    // Arrange
    const { run } = ruleRun('embers', { deathPool: { ...R('embers').deathPool!, chance: 1 } });
    const cap = DATA.circleRules.maxPools;

    // Act
    for (let k = 0; k < cap * 3; k++) run.kill(spawnAt(run, 'skeleton', 2 + (k % 16), 3 + (k % 7)));
    for (let k = 0; k <= Math.ceil(R('embers').deathPool!.delay / DT); k++) run.tickTelegraphsForTest();

    // Assert
    expect(run.hazards.length).toBe(cap);
  });

  it('should add cold to the hits of every monster in the frost Circle', () => {
    // Arrange
    const plain = ruleRun(null).run;
    const frost = ruleRun('frost').run;

    // Act
    const a = spawnAt(plain, 'skeleton', 6, 6);
    const b = spawnAt(frost, 'skeleton', 6, 6);

    // Assert
    expect(plain.mon.extraType[a]).toBe(-1);
    expect(frost.mon.extraDmg[b]).toBeCloseTo(frost.mon.dmg[b]! * R('frost').hitAdds!.frac);
  });

  it('should make the monsters near an elite take less damage (ward)', () => {
    // Arrange
    const { run } = ruleRun('warded');
    spawnAt(run, 'knight', 6, 6, 'elite');
    const near = spawnAt(run, 'skeleton', 6.5, 6);
    const far = spawnAt(run, 'skeleton', 16, 6);

    // Act: o mesmo golpe várias vezes (a variação de ±15% some na média)
    const taken = (i: number): number => {
      let sum = 0;
      for (let k = 0; k < 40; k++) {
        run.mon.hp[i] = 1e5; // Float32Array: com 1e9 a precisão é de 64 pontos e arredonda o golpe
        run.hitMonster(i, { phys: 100, fire: 0, cold: 0, light: 0 }, null, false);
        sum += 1e5 - run.mon.hp[i]!;
        clearAilments(run, i); // o choque e a doença do golpe aumentam o dano seguinte e variam entre os alvos
      }
      return sum;
    };

    // Assert
    expect(taken(near) / taken(far)).toBeCloseTo(1 - R('warded').ward!.reduce, 1);
  });

  it('should make every monster faster in the swift Circle', () => {
    // Arrange
    const plain = ruleRun(null).run;
    const swift = ruleRun('swift').run;

    // Act
    const a = spawnAt(plain, 'skeleton', 6, 6);
    const b = spawnAt(swift, 'skeleton', 6, 6);

    // Assert
    expect(swift.mon.speed[b]! / plain.mon.speed[a]!).toBeCloseTo(1 + R('swift').haste!.speed / 100);
  });

  it('should give the boss the extra move of the Circle', () => {
    // Arrange
    const id = DATA.circleRules.rules.find((r) => r.bossAbility)!.id;
    const { run } = ruleRun(id);
    const boss = spawnAt(run, 'jailer', 12, 6.5, 'boss');
    const own = DATA.monsterById.get('jailer')!.abilities!.length;

    // Act
    const abs = run.bossAbilities(boss);

    // Assert
    expect(abs).toHaveLength(own + 1);
    expect(abs.at(-1)).toEqual(R(id).bossAbility);
  });
});

describe('Game: aviso da regra', () => {
  it('should tell the rule once when the hero goes to another Circle', () => {
    // Arrange
    const g = makeGame();
    const c = g.char!;
    c.progress.circles = true;
    c.mapChoice = { zone: 'z1', circle: 1 };
    g.toasts.length = 0;

    // Act: dois mapas no Círculo I, depois o II
    g.startMap();
    g.startMap();
    c.mapChoice = { zone: 'z1', circle: 2 };
    g.startMap();

    // Assert
    const keys = g.toasts.map((t) => t.key).filter((k) => k.startsWith('toast.rule.'));
    expect(keys).toEqual([`toast.rule.${DATA.circleRules.byCircle[0]}`, `toast.rule.${DATA.circleRules.byCircle[1]}`]);
  });
});

// Helpers

/** Mapa de Círculo com a regra pedida (ou nenhuma), sala vazia, heroína parada no meio. Pode trocar campos da regra. */
function ruleRun(id: string | null, patch: Partial<CircleRuleDef> = {}): { run: MapRun } {
  const g = makeGame();
  g.tick();
  const run = g.run!;
  run.setRuleForTest(id ? { ...R(id), ...patch } : null);
  run.mon.clear();
  run.telegraphs = [];
  run.hazards = [];
  run.hero.x = 8;
  run.hero.y = 6.5;
  run.hero.hp = run.stats.life;
  return { run };
}

function clearAilments(run: MapRun, i: number): void {
  run.mon.bleedT[i] = 0;
  run.mon.burnT[i] = 0;
  run.mon.chillStacks[i] = 0;
  run.mon.shockStacks[i] = 0;
  run.mon.freezeT[i] = 0;
}

function spawnAt(run: MapRun, kind: string, x: number, y: number, tier: 'normal' | 'elite' | 'boss' = 'normal'): number {
  return run.mon.spawn(kind, tier, 12, x, y, 0, []);
}
