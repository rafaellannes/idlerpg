import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { HitStop, Trauma, shakeNoise } from '../../src/render/feel';

describe('Trauma', () => {
  it('deve tremer mais com dois golpes seguidos do que com um', () => {
    // Arrange
    const one = new Trauma();
    const two = new Trauma();

    // Act
    one.add(0.3);
    two.add(0.3);
    two.add(0.3);

    // Assert
    expect(two.amplitude()).toBeGreaterThan(one.amplitude());
  });

  it('deve crescer a amplitude com o quadrado do trauma', () => {
    // Arrange
    const half = new Trauma(1, 4);
    const full = new Trauma(1, 4);

    // Act
    half.add(0.5);
    full.add(1);

    // Assert
    expect([half.amplitude(), full.amplitude()]).toEqual([1, 4]);
  });

  it('deve acalmar até zero depois de um tempo', () => {
    // Arrange
    const t = new Trauma(1.5);
    t.add(0.8);

    // Act
    t.update(1);

    // Assert
    expect([t.value, t.offset(1)]).toEqual([0, 0]);
  });

  it('deve parar no teto do evento: mortes de elite numa horda não saturam a câmera, a morte do chefe ainda sacode', () => {
    // Arrange
    const t = new Trauma();

    // Act
    for (let i = 0; i < 50; i++) t.add(0.2, 0.4);
    const horde = t.value;
    t.add(0.8);

    // Assert
    expect([horde, t.value]).toEqual([0.4, 1]);
  });

  it('nunca deve passar do teto de eventos pequenos, por mais que se repitam', async () => {
    await fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 1 }), fc.double({ min: 0, max: 1, noNaN: true }), (adds, cap) => {
      // Arrange
      const t = new Trauma();

      // Act
      for (const a of adds) t.add(a, cap);

      // Assert
      expect(t.value).toBeLessThanOrEqual(cap);
    }));
  });

  it('nunca deve passar de 1 nem ficar abaixo de 0, qualquer que seja a sequência de eventos e quadros', async () => {
    await fc.assert(fc.property(fc.array(fc.tuple(fc.double({ noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }))), (steps) => {
      // Arrange
      const t = new Trauma();

      // Act
      for (const [add, dt] of steps) { t.add(add); t.update(dt); }

      // Assert
      expect(t.value).toBeGreaterThanOrEqual(0);
      expect(t.value).toBeLessThanOrEqual(1);
    }));
  });

  it('nunca deve mover a câmera mais que o deslocamento máximo', async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 5, noNaN: true }), fc.double({ noNaN: true }), (add, noise) => {
      // Arrange
      const t = new Trauma(1.5, 2.5);
      t.add(add);

      // Act
      const off = t.offset(noise);

      // Assert
      expect(Math.abs(off)).toBeLessThanOrEqual(2.5);
    }));
  });
});

describe('shakeNoise', () => {
  it('deve ficar entre -1 e 1 nos dois eixos', async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 1e5, noNaN: true }), fc.constantFrom(0 as const, 1 as const), (time, axis) => {
      // Act
      const n = shakeNoise(time, axis);

      // Assert
      expect(Math.abs(n)).toBeLessThanOrEqual(1);
    }));
  });
});

describe('HitStop', () => {
  it('deve congelar a arena pelo tempo pedido e depois soltar', () => {
    // Arrange
    const h = new HitStop();
    h.request(0.05, 0);

    // Act
    const frozen = [h.step(0.016), h.step(0.016), h.step(0.016), h.step(0.016), h.step(0.016)];

    // Assert
    expect(frozen).toEqual([true, true, true, true, false]);
  });

  it('deve ficar com a pausa mais longa em vez de somar pausas pedidas juntas', () => {
    // Arrange
    const h = new HitStop();

    // Act
    h.request(0.03, 0);
    h.request(0.09, 0);
    h.request(0.06, 0);

    // Assert
    expect(h.remaining).toBe(0.09);
  });

  it('deve ignorar a mesma fonte dentro da recarga (críticos numa horda não travam a tela)', () => {
    // Arrange
    const h = new HitStop();

    // Act
    const first = h.request(0.045, 1.0, 'crit', 0.4);
    const again = h.request(0.045, 1.2, 'crit', 0.4);
    const later = h.request(0.045, 1.5, 'crit', 0.4);

    // Assert
    expect([first, again, later]).toEqual([true, false, true]);
  });

  it('nunca deve ficar parada mais que o maior pedido', async () => {
    await fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 0.2, noNaN: true }), { minLength: 1 }), (reqs) => {
      // Arrange
      const h = new HitStop();
      for (const r of reqs) h.request(r, 0);

      // Act
      let frozenFor = 0;
      while (h.step(0.001)) frozenFor += 0.001;

      // Assert
      expect(frozenFor).toBeLessThanOrEqual(Math.max(...reqs) + 0.001 + 1e-9); // o último quadro passa no máximo um passo
    }));
  });
});
