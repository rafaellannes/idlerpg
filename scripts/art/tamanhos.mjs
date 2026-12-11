// Tamanho nativo (largura × altura) de cada PNG de interface em src/assets/tamanhos.json. A UI põe esses números nos
// atributos width/height das <img>: a caixa existe antes de a imagem chegar e um ícone atrasado não empurra os vizinhos
// (falha do primeiro toque na bolsa, 2026-12-11). Rode depois de importar ou trocar arte de interface:
//   node scripts/art/tamanhos.mjs
// tests/ui/tamanhos.test.ts falha quando o arquivo não bate com os PNGs.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Pastas com imagens de interface (<img>); sprites, salas e efeitos vão para a arena, não para a UI. */
export const UI_FOLDERS = ['attrs', 'events', 'glyphs', 'insignias', 'items', 'materials', 'menu', 'skills', 'talents', 'ui'];

const ROOT = join(import.meta.dirname, '..', '..', 'src', 'assets');

/** Largura e altura lidas do cabeçalho IHDR do PNG. */
export function pngSize(file) {
  const b = readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

export function tamanhos() {
  const out = {};
  for (const dir of UI_FOLDERS) {
    for (const f of readdirSync(join(ROOT, dir)).filter((n) => n.endsWith('.png')).toSorted()) out[`${dir}/${f}`] = pngSize(join(ROOT, dir, f));
  }
  return out;
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const data = tamanhos();
  writeFileSync(join(ROOT, 'tamanhos.json'), `${JSON.stringify(data, null, 0).replace(/\],"/g, '],\n"').replace(/^\{/, '{\n').replace(/\}$/, '\n}')}\n`);
  console.log(`src/assets/tamanhos.json: ${Object.keys(data).length} imagens`);
}
