/**
 * Cena da abertura num <canvas> 2D (sem PixiJS: a abertura é a primeira tela e precisa ser leve). Desenha a pixel art
 * do PixelLab em escala inteira de pixels do aparelho, sem suavizar, na ordem: cor da página, fundo, sombras de
 * contato, poça de luz do braseiro (soma de luz, pontilhada, que tremula em degraus), braseiro, a marca da Era (só ao
 * entrar), a heroína, fagulhas subindo do fogo, a penumbra atrás da coluna e a cinza caindo com o vento.
 *
 * Só desenha; não sabe nada do jogo. Parado (um quadro só) quando o sistema pede menos movimento ou no modo de teste;
 * pausa quando a aba fica escondida. `stoke()` atiça o fogo (trocar de herói); `ignite()` acende a marca atrás da
 * heroína (Jogar e Criar herói).
 */
import fundoUrl from '../assets/abertura/abertura-fundo.png';
import heroinaUrl from '../assets/abertura/abertura-heroina.png';
import braseiroUrl from '../assets/abertura/abertura-braseiro.png';
import marcaUrl from '../assets/marca/marca-acende-128.png';
import { BRAZIER_FEET, HEROINE_FEET, MARK, SCENE_H, SCENE_W, uiRect, type OpeningLayout } from './openingLayout';

/** Cor da página em volta do fundo (a borda do fundo se funde nela: ver scripts/art/abertura.mjs). */
export const SURROUND = '#07050a';
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const HERO_FRAME = 96;
const FIRE_FRAME = 64;
const FRAMES = 8;
const HERO_MS = 150;
const FIRE_MS = 90;
const DRAW_MS = 33; // no máximo ~30 quadros por segundo: é uma cena parada, não precisa de 60
/** Fogo: altura da chama acima dos pés do braseiro (pixels da arte). */
const FLAME_Y = 50;
/** A marca acende em 8 passos (como no esqueleto aprovado) e depois pulsa de leve até a tela escurecer. */
export const MARK_MS = 1100;
const MARK_PULSE_MS = 500;
/** Atiçar: o fogo fica mais forte e solta fagulhas por este tempo. */
const STOKE_MS = 700;
const EMBER_COLORS = ['#fff2b0', '#ffc04a', '#f07a24', '#b8361a'];
const ASH_BACK = '#4a3d5c';
const ASH_COLORS = ['#6e5f80', '#9a8aa6', '#6e5f80'];

interface Mote { x: number; y: number; vx: number; vy: number; phase: number; size: number; color: string; back: boolean }
interface Ember { x: number; y: number; vx: number; vy: number; age: number; life: number }

export interface SceneOptions {
  /** Anima (falso: um quadro só, para movimento reduzido e testes). */
  animate: boolean;
  /** Menos partículas ("Reduzir tremidas e flashes"). */
  reduce: boolean;
}

/** Gerador pseudoaleatório pequeno com semente (a cena sai igual a cada abertura e nos testes). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener('load', () => resolve(img), { once: true });
    img.addEventListener('error', () => reject(new Error(`imagem da abertura não carregou: ${url}`)), { once: true });
    img.src = url;
  });
}

function artCanvas(): { c: HTMLCanvasElement; x: CanvasRenderingContext2D } | null {
  const c = document.createElement('canvas');
  c.width = SCENE_W;
  c.height = SCENE_H;
  const x = c.getContext('2d');
  return x ? { c, x } : null;
}

/**
 * Poça de luz do braseiro na resolução da arte: laranja em 3 degraus com pontilhado (como a luz das salas), no chão
 * em volta do braseiro e no ar em volta da chama. `level` muda a força (o tremular do fogo).
 */
function lightLayer(level: number): HTMLCanvasElement | null {
  const a = artCanvas();
  if (!a) return null;
  const img = a.x.createImageData(SCENE_W, SCENE_H);
  const bx = BRAZIER_FEET.x;
  const by = BRAZIER_FEET.y;
  for (let y = 0; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) {
    const pool = Math.max(0, 1 - Math.hypot((x - bx) / 74, (y - by) / 22));
    const halo = Math.max(0, 1 - Math.hypot((x - bx) / 48, (y - (by - FLAME_Y + 6)) / 42));
    const l = Math.min(1, Math.max(pool * 1.1, halo * 0.8) * level);
    if (l <= 0) continue;
    const steps = Math.floor(l * 3) + (((l * 3) % 1) > (BAYER4[(y & 3) * 4 + (x & 3)] ?? 0.5) ? 1 : 0);
    if (!steps) continue;
    const i = (y * SCENE_W + x) * 4;
    img.data[i] = 240; img.data[i + 1] = 122; img.data[i + 2] = 36;
    img.data[i + 3] = Math.round((Math.min(3, steps) / 3) * 0.32 * 255);
  }
  a.x.putImageData(img, 0, 0);
  return a.c;
}

/** Sombras de contato no chão (o gerador não as desenha): elipses escuras com a borda pontilhada. */
function shadowLayer(): HTMLCanvasElement | null {
  const a = artCanvas();
  if (!a) return null;
  const img = a.x.createImageData(SCENE_W, SCENE_H);
  const blob = (cx: number, cy: number, rx: number, ry: number) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (d > 1) continue;
      if (d > 0.7 && (d - 0.7) / 0.3 > (BAYER4[(y & 3) * 4 + (x & 3)] ?? 0.5)) continue;
      const i = (y * SCENE_W + x) * 4;
      img.data[i + 3] = 140;
    }
  };
  blob(BRAZIER_FEET.x, BRAZIER_FEET.y - 1, 19, 3.5);
  blob(HEROINE_FEET.x - 4, HEROINE_FEET.y - 1, 23, 3.5);
  a.x.putImageData(img, 0, 0);
  return a.c;
}

/**
 * Penumbra atrás dos controles, na grade da arte: preto em degraus pontilhados, mais forte dentro da coluna e sumindo
 * em ~14 pixels da arte para fora. Cobre só a área visível (pode passar da borda do fundo).
 */
function scrimLayer(l: OpeningLayout): { c: HTMLCanvasElement; ax: number; ay: number } | null {
  const u = uiRect(l, l.canvasH / l.dpr);
  const ax = Math.floor(-l.ox / l.k);
  const ay = Math.floor(-l.oy / l.k);
  const w = Math.ceil(l.canvasW / l.k) + 2;
  const h = Math.ceil(l.canvasH / l.k) + 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  const toArt = (css: number, o: number) => (css * l.dpr - o) / l.k;
  const r = {
    x0: toArt(u.left, l.ox) - ax, x1: toArt(u.right, l.ox) - ax,
    y0: toArt(u.top, l.oy) - ay, y1: toArt(u.bottom, l.oy) - ay,
  };
  const FADE = 14;
  const img = x.createImageData(w, h);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const dx = Math.max(r.x0 - px, 0, px - r.x1);
    const dy = Math.max(r.y0 - py, 0, py - r.y1);
    const t = 1 - Math.min(1, Math.hypot(dx, dy) / FADE);
    if (t <= 0) continue;
    const steps = Math.floor(t * 3) + (((t * 3) % 1) > (BAYER4[((py + ay) & 3) * 4 + ((px + ax) & 3)] ?? 0.5) ? 1 : 0);
    if (!steps) continue;
    const i = (py * w + px) * 4;
    img.data[i] = 7; img.data[i + 1] = 5; img.data[i + 2] = 10;
    img.data[i + 3] = Math.round((Math.min(3, steps) / 3) * 0.62 * 255);
  }
  x.putImageData(img, 0, 0);
  return { c, ax, ay };
}

export class OpeningScene {
  private readonly ctx: CanvasRenderingContext2D;
  private layout: OpeningLayout | null = null;
  private raf = 0;
  private running = false;
  private lastDraw = -Infinity;
  private lastTick = 0;
  private time = 0;
  private flicker = 1;
  private flickerUntil = 0;
  private readonly rng = mulberry32(0x0a7b);
  private motes: Mote[] = [];
  private embers: Ember[] = [];
  private emberDebt = 0;
  /** Quando a marca começou a acender (segundos da cena); null: apagada. */
  private markAt: number | null = null;
  /** Até quando o fogo fica atiçado (segundos da cena). */
  private stokeUntil = 0;
  private readonly lights: HTMLCanvasElement[];
  private readonly shadows: HTMLCanvasElement | null;
  /** Escurece a cena atrás da coluna dos controles (o texto lê sobre as ruínas); refeito a cada enquadramento. */
  private scrim: { c: HTMLCanvasElement; ax: number; ay: number } | null = null;
  private readonly onVisibility = () => { if (document.hidden) this.stop(); else this.start(); };

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    private readonly bg: HTMLImageElement,
    private readonly hero: HTMLImageElement,
    private readonly fire: HTMLImageElement,
    private readonly mark: HTMLImageElement,
    private readonly opts: SceneOptions,
  ) {
    this.ctx = ctx;
    this.lights = [0.86, 1, 1.12].map(lightLayer).filter((c): c is HTMLCanvasElement => !!c);
    this.shadows = shadowLayer();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** Carrega as imagens e prepara a cena; null se o navegador não tem canvas 2D (a tela funciona sem a cena). */
  static async create(canvas: HTMLCanvasElement, opts: SceneOptions): Promise<OpeningScene | null> {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const [bg, hero, fire, mark] = await Promise.all([loadImage(fundoUrl), loadImage(heroinaUrl), loadImage(braseiroUrl), loadImage(marcaUrl)]);
    return new OpeningScene(canvas, ctx, bg, hero, fire, mark, opts);
  }

  setLayout(l: OpeningLayout): void {
    this.layout = l;
    if (this.canvas.width !== l.canvasW) this.canvas.width = l.canvasW;
    if (this.canvas.height !== l.canvasH) this.canvas.height = l.canvasH;
    this.ctx.imageSmoothingEnabled = false;
    this.scrim = scrimLayer(l);
    this.seedMotes();
    this.draw();
  }

  start(): void {
    if (!this.opts.animate || this.running || document.hidden) return;
    this.running = true;
    this.lastTick = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this.lastTick) / 1000);
      this.lastTick = now;
      this.step(dt, now);
      if (now - this.lastDraw >= DRAW_MS) { this.lastDraw = now; this.draw(); }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Atiça o fogo (o herói escolhido mudou): mais luz por um instante e um punhado de fagulhas. */
  stoke(): void {
    if (!this.opts.animate) return;
    this.stokeUntil = this.time + STOKE_MS / 1000;
    for (let i = 0; i < (this.opts.reduce ? 4 : 9); i++) this.spawnEmber(this.rng() * 0.2);
  }

  /** Acende a marca da Era atrás da heroína. Parada (sem animação), aparece já acesa. */
  ignite(): void {
    this.markAt = this.time;
    if (!this.opts.animate || !this.running) this.draw();
  }

  /** Quadro da marca agora (0 a 8), ou null se apagada. */
  markFrame(): number | null {
    if (this.markAt === null) return null;
    if (!this.opts.animate) return MARK.frames - 1;
    return Math.min(MARK.frames - 1, Math.floor(((this.time - this.markAt) * 1000) / (MARK_MS / (MARK.frames - 1))));
  }

  destroy(): void {
    this.stop();
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  /** Área visível em pixels da arte (a cinza cobre a tela toda, inclusive fora do fundo). */
  private view(): { x0: number; y0: number; x1: number; y1: number } {
    const l = this.layout!;
    return { x0: -l.ox / l.k, y0: -l.oy / l.k, x1: (l.canvasW - l.ox) / l.k, y1: (l.canvasH - l.oy) / l.k };
  }

  private seedMotes(): void {
    const v = this.view();
    const area = (v.x1 - v.x0) * (v.y1 - v.y0);
    const n = Math.round(Math.max(30, Math.min(150, area / 420)) * (this.opts.reduce ? 0.5 : 1));
    const r = this.rng;
    this.motes = [];
    for (let i = 0; i < n; i++) {
      const back = r() < 0.4;
      this.motes.push({
        x: v.x0 + r() * (v.x1 - v.x0), y: v.y0 + r() * (v.y1 - v.y0),
        vx: (back ? 3 : 5) + r() * 5, vy: (back ? 5 : 8) + r() * 6,
        phase: r() * Math.PI * 2, size: r() < 0.15 ? 2 : 1,
        color: back ? ASH_BACK : ASH_COLORS[Math.floor(r() * ASH_COLORS.length)]!, back,
      });
    }
    if (!this.opts.animate) {
      // Quadro parado: algumas fagulhas já no ar, para a cena não parecer apagada.
      this.embers = [];
      for (let i = 0; i < 5; i++) this.spawnEmber(0.3 + r() * 1.2);
    }
  }

  private spawnEmber(age = 0): void {
    const r = this.rng;
    const e: Ember = {
      x: BRAZIER_FEET.x - 5 + r() * 10, y: BRAZIER_FEET.y - FLAME_Y + 2 + r() * 4,
      vx: 1.5 + r() * 6, vy: -(12 + r() * 14), age: 0, life: 1.3 + r() * 1.8,
    };
    e.x += e.vx * age; e.y += e.vy * age; e.age = age;
    this.embers.push(e);
  }

  private step(dt: number, now: number): void {
    this.time += dt;
    const v = this.view();
    for (const m of this.motes) {
      m.x += m.vx * dt + Math.sin(this.time * 0.9 + m.phase) * 0.25 * dt * 10;
      m.y += m.vy * dt;
      if (m.y > v.y1 + 2 || m.x > v.x1 + 2) {
        // Volta por cima ou pela esquerda (de onde vem o vento).
        if (this.rng() < 0.7) { m.x = v.x0 + this.rng() * (v.x1 - v.x0); m.y = v.y0 - 2; }
        else { m.x = v.x0 - 2; m.y = v.y0 + this.rng() * (v.y1 - v.y0); }
      }
    }
    this.emberDebt += dt * (this.opts.reduce ? 3 : 6);
    while (this.emberDebt >= 1) { this.emberDebt -= 1; this.spawnEmber(); }
    for (const e of this.embers) {
      e.age += dt;
      e.x += (e.vx + Math.sin(e.age * 6 + e.life) * 3) * dt;
      e.y += e.vy * dt;
      e.vy *= 1 - 0.25 * dt;
    }
    this.embers = this.embers.filter((e) => e.age < e.life);
    if (this.time < this.stokeUntil) this.flicker = 2;
    else if (now >= this.flickerUntil) {
      // O fogo muda de força em degraus: quase sempre o médio, às vezes mais forte ou mais fraco.
      const p = this.rng();
      this.flicker = p < 0.18 ? 0 : p < 0.82 ? 1 : 2;
      this.flickerUntil = now + 80 + this.rng() * 140;
    }
  }

  private draw(): void {
    const l = this.layout;
    if (!l) return;
    const g = this.ctx;
    const k = l.k;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = SURROUND;
    g.fillRect(0, 0, l.canvasW, l.canvasH);
    g.drawImage(this.bg, l.ox, l.oy, SCENE_W * k, SCENE_H * k);
    if (this.shadows) g.drawImage(this.shadows, l.ox, l.oy, SCENE_W * k, SCENE_H * k);
    const light = this.lights[this.opts.animate ? this.flicker : 1];
    if (light) {
      g.globalCompositeOperation = 'lighter';
      g.drawImage(light, l.ox, l.oy, SCENE_W * k, SCENE_H * k);
      g.globalCompositeOperation = 'source-over';
    }
    this.drawMotes(true);
    const ms = this.time * 1000;
    const fireFrame = Math.floor(ms / FIRE_MS) % FRAMES;
    const heroFrame = Math.floor(ms / HERO_MS) % FRAMES;
    this.sprite(this.fire, fireFrame, FIRE_FRAME, BRAZIER_FEET.x - FIRE_FRAME / 2, BRAZIER_FEET.y - FIRE_FRAME + 1);
    this.drawMark();
    this.sprite(this.hero, heroFrame, HERO_FRAME, HEROINE_FEET.x - HERO_FRAME / 2, HEROINE_FEET.y - 92);
    this.drawEmbers();
    if (this.scrim) {
      const sc = this.scrim;
      g.drawImage(sc.c, l.ox + sc.ax * k, l.oy + sc.ay * k, sc.c.width * k, sc.c.height * k);
    }
    this.drawMotes(false);
  }

  /** A marca atrás da heroína: acende quadro a quadro e, acesa, pulsa somando luz sobre ela mesma (degraus, sem borrar). */
  private drawMark(): void {
    const f = this.markFrame();
    if (f === null) return;
    this.sprite(this.mark, f, MARK.size, MARK.x, MARK.y);
    if (f < MARK.frames - 1 || this.markAt === null) return;
    const t = (this.time - this.markAt) * 1000 - MARK_MS;
    const pulse = this.opts.animate ? Math.floor(((1 - Math.cos((Math.max(0, t) / MARK_PULSE_MS) * Math.PI)) / 2) * 3) / 3 : 1 / 3;
    if (pulse <= 0) return;
    const g = this.ctx;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.35 * pulse;
    this.sprite(this.mark, f, MARK.size, MARK.x, MARK.y);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  private sprite(img: HTMLImageElement, frame: number, size: number, ax: number, ay: number): void {
    const l = this.layout!;
    this.ctx.drawImage(img, frame * size, 0, size, size, l.ox + ax * l.k, l.oy + ay * l.k, size * l.k, size * l.k);
  }

  private drawMotes(back: boolean): void {
    const l = this.layout!;
    const g = this.ctx;
    for (const m of this.motes) {
      if (m.back !== back) continue;
      g.fillStyle = m.color;
      g.fillRect(l.ox + Math.floor(m.x) * l.k, l.oy + Math.floor(m.y) * l.k, m.size * l.k, l.k);
    }
  }

  private drawEmbers(): void {
    const l = this.layout!;
    const g = this.ctx;
    for (const e of this.embers) {
      const t = e.age / e.life;
      // Pisca no fim da vida, como brasa apagando.
      if (t > 0.7 && Math.floor(e.age * 20) % 3 === 0) continue;
      g.fillStyle = EMBER_COLORS[Math.min(EMBER_COLORS.length - 1, Math.floor(t * EMBER_COLORS.length))]!;
      g.fillRect(l.ox + Math.floor(e.x) * l.k, l.oy + Math.floor(e.y) * l.k, l.k, l.k);
    }
  }
}
