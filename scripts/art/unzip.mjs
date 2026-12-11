// Extrai um .zip só com o Node (zlib), para funcionar igual no Git Bash e no PowerShell: o tar do Git Bash (GNU)
// não lê zip, e o do Windows (bsdtar) só aparece no PowerShell. Sem zip64 (os kits do PixelLab são pequenos).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { inflateRawSync } from 'node:zlib';

/** Entradas do zip (pastas puladas), na ordem do diretório central. */
export function unzip(buf) {
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('não é um arquivo zip (fim do diretório central ausente)');
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const out = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip corrompido (diretório central)');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    if (name.endsWith('/')) continue;
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(`zip corrompido (cabeçalho de ${name})`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + compSize);
    const data = method === 0 ? Buffer.from(raw) : method === 8 ? inflateRawSync(raw) : null;
    if (!data) throw new Error(`zip: método ${method} não suportado em ${name}`);
    if (data.length !== size) throw new Error(`zip: tamanho errado em ${name}`);
    out.push({ name, data });
  }
  return out;
}

/** Grava as entradas em `dir`; recusa entrada com caminho que sai da pasta. */
export function unzipTo(buf, dir) {
  const root = resolve(dir);
  for (const { name, data } of unzip(buf)) {
    const path = resolve(join(root, name));
    const rel = relative(root, path);
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error(`zip: ${name} fica fora da pasta`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
}
