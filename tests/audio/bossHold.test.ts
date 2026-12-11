import { describe, expect, it } from 'vitest';
import { BOSS_LOOT_HOLD, bossHold } from '../../src/audio/layers';
import { MON_FPS } from '../../src/render/monsterAnim';

describe('bossHold (o som do drop espera a morte do chefe)', () => {
  it('deve segurar só os sons de drop, pelo tempo que falta', () => {
    // Arrange / Act
    const held = [bossHold('drop2', 0.5), bossHold('drop3', 0.5), bossHold('boss', 0.5), bossHold('hit', 0.5), bossHold('drop2', -1)];

    // Assert
    expect(held).toEqual([0.5, 0.5, 0, 0, 0]);
  });

  it('deve durar pelo menos o clipe de morte de 8 quadros', () => {
    expect(BOSS_LOOT_HOLD).toBeGreaterThanOrEqual(8 / MON_FPS.morte);
  });
});
