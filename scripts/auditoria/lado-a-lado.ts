/**
 * Capturas lado a lado (antes | depois), recortadas e ampliadas sem suavizar, para comparar efeitos no tamanho do jogo.
 * Uso:
 *   npx tsx scripts/auditoria/lado-a-lado.ts <saida.png> <x> <y> <w> <h> <zoom> <img1.png> [img2.png ...]
 * Cada imagem é recortada no mesmo retângulo (x, y, w, h), ampliada `zoom` vezes (vizinho mais próximo) e posta lado a
 * lado com 4 px de separação. Com w = 0 usa a imagem inteira.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

function crop(src: PNG, x: number, y: number, w: number, h: number, zoom: number): PNG {
  const out = new PNG({ width: w * zoom, height: h * zoom });
  for (let oy = 0; oy < out.height; oy++) {
    for (let ox = 0; ox < out.width; ox++) {
      const sx = Math.min(src.width - 1, x + Math.floor(ox / zoom));
      const sy = Math.min(src.height - 1, y + Math.floor(oy / zoom));
      const si = (sy * src.width + sx) * 4;
      const oi = (oy * out.width + ox) * 4;
      out.data[oi] = src.data[si]!; out.data[oi + 1] = src.data[si + 1]!; out.data[oi + 2] = src.data[si + 2]!; out.data[oi + 3] = 255;
    }
  }
  return out;
}

function main(): void {
  const [outPath, xs, ys, ws, hs, zs, ...files] = process.argv.slice(2);
  if (!outPath || !files.length) throw new Error('uso: lado-a-lado.ts <saida> <x> <y> <w> <h> <zoom> <imagens...>');
  const imgs = files.map((f) => PNG.sync.read(readFileSync(f)));
  const first = imgs[0]!;
  const w0 = Number(ws);
  const [x, y, w, h] = w0 > 0 ? [Number(xs), Number(ys), w0, Number(hs)] : [0, 0, first.width, first.height];
  const zoom = Math.max(1, Number(zs));
  const parts = imgs.map((im) => crop(im, x, y, w, h, zoom));
  const gap = 4;
  const out = new PNG({ width: parts.reduce((a, p) => a + p.width, 0) + gap * (parts.length - 1), height: h * zoom });
  out.data.fill(0);
  for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
  let ox = 0;
  for (const p of parts) {
    for (let y = 0; y < p.height; y++) p.data.copy(out.data, (y * out.width + ox) * 4, y * p.width * 4, (y + 1) * p.width * 4);
    ox += p.width + gap;
  }
  writeFileSync(outPath, PNG.sync.write(out));
}
main();
