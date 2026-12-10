// Tipos mínimos do pngjs (usado nos scripts de arte e nos testes das texturas), sem dependência a mais.
declare module 'pngjs' {
  export class PNG {
    constructor(opts?: { width: number; height: number });
    width: number;
    height: number;
    data: Buffer;
    static sync: { read(buf: Buffer): PNG; write(png: PNG): Buffer };
  }
}
