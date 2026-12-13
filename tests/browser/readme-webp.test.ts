import { describe, expect, it } from 'vitest';
import { animatedWebp, frameDelta, type AnimFrame, type Rgba } from '../../scripts/readme/webp';

/** O caminho das capturas do README no Chromium: canvas → WebP sem perda → contêiner animado → ImageDecoder. */
async function still(rect: Rgba): Promise<Uint8Array> {
  const c = document.createElement('canvas');
  c.width = rect.w;
  c.height = rect.h;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rect.data), rect.w, rect.h), 0, 0);
  const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/webp', 1));
  return new Uint8Array(await blob.arrayBuffer());
}

function scene(w: number, h: number, t: number): Rgba {
  // fundo de "sala" com textura fixa e um "sprite" 6×5 que anda, como um quadro da arena
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const sprite = x >= 3 + t * 3 && x < 9 + t * 3 && y >= 4 && y < 9;
      data.set(sprite ? [240, 122, 36, 255] : [(x * 13) & 255, (y * 29) & 255, ((x ^ y) * 7) & 255, 255], i);
    }
  }
  return { w, h, data };
}

describe('WebP animado do README', () => {
  it('o Chromium decodifica cada quadro igual ao original, com o tempo de cada um', async () => {
    // Arrange
    const w = 32;
    const h = 18;
    const originals = [0, 1, 2, 3].map((t) => scene(w, h, t));
    const frames: AnimFrame[] = [];
    let shown: Rgba | null = null;
    for (const [i, f] of originals.entries()) {
      const d = frameDelta(shown, f);
      frames.push({ webp: await still(d.rect), x: d.x, y: d.y, w: d.rect.w, h: d.rect.h, ms: 60 + i * 10 });
      shown = d.shown;
    }

    // Act
    const file = animatedWebp(frames, w, h);
    const dec = new ImageDecoder({ data: file, type: 'image/webp' });
    await dec.tracks.ready;

    // Assert
    expect(dec.tracks.selectedTrack?.frameCount).toBe(4);
    for (const [i, f] of originals.entries()) {
      const { image } = await dec.decode({ frameIndex: i });
      const c = new OffscreenCanvas(w, h);
      const g = c.getContext('2d')!;
      g.drawImage(image, 0, 0);
      expect(new Uint8Array(g.getImageData(0, 0, w, h).data.buffer)).toEqual(f.data);
      expect(image.duration).toBe((60 + i * 10) * 1000);
    }
  });
});
