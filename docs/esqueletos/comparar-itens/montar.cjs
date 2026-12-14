/**
 * Monta o esqueleto da comparação de itens num HTML só, com a arte e as fontes do jogo embutidas e os números do jogo
 * de verdade (dados.json, de dados.ts). Uso, na raiz do projeto:
 *   npx tsx docs/esqueletos/comparar-itens/dados.ts && node docs/esqueletos/comparar-itens/montar.cjs
 * Entrada: modelo.html e dados.json (nesta pasta). Saída: docs/esqueletos/comparar-itens.html.
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require(path.resolve('node_modules/pngjs'));
const DIR = path.resolve('docs/esqueletos/comparar-itens');
const A = path.resolve('src/assets');
const b64 = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;

// A heroína parada de frente: os quadros alinhados pela posição original, numa tira horizontal.
const atlasJson = JSON.parse(fs.readFileSync(path.join(A, 'sprites/heroi.json'), 'utf8'));
const atlas = PNG.sync.read(fs.readFileSync(path.join(A, 'sprites/heroi.png')));
const names = Object.keys(atlasJson.frames).filter((n) => n.startsWith('parada/south/')).sort();
let minX = 1e9, minY = 1e9, maxR = 0, maxB = 0;
for (const n of names) { const s = atlasJson.frames[n].spriteSourceSize; minX = Math.min(minX, s.x); minY = Math.min(minY, s.y); maxR = Math.max(maxR, s.x + s.w); maxB = Math.max(maxB, s.y + s.h); }
const cw = maxR - minX, ch = maxB - minY;
const strip = new PNG({ width: cw * names.length, height: ch });
names.forEach((n, i) => {
  const f = atlasJson.frames[n];
  for (let y = 0; y < f.frame.h; y++) for (let x = 0; x < f.frame.w; x++) {
    const s = ((f.frame.y + y) * atlas.width + (f.frame.x + x)) * 4;
    const d = (((f.spriteSourceSize.y - minY) + y) * strip.width + (i * cw + (f.spriteSourceSize.x - minX) + x)) * 4;
    for (let k = 0; k < 4; k++) strip.data[d + k] = atlas.data[s + k];
  }
});

let html = fs.readFileSync(path.join(DIR, 'modelo.html'), 'utf8');
const dados = fs.readFileSync(path.join(DIR, 'dados.json'), 'utf8');
html = html.replaceAll('{{heroi}}', b64(PNG.sync.write(strip), 'image/png'))
  .replaceAll('{{heroiW}}', String(cw)).replaceAll('{{heroiH}}', String(ch)).replaceAll('{{heroiN}}', String(names.length));
html = html.replace(/\{\{(item|menu|material|ui|skill|glyph|talent):([a-z0-9_-]+)\}\}/g, (_, kind, id) => {
  const folder = { item: 'items', menu: 'menu', material: 'materials', ui: 'ui', skill: 'skills', glyph: 'glyphs', talent: 'talents' }[kind];
  return b64(fs.readFileSync(path.join(A, folder, `${id}.png`)), 'image/png');
});
html = html.replace(/\{\{font:([a-z0-9-]+)\}\}/g, (_, id) => b64(fs.readFileSync(path.join(A, 'fonts', `${id}.woff2`)), 'font/woff2'));
html = html.replace('{{dados}}', () => JSON.stringify(JSON.parse(dados)));
const sobra = html.match(/\{\{[^}]+\}\}/);
if (sobra) throw new Error(`marcador sem troca: ${sobra[0]}`);
const out = path.resolve('docs/esqueletos/comparar-itens.html');
fs.writeFileSync(out, html);
console.log(path.relative(process.cwd(), out), (html.length / 1024).toFixed(0), 'KB; heroína', `${cw}x${ch}`, 'x', names.length, 'quadros');
