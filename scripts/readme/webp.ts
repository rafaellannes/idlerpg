/**
 * WebP animado sem dependência nova: os quadros saem do codificador do Chromium (canvas.toBlob('image/webp', 1), que
 * no Chromium é sem perda) e aqui só se monta o contêiner RIFF do WebP animado (VP8X + ANIM + um ANMF por quadro).
 * Formato: https://developers.google.com/speed/webp/docs/riff_container
 *
 * Cada quadro guarda só o retângulo que mudou desde o que está na tela, com os pixels iguais transparentes e mistura
 * alfa sobre o quadro de baixo: a sala parada não se repete a cada quadro. Com `fuzz`, um pixel que mudou até esse
 * tanto em cada canal (a tremulação da luz, a fumaça) fica como estava; o desenho não borra, porque nenhum pixel é
 * misturado com o vizinho, e o erro não acumula, porque a comparação é com o que está na tela.
 */

export interface Rgba { readonly w: number; readonly h: number; readonly data: Uint8Array }

export interface FrameDelta {
  /** Canto do retângulo no quadro inteiro (par: o ANMF guarda x/2 e y/2). */
  readonly x: number;
  readonly y: number;
  /** O retângulo, com alfa 0 onde o pixel fica como está na tela e 255 onde muda. */
  readonly rect: Rgba;
  /** A tela depois deste quadro (a base da comparação seguinte). */
  readonly shown: Rgba;
  /** Pixels que mudaram. */
  readonly changed: number;
}

/**
 * O que muda da tela `shown` para o quadro `cur` (mesmo tamanho). Sem `shown`, o quadro inteiro. Nada muda: um
 * retângulo 2×2 transparente (o WebP não aceita quadro vazio, e o tempo do quadro precisa existir).
 */
export function frameDelta(shown: Rgba | null, cur: Rgba, fuzz = 0): FrameDelta {
  const { w, h, data } = cur;
  if (!shown) {
    const full = opaque(data);
    return { x: 0, y: 0, rect: { w, h, data: full }, shown: { w, h, data: full }, changed: w * h };
  }
  if (shown.w !== w || shown.h !== h) throw new Error('quadros de tamanhos diferentes');
  const next = new Uint8Array(shown.data);
  const mask = new Uint8Array(w * h);
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1; let changed = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (Math.abs(data[i]! - next[i]!) <= fuzz && Math.abs(data[i + 1]! - next[i + 1]!) <= fuzz && Math.abs(data[i + 2]! - next[i + 2]!) <= fuzz) continue;
      mask[p] = 1;
      changed++;
      next[i] = data[i]!;
      next[i + 1] = data[i + 1]!;
      next[i + 2] = data[i + 2]!;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const after = { w, h, data: next };
  if (x1 < 0) return { x: 0, y: 0, rect: { w: 2, h: 2, data: new Uint8Array(16) }, shown: after, changed: 0 };
  // canto par (regra do ANMF); a largura e a altura acompanham para não perder a última coluna e linha
  x0 -= x0 % 2;
  y0 -= y0 % 2;
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;
  const out = new Uint8Array(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const p = (y0 + y) * w + x0 + x;
      if (!mask[p]) continue;
      const i = p * 4;
      const o = (y * rw + x) * 4;
      out[o] = next[i]!;
      out[o + 1] = next[i + 1]!;
      out[o + 2] = next[i + 2]!;
      out[o + 3] = 255;
    }
  }
  return { x: x0, y: y0, rect: { w: rw, h: rh, data: out }, shown: after, changed };
}

function opaque(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data);
  for (let i = 3; i < out.length; i += 4) out[i] = 255;
  return out;
}

/**
 * Amplia por um fator inteiro, cada pixel virando um bloco k×k da mesma cor (vizinho mais próximo): o pixel art continua
 * nítido. Fator 1 devolve a imagem como está.
 */
export function upscale(img: Rgba, k: number): Rgba {
  if (!Number.isInteger(k) || k < 1) throw new Error(`fator de ampliação precisa ser inteiro e positivo: ${k}`);
  if (k === 1) return img;
  const w = img.w * k;
  const data = new Uint8Array(w * img.h * k * 4);
  for (let y = 0; y < img.h; y++) {
    // monta uma linha ampliada e copia k vezes
    const row = new Uint8Array(w * 4);
    for (let x = 0; x < img.w; x++) {
      const src = (y * img.w + x) * 4;
      for (let r = 0; r < k; r++) row.set(img.data.subarray(src, src + 4), (x * k + r) * 4);
    }
    for (let r = 0; r < k; r++) data.set(row, (y * k + r) * w * 4);
  }
  return { w, h: img.h * k, data };
}

/** Os blocos de um arquivo RIFF/WEBP: [nome, conteúdo]. */
export function riffChunks(file: Uint8Array): [string, Uint8Array][] {
  const tag = (o: number) => String.fromCharCode(file[o]!, file[o + 1]!, file[o + 2]!, file[o + 3]!);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WEBP') throw new Error('não é WebP');
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const out: [string, Uint8Array][] = [];
  let o = 12;
  while (o + 8 <= file.length) {
    const size = view.getUint32(o + 4, true);
    out.push([tag(o), file.subarray(o + 8, o + 8 + size)]);
    o += 8 + size + (size & 1);
  }
  return out;
}

export interface AnimFrame {
  /** Um WebP parado (o retângulo do quadro), como sai do canvas. */
  readonly webp: Uint8Array;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Quanto tempo o quadro fica na tela, em ms. */
  readonly ms: number;
}

/** Monta o WebP animado de tela `width`×`height`, em laço infinito, com fundo transparente. */
export function animatedWebp(frames: readonly AnimFrame[], width: number, height: number): Uint8Array {
  if (frames.length === 0) throw new Error('sem quadros');
  const parts: Uint8Array[] = [];
  const vp8x = new Uint8Array(10);
  vp8x[0] = 0x10 | 0x02; // alfa e animação
  u24(vp8x, 4, width - 1);
  u24(vp8x, 7, height - 1);
  parts.push(chunk('VP8X', vp8x));
  parts.push(chunk('ANIM', new Uint8Array([0, 0, 0, 0, 0, 0]))); // fundo BGRA transparente; 0 voltas = sem fim
  for (const f of frames) {
    if (f.x % 2 || f.y % 2) throw new Error('canto do quadro precisa ser par');
    if (f.x + f.w > width || f.y + f.h > height) throw new Error('quadro sai da tela');
    // só o desenho do quadro (ALPH + VP8, ou VP8L); o VP8X e o ICCP do arquivo parado ficam de fora
    const body = riffChunks(f.webp).filter(([n]) => n === 'ALPH' || n === 'VP8 ' || n === 'VP8L').map(([n, d]) => chunk(n, d));
    if (body.length === 0) throw new Error('quadro sem imagem');
    const head = new Uint8Array(16);
    u24(head, 0, f.x / 2);
    u24(head, 3, f.y / 2);
    u24(head, 6, f.w - 1);
    u24(head, 9, f.h - 1);
    u24(head, 12, Math.max(1, Math.round(f.ms)));
    head[15] = 0; // mistura alfa sobre o quadro de baixo, sem descartar
    parts.push(chunk('ANMF', concat([head, ...body])));
  }
  const body = concat(parts);
  const riff = new Uint8Array(12 + body.length);
  riff.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(riff.buffer).setUint32(4, 4 + body.length, true);
  riff.set([0x57, 0x45, 0x42, 0x50], 8);
  riff.set(body, 12);
  return riff;
}

function chunk(name: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + data.length + (data.length & 1));
  for (let i = 0; i < 4; i++) out[i] = name.charCodeAt(i);
  new DataView(out.buffer).setUint32(4, data.length, true);
  out.set(data, 8);
  return out;
}

function u24(buf: Uint8Array, at: number, v: number): void {
  buf[at] = v & 0xff;
  buf[at + 1] = (v >> 8) & 0xff;
  buf[at + 2] = (v >> 16) & 0xff;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
