// Marca da Era gravada no chão (parte 3 de docs/identidade-visual.md, refeita): o anel com a gota da marca do peito da
// heroína, com rachaduras que saem dele, gravado na pedra das portas e do altar do chefe. Uma imagem do FLUX local
// (art/prompts/lote23-marca-chao.json, rachaduras acesas sobre preto) dá tudo, com a mesma forma:
//   - sulco: o entalhe apagado (fundo escuro, borda de baixo pegando luz, restos de brasa), opaco, por cima do chão;
//   - acende: N quadros em que as rachaduras acendem do anel para fora, seguindo o caminho delas (distância medida
//     dentro da rede, não em linha reta), com a frente mais quente; luz somada;
//   - acesa: o último estado, que tremula no jogo.
// Regras em art/prompts/marca.json.
//
//   node scripts/art/marca.mjs [--out src/assets/marca]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { indexedPng, indexedPngAlpha, palette } from './png8.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('out', 'src/assets/marca');
const cfg = JSON.parse(readFileSync('art/prompts/marca.json', 'utf8'));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
mkdirSync(OUT, { recursive: true });
mkdirSync('art/raw/marca', { recursive: true });

/** Luz (alfa) em degraus: a brasa fica em poucos níveis, como as poças de luz das salas. */
const step = (a) => Math.round(a / 51) * 51;

function savePaletted(name, w, h, px) {
  const pal = palette([{ px }]);
  const idx = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] >= 128) idx[i] = pal.index.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]);
  writeFileSync(join(OUT, name), indexedPng(w, h, idx, pal.colors));
  console.log(`${join(OUT, name)}: ${w}×${h}, ${pal.colors.length} cores`);
}

for (const S of cfg.tamanhos) {
  // 1) Reduz a imagem para o quadro S×S (centrada) na densidade da arte das salas; a luz vira alfa.
  const tmp = `art/raw/marca/reduzida-${S}.png`;
  execFileSync(process.execPath, ['scripts/art/fx.mjs', '--in', cfg.fonte, '--out', tmp, '--height', String(S), '--colors', String(cfg.cores), '--lim', '40'], { stdio: 'pipe' });
  const red = PNG.sync.read(readFileSync(tmp));
  const lit = new PNG({ width: S, height: S });
  const dx = Math.floor((S - red.width) / 2); const dy = Math.floor((S - red.height) / 2);
  for (let y = 0; y < red.height; y++) for (let x = 0; x < red.width; x++) {
    const X = x + dx; const Y = y + dy;
    if (X < 0 || Y < 0 || X >= S || Y >= S) continue;
    const si = (y * red.width + x) * 4; const di = (Y * S + X) * 4;
    for (let c = 0; c < 4; c++) lit.data[di + c] = red.data[si + c];
  }
  const A = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : lit.data[(y * S + x) * 4 + 3]);
  const core = (x, y) => A(x, y) >= cfg.mascaraAlfa;
  // Sulco engrossado em 1 px: linha de 1 px de arte some em tela pequena (a arte das salas tem 4 px por pixel lógico).
  const wide = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) wide[y * S + x] = core(x, y) || core(x - 1, y) || core(x + 1, y) || core(x, y - 1) || core(x, y + 1) ? 1 : 0;
  const inMask = (x, y) => x >= 0 && y >= 0 && x < S && y < S && wide[y * S + x] === 1;
  // Brasa pela rampa do fogo do jogo, pela intensidade (a imagem do gerador puxava para o vermelho).
  const RAMP = cfg.rampa.map(hex);
  const ember = (lum) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(lum * (RAMP.length - 1))))];

  // 2) Ordem de acender: do centro para fora (distância em linha reta), com um tremor por pixel para a frente não sair
  //    um círculo perfeito; o anel acende primeiro, depois as rachaduras.
  // Centro do anel (não da imagem, que a gota alonga para baixo): meio da largura e o raio abaixo do topo.
  let lx = S; let rx = -1; let ty = S;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (core(x, y)) { lx = Math.min(lx, x); rx = Math.max(rx, x); ty = Math.min(ty, y); }
  const cx = (lx + rx + 1) / 2; const cy = ty + (rx - lx + 1) / 2;
  const dist = new Float32Array(S * S).fill(Infinity);
  let dmin = Infinity; let dmax = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!inMask(x, y)) continue;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + ((BAYER[(y & 3) * 4 + (x & 3)] ?? 0.5) - 0.5) * cfg.acende.tremor;
    dist[y * S + x] = d; dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
  }

  // 3) Quadros do acender e o aceso (luz somada, RGBA): miolo pela rampa da brasa, halo vermelho escuro na borda.
  const N = cfg.acende.quadros;
  const quente = hex(cfg.acende.frente);
  const sheet = new PNG({ width: S * (N + 1), height: S });
  const span = Math.max(1, dmax - dmin);
  for (let f = 0; f <= N; f++) {
    const reach = f < N ? dmin + ((f + 1) / N) * span : Infinity;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (!inMask(x, y)) continue;
      const d = dist[y * S + x];
      if (d > reach) continue;
      const si = (y * S + x) * 4;
      const isCore = core(x, y);
      // Intensidade = alfa (o fx.mjs passa a luz para o alfa e deixa a cor no máximo).
      const lum = isCore ? lit.data[si + 3] / 255 : 0.25;
      const base = isCore ? ember(Math.min(1, lum * cfg.acende.forca)) : RAMP[1];
      // Frente em 4 degraus (pixel art e paleta curta).
      const front = f < N ? Math.round((1 - Math.min(1, (reach - d) / (span * cfg.acende.largura))) * 3) / 3 : 0;
      const di = (y * S * (N + 1) + f * S + x) * 4;
      for (let c = 0; c < 3; c++) sheet.data[di + c] = Math.round(base[c] + (quente[c] - base[c]) * front * 0.85);
      sheet.data[di + 3] = step(isCore ? Math.min(255, 230 + front * 25) : Math.min(255, 153 + front * 100));
    }
  }
  // Paleta com alfa por cor: a folha inteira cabe em poucas dezenas de cores (rampa × degraus de alfa).
  const keys = new Map(); const SW = sheet.width; const sidx = Buffer.alloc(SW * S);
  for (let i = 0; i < SW * S; i++) {
    const a = sheet.data[i * 4 + 3]; if (!a) continue;
    const k = (sheet.data[i * 4] << 24 | sheet.data[i * 4 + 1] << 16 | sheet.data[i * 4 + 2] << 8 | a) >>> 0;
    if (!keys.has(k)) keys.set(k, keys.size + 1);
    sidx[i] = keys.get(k);
  }
  if (keys.size > 255) throw new Error(`marca-acende-${S}: ${keys.size} cores (máximo 255)`);
  const cols = [...keys.keys()].map((k) => [k >>> 24, (k >>> 16) & 255, (k >>> 8) & 255, k & 255]);
  writeFileSync(join(OUT, `marca-acende-${S}.png`), indexedPngAlpha(SW, S, sidx, cols));
  console.log(`${join(OUT, `marca-acende-${S}.png`)}: ${N} quadros + aceso, ${S}×${S} cada (luz, RGBA)`);

  // 4) Sulco apagado: o entalhe na pedra (opaco), com a borda de baixo pegando luz e restos de brasa.
  const [fundo, sombra, borda, resto] = [hex(cfg.sulco.fundo), hex(cfg.sulco.sombra), hex(cfg.sulco.borda), hex(cfg.sulco.resto)];
  const px = new Uint8Array(S * S * 4);
  const put = (x, y, c) => { const i = (y * S + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (inMask(x, y)) {
      const i = (y * S + x) * 4;
      // O alto do sulco fica na sombra da própria parede (luz vem de cima); dentro, carvão; onde a brasa era mais
      // quente, um resto apagado, pontilhado.
      const hot = lit.data[i + 1] > cfg.sulco.restoVerde && (BAYER[(y & 3) * 4 + (x & 3)] ?? 1) < cfg.sulco.restoDensidade;
      put(x, y, hot ? resto : !inMask(x, y - 1) ? sombra : fundo);
    } else if (inMask(x, y - 1) && !inMask(x, y + 1)) {
      put(x, y, borda); // a quina de baixo do entalhe pega a luz
    }
  }
  savePaletted(`marca-sulco-${S}.png`, S, S, px);
}
