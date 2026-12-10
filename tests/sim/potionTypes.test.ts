import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import type { Game } from '../../src/sim/game';
import { computeStats } from '../../src/sim/stats';
import type { AiConfig, PotionSlotConfig } from '../../src/sim/state';
import { makeGame, makeItem } from './helpers';

const DT = 1 / DATA.config.tickRate;
/** Tipo de poção do cinto pelo id (números em `potions.json`). */
const T = (id: string) => DATA.potionTypeById.get(id)!;

describe('computeStats.potionSlots: vagas de poção do cinto', () => {
  it('sem cinto não deve haver vaga extra', () => {
    // Arrange
    const g = makeGame();
    delete g.char!.equipment.belt;

    // Act
    const st = computeStats(g.char!);

    // Assert
    expect(st.potionSlots).toBe(0);
  });

  it.each(Object.entries(DATA.potions.beltSlots))('o cinto %s deve abrir as vagas da tabela', (baseId, slots) => {
    // Arrange
    const g = makeGame();
    g.char!.equipment.belt = makeItem({ baseId, rarity: 0, ilvl: 30 });

    // Act
    const st = computeStats(g.char!);

    // Assert
    expect(st.potionSlots).toBe(slots);
  });
});

describe('MapRun: poções do cinto', () => {
  it('por padrão (vaga sem poção) só a Cura deve ser bebida, como antes', () => {
    // Arrange
    const { run } = beltRun([]);
    run.hero.hp = run.stats.life * 0.2;

    // Act
    run.tick();

    // Assert
    expect(run.hero.flasks.filter((f) => f.type !== null)).toEqual([]);
    expect(potionFx(run)).toEqual(['heal']);
  });

  it('Regeneração: abaixo do limite, bebe e cura o total da tabela aos poucos', () => {
    // Arrange: a Cura sem carga, para medir só a Regeneração
    const { run } = beltRun([{ type: 'regen', trigger: 'life', at: 0.5 }]);
    run.hero.potions = 0;
    const life = run.stats.life;
    run.hero.hp = life * 0.3;
    const regenBase = run.stats.lifeRegen;

    // Act
    run.tick();

    // Assert: regeneração extra × duração = o total da tabela
    expect(run.hero.flasks[0]!.charges).toBe(flaskMax(run, 'regen') - 1);
    expect((run.stats.lifeRegen - regenBase) * T('regen').duration).toBeCloseTo(life * T('regen').lifeOverTime!, 0);
    expect(run.hero.buffs.find((b) => b.id === 'potion_regen')?.max).toBe(T('regen').duration);
  });

  it('Fúria: com o chefe na tela, enche a Fúria e dá a velocidade de ataque da tabela', () => {
    // Arrange
    const { run } = beltRun([{ type: 'fury', trigger: 'boss', at: 0.5 }]);
    run.mon.spawn('jailer', 'boss', 5, run.hero.x + 6, run.hero.y, 0, []);
    run.hero.fury = 0;
    const aps = run.stats.attackSpeedMult;

    // Act
    run.tick();

    // Assert
    expect(run.hero.fury).toBeCloseTo(run.stats.furyMax * T('fury').furyFill!, 0);
    expect(run.stats.attackSpeedMult).toBeCloseTo(aps + (T('fury').mods?.attackSpeedInc ?? 0) / 100, 6);
  });

  it('sem chefe na tela, o gatilho "chefe" não deve disparar', () => {
    // Arrange
    const { run } = beltRun([{ type: 'fury', trigger: 'boss', at: 0.5 }]);
    run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 6, run.hero.y, 0, []);

    // Act
    run.tick();

    // Assert
    expect(run.hero.flasks[0]!.charges).toBe(flaskMax(run, 'fury'));
  });

  it('Guarda: absorve o dano até o volume da tabela', () => {
    // Arrange
    const { run } = beltRun([{ type: 'guard', trigger: 'life', at: 0.9 }]);
    run.hero.potions = 0;
    run.hero.hp = run.stats.life * 0.8;
    run.tick();
    const hp = run.hero.hp;
    const ward = run.stats.life * T('guard').ward!;

    // Act: um golpe marcado físico pequeno (cabe no escudo) e depois um enorme
    run.heroHit(1, 'phys', 'skeleton', 'normal', true, -1);
    const afterSmall = run.hero.hp;
    run.heroHit(run.stats.life * 10, 'phys', 'skeleton', 'normal', true, -1);

    // Assert
    expect(afterSmall).toBe(hp);
    expect(run.hero.ward).toBe(0);
    expect(run.hero.hp).toBeLessThan(hp);
    expect(ward).toBeGreaterThan(0);
  });

  it('Fúria cheia: o gatilho dispara quando a Fúria chega ao máximo em combate', () => {
    // Arrange: um monstro em alerta perto (fora de combate a Fúria cai)
    const { run } = beltRun([{ type: 'regen', trigger: 'furyFull', at: 0.5 }]);
    const i = run.mon.spawn('skeleton', 'normal', 5, run.hero.x + 2, run.hero.y, 0, []);
    run.mon.aggro[i] = 1;
    run.hero.fury = run.stats.furyMax;

    // Act
    run.tick();

    // Assert
    expect(run.hero.flasks[0]!.charges).toBe(flaskMax(run, 'regen') - 1);
    expect(potionFx(run)).toContain('regen');
  });

  it('não deve beber de novo enquanto o efeito da mesma poção dura', () => {
    // Arrange
    const { run } = beltRun([{ type: 'regen', trigger: 'life', at: 0.5 }]);
    run.hero.potions = 0;

    // Act: a vida continua baixa e passa a recarga, mas a Regeneração ainda está agindo
    for (let k = 0; k < (T('regen').cooldown + 1) / DT; k++) { run.hero.hp = run.stats.life * 0.3; run.tick(); }

    // Assert
    expect(T('regen').duration).toBeGreaterThan(T('regen').cooldown + 1);
    expect(run.hero.flasks[0]!.charges).toBe(flaskMax(run, 'regen') - 1);
  });

  it('vaga configurada além das que o cinto abre não deve beber', () => {
    // Arrange: cinto de 1 vaga, Regeneração configurada na 2ª
    const { run } = beltRun([{ type: null, trigger: 'life', at: 0.5 }, { type: 'regen', trigger: 'life', at: 0.5 }], 'rope_belt');
    run.hero.potions = 0;
    run.hero.hp = run.stats.life * 0.3;

    // Act
    run.tick();

    // Assert
    expect(potionFx(run)).toEqual([]);
  });

  it('vaga com tipo ou gatilho que os dados não têm mais fica parada (o save antigo não quebra)', () => {
    // Arrange
    const { run } = beltRun([{ type: 'poção-que-saiu', trigger: 'life', at: 0.5 }, { type: 'regen', trigger: 'gatilho-que-saiu', at: 0.5 }]);
    run.hero.potions = 0;
    run.hero.hp = run.stats.life * 0.2;

    // Act
    run.tick();

    // Assert
    expect(run.hero.flasks).toEqual([]);
    expect(potionFx(run)).toEqual([]);
  });

  it('matar um elite devolve carga também às poções do cinto', () => {
    // Arrange
    const { run } = beltRun([{ type: 'guard', trigger: 'life', at: 0.5 }]);
    run.hero.flasks[0]!.charges = 0;
    const i = run.mon.spawn('skeleton', 'elite', 5, run.hero.x + 3, run.hero.y, 0, []);

    // Act
    run.kill(i);

    // Assert
    expect(run.hero.flasks[0]!.charges).toBe(Math.min(flaskMax(run, 'guard'), DATA.config.potion.chargesOnKill.elite));
  });

  it('cargas extras de item (afixo de cinto) valem também para as poções do cinto', () => {
    // Arrange
    const { g, run } = beltRun([{ type: 'guard', trigger: 'life', at: 0.5 }]);

    // Act
    run.setStats(computeStats(g.char!, { extraMods: { potionCharges: 2 } }), run.skills, g.char!.ai);

    // Assert
    expect(run.hero.flasks[0]!.max).toBe(T('guard').charges + 2);
  });

  it('cargas das poções do cinto nunca passam do máximo nem ficam negativas', async () => {
    await fc.assert(fc.property(fc.array(fc.constantFrom('kill', 'elite', 'tick', 'hurt', 'fury'), { maxLength: 60 }), (steps) => {
      // Arrange
      const { run } = beltRun([{ type: 'regen', trigger: 'furyFull', at: 0.5 }, { type: 'guard', trigger: 'life', at: 0.7 }], 'plate_belt');

      // Act
      for (const s of steps) {
        if (s === 'kill' || s === 'elite') run.kill(run.mon.spawn('skeleton', s === 'elite' ? 'elite' : 'normal', 5, run.hero.x + 4, run.hero.y, 0, []));
        else if (s === 'hurt') run.hero.hp = Math.max(1, run.hero.hp - run.stats.life * 0.3);
        else if (s === 'fury') run.hero.fury = run.stats.furyMax;
        else run.tick();
      }

      // Assert
      for (const f of run.hero.flasks) {
        expect(f.charges).toBeGreaterThanOrEqual(0);
        expect(f.charges).toBeLessThanOrEqual(f.max);
      }
    }), { numRuns: 40 });
  });
});

// Helpers

/** Herói num mapa com cinto (por padrão o de 2 vagas) e as poções configuradas; sala vazia, vida e mana cheias. */
function beltRun(slots: PotionSlotConfig[], belt = 'plate_belt'): { g: Game; run: MapRun } {
  const g = makeGame();
  const c = g.char!;
  c.equipment.belt = makeItem({ baseId: belt, rarity: 0, ilvl: 30 });
  const ai: AiConfig = { ...c.ai, potions: slots };
  c.ai = ai;
  g.touch();
  g.tick();
  const run = g.run!;
  run.mon.clear();
  run.setStats(computeStats(c), run.skills, ai);
  run.hero.hp = run.stats.life;
  run.hero.leap = null;
  run.hero.buffs = [];
  run.fx = [];
  return { g, run };
}

function flaskMax(run: MapRun, type: string): number {
  return T(type).charges + Math.round(run.stats.mods.potionCharges);
}

function potionFx(run: MapRun): string[] {
  return run.fx.flatMap((f) => (f.t === 'potion' ? [f.kind] : []));
}
