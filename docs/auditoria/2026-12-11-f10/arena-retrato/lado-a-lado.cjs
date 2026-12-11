// node lado-a-lado.cjs <pngjs dir> <saida.png> <a.png> <b.png> ... : junta as imagens lado a lado (mesma altura), 12 px de vão.
const path = require('path');
const fs = require('fs');
const { PNG } = require(path.join(process.argv[2], 'pngjs'));
const out = process.argv[3];
const imgs = process.argv.slice(4).map((f) => PNG.sync.read(fs.readFileSync(f)));
const gap = 12;
const w = imgs.reduce((s, i) => s + i.width, 0) + gap * (imgs.length - 1);
const h = Math.max(...imgs.map((i) => i.height));
const dst = new PNG({ width: w, height: h });
dst.data.fill(0);
for (let p = 3; p < dst.data.length; p += 4) { dst.data[p - 3] = 40; dst.data[p - 2] = 34; dst.data[p - 1] = 44; dst.data[p] = 255; }
let x0 = 0;
for (const img of imgs) {
  PNG.bitblt(img, dst, 0, 0, img.width, img.height, x0, 0);
  x0 += img.width + gap;
}
fs.writeFileSync(out, PNG.sync.write(dst));
console.log(out, w, h);
