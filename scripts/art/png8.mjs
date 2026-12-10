// PNG com paleta (até 255 cores + transparente), sem dependência nova: zlib.crc32 do Node 22.
// Usado pelos atlas (heroína, kits de sala). As cores mais frequentes ficam; as outras vão para a mais próxima.
import { deflateSync, crc32 } from 'node:zlib';

/** frames: [{ px: Uint8Array RGBA }] → { colors: [[r,g,b]], index: Map(rgb → índice 1..255), merged } */
export function palette(frames) {
  const count = new Map();
  for (const f of frames) for (let k = 0; k < f.px.length; k += 4) if (f.px[k + 3] > 0) {
    const c = (f.px[k] << 16) | (f.px[k + 1] << 8) | f.px[k + 2];
    count.set(c, (count.get(c) ?? 0) + 1);
  }
  const keep = [...count.entries()].toSorted((a, b) => b[1] - a[1]).slice(0, 255).map(([c]) => c);
  const index = new Map(keep.map((c, i) => [c, i + 1]));
  const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  for (const c of count.keys()) {
    if (index.has(c)) continue;
    const [r, g, b] = rgb(c);
    let best = 0, bd = Infinity;
    keep.forEach((k, i) => { const [r2, g2, b2] = rgb(k); const d = 2 * (r - r2) ** 2 + 4 * (g - g2) ** 2 + 3 * (b - b2) ** 2; if (d < bd) { bd = d; best = i + 1; } });
    index.set(c, best);
  }
  return { colors: keep.map(rgb), index, merged: count.size - keep.length };
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

/** idx: um byte por pixel (0 = transparente). */
export function indexedPng(w, h, idx, colors) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const plte = Buffer.from([0, 0, 0, ...colors.flat()]);
  const trns = Buffer.from([0]); // só o índice 0 é transparente
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; idx.copy(raw, y * (w + 1) + 1, y * w, (y + 1) * w); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * PNG com paleta e transparência por cor (tRNS com o alfa de cada entrada): para luz em degraus (marca do chão), que
 * o indexedPng não guarda (lá só o índice 0 é transparente). colors: [[r,g,b,a]] (até 255; o índice 0 é o vazio).
 */
export function indexedPngAlpha(w, h, idx, colors) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const plte = Buffer.from([0, 0, 0, ...colors.flatMap((c) => [c[0], c[1], c[2]])]);
  const trns = Buffer.from([0, ...colors.map((c) => c[3])]);
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; idx.copy(raw, y * (w + 1) + 1, y * w, (y + 1) * w); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
