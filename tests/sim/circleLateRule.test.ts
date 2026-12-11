import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import type { MapRun } from '../../src/sim/combat';
import type { Game } from '../../src/sim/game';
import { circleRule, lateRule } from '../../src/sim/circleRules';
import { buildState } from '../../src/sim/snapshot';
import { makeGame } from './helpers';

const N = DATA.circleRules.late.afterMaps;
/** Círculos que ganham uma segunda regra no meio. */
const LATE = DATA.circleRules.late.byCircle.flatMap((id, i) => (id ? [{ n: i + 1, id }] : []));
const EFFECTS = ['rally', 'deathBurst', 'deathPool', 'hitAdds', 'ward', 'haste', 'bossAbility'] as const;

describe('segunda regra do Círculo (dados)', () => {
  it('should give the Circles from III to X a second rule', () => {
    expect(LATE.map((l) => l.n)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('should only add effects the base rule of that Circle does not have', () => {
    for (const { n, id } of LATE) {
      const base = circleRule({ circle: n, lair: false })!;
      const late = DATA.circleRuleById.get(id)!;
      expect(EFFECTS.filter((e) => base[e] !== undefined && late[e] !== undefined), `Círculo ${n}`).toEqual([]);
    }
  });
});

describe('circleRule com a segunda regra', () => {
  it('should add the second rule to the base one only when the content is late', () => {
    // Arrange
    const { n, id } = LATE[0]!;
    const late = DATA.circleRuleById.get(id)!;
    const base = circleRule({ circle: n, lair: false })!;

    // Act
    const both = circleRule({ circle: n, lair: false, late: true })!;

    // Assert
    for (const e of EFFECTS) expect(both[e], e).toEqual(late[e] ?? base[e]);
    expect(lateRule({ circle: n, lair: false })?.id).toBe(id);
    expect(lateRule({ circle: 1, lair: false })).toBeNull();
    expect(lateRule({ circle: n, lair: true })).toBeNull();
  });
});

describe('Game: segunda regra no meio do Círculo', () => {
  it('should count the maps cleared in each Circle', () => {
    const g = inCircle(LATE[0]!.n);

    completeMap(g);
    completeMap(g);

    expect(g.char!.progress.circleMaps).toEqual({ [String(LATE[0]!.n)]: 2 });
  });

  it('should add the second rule after the set number of maps and tell it once', () => {
    // Arrange
    const g = inCircle(LATE[0]!.n);
    const { id } = LATE[0]!;
    g.char!.progress.circleMaps[String(LATE[0]!.n)] = N - 1;

    // Act: o mapa N ainda é sem a segunda regra; o seguinte já tem
    g.startMap();
    const before = g.run!.plan.content.late;
    g.char!.progress.circleMaps[String(LATE[0]!.n)] = N;
    g.startMap();
    g.startMap();

    // Assert
    expect(before).toBeFalsy();
    expect(g.run!.plan.content.late).toBe(true);
    expect(g.toasts.filter((t) => t.key === `toast.rule.${id}`)).toHaveLength(1);
  });

  it('should show in the Mapas window the second rule and how many maps are left', () => {
    const g = inCircle(LATE[0]!.n);
    g.char!.progress.circleMaps[String(LATE[0]!.n)] = N - 3;
    const view = () => buildState(g, []).maps!.circles;

    expect(view()[LATE[0]!.n - 1]!.late).toMatchObject({ rule: LATE[0]!.id, mapsLeft: 3 });
    expect(view()[0]!.late).toBeNull();
    g.char!.progress.circleMaps[String(LATE[0]!.n)] = N + 5;
    expect(view()[LATE[0]!.n - 1]!.late!.mapsLeft).toBe(0);
  });
});

// Helpers

function inCircle(n: number): Game {
  const g = makeGame();
  const c = g.char!;
  c.progress.circles = true;
  c.mapChoice = { zone: 'z1', circle: n };
  c.autoMode = 'repeat';
  g.toasts.length = 0;
  return g;
}

function completeMap(g: Game): void {
  g.startMap();
  (g as unknown as { onComplete(run: MapRun): void }).onComplete(g.run!);
}

