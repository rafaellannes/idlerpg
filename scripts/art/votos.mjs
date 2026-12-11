// Passos próprios das artes do lote24-votos (frente F3b), antes ou no lugar do fx.mjs:
//
//   node scripts/art/votos.mjs arco art/raw/lote24-votos/vfx_bloqueio-1.png art/raw/lote24-votos/vfx_bloqueio-1-arco-grosso.png
//   node scripts/art/fx.mjs --in art/raw/lote24-votos/vfx_bloqueio-1-arco-grosso.png --out src/assets/fx/bloqueio.png --height 48 --gray 1
//   node scripts/art/votos.mjs racha art/raw/lote24-votos/vfx_racha.png src/assets/fx/racha.png 64
//
// arco: o FLUX desenhou o escudo de luz como um anel inteiro; o bloqueio usa só o terço direito (um arco convexo para a
// direita, girado na arena para o lado de quem bateu), com o traço engrossado (máximo num disco de raio 7) para não
// sumir em 48 px.
// racha: a luz simples (fx.mjs) deixava um miolo branco grande e as linhas sumiam; aqui só as linhas quentes (vermelho
// bem acima do azul) viram alfa, o miolo é apagado e a redução é pelo máximo de cada bloco (linha de 1 px sobrevive).
// Sai em branco: a cor vem do tint (chão rachado, veios da Ruína em Cadeia na heroína).
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const [cmd, inp, out, size] = process.argv.slice(2);
if (!cmd || !inp || !out) {
  console.error('uso: node scripts/art/votos.mjs arco|racha <entrada.png> <saída.png> [lado]');
  process.exit(1);
}
const src = PNG.sync.read(readFileSync(inp));

if (cmd === 'arco') {
  // Centro do anel pela luz.
  let sx = 0; let sy = 0; let n = 0;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (src.data[i] + src.data[i + 1] + src.data[i + 2] > 300) { sx += x; sy += y; n++; }
    }
  }
  const cx = Math.round(sx / n); const cy = Math.round(sy / n);
  const x0 = cx + 40; const y0 = cy - 150; const w = src.width - x0; const h = 300;
  const crop = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = ((y0 + y) * src.width + x0 + x) * 4; const j = (y * w + x) * 4;
      const inside = y0 + y >= 0 && y0 + y < src.height;
      for (let c = 0; c < 4; c++) crop.data[j + c] = inside ? src.data[i + c] : (c === 3 ? 255 : 0);
    }
  }
  const R = 7;
  const thick = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4;
      const m = [0, 0, 0];
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > R * R) continue;
          const xx = x + dx; const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const i = (yy * w + xx) * 4;
          // Mais fraco na borda do disco: o traço engrossa sem virar uma faixa de cor chapada.
          const f = 1 - (Math.hypot(dx, dy) / (R + 1)) * 0.5;
          for (let c = 0; c < 3; c++) m[c] = Math.max(m[c], crop.data[i + c] * f);
        }
      }
      for (let c = 0; c < 3; c++) thick.data[j + c] = m[c];
      thick.data[j + 3] = 255;
    }
  }
  writeFileSync(out, PNG.sync.write(thick));
  console.log(`${out}: ${w}×${h} (centro do anel ${cx}, ${cy})`);
} else if (cmd === 'racha') {
  const S = Number(size) || 64;
  const W = src.width; const H = src.height;
  const B = Math.floor(Math.min(W, H) / S);
  const o = new PNG({ width: S, height: S });
  const cx = W / 2; const cy = H / 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let m = 0;
      for (let dy = 0; dy < B; dy++) {
        for (let dx = 0; dx < B; dx++) {
          const px = x * B + dx; const py = y * B + dy; const i = (py * W + px) * 4;
          let a = Math.max(0, src.data[i] - src.data[i + 2] - 30) / 160;
          const d = Math.hypot(px - cx, py - cy) / W;
          if (d < 0.1) a *= 0.15 + (d / 0.1) ** 2 * 0.85;
          if (a > m) m = a;
        }
      }
      const j = (y * S + x) * 4;
      o.data[j] = 255; o.data[j + 1] = 255; o.data[j + 2] = 255;
      o.data[j + 3] = Math.round(Math.min(1, m) * 255);
    }
  }
  writeFileSync(out, PNG.sync.write(o));
  console.log(`${out}: ${S}×${S}`);
} else {
  console.error(`comando desconhecido: ${cmd}`);
  process.exit(1);
}
