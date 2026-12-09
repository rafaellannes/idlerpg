import { describe, expect, it } from 'vitest';
import { ALL_TEMPLATES } from '../../src/render/templates';

describe('templates de pixel art', () => {
  for (const [name, t] of Object.entries(ALL_TEMPLATES)) {
    it(`${name}: todas as linhas com a mesma largura`, () => {
      const w = t[0]?.length ?? 0;
      t.forEach((row, i) => expect(row.length, `linha ${i}`).toBe(w));
    });
  }

  it('cores por sprite ficam no limite de 12 (paleta do personagem)', () => {
    for (const [name, t] of Object.entries(ALL_TEMPLATES)) {
      const used = new Set(t.join('').replace(/\./g, '').split(''));
      expect(used.size, name).toBeLessThanOrEqual(12);
    }
  });
});
