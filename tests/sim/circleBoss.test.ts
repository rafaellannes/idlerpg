import { describe, expect, it } from 'vitest';
import { DATA } from '../../src/sim/data';
import { buildMapPlan, contentFor } from '../../src/sim/map';
import { EV_NONE, MonsterPool } from '../../src/sim/monsters';

describe('chefe nos Círculos (piso de vida)', () => {
  it('no Círculo, o chefe do Pátio leva o piso de vida do Círculo (todas as zonas têm o mesmo nível lá)', () => {
    // Arrange
    const floor = DATA.zones.circles[0]!.bossHp!;

    // Act
    const plan = buildMapPlan(contentFor('z1', 1, 0, 7), 7);
    const boss = plan.rooms.flatMap((r) => r.packs).find((p) => p.tier === 'boss')!;

    // Assert
    expect(boss.hpFloor).toBe(floor);
  });

  it('na campanha o chefe não ganha piso', () => {
    // Act
    const plan = buildMapPlan(contentFor('z1', 0, 0, 7), 7);
    const boss = plan.rooms.flatMap((r) => r.packs).find((p) => p.tier === 'boss')!;

    // Assert
    expect(boss.hpFloor).toBeUndefined();
  });

  it('o piso sobe a vida do chefe fraco até a de um chefe com aquele multiplicador', () => {
    // Arrange
    const m = new MonsterPool(4);
    const jailer = DATA.monsters.bosses.find((b) => b.id === 'jailer')!;
    const forge = DATA.monsters.bosses.find((b) => b.id === 'forge_master')!;

    // Act
    const a = m.spawn('jailer', 'boss', 38, 5, 5, 0, [], EV_NONE, forge.hp);
    const b = m.spawn('forge_master', 'boss', 38, 8, 5, 1, []);

    // Assert
    expect(jailer.hp).toBeLessThan(forge.hp);
    expect(m.maxHp[a]).toBeCloseTo(m.maxHp[b]!, 3);
  });
});
