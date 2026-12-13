/**
 * Revisão de um WebP animado do README: o Chromium decodifica o arquivo (ImageDecoder, o mesmo caminho de uma página)
 * e grava, para o quadro pedido, o original guardado e o decodificado lado a lado, inteiros e com um trecho ampliado
 * sem suavizar. Confere também que todos os quadros abrem e quanto tempo o laço dura.
 *
 *   npx tsx scripts/readme/revisar.ts <cena> [quadro=0] [de=0] [passo=1] [escala=1] [trecho=x,y,l,a] [zoom=4] [arquivo=<cena>]
 *
 * quadro: o índice no WebP. de, passo e escala: os mesmos da codificação, para achar o quadro guardado que corresponde
 * (de + quadro × passo) e ampliá-lo como no arquivo. trecho: a parte ampliada, em pixels do WebP.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { withEncoder } from './capturar';
import { upscale } from './webp';

const [name, ...rest] = process.argv.slice(2);
if (!name) throw new Error('uso: revisar.ts <cena> [quadro=0] [de=0] [passo=1] [escala=1] [trecho=x,y,l,a] [zoom=4] [arquivo=nome]');
const args = new Map(rest.map((a) => {
  const [k, v] = a.split('=');
  if (!k || v === undefined || !['quadro', 'de', 'passo', 'escala', 'trecho', 'zoom', 'arquivo'].includes(k)) {
    throw new Error(`argumento inválido: ${a} (quadro, de, passo, escala, trecho, zoom, arquivo)`);
  }
  return [k, v] as const;
}));
const index = Number(args.get('quadro') ?? 0);
const zoom = Number(args.get('zoom') ?? 4);
const fileArg = args.get('arquivo');
const source = Number(args.get('de') ?? 0) + index * Number(args.get('passo') ?? 1);
const dir = join('art', 'raw', 'readme', name);
const file = readFileSync(join('docs', 'readme', `${fileArg ?? name}.webp`));

const decoded = await withEncoder(async (page) => page.evaluate(async ({ b64, index }) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const dec = new ImageDecoder({ data: bytes, type: 'image/webp' });
  await dec.tracks.ready;
  const count = dec.tracks.selectedTrack!.frameCount;
  let total = 0;
  for (let i = 0; i < count; i++) total += ((await dec.decode({ frameIndex: i })).image.duration ?? 0) / 1000;
  const { image } = await dec.decode({ frameIndex: index });
  const c = new OffscreenCanvas(image.displayWidth, image.displayHeight);
  const g = c.getContext('2d')!;
  g.drawImage(image, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  let s = '';
  for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return { w: c.width, h: c.height, b64: btoa(s), count, total };
}, { b64: file.toString('base64'), index }));

const dec = { w: decoded.w, h: decoded.h, data: Buffer.from(decoded.b64, 'base64') };
console.log(`${name}: ${decoded.count} quadros abrem, laço de ${(decoded.total / 1000).toFixed(2)} s, ${(file.length / 1024).toFixed(0)} KB`);

// o quadro guardado que corresponde, ampliado como no arquivo
const raw = PNG.sync.read(readFileSync(join(dir, `q${String(source).padStart(3, '0')}.png`)));
const orig = upscale({ w: raw.width, h: raw.height, data: new Uint8Array(raw.data) }, Number(args.get('escala') ?? 1));
if (orig.w !== dec.w || orig.h !== dec.h) throw new Error(`o quadro guardado (${orig.w}×${orig.h}) não bate com o WebP (${dec.w}×${dec.h}): confira escala`);
const [rx, ry, rw, rh] = (args.get('trecho') ?? `${Math.floor(dec.w / 2) - 60},${Math.floor(dec.h / 2) - 40},120,80`).split(',').map(Number) as [number, number, number, number];
if (![rx, ry, rw, rh].every(Number.isInteger) || rx < 0 || ry < 0 || rw < 1 || rh < 1 || rx + rw > dec.w || ry + rh > dec.h) {
  throw new Error(`trecho fora do quadro de ${dec.w}×${dec.h}: ${rx},${ry},${rw},${rh}`);
}
// a coluna da direita começa depois da mais larga das duas da esquerda (o quadro inteiro ou o trecho ampliado)
const col = Math.max(dec.w, rw * zoom) + 8;
const out = new PNG({ width: col * 2 - 8, height: dec.h + 8 + rh * zoom });
out.data.fill(0x20);
const put = (src: { data: Uint8Array | Buffer; w: number }, sx: number, sy: number, dx: number, dy: number, w: number, h: number, z: number) => {
  for (let y = 0; y < h * z; y++) {
    for (let x = 0; x < w * z; x++) {
      const i = ((sy + Math.floor(y / z)) * src.w + sx + Math.floor(x / z)) * 4;
      const o = ((dy + y) * out.width + dx + x) * 4;
      out.data[o] = src.data[i]!;
      out.data[o + 1] = src.data[i + 1]!;
      out.data[o + 2] = src.data[i + 2]!;
      out.data[o + 3] = 255;
    }
  }
};
const og = { data: orig.data, w: orig.w };
put(og, 0, 0, 0, 0, dec.w, dec.h, 1);
put(dec, 0, 0, col, 0, dec.w, dec.h, 1);
put(og, rx, ry, 0, dec.h + 8, rw, rh, zoom);
put(dec, rx, ry, col, dec.h + 8, rw, rh, zoom);
let diff = 0;
for (let i = 0; i < dec.data.length; i += 4) {
  diff += Math.abs(dec.data[i]! - orig.data[i]!) + Math.abs(dec.data[i + 1]! - orig.data[i + 1]!) + Math.abs(dec.data[i + 2]! - orig.data[i + 2]!);
}
const target = join(dir, `revisao-${fileArg ?? name}-q${index}.png`);
console.log(`quadro ${index} do WebP = quadro guardado ${source}`);
writeFileSync(target, PNG.sync.write(out));
console.log(`${target}: diferença média ${(diff / (dec.data.length / 4) / 3).toFixed(2)} por canal`);
