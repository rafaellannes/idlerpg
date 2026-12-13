import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BURST_GAP, pick, retime } from '../../scripts/readme/tempo';

describe('retime', () => {
  it('should spread a burst evenly up to the start of the next burst', () => {
    // Arrange: seis quadros a 1 ms um do outro, depois a rajada seguinte 130 ms depois do começo
    const shots = [...burst(0, 6, 1), ...burst(130, 6, 1)];

    // Act
    const out = retime(shots);

    // Assert
    expect(out.slice(0, 6).map((s) => s.t)).toEqual([0, 1, 2, 3, 4, 5].map((i) => expect.closeTo((i * 130) / 6, 9)));
  });

  it('should give the last burst the mean step of the earlier ones', () => {
    // Arrange
    const shots = [...burst(0, 5, 2), ...burst(100, 5, 2), ...burst(200, 3, 2)];

    // Act
    const out = retime(shots);

    // Assert: 10 quadros em 200 ms antes da última rajada, passo de 20 ms
    expect(out.slice(10).map((s) => s.t)).toEqual([200, 220, 240]);
  });

  it('should leave frames that already arrive one by one where they are', () => {
    // Arrange
    const shots = [0, 50, 100, 150, 200].map((t, i) => ({ t, id: i }));

    // Act
    const out = retime(shots);

    // Assert
    expect(out).toEqual(shots);
  });

  it('should not change the frames it receives', () => {
    // Arrange
    const shots = [...burst(0, 4, 1), ...burst(90, 4, 1)];
    const before = structuredClone(shots);

    // Act
    retime(shots);

    // Assert
    expect(shots).toEqual(before);
  });

  it('should always keep the frames in arrival order, with times that never go back', async () => {
    await fc.assert(fc.property(burstsArb(), (shots) => {
      // Act
      const out = retime(shots);

      // Assert
      expect(out.map((s) => s.id)).toEqual(shots.map((s) => s.id));
      for (let i = 1; i < out.length; i++) expect(out[i]!.t).toBeGreaterThanOrEqual(out[i - 1]!.t);
    }));
  });

  it('should always keep the time of the first frame of every burst', async () => {
    await fc.assert(fc.property(burstsArb(), (shots) => {
      // Arrange
      const starts = shots.filter((s, i) => i === 0 || s.t - shots[i - 1]!.t > BURST_GAP);

      // Act
      const out = retime(shots);

      // Assert
      for (const s of starts) expect(out[s.id]!.t).toBe(s.t);
    }));
  });

  it('should always end each burst before the next one begins', async () => {
    await fc.assert(fc.property(burstsArb(), (shots) => {
      // Act
      const out = retime(shots);

      // Assert
      for (let i = 1; i < shots.length; i++) {
        if (shots[i]!.t - shots[i - 1]!.t > BURST_GAP) expect(out[i - 1]!.t).toBeLessThan(out[i]!.t);
      }
    }));
  });
});

describe('pick', () => {
  it('should take frames on a regular grid of the asked rate', () => {
    // Arrange: um quadro a cada 22 ms durante 1 s
    const shots = Array.from({ length: 46 }, (_, i) => ({ t: i * 22 }));

    // Act
    const out = pick(shots, 16, 0, Infinity);

    // Assert
    expect(out).toHaveLength(17);
    for (const f of out.slice(0, -1)) expect(Math.abs(f.ms - 62.5)).toBeLessThanOrEqual(22);
  });

  it('should keep every frame when they are sparser than the grid', () => {
    // Arrange
    const shots = [0, 100, 200, 300].map((t) => ({ t }));

    // Act
    const out = pick(shots, 16, 0, Infinity);

    // Assert
    expect(out.map((f) => f.shot.t)).toEqual([0, 100, 200, 300]);
  });

  it('should only take frames between from and from + len', () => {
    // Arrange
    const shots = Array.from({ length: 30 }, (_, i) => ({ t: i * 50 }));

    // Act
    const out = pick(shots, 20, 300, 500);

    // Assert
    expect(out[0]!.shot.t).toBe(300);
    expect(out.at(-1)!.shot.t).toBe(800);
  });

  it('should keep the rate of a bursty screencast once the bursts are spread', () => {
    // Arrange: 2 s de rajadas de seis quadros (1 ms entre eles) a cada 130 ms, como o Chromium entrega
    const shots = Array.from({ length: 16 }, (_, k) => burst(k * 130, 6, 1)).flat();

    // Act
    const raw = pick(shots, 16, 0, Infinity);
    const spread = pick(retime(shots), 16, 0, Infinity);

    // Assert: pelo horário cru sobra um quadro por rajada
    expect(raw.length).toBeLessThan(18);
    expect(spread.length).toBeGreaterThanOrEqual(32);
  });

  it('should never take a frame twice and always keep their order', async () => {
    await fc.assert(fc.property(fc.array(fc.nat(), { minLength: 1 }), fc.integer({ min: 1, max: 60 }), (gaps, fps) => {
      // Arrange
      let t = 0;
      const shots = gaps.map((g, id) => ({ t: (t += g), id }));

      // Act
      const out = pick(shots, fps, 0, Infinity);

      // Assert
      const ids = out.map((f) => f.shot.id);
      expect(ids).toEqual([...new Set(ids)].toSorted((a, b) => a - b));
    }));
  });

  it('should always keep every frame when frames are farther apart than one grid step', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: 63 }), { minLength: 1 }), (gaps) => {
      // Arrange: a 16 por segundo o passo é de 62,5 ms; vãos de qualquer tamanho acima dele
      let t = 0;
      const shots = [{ t: 0 }, ...gaps.map((g) => ({ t: (t += g) }))];

      // Act
      const out = pick(shots, 16, 0, Infinity);

      // Assert
      expect(out.map((f) => f.shot)).toEqual(shots);
    }));
  });

  it('should always give each frame the time until the next one', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 200 }), { minLength: 2 }), (gaps) => {
      // Arrange
      let t = 0;
      const shots = gaps.map((g) => ({ t: (t += g) }));

      // Act
      const out = pick(shots, 16, 0, Infinity);

      // Assert
      for (let i = 0; i + 1 < out.length; i++) expect(out[i]!.ms).toBe(out[i + 1]!.shot.t - out[i]!.shot.t);
    }));
  });
});

// Helpers

/** Uma rajada: `n` quadros a partir de `t0`, a `dt` ms um do outro. */
function burst(t0: number, n: number, dt: number): { t: number }[] {
  return Array.from({ length: n }, (_, i) => ({ t: t0 + i * dt }));
}

/** Rajadas como as do screencast: horários dentro da rajada que até voltam um pouco, e vãos maiores que BURST_GAP. */
function burstsArb(): fc.Arbitrary<{ t: number; id: number }[]> {
  const inside = fc.array(fc.integer({ min: -5, max: BURST_GAP }));
  return fc.array(fc.tuple(fc.nat(), inside), { minLength: 1 }).map((bursts) => {
    const out: { t: number; id: number }[] = [];
    let t = 0;
    for (const [extra, steps] of bursts) {
      t += out.length ? BURST_GAP + 1 + extra : 0;
      out.push({ t, id: out.length });
      for (const d of steps) out.push({ t: (t += d), id: out.length });
    }
    return out;
  });
}
