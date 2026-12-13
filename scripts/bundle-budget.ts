/**
 * Orçamento de bundle (RNF-01). Falha o build se o total de dist/ passar do orçamento ou o download inicial passar de
 * 3,5 MB (reauditoria de 2026-12-12; a meta é 2 MB). Conta o tamanho bruto (conservador) e mostra cada arquivo, o total
 * por parte e a memória de textura que cada parte ocupa depois de decodificada (largura × altura × 4), que pesa mais que
 * o download num celular fraco. Fica fora do download inicial o que o jogo não espera para abrir: a arte em segundo plano
 * (chefe da zona 1, eventos, Mercador), as zonas 2 em diante e os renderizadores do PixiJS que só vêm se o WebGL falhar.
 * Histórico: 3 MB de download inicial; 6 MB no total desde 2026-12-09 (decisão do usuário: subir o total; cobre as
 * 5 zonas do Ato com a densidade de arte atual, ver docs/DECISOES.md).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { packsFromZoneArt, partOf, pngSize } from './bundleParts';

const DIST = 'dist';
const BUDGET_BYTES = 6 * 1024 * 1024;
const INITIAL_BUDGET_BYTES = 3.5 * 1024 * 1024;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const packs = packsFromZoneArt(readFileSync('src/render/zoneArt.ts', 'utf8'));
const firstZone = Object.keys(packs)[0];
const files = walk(DIST).filter((f) => !f.endsWith('.map'));
let raw = 0;
let gz = 0;
const parts = new Map<string, { raw: number; gpu: number }>();
const rows = files.map((f) => {
  const buf = readFileSync(f);
  const g = gzipSync(buf).length;
  raw += buf.length;
  gz += g;
  const file = relative(DIST, f);
  const part = partOf(file, packs);
  const size = pngSize(buf);
  const acc = parts.get(part) ?? { raw: 0, gpu: 0 };
  acc.raw += buf.length;
  acc.gpu += size ? size.w * size.h * 4 : 0;
  parts.set(part, acc);
  return { file, raw: buf.length, gz: g };
}).toSorted((a, b) => b.raw - a.raw);

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
for (const r of rows) console.log(`${r.file.padEnd(48)} ${kb(r.raw).padStart(10)}  gzip ${kb(r.gz).padStart(9)}`);
console.log('\nPor parte (download | textura decodificada):');
for (const [part, v] of [...parts].toSorted((a, b) => b[1].raw - a[1].raw)) {
  console.log(`  ${part.padEnd(14)} ${kb(v.raw).padStart(10)} | ${v.gpu ? mb(v.gpu) : '-'}`);
}
const sum = (test: (part: string) => boolean) => [...parts].filter(([p]) => test(p)).reduce((s, [, v]) => s + v.raw, 0);
const zonesLater = sum((p) => p.startsWith('zona ') && p !== `zona ${firstZone}`);
const background = sum((p) => p === 'segundo plano');
const onDemand = sum((p) => p === 'sob demanda');
const roadmap = sum((p) => p === 'roadmap');
const initial = raw - zonesLater - background - onDemand - roadmap;
console.log(`\nDownload inicial (até a primeira sala): ${kb(initial)} — orçamento ${kb(INITIAL_BUDGET_BYTES)}`);
console.log(`Depois: ${kb(background)} em segundo plano, ${kb(zonesLater)} nas zonas seguintes, ${kb(onDemand)} só sem WebGL, ${kb(roadmap)} na página do roadmap`);
console.log(`Total: ${kb(raw)} (gzip ${kb(gz)}) — orçamento ${kb(BUDGET_BYTES)}`);
if (raw > BUDGET_BYTES) {
  console.error(`✗ Bundle acima do orçamento de ${mb(BUDGET_BYTES)}.`);
  process.exitCode = 1;
} else if (initial > INITIAL_BUDGET_BYTES) {
  console.error(`✗ Download inicial acima de ${mb(INITIAL_BUDGET_BYTES)}.`);
  process.exitCode = 1;
} else {
  console.log('✓ Dentro do orçamento.');
}
