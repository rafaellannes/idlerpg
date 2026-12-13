/**
 * Codifica os quadros guardados de uma cena (art/raw/readme/<cena>/) num WebP animado em docs/readme/.
 *
 *   npx tsx scripts/readme/codificar.ts <cena> [q=1] [de=0] [ate=último] [passo=1] [fuzz=0] [escala=1] [saida=<cena>]
 *
 * q: qualidade de cada quadro (1 é sem perda; abaixo, com perda). de/ate: o trecho do laço, em índices de quadro.
 * escala: ampliação inteira (vizinho mais próximo). saida: o nome do arquivo em docs/readme.
 */
import { encodeFrames, withEncoder } from './capturar';

const [name, ...rest] = process.argv.slice(2);
if (!name) throw new Error('uso: codificar.ts <cena> [q=1] [de=0] [ate=N] [passo=1] [fuzz=0] [escala=1] [saida=nome]');
const args = new Map(rest.map((a) => {
  const [k, v] = a.split('=');
  if (!k || v === undefined) throw new Error(`argumento sem "=": ${a}`);
  return [k, v] as const;
}));
const known = new Set(['q', 'de', 'ate', 'passo', 'fuzz', 'escala', 'saida']);
for (const k of args.keys()) if (!known.has(k)) throw new Error(`argumento desconhecido: ${k} (${[...known].join(', ')})`);
const num = (k: string): number | undefined => {
  const v = args.get(k);
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${k} precisa ser número: ${v}`);
  return n;
};

await withEncoder((page) => encodeFrames(page, name, {
  quality: num('q'), first: num('de'), last: num('ate'), step: num('passo'), fuzz: num('fuzz'), scale: num('escala'), out: args.get('saida'),
}));
