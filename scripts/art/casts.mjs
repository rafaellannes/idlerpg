// Passos próprios das artes do lote26-casts (F8, lote A), antes do fx.mjs. Trabalham na imagem crua do FLUX (fundo
// preto), multiplicando o brilho por um fator que depende da distância ao centro:
//
//   node scripts/art/casts.mjs redondo art/raw/lote26-casts/vfx_grito-1.png art/raw/lote26-casts/vfx_grito-1-redondo.png 0.55
//   node scripts/art/casts.mjs degrade art/raw/lote26-casts/vfx_clarao_chao-2.png art/raw/lote26-casts/vfx_clarao_chao-2-degrade.png 0.25
//
// redondo <inicio>: apaga para fora de um círculo, de `inicio` (fração do meio lado) até a borda, ao quadrado. Os raios
//   do Grito batiam na borda da imagem e o efeito saía quadrado.
// degrade <borda>: 1 no centro até `borda` na borda, linear. O miolo saturado do clarão virava alfa 1 por igual na
//   conversão de luz em transparência (o efeito ficava um disco chapado); com o degradê, o miolo acende e as bordas
//   ficam em raios mais fracos.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

/** Fator do passo `redondo`: 1 até `inicio`, cai ao quadrado até 0 na borda (`d` = distância / meio lado). */
export function redondo(d, inicio) {
  const f = d <= inicio ? 1 : d >= 1 ? 0 : 1 - (d - inicio) / (1 - inicio);
  return f * f;
}

/** Fator do passo `degrade`: 1 no centro, `borda` na borda e além, linear. */
export function degrade(d, borda) {
  return 1 - (1 - borda) * Math.min(1, d);
}

/** Multiplica o RGB de `png` pelo fator de cada pixel (distância ao centro / meio lado menor). */
export function radial(png, fator) {
  const R = Math.min(png.width, png.height) / 2;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const f = fator(Math.hypot(x + 0.5 - png.width / 2, y + 0.5 - png.height / 2) / R);
      const k = (y * png.width + x) * 4;
      for (let c = 0; c < 3; c++) png.data[k + c] = Math.round(png.data[k + c] * f);
    }
  }
  return png;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [passo, entrada, saida, valor] = process.argv.slice(2);
  const passos = { redondo, degrade };
  const fn = passos[passo];
  if (!fn || !entrada || !saida || valor === undefined) throw new Error('uso: casts.mjs redondo|degrade <in> <out> <valor>');
  const png = radial(PNG.sync.read(readFileSync(entrada)), (d) => fn(d, Number(valor)));
  writeFileSync(saida, PNG.sync.write(png));
  console.log(saida);
}
