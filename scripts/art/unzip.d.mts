/** Entradas do zip (pastas puladas), na ordem do diretório central. */
export function unzip(buf: Buffer): { name: string; data: Buffer }[];
/** Grava as entradas em `dir`; recusa entrada com caminho que sai da pasta. */
export function unzipTo(buf: Buffer, dir: string): void;
