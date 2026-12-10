// Luz em transparência: o efeito feito sobre fundo preto (para somar luz) vira cor + alfa, com a cor compensada
// (cor × alfa = cor de antes). No modo "add" o resultado é o mesmo; nas camadas normais (projéteis, aviso no chão)
// o fundo some em vez de aparecer como caixa preta.
//   node scripts/art/lightAlpha.mjs src/assets/fx/*.png   (converte no lugar)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

/** Converte RGBA no lugar: alfa = a luz mais forte do pixel (vezes o alfa que já havia). */
export function lightToAlpha(data) {
  for (let i = 0; i < data.length; i += 4) {
    const peak = Math.max(data[i], data[i + 1], data[i + 2]);
    if (peak === 0) { data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = 0; continue; }
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.round((data[i + c] * 255) / peak));
    data[i + 3] = Math.round((peak * data[i + 3]) / 255);
  }
  return data;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const file of process.argv.slice(2)) {
    const png = PNG.sync.read(readFileSync(file));
    lightToAlpha(png.data);
    writeFileSync(file, PNG.sync.write(png));
    console.log(`${file}: luz → transparência`);
  }
}
