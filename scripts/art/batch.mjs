// Roda um lote de prompts (art/prompts/*.json) no ComfyUI local, um por vez.
// Uso: node scripts/art/batch.mjs art/prompts/lote1.json [id1,id2]
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';

const file = process.argv[2];
if (!file) throw new Error('use: node scripts/art/batch.mjs art/prompts/lote.json [ids]');
const only = process.argv[3]?.split(',');
const lote = JSON.parse(readFileSync(file, 'utf8'));
const dir = `art/raw/${basename(file, '.json')}`;
for (const it of lote.items) {
  if (only && !only.includes(it.id)) continue;
  const prompt = `${it.prompt}, ${lote.styles[it.style]}`;
  const args = ['scripts/art/comfy-gen.mjs', '--prompt', prompt, '--out', `${dir}/${it.id}.png`, '--w', String(it.w), '--h', String(it.h), '--seed', String(it.seed)];
  if (it.count) args.push('--count', String(it.count));
  execFileSync(process.execPath, args, { stdio: 'inherit' });
}
