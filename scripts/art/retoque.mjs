// Retoque à mão de uma peça gerada, descrito em JSON para poder refazer (art/prompts/retoque-*.json).
// Uso: node scripts/art/retoque.mjs art/prompts/retoque-poco.json
// Operações, em ordem:
//   { "op": "apagar", "ret": [x, y, w, h] }                 deixa o retângulo transparente
//   { "op": "copiar", "ret": [x, y, w, h], "dx": -11, "dy": 0 }  cada pixel recebe o de (x+dx, y+dy) da imagem original
//   { "op": "geada", "ret": [x, y, w, h], "cores": [...], "semente": 7, "salpico": 0.08 }
//        a linha logo abaixo do contorno de cima e a aresta de cada degrau (o pixel de cima bem mais escuro) viram a
//        1ª cor, e o contorno continua escuro;
//        salpicos determinísticos na 2ª cor sobre a pedra clara do retângulo (a geada do chão do Salão é assim);
//        pixels quentes (vermelho acima do azul: pano, ouro, sangue) ficam de fora, salvo "soFrio": false
//   { "op": "cor", "de": "#rrggbb", "para": "#rrggbb", "ret": [...] }   troca uma cor exata
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;

/** Gerador determinístico simples (mulberry32) para os salpicos: a mesma semente dá a mesma geada. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cells(img, ret) {
  const [x0, y0, w, h] = ret ?? [0, 0, img.width, img.height];
  const out = [];
  for (let y = Math.max(0, y0); y < Math.min(img.height, y0 + h); y++) {
    for (let x = Math.max(0, x0); x < Math.min(img.width, x0 + w); x++) out.push([x, y]);
  }
  return out;
}

/** Aplica as operações a uma cópia da imagem e devolve a nova imagem (a original não muda). */
export function retocar(img, ops) {
  const orig = img;
  const out = new PNG({ width: img.width, height: img.height });
  img.data.copy(out.data);
  const d = out.data;
  for (const o of ops) {
    if (o.op === 'apagar') {
      for (const [x, y] of cells(out, o.ret)) d[(y * out.width + x) * 4 + 3] = 0;
    } else if (o.op === 'copiar') {
      for (const [x, y] of cells(out, o.ret)) {
        const sx = x + (o.dx ?? 0), sy = y + (o.dy ?? 0);
        if (sx < 0 || sy < 0 || sx >= out.width || sy >= out.height) continue;
        const s = (sy * out.width + sx) * 4;
        orig.data.copy(d, (y * out.width + x) * 4, s, s + 4);
      }
    } else if (o.op === 'cor') {
      const [a, b] = [hex(o.de), hex(o.para)];
      for (const [x, y] of cells(out, o.ret)) {
        const i = (y * out.width + x) * 4;
        if (d[i + 3] > 0 && d[i] === a[0] && d[i + 1] === a[1] && d[i + 2] === a[2]) d.set(b, i);
      }
    } else if (o.op === 'geada') {
      const [borda, salpico] = o.cores.map(hex);
      const rand = rng(o.semente ?? 1);
      const src = Buffer.from(d); // decide pela imagem antes da geada, para a borda não escorrer
      for (const [x, y] of cells(out, o.ret)) {
        const i = (y * out.width + x) * 4;
        if (src[i + 3] < 200) continue;
        // Só na pedra e no ferro: o pano, o ouro e o sangue (vermelho acima do azul) ficam sem geada.
        if (o.soFrio !== false && src[i] > src[i + 2] + 20) continue;
        // O contorno de cima (pixel com o de cima transparente) fica escuro; a geada vai na linha logo abaixo dele e na
        // aresta de cada degrau (o de cima bem mais escuro).
        const W4 = out.width * 4;
        const vazio = (k) => k < 0 || src[k + 3] < 120;
        const up = y > 0 ? i - W4 : -1;
        if (vazio(up)) continue;
        const topo = vazio(up - W4) || lum(src, up) + (o.salto ?? 40) < lum(src, i);
        if (topo) d.set(borda, i);
        else if (salpico && rand() < (o.salpico ?? 0.06) && lum(src, i) > (o.claro ?? 60)) d.set(salpico, i);
      }
    } else {
      throw new Error(`operação desconhecida: ${o.op}`);
    }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const img = PNG.sync.read(readFileSync(cfg.entrada));
  writeFileSync(cfg.saida, PNG.sync.write(retocar(img, cfg.ops)));
  console.log(`${cfg.saida}: ${cfg.ops.length} operações`);
}
