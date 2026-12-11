import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { type TrigLike, TRIG_MERGE_RADIUS, groupTrigs } from '../../src/render/trigGroup';

const trig = (e: string, x: number, y: number, d: number, extra: Partial<TrigLike> = {}): TrigLike =>
  ({ e, x, y, r: 1, d, el: 'phys', ...extra });

describe('groupTrigs', () => {
  it('deve juntar estouros do mesmo tipo colados num só, com o elo mais fundo e a contagem', () => {
    // Arrange: três explosões no mesmo lugar (elos 1, 3 e 2) e uma longe
    const list = [trig('explode', 5, 5, 1), trig('explode', 5.3, 5.2, 3), trig('explode', 4.8, 5.1, 2), trig('explode', 12, 5, 1)];

    // Act
    const out = groupTrigs(list, 24);

    // Assert
    expect(out).toHaveLength(2);
    expect(out[0]!.e.d).toBe(3);
    expect(out[0]!.n).toBe(3);
    expect(out[1]!.n).toBe(1);
  });

  it('deve desenhar primeiro os elos mais fundos quando passa do teto (o fim da cadeia é o que importa)', () => {
    // Arrange: 30 estouros espalhados, elos 0 a 8
    const list = Array.from({ length: 30 }, (_, i) => trig('explode', i * 3, 0, i % 9));

    // Act
    const out = groupTrigs(list, 10);

    // Assert
    expect(out).toHaveLength(10);
    // Elos 6, 7 e 8 (3 de cada) entram todos; o 10º é um do elo 5.
    expect(out.filter((g) => g.e.d >= 6)).toHaveLength(9);
    expect(Math.min(...out.map((g) => g.e.d))).toBe(5);
  });

  it('não deve juntar tipos, elementos ou notáveis diferentes, nem raios (cada um tem o seu caminho)', () => {
    // Arrange
    const list = [
      trig('explode', 5, 5, 1), trig('shockwave', 5, 5, 1), trig('explode', 5, 5, 1, { el: 'fire' }),
      trig('explode', 5, 5, 1, { src: 'node_hemorrhage' }), trig('arc', 5, 5, 1, { pts: [5, 5, 6, 6] }), trig('arc', 5, 5, 1, { pts: [5, 5, 4, 4] }),
    ];

    // Act
    const out = groupTrigs(list, 24);

    // Assert
    expect(out).toHaveLength(6);
  });

  it('deve respeitar o teto, contar todo evento uma vez e nunca juntar além do raio', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ e: fc.constantFrom('explode', 'shockwave', 'shards'), x: fc.double({ min: 0, max: 20, noNaN: true }),
          y: fc.double({ min: 0, max: 12, noNaN: true }), d: fc.integer({ min: 0, max: 8 }) }), { maxLength: 120 }),
        fc.integer({ min: 1, max: 40 }),
        (raw, max) => {
          // Arrange
          const list = raw.map((t) => trig(t.e, t.x, t.y, t.d));

          // Act
          const all = groupTrigs(list, 1e9);
          const cut = groupTrigs(list, max);

          // Assert
          expect(all.reduce((s, g) => s + g.n, 0)).toBe(list.length);
          expect(cut.length).toBe(Math.min(max, all.length));
          for (const g of all) {
            expect(Math.abs(g.e.x - g.x)).toBeLessThanOrEqual(TRIG_MERGE_RADIUS);
            expect(Math.abs(g.e.y - g.y)).toBeLessThanOrEqual(TRIG_MERGE_RADIUS);
          }
        },
      ),
    );
  });
});
