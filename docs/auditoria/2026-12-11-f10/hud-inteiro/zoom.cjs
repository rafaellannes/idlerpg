// Recorta e amplia (vizinho mais próximo) um pedaço de uma captura: node zoom.cjs <node_modules> <entrada> <saida> x y w h z
const [nm, entrada, saida, ...n] = process.argv.slice(2);
const { PNG } = require(require.resolve('pngjs', { paths: [nm] }));
const fs = require('fs');
const [x0, y0, w, h, z] = n.map(Number);
const src = PNG.sync.read(fs.readFileSync(entrada));
const out = new PNG({ width: w * z, height: h * z });
for (let y = 0; y < h * z; y++) for (let x = 0; x < w * z; x++) {
  const si = ((y0 + Math.floor(y / z)) * src.width + (x0 + Math.floor(x / z))) * 4;
  const di = (y * w * z + x) * 4;
  for (let c = 0; c < 4; c++) out.data[di + c] = src.data[si + c];
}
fs.writeFileSync(saida, PNG.sync.write(out));
