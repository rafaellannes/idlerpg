import { Container, Sprite, Texture, type TextureSource } from 'pixi.js';
import { ctx2d, makeCanvas } from './pixel';

/**
 * Marca permanente de cada Voto na heroína (frente F3b). Regras: discreta (a heroína continua sendo a primeira coisa que
 * se vê), nada cobre o corpo (tudo fica atrás dela, na borda, ou é linha fina de luz), e cada Voto se distingue dos
 * outros e dos estados que já existem (Febre: aura vermelha pulsando rápido; Marca: aura de brasa; Revide: silhueta de aço).
 *
 * - Pacto de Sangue: halo carmim atrás do corpo que bate como um coração (duas batidas e pausa), apagado entre elas.
 * - Bastião: borda de bronze em volta do corpo (as placas marcadas), com um reflexo que passa a cada ~3 s.
 * - Mão Firme: halo frio e parado, sem piscar nem faísca (a firmeza é o contraste com o resto).
 * - Ruína em Cadeia: veios de brasa no corpo (as rachaduras da arte do FLUX recortadas pela silhueta dela), respirando.
 * - Pira Adormecida: brasas orbitando na altura da cintura; mais e mais vivas conforme a pira enche.
 */

export const VOW = {
  pact: 'vow_blood_pact', fuse: 'vow_fuse', bastion: 'vow_bastion', steady: 'vow_steady_hand', pyre: 'vow_banked_ember',
} as const;

/** Batida de coração (0–1) no instante `t`: uma batida forte, outra mais fraca logo depois e pausa (ciclo de 1,4 s). */
export function heartbeat(t: number): number {
  const p = ((t % 1.4) + 1.4) % 1.4;
  const beat = (c: number, w: number) => Math.max(0, 1 - Math.abs(p - c) / w);
  return Math.max(beat(0.1, 0.1), 0.65 * beat(0.36, 0.1));
}

/** Reflexo que passa pela borda (0–1): 0,3 s a cada `period` segundos. */
export function glint(t: number, period = 3.2): number {
  const p = ((t % period) + period) % period;
  return p < 0.3 ? Math.sin((p / 0.3) * Math.PI) : 0;
}

/** Brasas orbitando com a pira nesta fração: quantas (3 a 6) e quão vivas (0,35 a 1). */
export function orbitEmbers(fill: number): { n: number; bright: number } {
  const f = Math.max(0, Math.min(1, fill));
  return { n: 3 + Math.round(f * 3), bright: 0.35 + 0.65 * f };
}

/** Direções da borda do Bastião (pixels de tela). */
const RIM: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ORBIT_MAX = 6;

export interface VowState {
  vows: ReadonlySet<string>;
  /** Fração da pira (0–1) para as brasas orbitando. */
  pyreFill: number;
  time: number;
  /** Pixels de tela por pixel lógico (a borda tem 1 px de tela). */
  res: number;
  /** "Reduzir tremidas e flashes": sem pulso nem reflexo (marcas paradas, no meio da força). */
  calm: boolean;
  /** Intensidade dos efeitos das Opções (as marcas nunca somem: piso de 0,5). */
  intensity: number;
  dead: boolean;
}

export class VowMarks {
  /** Atrás do corpo (dentro do contêiner da heroína, antes do sprite dela). */
  readonly back = new Container();
  /** Na frente do corpo: só linha fina de luz (veios) e as brasas que passam pela frente. */
  readonly front = new Container();
  private readonly pact = new Sprite();
  private readonly steady = new Sprite();
  private readonly rim: Sprite[] = [];
  private readonly veins = new Sprite();
  private readonly orbit: Sprite[] = [];
  private readonly veinCache = new Map<number, Texture>();
  /** Atlas dos veios, feito na primeira vez que a Ruína em Cadeia aparece (lê os pixels do atlas inteiro: não na partida). */
  private veinTexture: Texture | null = null;
  private scaleMode: 'nearest' | 'linear' | null = null;
  private shown = 0;

  constructor(private readonly heroSource: TextureSource, private readonly crack: Texture, private readonly ember: Texture,
    private readonly silhouette: (tex: Texture) => Texture) {
    for (const s of [this.pact, this.steady, this.veins]) s.blendMode = 'add';
    for (let i = 0; i < RIM.length; i++) { const r = new Sprite(); r.tint = 0xc8965a; this.rim.push(r); }
    for (let i = 0; i < ORBIT_MAX * 2; i++) {
      const o = new Sprite(ember);
      o.anchor.set(0.5);
      o.blendMode = 'add';
      o.visible = false;
      this.orbit.push(o);
    }
    // Atrás: halos, borda e a metade de trás da órbita; na frente: veios e a metade da frente.
    this.back.addChild(this.steady, this.pact, ...this.rim, ...this.orbit.slice(0, ORBIT_MAX));
    this.front.addChild(this.veins, ...this.orbit.slice(ORBIT_MAX));
  }

  /** Quantas marcas de Voto estão à vista (vitrine e testes). */
  get count(): number { return this.shown; }

  /** Mesmo recorte do atlas da heroína, só com os veios de brasa dentro do corpo. */
  private veinFrame(tex: Texture): Texture {
    let v = this.veinCache.get(tex.uid);
    if (!v) {
      if (!this.veinTexture) {
        this.veinTexture = veinAtlas(this.heroSource, this.crack);
        if (this.scaleMode) this.veinTexture.source.scaleMode = this.scaleMode;
      }
      v = new Texture({ source: this.veinTexture.source, frame: tex.frame, orig: tex.orig, trim: tex.trim, rotate: tex.rotate });
      this.veinCache.set(tex.uid, v);
    }
    return v;
  }

  /** Mesmo filtro do atlas da heroína. */
  setScaleMode(mode: 'nearest' | 'linear'): void {
    this.scaleMode = mode;
    if (this.veinTexture) this.veinTexture.source.scaleMode = mode;
  }

  sync(body: Sprite, s: VowState): void {
    const has = (id: string) => !s.dead && s.vows.has(id);
    const k = 0.5 + 0.5 * Math.max(0, Math.min(1, s.intensity));
    const sil = this.silhouette(body.texture);
    let shown = 0;

    // Pacto de Sangue: halo carmim batendo como coração.
    this.pact.visible = has(VOW.pact);
    if (this.pact.visible) {
      shown++;
      const beat = s.calm ? 0.45 : heartbeat(s.time);
      this.follow(this.pact, body, 0, 0.5, 1.07);
      this.pact.texture = sil;
      this.pact.tint = 0xc0102a;
      this.pact.alpha = k * (0.18 + 0.5 * beat);
    }

    // Mão Firme: halo frio parado (nada pisca).
    this.steady.visible = has(VOW.steady);
    if (this.steady.visible) {
      shown++;
      this.follow(this.steady, body, 0, 0.5, 1.1);
      this.steady.texture = sil;
      this.steady.tint = 0xcfe2ff;
      this.steady.alpha = k * 0.26;
    }

    // Bastião: borda de bronze de 1 px de tela, com um reflexo que passa.
    const bastion = has(VOW.bastion);
    if (bastion) shown++;
    const px = 1 / Math.max(1, s.res);
    const g = s.calm ? 0 : glint(s.time);
    for (let i = 0; i < RIM.length; i++) {
      const r = this.rim[i]!;
      r.visible = bastion;
      if (!bastion) continue;
      const [dx, dy] = RIM[i]!;
      r.texture = sil;
      this.follow(r, body, dx * px, dy * px, 1);
      r.tint = g > 0.05 ? 0xffe8c0 : 0xc8965a;
      r.alpha = k * (0.6 + 0.4 * g);
    }

    // Ruína em Cadeia: veios de brasa, respirando devagar.
    this.veins.visible = has(VOW.fuse);
    if (this.veins.visible) {
      shown++;
      this.veins.texture = this.veinFrame(body.texture);
      this.follow(this.veins, body, 0, 0, 1);
      this.veins.tint = 0xff8a30;
      const breath = s.calm ? 0.5 : 0.5 + 0.5 * Math.sin(s.time * 2.1);
      this.veins.alpha = k * (0.75 + 0.25 * breath);
    }

    // Pira Adormecida: brasas orbitando a cintura (as de cima da elipse passam atrás dela).
    const pyre = has(VOW.pyre);
    if (pyre) shown++;
    const { n, bright } = orbitEmbers(s.pyreFill);
    // Altura da cintura (o quadro da heroína tem folga para a espada: a altura dele não serve de régua).
    const lift = -10;
    for (let i = 0; i < ORBIT_MAX; i++) {
      const a = (s.calm ? 0 : s.time * 1.3) + (i / n) * Math.PI * 2;
      const behind = Math.sin(a) < 0;
      const on = pyre && i < n;
      const backSp = this.orbit[i]!;
      const frontSp = this.orbit[ORBIT_MAX + i]!;
      backSp.visible = on && behind;
      frontSp.visible = on && !behind;
      const sp = behind ? backSp : frontSp;
      if (!on) continue;
      sp.position.set(Math.cos(a) * 10, lift + Math.sin(a) * 3.5);
      const flick = s.calm ? 1 : 0.8 + 0.2 * Math.sin(s.time * 9 + i * 1.7);
      sp.scale.set((7 + bright * 3) / Math.max(1, this.ember.width));
      sp.tint = bright > 0.8 ? 0xffc060 : bright > 0.5 ? 0xff8a30 : 0xd04a1a;
      // Piso de 0,55: adormecida ainda se vê; a pira cheia acende até 1.
      sp.alpha = k * (0.55 + 0.45 * bright) * flick * (behind ? 0.65 : 1);
    }
    this.shown = shown;
  }

  /** Mesmo quadro, âncora e escala do corpo (multiplicada por `grow`), deslocado `dx`, `dy` (px lógicos). */
  private follow(sp: Sprite, body: Sprite, dx: number, dy: number, grow: number): void {
    sp.anchor.copyFrom(body.anchor);
    sp.scale.set(body.scale.x * grow, body.scale.y * grow);
    sp.position.set(body.x + dx, body.y + dy);
  }

  destroy(): void {
    for (const t of this.veinCache.values()) t.destroy(false);
    this.veinCache.clear();
    this.veinTexture?.destroy(true);
    this.veinTexture = null;
    this.back.destroy({ children: true });
    this.front.destroy({ children: true });
  }
}

/**
 * Recorta o padrão de veios pela heroína, no lugar (`hero` vira o resultado): branco, com alfa = alfa do padrão × alfa
 * dela × quão escuro é o pixel dela. Veio em brasa só na armadura escura; cabelo, pele e lâmina clara ficam limpos
 * (somado em cima de branco, o laranja vira mancha).
 */
export function veinPixels(hero: Uint8ClampedArray, pattern: Uint8ClampedArray): void {
  for (let i = 0; i < hero.length; i += 4) {
    const lum = (0.3 * hero[i]! + 0.59 * hero[i + 1]! + 0.11 * hero[i + 2]!) / 255;
    const dark = Math.min(1, Math.max(0, (0.6 - lum) / 0.3));
    const a = (pattern[i + 3]! * hero[i + 3]! * dark) / 255;
    hero[i] = 255;
    hero[i + 1] = 255;
    hero[i + 2] = 255;
    hero[i + 3] = Math.round(a);
  }
}

/** Desvios (px de arte) com que a rachadura é redesenhada para engrossar a linha. */
const THICKEN: readonly (readonly [number, number])[] = [[0, 0], [2, 0], [0, 2]];

/**
 * Atlas da heroína com os veios: as rachaduras da arte (`crack`, luz em alfa) repetidas pelo atlas inteiro e recortadas
 * pelos pixels escuros dela (`veinPixels`). Feito uma vez (sem máscara por quadro, que custa um passe de filtro).
 */
function veinAtlas(src: TextureSource, crack: Texture): Texture {
  const w = src.pixelWidth;
  const h = src.pixelHeight;
  const img = crack.source.resource as CanvasImageSource;
  const cw = crack.source.pixelWidth;
  const ch = crack.source.pixelHeight;
  // Padrão das rachaduras numa tela própria (composição normal): `source-in` apaga a tela inteira a cada desenho, então
  // o recorte pela heroína é um desenho só, no fim.
  const pat = makeCanvas(w, h);
  const p = ctx2d(pat);
  p.imageSmoothingEnabled = false;
  // Rachadura um pouco menor que um quadro de 110 px: cada pose pega 2–3 linhas dela, não uma teia.
  const tw = 96;
  const th = Math.round((tw * ch) / Math.max(1, cw));
  // Desenhada três vezes com 2 px de desvio: a linha fica com ~1 px lógico (4 px de arte), legível no tamanho do jogo.
  for (let ty = 0; ty < h; ty += th) {
    for (let tx = -40; tx < w; tx += tw) {
      const ox = tx + ((ty / th) % 2) * 40;
      for (const [dx, dy] of THICKEN) p.drawImage(img, ox + dx, ty + dy, tw, th);
    }
  }
  const c = makeCanvas(w, h);
  const x = ctx2d(c);
  x.drawImage(src.resource as CanvasImageSource, 0, 0);
  const hero = x.getImageData(0, 0, w, h);
  veinPixels(hero.data, p.getImageData(0, 0, w, h).data);
  x.putImageData(hero, 0, 0);
  const t = Texture.from(c);
  t.source.scaleMode = src.scaleMode;
  return t;
}
