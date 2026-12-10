// Auditoria: chaves de texto usadas no código que não existem no pt-BR (o jogador veria a chave crua).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const flat = {};
(function f(o, p) { for (const k in o) { const v = o[k]; const key = p ? `${p}.${k}` : k; if (typeof v === 'object') f(v, key); else flat[key] = v; } })(JSON.parse(readFileSync('src/i18n/pt-BR.json', 'utf8')), '');
const en = {};
(function f(o, p) { for (const k in o) { const v = o[k]; const key = p ? `${p}.${k}` : k; if (typeof v === 'object') f(v, key); else en[key] = v; } })(JSON.parse(readFileSync('src/i18n/en.json', 'utf8')), '');
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const used = new Map();
for (const f of walk('src').filter((f) => /\.(ts|tsx)$/.test(f))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/['"`]((?:err|toast|confirm|onb|hud|act|bench|inv|char|item|maps|death|filter|skills|set|tab|lock|recipe)\.[A-Za-z0-9_.]+)['"`]/g)) {
    const k = m[1];
    if (k.endsWith('.')) continue;
    const line = src.slice(0, m.index).split('\n').length;
    if (!used.has(k)) used.set(k, `${f.split(String.fromCharCode(92)).join('/')}:${line}`);
  }
}
const missing = [...used].filter(([k]) => !(k in flat));
console.log(`chaves literais usadas: ${used.size}; ausentes no pt-BR: ${missing.length}`);
for (const [k, where] of missing) console.log(`  ${k}  (${where})`);
console.log(`chaves no pt-BR: ${Object.keys(flat).length}; no en: ${Object.keys(en).length} (${Math.round(100 * Object.keys(en).length / Object.keys(flat).length)}%)`);
