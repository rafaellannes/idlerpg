import { Container, Sprite, type Texture } from 'pixi.js';

/**
 * Pira Adormecida (Voto, frente F3b): cada abate guarda uma brasa no chão, e a suprema detona todas juntas. É o "acumular
 * e liberar" do pilar "a build explodindo a tela" (docs/estudo-survivors.md, 5c): a tensão tem de ser vista crescendo.
 * As brasas são estado do quadro (`FrameSnapshot.bank`), não evento: a arena desenha o que vier, inclusive depois da aba
 * escondida. Apagadas e quase pretas com a pira vazia, acendem todas juntas conforme ela enche; perto do teto respiram
 * mais forte e soltam faíscas. Pequenas e no chão (embaixo dos personagens): com 60 brasas e 150 monstros, a horda e a
 * heroína continuam por cima.
 */

/** Cor de uma brasa apagada (pira vazia) e de uma viva (pira cheia). */
export const EMBER_DIM = 0x5a2216;
export const EMBER_LIT = 0xffa040;
/** A partir desta fração da pira, as brasas soltam faíscas (o "está quase"). */
export const PYRE_RESTLESS = 0.75;
/** Teto de colunas de fogo numa detonação (as demais brasas só explodem no chão): com 60, a sala virava uma parede de fogo. */
export const PYRE_MAX_PILLARS = 32;
/** Segundos da "inspiração": as brasas acendem todas antes de estourar (o som `pyre` tem o mesmo tempo). */
export const PYRE_INHALE = 0.14;
/** Atraso máximo da onda de detonação, do centro da pira para fora. */
export const PYRE_RIPPLE = 0.22;

/** Cor do brilho em volta (mais funda que a brasa: no chão claro do gelo, um brilho claro somado virava faixa branca). */
export const GLOW_DIM = 0x401004;
export const GLOW_LIT = 0xff4a10;

export interface EmberLook { tint: number; alpha: number; size: number; flicker: number; glow: number; glowTint: number }

/** Fração da pira (0–1) pelas brasas guardadas e o teto; sem teto conhecido, conta 60. */
export function pyreFill(count: number, max: number | undefined): number {
  const cap = max && max > 0 ? max : 60;
  return Math.max(0, Math.min(1, count / cap));
}

/** Como uma brasa aparece com a pira nesta fração: cor, alfa, tamanho (px lógicos), quanto pisca e o brilho em volta. */
export function emberLook(fill: number): EmberLook {
  const f = Math.max(0, Math.min(1, fill));
  // Curva que acelera: com pouca brasa ainda parece cinza; perto do teto acende de vez.
  const e = f * f * (3 - 2 * f);
  return {
    tint: lerpColor(EMBER_DIM, EMBER_LIT, e),
    alpha: 0.5 + 0.5 * e,
    size: 6 + 4 * e,
    flicker: 0.08 + 0.3 * e,
    glow: 0.03 + 0.14 * e,
    glowTint: lerpColor(GLOW_DIM, GLOW_LIT, e),
  };
}

/** Atraso de cada brasa na onda de detonação: do centro da pira para fora, até PYRE_RIPPLE. */
export function rippleDelays(points: readonly number[]): number[] {
  const n = Math.floor(points.length / 2);
  if (n === 0) return [];
  let cx = 0; let cy = 0;
  for (let i = 0; i < n; i++) { cx += points[i * 2]!; cy += points[i * 2 + 1]!; }
  cx /= n; cy /= n;
  const d = Array.from({ length: n }, (_, i) => Math.hypot(points[i * 2]! - cx, points[i * 2 + 1]! - cy));
  const far = Math.max(1e-6, ...d);
  return d.map((v) => (v / far) * PYRE_RIPPLE);
}

/** Quais brasas ganham coluna de fogo (todas até o teto; acima, espalhadas por igual). */
export function pillarPicks(n: number, max = PYRE_MAX_PILLARS): boolean[] {
  if (n <= max) return Array.from({ length: n }, () => true);
  const out = Array.from({ length: n }, () => false);
  for (let k = 0; k < max; k++) out[Math.floor((k * n) / max)] = true;
  return out;
}

export function lerpColor(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const ch = (s: number) => Math.round(((a >> s) & 0xff) + ((((b >> s) & 0xff) - ((a >> s) & 0xff)) * k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

interface EmberSprite { core: Sprite; glow: Sprite; phase: number; born: number }

/**
 * As brasas guardadas no chão. `layer` fica entre a escuridão da sala e os personagens, com mistura aditiva (a brasa é
 * luz no escuro). Os sprites são reaproveitados: a pira só cresce até a detonação, então cada índice é uma brasa.
 */
export class PyreField {
  readonly layer = new Container();
  private readonly embers: EmberSprite[] = [];
  private shown = 0;
  private fill = 0;

  constructor(private readonly tex: { ember: Texture; glow: Texture }, private readonly tile: number) {
    this.layer.blendMode = 'add';
  }

  /** Brasas visíveis agora (vitrine e testes). */
  get count(): number { return this.shown; }
  get fraction(): number { return this.fill; }

  /** Lê o estado do quadro: posições (pares x, y em tiles) e o teto. Brasas novas acendem com um estalo curto. */
  set(points: readonly number[] | undefined, max: number | undefined, time: number): void {
    const n = points ? Math.floor(points.length / 2) : 0;
    this.fill = pyreFill(n, max);
    for (let i = 0; i < n; i++) {
      let e = this.embers[i];
      if (!e) {
        const glow = new Sprite(this.tex.glow);
        glow.anchor.set(0.5);
        const core = new Sprite(this.tex.ember);
        core.anchor.set(0.5);
        this.layer.addChild(glow, core);
        e = { core, glow, phase: (i * 2.399) % (Math.PI * 2), born: time };
        this.embers.push(e);
      }
      const x = Math.round(points![i * 2]! * this.tile);
      const y = Math.round(points![i * 2 + 1]! * this.tile + 2);
      // Uma brasa que não estava visível (nova, ou depois da detonação) renasce com o estalo.
      if (i >= this.shown) e.born = time;
      e.core.position.set(x, y);
      e.glow.position.set(x, y);
      e.core.visible = e.glow.visible = true;
    }
    for (let i = n; i < this.embers.length; i++) this.embers[i]!.core.visible = this.embers[i]!.glow.visible = false;
    this.shown = n;
  }

  /** Anima as brasas (respiração e o estalo de quem acabou de cair). `calm`: sem piscar ("reduzir tremidas e flashes"). */
  step(time: number, calm: boolean, intensity: number): void {
    const look = emberLook(this.fill);
    // As brasas são informação (quanto falta para a pira encher): a intensidade dos efeitos só as apaga até a metade.
    this.layer.alpha = 0.5 + 0.5 * Math.max(0, Math.min(1, intensity));
    const coreSc = look.size / Math.max(1, this.tex.ember.width);
    const glowBase = (look.size * 1.9) / Math.max(1, this.tex.glow.width);
    for (let i = 0; i < this.shown; i++) {
      const e = this.embers[i]!;
      const breath = calm ? 0 : Math.sin(time * (2.2 + this.fill * 3) + e.phase) * look.flicker;
      const age = time - e.born;
      const pop = age < 0.25 ? 1 - age / 0.25 : 0;
      e.core.tint = pop > 0 ? lerpColor(look.tint, 0xffe0a0, pop) : look.tint;
      e.core.alpha = Math.min(1, look.alpha * (1 + breath) + pop * 0.5);
      e.core.scale.set(coreSc * (1 + pop * 0.8), coreSc * 0.8 * (1 + pop * 0.8));
      e.glow.tint = look.glowTint;
      e.glow.alpha = Math.max(0, look.glow * (1 + breath * 1.5) + pop * 0.25);
      e.glow.scale.set(glowBase * (1 + pop), glowBase * 0.55 * (1 + pop));
    }
  }

  /** Posição em pixels lógicos de cada brasa visível (faíscas de "está quase"). */
  at(i: number): { x: number; y: number } | null {
    const e = this.embers[i];
    return e && i < this.shown ? { x: e.core.x, y: e.core.y } : null;
  }

  destroy(): void {
    this.layer.destroy({ children: true });
    this.embers.length = 0;
  }
}
