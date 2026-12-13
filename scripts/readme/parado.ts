/**
 * Uma tela parada do README: o PNG tirado pelo roteiro (art/raw/readme/telas/<tela>.png), recortado se preciso, vira
 * WebP em docs/readme/<saida>.webp pelo codificador do Chromium.
 *
 *   npx tsx scripts/readme/parado.ts <tela> [q=0.9] [recorte=x,y,l,a] [saida=<tela>]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { canvasWebp, withEncoder } from './capturar';

const [name, ...rest] = process.argv.slice(2);
if (!name) throw new Error('uso: parado.ts <tela> [q=0.9] [recorte=x,y,l,a] [saida=nome]');
const args = new Map(rest.map((a) => {
  const [k, v] = a.split('=');
  if (!k || v === undefined || !['q', 'recorte', 'saida'].includes(k)) throw new Error(`argumento inválido: ${a} (q, recorte, saida)`);
  return [k, v] as const;
}));

const img = PNG.sync.read(readFileSync(join('art', 'raw', 'readme', 'telas', `${name}.png`)));
const [x, y, w, h] = (args.get('recorte') ?? `0,0,${img.width},${img.height}`).split(',').map(Number) as [number, number, number, number];
if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || w < 1 || h < 1 || x + w > img.width || y + h > img.height) {
  throw new Error(`recorte fora da imagem de ${img.width}×${img.height}: ${args.get('recorte')}`);
}
const data = new Uint8Array(w * h * 4);
for (let r = 0; r < h; r++) data.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);

const q = Number(args.get('q') ?? 0.9);
const webp = await withEncoder((page) => canvasWebp(page, { w, h, data }, q));
mkdirSync(join('docs', 'readme'), { recursive: true });
const out = join('docs', 'readme', `${args.get('saida') ?? name}.webp`);
writeFileSync(out, webp);
console.log(`${out}: ${w}×${h}, ${(webp.length / 1024).toFixed(0)} KB (q ${q})`);
