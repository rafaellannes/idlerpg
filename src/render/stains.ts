import { Container, Sprite, Texture } from 'pixi.js';

/**
 * Manchas no chão (referência: How Many Dudes?, docs/retencao.md): cada morte deixa uma mancha pequena na cor do monstro, e
 * elas ficam até a sala acabar. O chão vira o registro da luta: onde a horda caiu, onde o estouro grande foi. Sprites
 * parados numa camada logo acima do piso (a escuridão da sala passa por cima, como no chão), num anel com teto: a mais
 * velha é reaproveitada. Sem passo por quadro.
 */
export const STAIN_CAP = 120;
/** Com "Reduzir tremidas e flashes": metade das manchas. */
export const STAIN_CAP_CALM = 60;
/**
 * Tamanho da mancha comum, em pixels lógicos: 16 = a arte de 64 px em 1/4, a mesma densidade dos monstros HD (o pixel da
 * mancha bate com o do resto da sala).
 */
export const STAIN_SIZE = 16;
/** Mancha do estouro em massa completo, em múltiplos da comum: a marca do recorde no meio da sala. */
export const STAIN_BURST = 4;

/**
 * Cor da mancha por tipo de monstro: tom médio (lê no piso escuro sem brilhar), o miolo mais claro que a borda vem da
 * textura. Osso vira pó claro, carne vira sangue, espectro vira ectoplasma, cria da Ruptura vira icor violeta.
 */
export const STAIN_COLOR: Readonly<Record<string, number>> = {
  skeleton: 0x8c826a, imp: 0x9a1a10, knight: 0x7a1414, wraith: 0x4a8ac0, gargoyle: 0x6c6874, rupture_spawn: 0x7a2ab8,
  coffer_guard: 0x7a1414, conjurer: 0x8a38d8, brood: 0x7a2ab8, jailer: 0x7a1414, frost_lady: 0x4a8ac0,
  elder_gargoyle: 0x6c6874, forge_master: 0x8a3a12, ember_lord: 0x8a3a12, rupture_herald: 0x7a2ab8,
};
export const STAIN_DEFAULT = 0x7a1414;
/** Chão queimado do estouro em massa (brasa apagada). */
export const STAIN_SCORCH = 0x5a2a16;

/** Qual vaga do anel usar: as livres primeiro, depois a mais velha (o anel nunca passa do teto). */
export class StainRing {
  private next = 0;
  used = 0;

  take(cap: number): number {
    if (this.next >= cap) this.next = 0;
    const i = this.next++;
    this.used = Math.min(cap, Math.max(this.used, i + 1));
    return i;
  }

  clear(): void {
    this.next = 0;
    this.used = 0;
  }
}

/**
 * Converte a arte do estouro de sangue (vermelha) em cinza tingível, com o miolo claro e a borda escura: tingida pela cor do
 * monstro, a mancha tem borda e não fica chapada. Processa a arte que existe, nada é desenhado por código.
 */
export function stainTexture(src: Texture): Texture {
  const res = src.source.resource as CanvasImageSource | undefined;
  const w = src.source.pixelWidth;
  const h = src.source.pixelHeight;
  if (!res || typeof document === 'undefined') return src;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) return src;
  g.drawImage(res, 0, 0);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const src0 = new Uint8ClampedArray(d);
  // Engrossa o respingo (dilatação de raio 2 com queda): os pontinhos soltos da arte viram uma poça com borda respingada.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a = 0; let v = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const sx = x + dx; const sy = y + dy;
          if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
          const k = (sy * w + sx) * 4;
          const fall = 1 - Math.hypot(dx, dy) / 3.2;
          const ak = src0[k + 3]! * fall;
          if (ak > a) { a = ak; v = Math.max(src0[k]!, src0[k + 1]!, src0[k + 2]!) / 255; }
        }
      }
      const i = (y * w + x) * 4;
      // Poucos degraus de alfa e de tom (como uma paleta de pixel art): borda escura, miolo claro, sem degradê de borrão.
      const tone = v > 0.6 ? 255 : 170;
      d[i] = tone; d[i + 1] = tone; d[i + 2] = tone;
      d[i + 3] = a < 45 ? 0 : a < 110 ? 120 : 225;
    }
  }
  g.putImageData(img, 0, 0);
  const t = Texture.from(c);
  t.source.scaleMode = 'nearest';
  return t;
}

export class StainField {
  readonly layer = new Container();
  private readonly sprites: Sprite[] = [];
  private readonly ring = new StainRing();

  constructor(private readonly tex: Texture, private readonly calm: () => boolean) {}

  /** Manchas no chão agora (o teto da opção atual vale mesmo com o anel cheio de antes). */
  get count(): number { return Math.min(this.ring.used, this.calm() ? STAIN_CAP_CALM : STAIN_CAP); }

  /** Uma mancha em (x, y) px do mundo; `size` em múltiplos da comum; `flip` (0–1) escolhe um dos quatro espelhos. */
  add(x: number, y: number, color: number, size: number, flip: number): void {
    const cap = this.calm() ? STAIN_CAP_CALM : STAIN_CAP;
    // Teto baixou (a opção ligou com o anel cheio): as vagas acima do novo teto somem.
    for (let k = cap; k < this.sprites.length; k++) this.sprites[k]!.visible = false;
    const i = this.ring.take(cap);
    let s = this.sprites[i];
    if (!s) {
      s = new Sprite(this.tex);
      s.anchor.set(0.5);
      this.sprites[i] = s;
      this.layer.addChild(s);
    }
    const sc = (STAIN_SIZE * size) / Math.max(1, this.tex.width);
    // Sem girar nem achatar (pixel duro como o resto da arte): a variação é o espelho.
    const q = Math.floor(flip * 4) % 4;
    s.visible = true;
    s.position.set(Math.round(x), Math.round(y));
    s.scale.set(q & 1 ? -sc : sc, q & 2 ? -sc : sc);
    s.tint = color;
    s.alpha = 0.85;
  }

  /** Sala nova: o chão volta limpo. */
  clear(): void {
    for (const s of this.sprites) s.visible = false;
    this.ring.clear();
  }

  destroy(): void {
    this.layer.destroy({ children: true });
    this.sprites.length = 0;
  }
}
