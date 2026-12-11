import { afterEach, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { MapRun, type FrameFx } from '../../src/sim/combat';
import { DATA } from '../../src/sim/data';
import { rollEvents } from '../../src/sim/events';
import { SwarmEvent } from '../../src/sim/events/swarm';
import { Game, newGameState } from '../../src/sim/game';
import { buildMapPlan, contentFor } from '../../src/sim/map';

/**
 * Sala de enxame (pedido do usuário: um elite que conjura os monstros menores da explosão, e ele é o desafio): crias
 * fracas e juntas, com teto de vivas e teto por mapa; matar o Conjurador encerra e paga.
 */
const S = DATA.events.special.swarm;
const saved = { chance: S.chance };
afterEach(() => { S.chance = saved.chance; });

const TICKS = (s: number): number => Math.ceil(s * DATA.config.tickRate) + 1;

function setup(seed: number) {
  const g = new Game(newGameState(1), { zoneLimit: Infinity });
  g.apply({ type: 'createChar', name: 'Enxame', skipCampaign: false });
  const plan = buildMapPlan(contentFor('z2', 0, 0, 1), seed);
  const event = SwarmEvent.create(seed, plan, new Set())!;
  const drops: number[] = [];
  const hooks = { onKill: () => undefined, onRestart: () => undefined, onComplete: () => undefined, onDeath: () => undefined, grant: () => undefined, onCast: () => undefined, ruptureChoice: () => 'ignore' as const, statsWith: () => g.stats(), dropFromEvent: (_r: MapRun, q: { items: number }) => { drops.push(q.items); } };
  const run = new MapRun(plan, g.stats(), [], g.char!.ai, hooks, [event]);
  run.roomIndex = event.room;
  run.mon.clear();
  run.fx = [];
  event.onRoomStart(run, event.room);
  const alive = (kind: string): number[] => {
    const out: number[] = [];
    for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i] && DATA.monsters.kinds[run.mon.kind[i]!]?.id === kind) out.push(i);
    return out;
  };
  const step = (ticks: number): FrameFx[] => {
    const fx: FrameFx[] = [];
    for (let t = 0; t < ticks; t++) {
      run.fx = [];
      event.onTick(run);
      fx.push(...run.fx);
    }
    return fx;
  };
  return { run, plan, event, drops, alive, step };
}

describe('SwarmEvent', () => {
  it('deve entrar com o Conjurador cercado das crias iniciais, no lugar dos grupos da sala', () => {
    // Arrange / Act
    const { plan, event, alive } = setup(7);

    // Assert
    expect(plan.rooms[event.room]!.packs).toEqual([]);
    expect(alive(S.leader)).toHaveLength(1);
    expect(alive(S.brood)).toHaveLength(S.initial);
  });

  it('deve avisar a conjuração e só depois fazer surgir as crias', () => {
    // Arrange
    const { step } = setup(7);

    // Act
    const before = step(TICKS(S.interval));
    const after = step(TICKS(S.cast));

    // Assert
    expect(before.some((f) => f.t === 'conjure')).toBe(true);
    expect(before.some((f) => f.t === 'brood')).toBe(false);
    expect(after.some((f) => f.t === 'brood')).toBe(true);
  });

  it('nunca deve passar do teto de vivas nem do teto de crias do mapa, com qualquer ritmo de mortes', () => {
    fc.assert(fc.property(fc.integer(), fc.array(fc.nat(30), { minLength: 1, maxLength: 12 }), (seed, kills) => {
      // Arrange
      const { run, alive, step } = setup(seed);
      let born = S.initial;

      // Act
      for (const k of kills) {
        for (const i of alive(S.brood).slice(0, k)) run.kill(i);
        for (const f of step(TICKS(S.interval + S.cast))) if (f.t === 'brood') born += f.n;
        expect(alive(S.brood).length).toBeLessThanOrEqual(S.maxAlive);
      }

      // Assert
      expect(born).toBeLessThanOrEqual(S.total);
    }), { numRuns: 25 });
  });

  it('deve parar de conjurar e pagar uma vez quando o Conjurador morre', () => {
    // Arrange
    const { run, drops, alive, step, event } = setup(7);

    // Act
    run.kill(alive(S.leader)[0]!);
    const fx = step(TICKS(S.interval * 3));

    // Assert
    expect(drops).toEqual([S.items]);
    expect(fx.some((f) => f.t === 'conjure' || f.t === 'brood')).toBe(false);
    expect(event.rewards()).toEqual([{ key: 'event.swarm', amount: S.items }]);
  });

  it('não deve conjurar enquanto o Conjurador está congelado', () => {
    // Arrange
    const { run, alive, step } = setup(7);
    run.mon.freezeT[alive(S.leader)[0]!] = 100;

    // Act
    const fx = step(TICKS(S.interval * 3));

    // Assert
    expect(fx.some((f) => f.t === 'conjure' || f.t === 'brood')).toBe(false);
  });
});

describe('sala de enxame no sorteio do mapa', () => {
  it('só deve aparecer do nível mínimo em diante, fora dos mapas de aprendizado e da sala do chefe', () => {
    S.chance = 1;
    fc.assert(fc.property(fc.integer(), fc.constantFrom('z1', 'z2', 'z4'), fc.boolean(), (seed, zone, gentle) => {
      // Arrange
      const plan = buildMapPlan(contentFor(zone, 0, 0, 1), seed, gentle, gentle);

      // Act
      const swarm = rollEvents(plan, () => 'ignore', false).find((e) => e.id === 'swarm');

      // Assert
      if (gentle || plan.content.level < S.minLevel || plan.content.lair) expect(swarm).toBeUndefined();
      else if (swarm) expect(plan.rooms[swarm.room]!.boss).toBeFalsy();
    }));
  });

  it('deve ter crias fracas: vida de 25% a 35% da média dos comuns e drop reduzido', () => {
    // Arrange
    const def = (id: string) => DATA.monsterById.get(id)!;
    const families = DATA.zones.zones.flatMap((z) => z.families);
    const mean = families.reduce((s, f) => s + def(f).hp, 0) / families.length;

    // Act
    const share = def(S.brood).hp / mean;

    // Assert
    expect(share).toBeGreaterThanOrEqual(0.25);
    expect(share).toBeLessThanOrEqual(0.35);
    expect(def(S.brood).loot).toBeLessThan(0.5);
  });
});

describe('SwarmEvent.view (contagem de crias no quadro)', () => {
  it('n conta as crias mortas e of é o teto do mapa; com o Conjurador morto, of vira o que surgiu, e a conta fecha', () => {
    fc.assert(fc.property(fc.integer(), fc.array(fc.nat(30), { minLength: 1, maxLength: 8 }), (seed, kills) => {
      // Arrange
      const { run, alive, step, event } = setup(seed);
      // Enxame na sala 0: o MapRun já abre a sala no construtor e o setup limpa os monstros depois (artefato do teste).
      fc.pre(event.room !== 0);
      let born = S.initial;
      let dead = 0;

      // Act + Assert (a cada leva, o quadro bate com a simulação)
      for (const k of kills) {
        for (const i of alive(S.brood).slice(0, k)) { run.kill(i); dead++; }
        for (const f of step(TICKS(S.interval + S.cast))) if (f.t === 'brood') born += f.n;
        const v = event.view(run)!;
        expect(v.n).toBe(dead);
        expect(v.of).toBe(S.total);
        expect(born - dead).toBe(alive(S.brood).length);
      }
      run.kill(alive(S.leader)[0]!);
      for (const i of alive(S.brood)) { run.kill(i); dead++; }
      const end = event.view(run)!;
      expect(end.of).toBe(born);
      expect(end.n).toBe(end.of);
    }), { numRuns: 20 });
  });

  it('a mesma semente e as mesmas mortes dão os mesmos números', () => {
    fc.assert(fc.property(fc.integer(), fc.array(fc.nat(20), { minLength: 1, maxLength: 6 }), (seed, kills) => {
      const play = (): { n?: number; of?: number }[] => {
        const { run, alive, step, event } = setup(seed);
        fc.pre(event.room !== 0);
        const out: { n?: number; of?: number }[] = [];
        for (const k of kills) {
          for (const i of alive(S.brood).slice(0, k)) run.kill(i);
          step(TICKS(S.interval + S.cast));
          const v = event.view(run)!;
          out.push({ n: v.n, of: v.of });
        }
        return out;
      };
      expect(play()).toEqual(play());
    }), { numRuns: 15 });
  });

  it('fora da sala do enxame não manda nada', () => {
    const { run, event } = setup(7);
    run.roomIndex = event.room + 1;
    expect(event.view(run)).toBeNull();
  });
});
