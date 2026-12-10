import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { MAX_VOICES, RisingPitch, VoicePool, semitones } from '../../src/audio/voices';

describe('VoicePool', () => {
  it('deve tocar até 12 sons ao mesmo tempo', () => {
    // Arrange
    const pool = new VoicePool();

    // Act
    const results = Array.from({ length: MAX_VOICES + 1 }, () => pool.admit(1, 0, 1).ok);

    // Assert
    expect(results.filter(Boolean)).toHaveLength(MAX_VOICES);
    expect(results.at(-1)).toBe(false);
  });

  it('deve trocar um golpe pelo som do chefe quando está cheio', () => {
    // Arrange
    const pool = new VoicePool(3);
    const hits = [pool.admit(1, 0, 1), pool.admit(1, 0, 1), pool.admit(3, 0, 1)];

    // Act
    const boss = pool.admit(5, 0.1, 1);

    // Assert
    expect(boss.ok).toBe(true);
    expect([hits[0]!.id, hits[1]!.id]).toContain(boss.evict);
  });

  it('deve liberar a vaga quando o som acaba', () => {
    // Arrange
    const pool = new VoicePool(1);
    pool.admit(1, 0, 0.05);

    // Act
    const later = pool.admit(1, 0.06, 0.1);

    // Assert
    expect([later.ok, later.evict]).toEqual([true, null]);
  });

  it('nunca deve passar do teto nem deixar um som menos importante cortar um mais importante', async () => {
    await fc.assert(fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 5 }), fc.double({ min: 0.01, max: 2, noNaN: true }))), (reqs) => {
      // Arrange
      const pool = new VoicePool(4);
      const prio = new Map<number, number>();
      let now = 0;

      for (const [p, dur] of reqs) {
        // Act
        now += 0.01;
        const r = pool.admit(p, now, now + dur);
        if (r.ok) prio.set(r.id, p);

        // Assert
        expect(pool.active(now)).toBeLessThanOrEqual(4);
        if (r.evict !== null) expect(prio.get(r.evict)!).toBeLessThan(p);
      }
    }));
  });
});

describe('RisingPitch', () => {
  it('deve subir um passo a cada abate dentro da janela e voltar ao tom base depois de uma pausa', () => {
    // Arrange
    const kills = new RisingPitch(1.6, 1, 12);

    // Act
    const tones = [kills.next(0), kills.next(0.5), kills.next(1.0), kills.next(4.0)];

    // Assert
    expect(tones).toEqual([0, 1, 2, 0]);
  });

  it('nunca deve passar do teto de semitons', async () => {
    await fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 0.5, noNaN: true })), (gaps) => {
      // Arrange
      const chain = new RisingPitch(0.6, 2, 12);
      let now = 0;

      for (const g of gaps) {
        // Act
        now += g;
        const st = chain.next(now);

        // Assert
        expect(st).toBeLessThanOrEqual(12);
      }
    }));
  });
});

describe('semitones', () => {
  it('deve dobrar a frequência em 12 semitons', () => {
    // Act + Assert
    expect(semitones(12)).toBe(2);
  });
});
