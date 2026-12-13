import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { animatedWebp, frameDelta, riffChunks, upscale, type AnimFrame, type Rgba } from '../../scripts/readme/webp';

function solid(w: number, h: number, rgb: [number, number, number]): Rgba {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([...rgb, 255], i * 4);
  return { w, h, data };
}

function withPixel(img: Rgba, x: number, y: number, rgb: [number, number, number]): Rgba {
  const data = new Uint8Array(img.data);
  data.set([...rgb, 255], (y * img.w + x) * 4);
  return { w: img.w, h: img.h, data };
}

/** Um WebP parado de mentira: o contêiner só copia os blocos, então basta a forma RIFF com um VP8L. */
function fakeStill(payload: number[]): Uint8Array {
  const body = [0x56, 0x50, 0x38, 0x4c, payload.length, 0, 0, 0, ...payload, ...(payload.length % 2 ? [0] : [])];
  const out = new Uint8Array(12 + body.length);
  out.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(out.buffer).setUint32(4, 4 + body.length, true);
  out.set([0x57, 0x45, 0x42, 0x50], 8);
  out.set(body, 12);
  return out;
}

/** Aplica o quadro como o decodificador faz (mistura alfa 0/255) sobre a tela. */
function compose(screen: Rgba, d: ReturnType<typeof frameDelta>): Rgba {
  const data = new Uint8Array(screen.data);
  for (let y = 0; y < d.rect.h; y++) {
    for (let x = 0; x < d.rect.w; x++) {
      const o = (y * d.rect.w + x) * 4;
      if (d.rect.data[o + 3] === 255) data.set(d.rect.data.subarray(o, o + 4), ((d.y + y) * screen.w + d.x + x) * 4);
    }
  }
  return { w: screen.w, h: screen.h, data };
}

describe('frameDelta', () => {
  it('o primeiro quadro vai inteiro e opaco', () => {
    // Arrange
    const cur = solid(4, 3, [10, 20, 30]);

    // Act
    const d = frameDelta(null, cur);

    // Assert
    expect([d.x, d.y, d.rect.w, d.rect.h, d.changed]).toEqual([0, 0, 4, 3, 12]);
    expect(d.rect.data.filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true);
  });

  it('quadro igual vira um 2×2 transparente', () => {
    // Arrange
    const a = solid(6, 6, [1, 2, 3]);

    // Act
    const d = frameDelta(a, solid(6, 6, [1, 2, 3]));

    // Assert
    expect([d.rect.w, d.rect.h, d.changed]).toEqual([2, 2, 0]);
    expect(d.rect.data.every((v) => v === 0)).toBe(true);
  });

  it('um pixel mudado: retângulo com canto par, só ele opaco', () => {
    // Arrange
    const a = solid(8, 8, [0, 0, 0]);
    const b = withPixel(a, 5, 3, [200, 100, 50]);

    // Act
    const d = frameDelta(a, b);

    // Assert: o canto desce para (4, 2); o pixel fica em (1, 1) do retângulo
    expect([d.x, d.y, d.rect.w, d.rect.h]).toEqual([4, 2, 2, 2]);
    expect([...d.rect.data.subarray(12, 16)]).toEqual([200, 100, 50, 255]);
    expect(d.rect.data.filter((_, i) => i % 4 === 3 && d.rect.data[i] === 255)).toHaveLength(1);
  });

  it('com fuzz, a mudança pequena fica como estava, e a deriva não acumula', () => {
    // Arrange: o pixel sobe de 5 em 5; tolerância 6
    const f0 = solid(2, 2, [100, 100, 100]);
    const f1 = withPixel(f0, 0, 0, [105, 105, 105]);
    const f2 = withPixel(f0, 0, 0, [110, 110, 110]);

    // Act
    const d1 = frameDelta(f0, f1, 6);
    const d2 = frameDelta(d1.shown, f2, 6);

    // Assert: 105 contra 100 fica; 110 contra o que está na tela (100) passa de 6 e entra
    expect(d1.changed).toBe(0);
    expect(d2.changed).toBe(1);
    expect([...d2.shown.data.subarray(0, 3)]).toEqual([110, 110, 110]);
  });

  it('sem fuzz, compor os quadros na tela devolve cada quadro exato (propriedade)', () => {
    const px = fc.tuple(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }));
    const frame = fc.array(px, { minLength: 15, maxLength: 15 }).map((cells) => {
      const data = new Uint8Array(60);
      cells.forEach((c, i) => data.set([...c, 255], i * 4));
      return { w: 5, h: 3, data } satisfies Rgba;
    });
    fc.assert(fc.property(fc.array(frame, { minLength: 1, maxLength: 6 }), (frames) => {
      // Arrange
      let shown: Rgba | null = null;
      let screen = solid(5, 3, [0, 0, 0]);

      for (const f of frames) {
        // Act
        const d = frameDelta(shown, f);
        screen = compose(screen, d);
        shown = d.shown;

        // Assert
        expect(screen.data).toEqual(f.data);
      }
    }));
  });
});

describe('upscale', () => {
  const imgArb = fc.record({ w: fc.integer({ min: 1, max: 6 }), h: fc.integer({ min: 1, max: 6 }) }).chain(({ w, h }) =>
    fc.uint8Array({ minLength: w * h * 4, maxLength: w * h * 4 }).map((data): Rgba => ({ w, h, data })));

  it('cada pixel vira um bloco k×k da mesma cor, sem mistura com o vizinho (propriedade)', () => {
    fc.assert(fc.property(imgArb, fc.integer({ min: 1, max: 4 }), (img, k) => {
      const big = upscale(img, k);
      expect(big.w).toBe(img.w * k);
      expect(big.h).toBe(img.h * k);
      for (let y = 0; y < big.h; y++) for (let x = 0; x < big.w; x++) {
        const src = (Math.floor(y / k) * img.w + Math.floor(x / k)) * 4;
        const dst = (y * big.w + x) * 4;
        expect([...big.data.subarray(dst, dst + 4)]).toEqual([...img.data.subarray(src, src + 4)]);
      }
    }));
  });

  it('um pixel isolado ocupa só o seu bloco', () => {
    const big = upscale(withPixel(solid(3, 2, [0, 0, 0]), 1, 1, [200, 10, 20]), 2);
    const red = (x: number, y: number) => big.data[(y * big.w + x) * 4] === 200;
    expect([red(2, 2), red(3, 2), red(2, 3), red(3, 3)]).toEqual([true, true, true, true]);
    expect([red(1, 2), red(4, 2), red(2, 1), red(2, 4)].some(Boolean)).toBe(false);
  });

  it('fator 1 devolve a mesma imagem; fator quebrado, zero ou negativo é recusado', () => {
    const img = solid(2, 2, [1, 2, 3]);
    expect(upscale(img, 1)).toBe(img);
    for (const k of [0, -2, 1.5, Number.NaN]) expect(() => upscale(img, k)).toThrow(/inteiro/);
  });
});

describe('animatedWebp', () => {
  const frames: AnimFrame[] = [
    { webp: fakeStill([1, 2, 3]), x: 0, y: 0, w: 10, h: 6, ms: 66.6 },
    { webp: fakeStill([4, 5]), x: 4, y: 2, w: 2, h: 2, ms: 70 },
  ];

  it('monta VP8X com animação e alfa, ANIM em laço sem fim e um ANMF por quadro', () => {
    // Act
    const file = animatedWebp(frames, 10, 6);
    const chunks = riffChunks(file);

    // Assert
    expect(chunks.map(([n]) => n)).toEqual(['VP8X', 'ANIM', 'ANMF', 'ANMF']);
    const vp8x = chunks[0]![1];
    expect(vp8x[0]).toBe(0x12);
    expect(vp8x[4]! | (vp8x[5]! << 8) | (vp8x[6]! << 16)).toBe(9);
    expect(vp8x[7]! | (vp8x[8]! << 8) | (vp8x[9]! << 16)).toBe(5);
    expect([...chunks[1]![1]]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(new DataView(file.buffer).getUint32(4, true)).toBe(file.length - 8);
  });

  it('o ANMF guarda x/2, y/2, largura−1, altura−1, o tempo em ms e o desenho do quadro', () => {
    // Act
    const anmf = riffChunks(animatedWebp(frames, 10, 6)).filter(([n]) => n === 'ANMF').map(([, d]) => d);
    const u24 = (d: Uint8Array, o: number) => d[o]! | (d[o + 1]! << 8) | (d[o + 2]! << 16);

    // Assert
    const second = anmf[1]!;
    expect([u24(second, 0), u24(second, 3), u24(second, 6), u24(second, 9), u24(second, 12), second[15]]).toEqual([2, 1, 1, 1, 70, 0]);
    expect(u24(anmf[0]!, 12)).toBe(67);
    expect(String.fromCharCode(...second.subarray(16, 20))).toBe('VP8L');
    expect([...second.subarray(24, 26)]).toEqual([4, 5]);
  });

  it('recusa canto ímpar, quadro fora da tela e lista vazia', () => {
    expect(() => animatedWebp([{ ...frames[1]!, x: 3 }], 10, 6)).toThrow('par');
    expect(() => animatedWebp([{ ...frames[1]!, x: 8, w: 4 }], 10, 6)).toThrow('sai da tela');
    expect(() => animatedWebp([], 10, 6)).toThrow('sem quadros');
  });
});
