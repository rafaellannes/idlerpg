import { Container, Sprite, Texture } from 'pixi.js';

/**
 * Manchas no chão (referência: How Many Dudes?, docs/retencao.md): cada morte deixa uma mancha pequena na cor do monstro, e
 * elas ficam até a sala acabar. O chão vira o registro da luta: onde a horda caiu, onde o estouro grande foi. Sprites
 * parados numa camada logo depois da luz da sala, em multiplicação (só escurecem o chão já iluminado, como uma mancha de
 * verdade absorve a luz), num anel com teto: a mais velha é reaproveitada. Sem passo por quadro.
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
 * Opacidade da mancha comum. Rastro da batalha que só se nota olhando o chão: a 0,85, o acúmulo do enxame virou uma nuvem
 * laranja e magenta que lia como aura (revisão da coordenação, 2026-12-11). Empilhadas, as manchas tendem à própria cor,
 * que é escura, então nunca brilham.
 */
export const STAIN_ALPHA = 0.35;
/** A marca queimada do estouro grande é a única mais forte (o recorde fica visível no chão). */
export const STAIN_ALPHA_SCORCH = 0.45;

/**
 * Cor da mancha por tipo de monstro, como fator de escurecimento: a mancha multiplica o chão já iluminado (vem depois da luz
 * da sala), então só escurece e mantém o matiz do chão. Tom médio, quase sem saturação, só um puxão para quem caiu: osso
 * vira pó, carne vira sangue seco, espectro vira um úmido frio, cria da Ruptura vira icor apagado. Antes ela ficava embaixo
 * da luz somada, e o chão escurecido ficava só com o laranja da luz (a nuvem laranja e magenta da revisão).
 */
const DUST = 0x8c887e;
const BLOOD = 0x806058;
const COLD = 0x6c7e8c;
const STONE = 0x7c7a84;
const ICHOR = 0x7a6488;
const EMBER = 0x80685a;
export const STAIN_COLOR: Readonly<Record<string, number>> = {
  skeleton: DUST, imp: 0x80625a, knight: BLOOD, wraith: COLD, gargoyle: STONE, rupture_spawn: ICHOR,
  coffer_guard: BLOOD, conjurer: 0x786088, brood: ICHOR, jailer: BLOOD, frost_lady: COLD,
  elder_gargoyle: STONE, forge_master: EMBER, ember_lord: EMBER, rupture_herald: ICHOR,
};
export const STAIN_DEFAULT = BLOOD;
/** Chão queimado do estouro em massa (brasa apagada): o fator mais escuro. */
export const STAIN_SCORCH = 0x4a3e36;

/**
 * Pose de uma mancha a partir de um sorteio (0–1): um dos 8 giros/espelhos em quartos de volta (o pixel continua no grid),
 * um pouco de tamanho e até 3 px de deslocamento, para que mortes no mesmo ponto não empilhem a mesma forma.
 */
export function stainPose(r: number): { rot: number; flip: boolean; scale: number; dx: number; dy: number } {
  const k = Math.min(7, Math.floor(r * 8));
  const j = r * 8 - k;
  const frac = (v: number) => v - Math.floor(v);
  return {
    rot: (k & 3) * (Math.PI / 2),
    flip: (k & 4) !== 0,
    scale: 0.8 + 0.45 * j,
    dx: Math.round(frac(j * 13.7) * 6) - 3,
    dy: Math.round(frac(j * 97.3) * 6) - 3,
  };
}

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
 * Converte a arte do estouro de sangue (vermelha) em cinza tingível, com o miolo um pouco mais claro que a borda: tingida
 * pela cor (escura) do monstro, a mancha tem borda e não fica chapada. Processa a arte que existe, nada é desenhado por código.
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

/** Casa da grade de ocupação, em pixels lógicos (meia laje). */
export const STAIN_CELL = 8;
/** Manchas por casa antes de a próxima ir para a vizinha: em multiplicação, cada camada a mais escurece. */
export const STAIN_PER_CELL = 2;
/** Até quantas casas a mancha anda (com 2 por casa, 9×9 casas cabem mais que o teto do anel). */
const STAIN_REACH = 4;

/**
 * Onde a mancha cai: no ponto da morte se a casa tem vaga, senão na casa vizinha mais perto com vaga (anel por anel, a
 * partir de um ponto sorteado). Assim 28 mortes no mesmo ponto viram uma poça que cresce para fora, e não um borrão preto.
 */
export class StainGrid {
  private readonly cells = new Map<string, number>();

  place(x: number, y: number, r: number): { x: number; y: number; key: string } {
    const cx = Math.floor(x / STAIN_CELL);
    const cy = Math.floor(y / STAIN_CELL);
    let dx = 0; let dy = 0;
    if ((this.cells.get(`${cx},${cy}`) ?? 0) >= STAIN_PER_CELL) {
      search: for (let d = 1; d <= STAIN_REACH; d++) {
        const ring: [number, number][] = [];
        for (let i = -d; i <= d; i++) ring.push([i, -d], [i, d]);
        for (let i = -d + 1; i <= d - 1; i++) ring.push([-d, i], [d, i]);
        const start = Math.floor(r * ring.length) % ring.length;
        for (let k = 0; k < ring.length; k++) {
          const [ox, oy] = ring[(start + k) % ring.length]!;
          if ((this.cells.get(`${cx + ox},${cy + oy}`) ?? 0) < STAIN_PER_CELL) { dx = ox; dy = oy; break search; }
        }
      }
    }
    const key = `${cx + dx},${cy + dy}`;
    this.cells.set(key, (this.cells.get(key) ?? 0) + 1);
    return { x: x + dx * STAIN_CELL, y: y + dy * STAIN_CELL, key };
  }

  /** A vaga do anel foi reaproveitada: a mancha velha sai da casa dela. */
  remove(key: string): void {
    const n = this.cells.get(key) ?? 0;
    if (n <= 1) this.cells.delete(key); else this.cells.set(key, n - 1);
  }

  clear(): void { this.cells.clear(); }
}

export class StainField {
  readonly layer = new Container();
  private readonly sprites: Sprite[] = [];
  private readonly ring = new StainRing();
  private readonly grid = new StainGrid();
  /** Casa de cada vaga ('' = marca queimada, fora da grade). */
  private readonly keys: string[] = [];

  constructor(private readonly tex: Texture, private readonly calm: () => boolean) {}

  /** Manchas no chão agora (o teto da opção atual vale mesmo com o anel cheio de antes). */
  get count(): number { return Math.min(this.ring.used, this.calm() ? STAIN_CAP_CALM : STAIN_CAP); }

  /**
   * Uma mancha em (x, y) px do mundo; `size` em múltiplos da comum; `r` (0–1) sorteia a pose; `strong` é a marca queimada
   * do estouro grande.
   */
  add(x: number, y: number, color: number, size: number, r: number, strong = false): void {
    const cap = this.calm() ? STAIN_CAP_CALM : STAIN_CAP;
    // Teto baixou (a opção ligou com o anel cheio): as vagas acima do novo teto somem.
    for (let k = cap; k < this.sprites.length; k++) {
      this.sprites[k]!.visible = false;
      const key = this.keys[k];
      if (key) { this.grid.remove(key); this.keys[k] = ''; }
    }
    const i = this.ring.take(cap);
    let s = this.sprites[i];
    if (!s) {
      s = new Sprite(this.tex);
      s.anchor.set(0.5);
      this.sprites[i] = s;
      this.layer.addChild(s);
    }
    const old = this.keys[i];
    if (old) this.grid.remove(old);
    // A marca queimada fica onde o estouro foi; as comuns se espalham quando a casa enche.
    const at = strong ? { x, y, key: '' } : this.grid.place(x, y, r);
    this.keys[i] = at.key;
    const p = stainPose(r);
    const sc = (STAIN_SIZE * size * p.scale) / Math.max(1, this.tex.width);
    s.visible = true;
    s.position.set(Math.round(at.x) + p.dx, Math.round(at.y) + p.dy);
    s.rotation = p.rot;
    s.scale.set(p.flip ? -sc : sc, sc);
    s.tint = color;
    s.blendMode = 'multiply';
    s.alpha = strong ? STAIN_ALPHA_SCORCH : STAIN_ALPHA;
  }

  /** Sala nova: o chão volta limpo. */
  clear(): void {
    for (const s of this.sprites) s.visible = false;
    this.ring.clear();
    this.grid.clear();
    this.keys.length = 0;
  }

  destroy(): void {
    this.layer.destroy({ children: true });
    this.sprites.length = 0;
  }
}
