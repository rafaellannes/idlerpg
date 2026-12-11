import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unzip, unzipTo } from '../../scripts/art/unzip.mjs';

/** Zip mínimo (sem zip64): cabeçalho local + dados de cada entrada, diretório central e fim do diretório. */
function makeZip(entries: { name: string; data: Buffer; deflate: boolean }[]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const body = e.deflate ? deflateRawSync(e.data) : e.data;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(e.deflate ? 8 : 0, 8);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, body);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(e.deflate ? 8 : 0, 10);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(e.data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += 30 + name.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, end]);
}

describe('unzip', () => {
  it('deve ler entradas guardadas e comprimidas, em subpasta, com o conteúdo exato', () => {
    // Arrange
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const json = Buffer.from(JSON.stringify({ tiles: Array.from({ length: 40 }, (_, i) => i) }));
    const zip = makeZip([{ name: 'kit-64px.png', data: png, deflate: false }, { name: 'meta/kit.json', data: json, deflate: true }]);

    // Act
    const files = unzip(zip);

    // Assert
    expect(files.map((f) => f.name)).toEqual(['kit-64px.png', 'meta/kit.json']);
    expect(files[0]!.data.equals(png)).toBe(true);
    expect(files[1]!.data.equals(json)).toBe(true);
  });

  it('deve recusar o que não é zip', () => {
    // Act + Assert
    expect(() => unzip(Buffer.from('não sou um zip'))).toThrow(/zip/);
  });
});

describe('unzipTo', () => {
  it('deve gravar as entradas na pasta e recusar caminho que sai dela', () => {
    // Arrange
    const dir = mkdtempSync(join(tmpdir(), 'unzip-'));
    const ok = makeZip([{ name: 'a/b.txt', data: Buffer.from('oi'), deflate: true }]);
    const evil = makeZip([{ name: '../fora.txt', data: Buffer.from('x'), deflate: false }]);

    try {
      // Act
      unzipTo(ok, dir);

      // Assert
      expect(readFileSync(join(dir, 'a', 'b.txt'), 'utf8')).toBe('oi');
      expect(() => unzipTo(evil, dir)).toThrow(/fora da pasta/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
