// Pixel art desenhada à mão: um mapa de caracteres (uma letra por pixel, "." transparente) e a paleta da peça.
//   node scripts/art/mapa-px.mjs art/prompts/<peça>.json
// A paleta aceita #rrggbb ou #rrggbbaa (alfa, para o aro claro dos glifos).
// "aro": letra de uma cor da paleta; acrescenta 1 px de borda em volta do desenho (vizinhos de cima, baixo e lados
// de todo pixel pintado), para a peça ler sobre chão escuro e claro. A tela cresce 1 px de cada lado.
// "saidas": lista de { "arquivo", "escala" } em vez de "saida", para tirar a mesma peça em tamanhos inteiros.
// "variantes": lista de { "arquivo", "cores", "escala"? }: o mesmo mapa com algumas cores trocadas (os estados de um
// botão: aceso, apertado, apagado; as gemas de cada tipo de aviso). As cores que a variante não diz são as da peça.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

/** O mapa com 1 px de `letra` em volta de todo pixel pintado (vizinhança de 4); a tela cresce 1 px de cada lado. */
export function comAro(mapa, letra) {
  const w = mapa[0].length;
  const grid = ['.'.repeat(w + 2), ...mapa.map((r) => `.${r}.`), '.'.repeat(w + 2)].map((r) => [...r]);
  const pintado = (x, y) => (grid[y]?.[x] ?? '.') !== '.' && grid[y][x] !== '·';
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] === '.' && (pintado(x - 1, y) || pintado(x + 1, y) || pintado(x, y - 1) || pintado(x, y + 1))) grid[y][x] = '·';
    }
  }
  return grid.map((r) => r.join('').replaceAll('·', letra));
}

/** O PNG da peça (mapa, cores e aro de `cfg`) com cada pixel do mapa em `escala`×`escala` pixels. */
export function pintar(cfg, escala = 1) {
  cfg.mapa.forEach((row, y) => {
    if (row.length !== cfg.mapa[0].length) throw new Error(`linha ${y} com ${row.length} pixels, esperado ${cfg.mapa[0].length}`);
  });
  const mapa = cfg.aro ? comAro(cfg.mapa, cfg.aro) : cfg.mapa;
  const W = mapa[0].length;
  const png = new PNG({ width: W * escala, height: mapa.length * escala });
  mapa.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const hex = cfg.cores[ch];
      if (!hex) throw new Error(`cor sem nome: ${ch} (linha ${y})`);
      const v = [1, 3, 5, 7].map((i) => (i < hex.length ? parseInt(hex.slice(i, i + 2), 16) : 255));
      for (let dy = 0; dy < escala; dy++) {
        for (let dx = 0; dx < escala; dx++) png.data.set(v, ((y * escala + dy) * W * escala + x * escala + dx) * 4);
      }
    });
  });
  return png;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const saidas = [
    ...(cfg.saidas ?? (cfg.saida ? [{ arquivo: cfg.saida, escala: 1 }] : [])).map((s) => ({ ...s, cores: cfg.cores })),
    ...(cfg.variantes ?? []).map((v) => ({ arquivo: v.arquivo, escala: v.escala ?? 1, cores: { ...cfg.cores, ...v.cores } })),
  ];
  for (const { arquivo, escala, cores } of saidas) {
    const png = pintar({ ...cfg, cores }, escala);
    mkdirSync(dirname(arquivo), { recursive: true });
    writeFileSync(arquivo, PNG.sync.write(png));
    console.log(`${arquivo}: ${png.width}×${png.height}`);
  }
}
