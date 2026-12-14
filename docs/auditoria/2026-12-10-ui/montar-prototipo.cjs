/**
 * Monta um esqueleto de tela num HTML só, com a arte do jogo embutida (data URLs), para abrir com dois cliques.
 * Uso (na raiz do projeto): node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs <pasta> <saida.html>
 *   ex.: node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-atributos atributos.html
 * Entrada: <pasta>/modelo.html. Marcadores: {{heroi}} {{heroiW}} {{heroiH}} {{heroiN}} (heroína parada de frente),
 * {{item:id}} {{menu:id}} {{material:id}} {{ui:id}} {{skill:id}} {{glyph:id}} {{fx:id}} (PNG de src/assets) e
 * {{font:id}} (woff2 de src/assets/fonts).
 */
const fs = require('fs');
const path = require('path');
// na worktree o node_modules pode estar só na pasta principal: a resolução normal sobe as pastas
const { PNG } = fs.existsSync(path.resolve('node_modules/pngjs')) ? require(path.resolve('node_modules/pngjs')) : require('pngjs');
const [pasta, saida] = process.argv.slice(2);
if (!pasta || !saida) { console.error('uso: montar-prototipo.cjs <pasta> <saida.html>'); process.exit(1); }
const DIR = path.resolve('docs/auditoria/2026-12-10-ui', pasta);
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
    const dx = i * cw + (f.spriteSourceSize.x - minX) + x, dy = (f.spriteSourceSize.y - minY) + y;
    const d = (dy * strip.width + dx) * 4;
    for (let k = 0; k < 4; k++) strip.data[d + k] = atlas.data[s + k];
  }
});
let html = fs.readFileSync(path.join(DIR, 'modelo.html'), 'utf8');
html = html.replaceAll('{{heroi}}', b64(PNG.sync.write(strip), 'image/png'))
  .replaceAll('{{heroiW}}', String(cw)).replaceAll('{{heroiH}}', String(ch)).replaceAll('{{heroiN}}', String(names.length));
// Várias animações da heroína (de frente) numa caixa comum, para trocar de uma para outra sem pular:
// {{anim:parada}} {{anim:ataque}} (tiras), {{animN:parada}} (quadros), {{animW}} {{animH}} (tamanho do quadro).
const pedidas = [...new Set([...html.matchAll(/\{\{anim:([a-z]+)\}\}/g)].map((m) => m[1]))];
if (pedidas.length) {
  const quadros = Object.fromEntries(pedidas.map((a) => [a, Object.keys(atlasJson.frames).filter((n) => n.startsWith(`${a}/south/`)).sort()]));
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (const n of Object.values(quadros).flat()) { const s = atlasJson.frames[n].spriteSourceSize; x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x + s.w); y1 = Math.max(y1, s.y + s.h); }
  const w = x1 - x0, h = y1 - y0;
  for (const [a, lista] of Object.entries(quadros)) {
    const tira = new PNG({ width: w * lista.length, height: h });
    lista.forEach((n, i) => {
      const f = atlasJson.frames[n];
      for (let y = 0; y < f.frame.h; y++) for (let x = 0; x < f.frame.w; x++) {
        const s = ((f.frame.y + y) * atlas.width + (f.frame.x + x)) * 4;
        const d = (((f.spriteSourceSize.y - y0) + y) * tira.width + i * w + (f.spriteSourceSize.x - x0) + x) * 4;
        for (let k = 0; k < 4; k++) tira.data[d + k] = atlas.data[s + k];
      }
    });
    html = html.replaceAll(`{{anim:${a}}}`, b64(PNG.sync.write(tira), 'image/png')).replaceAll(`{{animN:${a}}}`, String(lista.length));
  }
  html = html.replaceAll('{{animW}}', String(w)).replaceAll('{{animH}}', String(h));
}
// Primeiro quadro de um monstro andando de frente, recortado: {{sprite:carcereiro}}.
html = html.replace(/\{\{sprite:([a-z]+)\}\}/g, (_, id) => {
  const j = JSON.parse(fs.readFileSync(path.join(A, `sprites/${id}.json`), 'utf8'));
  const img = PNG.sync.read(fs.readFileSync(path.join(A, `sprites/${id}.png`)));
  const nome = Object.keys(j.frames).filter((n) => n.startsWith('andar/south/') || n.startsWith('parada/south/')).sort()[0];
  const f = j.frames[nome].frame;
  const out = new PNG({ width: f.w, height: f.h });
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const s = ((f.y + y) * img.width + f.x + x) * 4, d = (y * f.w + x) * 4;
    for (let k = 0; k < 4; k++) out.data[d + k] = img.data[s + k];
  }
  return b64(PNG.sync.write(out), 'image/png');
});
const PASTAS = { item: 'items', menu: 'menu', material: 'materials', ui: 'ui', skill: 'skills', glyph: 'glyphs', fx: 'fx', attr: 'attrs', talent: 'talents' };
html = html.replace(/\{\{(item|menu|material|ui|skill|glyph|fx|attr|talent):([a-z0-9_-]+)\}\}/g, (_, kind, id) =>
  b64(fs.readFileSync(path.join(A, PASTAS[kind], `${id}.png`)), 'image/png'));
// {{local:caminho}}: PNG da própria pasta do esqueleto (arte ainda fora de src/assets).
const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
html = html.replace(/\{\{local:([a-zA-Z0-9_./-]+)\}\}/g, (_, rel) => b64(fs.readFileSync(path.join(DIR, rel)), MIME[path.extname(rel)] ?? 'image/png'));
html = html.replace(/\{\{font:([a-z0-9-]+)\}\}/g, (_, id) => b64(fs.readFileSync(path.join(A, 'fonts', `${id}.woff2`)), 'font/woff2'));
const sobra = html.match(/\{\{[^}]+\}\}/);
if (sobra) { console.error('marcador sem arte:', sobra[0]); process.exit(1); }
fs.writeFileSync(path.join(DIR, saida), html);
console.log(saida, (html.length / 1024).toFixed(0), 'KB; heroína', cw + 'x' + ch, 'x', names.length, 'quadros');
