import { describe, expect, it } from 'vitest';
import { PRIORITY } from '../../src/audio/sfx';

describe('sons da forja', () => {
  it('deve dar ao T1 a prioridade mais alta, acima do golpe e dos afixos', () => {
    expect([PRIORITY.forgeT1 > PRIORITY.forge, PRIORITY.forgeT1 > PRIORITY.affix]).toEqual([true, true]);
  });
});
