import { describe, it, expect } from 'vitest';
import { botCrucibleStats } from '../../src/sim/bot';
import { simulate } from '../../src/sim/headless';

describe('simulate (npm run balance)', () => {
  // Sem o Crisol, o bot terminava 10 h com 10 a 25 mil de Cinza que quem joga gasta nele: a sobra medida não valia.
  it('should play with the Crisol so the leftover Cinza is the one the player sees', () => {
    const before = botCrucibleStats.fusions;

    simulate('living_wall', 2, 1, undefined, 2);

    expect(botCrucibleStats.fusions).toBeGreaterThan(before);
  }, 30_000);
});
