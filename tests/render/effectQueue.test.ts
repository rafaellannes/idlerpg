import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { type FxEntry, stepEffects } from '../../src/render/feel';

/** Fila como a da arena: `retire` termina os mais antigos na hora (o que a arena faz quando a fila enche). */
function queue() {
  const list: FxEntry[] = [];
  const doneCount = new Map<FxEntry, number>();
  const retire = (n: number) => {
    for (const e of list.splice(0, n)) { e.step(1, 0); e.done?.(); }
  };
  const add = (life: number, onDone?: () => void): FxEntry => {
    const e: FxEntry = { t: 0, life, step: () => undefined };
    e.done = () => { doneCount.set(e, (doneCount.get(e) ?? 0) + 1); onDone?.(); };
    list.push(e);
    doneCount.set(e, 0);
    return e;
  };
  return { list, doneCount, retire, add };
}

describe('stepEffects', () => {
  it('deve terminar cada efeito uma vez só quando o fim de um deles aposenta os mais antigos (estouro da Pira na fila cheia)', () => {
    // Arrange: três antigos de vida longa e, no fim da fila, um curto cujo fim abre efeitos e enche a fila
    const q = queue();
    const old = [q.add(5), q.add(5), q.add(5)];
    const trigger = q.add(0.1, () => { q.retire(2); q.add(1); });

    // Act
    stepEffects(q.list, 0.2);

    // Assert
    expect(q.doneCount.get(trigger)).toBe(1);
    expect(q.doneCount.get(old[0]!)).toBe(1);
    expect(q.doneCount.get(old[1]!)).toBe(1);
    expect(q.doneCount.get(old[2]!)).toBe(0);
    expect(q.list).toContain(old[2]);
    expect(q.list).not.toContain(trigger);
  });

  it('deve chamar o fim de todo efeito exatamente uma vez, com fins que aposentam e abrem efeitos', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ life: fc.double({ min: 0.01, max: 1, noNaN: true }), retire: fc.nat(4), spawn: fc.nat(2) }), { minLength: 1, maxLength: 30 }),
        fc.double({ min: 0.01, max: 0.5, noNaN: true }),
        (specs, dt) => {
          // Arrange
          const q = queue();
          for (const sp of specs) {
            q.add(sp.life, () => {
              q.retire(sp.retire);
              for (let k = 0; k < sp.spawn; k++) q.add(0.05);
            });
          }

          // Act
          for (let f = 0; f < 200 && q.list.length > 0; f++) stepEffects(q.list, dt);

          // Assert
          expect(q.list).toHaveLength(0);
          for (const n of q.doneCount.values()) expect(n).toBe(1);
        },
      ),
    );
  });
});
