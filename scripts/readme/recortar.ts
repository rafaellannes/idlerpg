/**
 * Recorta os quadros guardados de uma cena numa cena nova (sem gravar de novo), por exemplo a janela da Bancada ou a
 * cena da abertura dentro da tela inteira.
 *   npx tsx scripts/readme/recortar.ts <cena> <nova> <x,y,l,a> [primeiro] [último]
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const [from, to, rect, firstArg, lastArg] = process.argv.slice(2);
if (!from || !to || !rect) throw new Error('uso: recortar.ts <cena> <nova> <x,y,l,a> [primeiro] [último]');
const [x, y, w, h] = rect.split(',').map(Number) as [number, number, number, number];
if (x % 2 || y % 2) throw new Error('canto do recorte precisa ser par');
const src = join('art', 'raw', 'readme', from);
const dst = join('art', 'raw', 'readme', to);
const meta = JSON.parse(readFileSync(join(src, 'quadros.json'), 'utf8')) as { clip: { x: number; y: number }; ms: number[] };
const first = Number(firstArg ?? 0);
const last = Math.min(Number(lastArg ?? meta.ms.length - 1), meta.ms.length - 1);
rmSync(dst, { recursive: true, force: true });
mkdirSync(dst, { recursive: true });
for (let i = first; i <= last; i++) {
  const img = PNG.sync.read(readFileSync(join(src, `q${String(i).padStart(3, '0')}.png`)));
  const out = new PNG({ width: w, height: h });
  for (let r = 0; r < h; r++) out.data.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
  writeFileSync(join(dst, `q${String(i - first).padStart(3, '0')}.png`), PNG.sync.write(out));
}
writeFileSync(join(dst, 'quadros.json'), JSON.stringify({ clip: { x: meta.clip.x + x, y: meta.clip.y + y, w, h }, ms: meta.ms.slice(first, last + 1) }));
console.log(`${to}: ${last - first + 1} quadros de ${w}×${h}`);
