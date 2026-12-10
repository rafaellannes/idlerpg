/**
 * Pasta de saída das ferramentas de auditoria (skill `auditoria`): `AUDIT_OUT` do ambiente ou `docs/auditoria/<hoje>`.
 * Cada auditoria fica numa subpasta datada; as capturas (`screens/`) ficam fora do git.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const AUDIT_OUT = process.env.AUDIT_OUT ?? join('docs', 'auditoria', today());

/** Caminho dentro da pasta da auditoria, criando as pastas que faltarem. */
export function outDir(...parts: string[]): string {
  const dir = join(AUDIT_OUT, ...parts);
  mkdirSync(dir, { recursive: true });
  return dir;
}
