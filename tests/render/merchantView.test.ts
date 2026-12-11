import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import mercador from '../../src/assets/sprites/mercador.json';
import { MERCHANT_FPS, merchantFrame } from '../../src/render/merchantView';
import { NPC_ART } from '../../src/render/zoneArt';

const time = fc.double({ min: 0, max: 1e5, noNaN: true });
const count = fc.integer({ min: 1, max: 16 });

describe('merchantFrame', () => {
  it('sem chegada da heroína deve ficar no parado, com quadro dentro do clipe', () => {
    fc.assert(fc.property(time, count, count, (t, idleN, greetN) => {
      // Act
      const f = merchantFrame(t, null, idleN, greetN);

      // Assert
      expect(f.clip).toBe('idle');
      expect(f.i).toBeGreaterThanOrEqual(0);
      expect(f.i).toBeLessThan(idleN);
    }));
  });

  it('depois da chegada deve tocar o aceno do primeiro ao último quadro, uma vez, e voltar ao parado', () => {
    fc.assert(fc.property(time, count, count, (at, idleN, greetN) => {
      // Arrange: o meio de cada quadro do aceno, e logo depois do último
      const mid = (k: number) => at + (k + 0.5) / MERCHANT_FPS.greet;

      // Act
      const seq = Array.from({ length: greetN }, (_, k) => merchantFrame(mid(k), at, idleN, greetN));
      const after = merchantFrame(mid(greetN), at, idleN, greetN);

      // Assert
      expect(seq.map((f) => f.clip)).toEqual(Array.from({ length: greetN }, () => 'greet'));
      expect(seq.map((f) => f.i)).toEqual(Array.from({ length: greetN }, (_, k) => k));
      expect(after.clip).toBe('idle');
    }));
  });

  it('antes da chegada (relógio para trás) deve ficar no parado', () => {
    fc.assert(fc.property(time, fc.double({ min: 0.01, max: 50, noNaN: true }), count, count, (t, gap, idleN, greetN) => {
      expect(merchantFrame(t, t + gap, idleN, greetN).clip).toBe('idle');
    }));
  });
});

describe('atlas do Mercador (src/assets/sprites/mercador)', () => {
  it('deve ter o parado e o aceno ao sul, com os pés na âncora', () => {
    // Arrange: só os dados; a textura não importa para a conta dos quadros
    const data = mercador as { frames: Record<string, { anchor?: { x: number; y: number } }>; animations: Record<string, string[]> };

    // Act
    const idle = data.animations['parado/south'] ?? [];
    const greet = data.animations['aceno/south'] ?? [];

    // Assert
    expect(idle.length).toBeGreaterThanOrEqual(4);
    expect(greet.length).toBeGreaterThanOrEqual(4);
    for (const name of [...idle, ...greet]) {
      const a = data.frames[name]?.anchor;
      expect(a, name).toBeDefined();
      expect(a!.x).toBe(0.5);
      expect(a!.y).toBeGreaterThan(0.85);
    }
    expect(NPC_ART.merchant.data).toBe(mercador);
  });
});
