/**
 * Orçamento de bundle (RNF-01): download inicial < 3 MB sem áudio (revisto em 2026-12-09: arte HD com qualidade;
 * kits e monstros de outras zonas vão sob demanda). Falha o build se passar. Conta o tamanho bruto (conservador).
 * Mostra o tamanho bruto e o gzip de cada arquivo de dist/.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const BUDGET_BYTES = 3 * 1024 * 1024;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(DIST).filter((f) => !f.endsWith('.map'));
let raw = 0;
let gz = 0;
const rows = files.map((f) => {
  const buf = readFileSync(f);
  const g = gzipSync(buf).length;
  raw += buf.length;
  gz += g;
  return { file: relative(DIST, f), raw: buf.length, gz: g };
}).toSorted((a, b) => b.raw - a.raw);

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
for (const r of rows) console.log(`${r.file.padEnd(48)} ${kb(r.raw).padStart(10)}  gzip ${kb(r.gz).padStart(9)}`);
console.log(`\nTotal: ${kb(raw)} (gzip ${kb(gz)}) — orçamento ${kb(BUDGET_BYTES)}`);
if (raw > BUDGET_BYTES) {
  console.error('✗ Bundle acima do orçamento de 3 MB.');
  process.exitCode = 1;
} else {
  console.log('✓ Dentro do orçamento.');
}
