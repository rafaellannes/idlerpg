import { Container, Sprite, Texture, type TextureSource } from 'pixi.js';
import { ctx2d, makeCanvas } from './pixel';

/**
 * Legibilidade da heroína no pico (auditoria P3.1, skill `game-feel`): ela tem de ser achável em qualquer quadro.
 * - Uma cópia dela por cima dos próprios efeitos (que somam luz): com efeitos sobre ela, a cópia fica com alfa ≥ 0,45,
 *   então os efeitos aparecem com no máximo 0,55 sobre o sprite; com muitos efeitos ou monstros em volta, a cópia
 *   fica opaca e ganha contorno de 2 tons (escuro por dentro, claro por fora), um pixel de tela cada.
 * - Brilhos no corpo dela (subida de nível, Revide, Marca) usam a silhueta branca do mesmo quadro, somada.
 */

/** Alfa da cópia por cima dos efeitos e força do contorno, pelo que está em volta dela. */
export interface Legibility { ghost: number; rim: number }

/**
 * Cobertura de efeitos sobre o corpo (soma dos alfas dos efeitos grandes que encostam nela) a partir da qual ela fica por
 * cima, opaca e com contorno. Era "7 efeitos centrados nela"; no fogo do Redemoinho com as explosões da cadeia em volta,
 * ela sumia antes de chegar lá (parte 7, pedido da coordenação).
 */
export const BUSY_FX = 3;
/** Monstros colados nela a partir dos quais ela ganha contorno (horda em volta, mesmo sem efeito). */
export const BUSY_MONSTERS = 6;
/** Alfa mínimo da cópia com algum efeito sobre ela: os efeitos ficam com no máximo 1 − 0,45 = 0,55 sobre o sprite. */
export const GHOST_MIN = 0.45;

/** Quanto mostrar da cópia e do contorno pelo número de efeitos e de monstros perto dela. */
export function legibility(fxNear: number, monstersNear: number): Legibility {
  if (fxNear >= BUSY_FX || monstersNear >= BUSY_MONSTERS) return { ghost: 1, rim: 1 };
  if (fxNear > 0) return { ghost: GHOST_MIN, rim: 0 };
  return { ghost: 0, rim: 0 };
}

/** Oito direções do contorno (em pixels de tela). */
const DIRS: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
const RIM_DARK = 0x140a10;
const RIM_LIGHT = 0xffe2b8;

export class HeroOverlay {
  /** Camada acima dos efeitos que somam luz (fxAdd) e abaixo dos números. */
  readonly top = new Container();
  /** Brilho atrás do corpo (dentro do contêiner da heroína, antes do sprite): aura da Marca. */
  readonly aura = new Sprite();
  private readonly ghost = new Sprite();
  private readonly flashSp = new Sprite();
  private readonly dark: Sprite[] = [];
  private readonly light: Sprite[] = [];
  private readonly silCache = new Map<number, Texture>();
  private readonly silTexture: Texture;
  private readonly silSource: TextureSource;
  private ghostA = 0;
  private rimA = 0;
  /** Segura o contorno um instante depois que a confusão passa (sem piscar a cada quadro). */
  private busyHold = 0;
  private flashColor = 0xffffff;
  private flashA = 0;
  private flashLife = 1;
  private flashStart = 0;
  private auraColor: number | null = null;
  private auraA = 0;
  private auraStrength = 1;

  constructor(heroSource: TextureSource) {
    this.silTexture = silhouetteTexture(heroSource);
    this.silSource = this.silTexture.source;
    for (let i = 0; i < DIRS.length; i++) {
      const l = new Sprite(); l.tint = RIM_LIGHT; this.light.push(l);
    }
    for (let i = 0; i < DIRS.length; i++) {
      const d = new Sprite(); d.tint = RIM_DARK; this.dark.push(d);
    }
    this.flashSp.blendMode = 'add';
    this.aura.blendMode = 'add';
    this.aura.visible = false;
    this.top.addChild(...this.light, ...this.dark, this.ghost, this.flashSp);
    this.top.visible = false;
  }

  /** Silhueta branca do quadro (mesmo recorte do atlas da heroína), criada uma vez por quadro. */
  silhouette(tex: Texture): Texture {
    let s = this.silCache.get(tex.uid);
    if (!s) {
      s = new Texture({ source: this.silSource, frame: tex.frame, orig: tex.orig, trim: tex.trim, rotate: tex.rotate });
      this.silCache.set(tex.uid, s);
    }
    return s;
  }

  /** Brilho no corpo inteiro (silhueta somada) que some em `life` segundos. */
  flash(color: number, alpha: number, life: number): void {
    if (alpha < this.flashA) return; // um brilho mais forte em curso não é trocado por um fraco
    this.flashColor = color;
    this.flashA = alpha;
    this.flashStart = alpha;
    this.flashLife = Math.max(0.05, life);
  }

  /** Mesmo filtro do atlas da heroína (pixel inteiro só em resolução múltipla de 4; fora disso, suaviza). */
  setScaleMode(mode: 'nearest' | 'linear'): void { this.silSource.scaleMode = mode; }

  /** Aura atrás do corpo (cor, ou null para desligar) e força 0–1. */
  setAura(color: number | null, strength = 1): void {
    this.auraColor = color;
    this.auraStrength = Math.max(0, Math.min(1, strength));
  }

  /**
   * Acompanha o quadro desenhado do corpo. `res` = pixels de tela por pixel lógico (o contorno tem 1 px de tela).
   * `time` anima a aura; `dead` esconde tudo.
   */
  sync(body: Sprite, fxNear: number, monstersNear: number, dt: number, res: number, time: number, dead: boolean, reduce: boolean): void {
    const want = legibility(fxNear, monstersNear);
    if (want.rim > 0) this.busyHold = 0.4;
    else this.busyHold = Math.max(0, this.busyHold - dt);
    const ghostT = this.busyHold > 0 ? 1 : want.ghost;
    const rimT = this.busyHold > 0 ? 1 : 0;
    // A cópia sobe rápido (o efeito já está em cima dela) e desce devagar.
    const k = Math.min(1, dt * (ghostT > this.ghostA ? 30 : 6));
    this.ghostA += (ghostT - this.ghostA) * k;
    this.rimA += (rimT - this.rimA) * Math.min(1, dt * 10);
    this.flashA = Math.max(0, this.flashA - (dt / this.flashLife) * this.flashStart);
    const show = !dead && (this.ghostA > 0.02 || this.rimA > 0.02 || this.flashA > 0.02);
    this.top.visible = show;
    // Aura da Marca: silhueta um pouco maior atrás do corpo, tremeluzindo.
    const auraOn = !dead && this.auraColor !== null;
    this.auraA += ((auraOn ? 1 : 0) - this.auraA) * Math.min(1, dt * 6);
    this.aura.visible = this.auraA > 0.02;
    const sil = this.silhouette(body.texture);
    if (this.aura.visible) {
      this.aura.texture = sil;
      this.aura.anchor.copyFrom(body.anchor);
      const flick = reduce ? 0.5 : 0.5 + 0.3 * Math.sin(time * 11) + 0.2 * Math.sin(time * 23 + 1.3);
      const grow = 1.14 + 0.04 * Math.sin(time * 6);
      this.aura.scale.set(body.scale.x * grow, body.scale.y * grow);
      this.aura.position.set(0, 1);
      this.aura.tint = this.auraColor ?? 0xff7a2a;
      this.aura.alpha = this.auraA * this.auraStrength * (0.35 + 0.25 * flick);
    }
    if (!show) return;
    const parent = body.parent;
    const x = parent ? parent.x : 0;
    const y = parent ? parent.y : 0;
    const px = 1 / Math.max(1, res);
    this.follow(this.ghost, body, x, y);
    this.follow(this.flashSp, body, x, y);
    this.ghost.texture = body.texture;
    this.ghost.tint = body.tint;
    this.ghost.alpha = this.ghostA;
    this.flashSp.texture = sil;
    this.flashSp.tint = this.flashColor;
    this.flashSp.alpha = this.flashA;
    this.flashSp.visible = this.flashA > 0.02;
    const rimOn = this.rimA > 0.02;
    for (let i = 0; i < DIRS.length; i++) {
      const [dx, dy] = DIRS[i]!;
      const d = this.dark[i]!;
      const l = this.light[i]!;
      d.visible = l.visible = rimOn;
      if (!rimOn) continue;
      d.texture = sil;
      l.texture = sil;
      this.follow(d, body, x + dx * px, y + dy * px);
      this.follow(l, body, x + dx * px * 2, y + dy * px * 2);
      d.alpha = this.rimA * 0.9;
      l.alpha = this.rimA * 0.75;
    }
  }

  /** Mesmo recorte, âncora e escala do corpo, na posição dada. */
  private follow(sp: Sprite, body: Sprite, x: number, y: number): void {
    sp.anchor.copyFrom(body.anchor);
    sp.scale.copyFrom(body.scale);
    sp.position.set(x, y);
  }

  destroy(): void {
    for (const t of this.silCache.values()) t.destroy(false);
    this.silCache.clear();
    this.silTexture.destroy(true);
  }
}

/** Atlas inteiro com cada pixel visível pintado de branco (mesmo tamanho e recortes do original). */
function silhouetteTexture(src: TextureSource): Texture {
  const w = src.pixelWidth;
  const h = src.pixelHeight;
  const c = makeCanvas(w, h);
  const x = ctx2d(c);
  x.drawImage(src.resource as CanvasImageSource, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, w, h);
  const t = Texture.from(c);
  t.source.scaleMode = src.scaleMode;
  return t;
}
