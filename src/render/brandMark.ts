/**
 * Marca da Era gravada no chão (parte 3 de docs/identidade-visual.md): o anel com a gota da marca do peito da heroína,
 * com rachaduras saindo dele, entalhado na pedra das portas (2 lajotas) e do altar do chefe (3 lajotas). Apagada
 * durante a luta; quando a sala fica limpa, as rachaduras acendem em brasa do anel para fora, com uma poça de luz
 * quente que abre e assenta. A entrada já vem acesa (é a saída da sala anterior). Só desenha o que o snapshot diz (a
 * fase da corrida); não decide nada do jogo.
 *
 * Arte (scripts/art/marca.mjs, uma imagem do FLUX): o sulco apagado (opaco, por cima do chão e por baixo da escuridão
 * da sala) e uma folha com os quadros do acender e o aceso no fim (luz somada, acima da escuridão).
 */
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { RoomView } from '../bridge/snapshots';
import type { RunPhase } from '../sim/combat';
import { TILE } from './room';

export type MarkRole = 'entrance' | 'exit' | 'altar';

/** Uma marca na sala, em pixels lógicos (centro); `big` usa a arte maior (altar do chefe). */
export interface MarkSpot { role: MarkRole; x: number; y: number; big: boolean }

/** `frames`: os quadros do acender e, no fim, o aceso. */
export interface MarkTextures { cold: Texture; frames: Texture[] }
export interface BrandTextures { door: MarkTextures; altar: MarkTextures }

/** Quadros do acender na folha (o último da folha é o aceso) e quanto dura cada um (s). */
export const IGNITE_FRAMES = 8;
export const FRAME_S = 0.06;
export const IGNITE_S = IGNITE_FRAMES * FRAME_S;

/** Corta a folha (quadros quadrados lado a lado) em texturas, na ordem. */
export function sliceSheet(sheet: Texture): Texture[] {
  const h = sheet.source.height;
  const n = Math.round(sheet.source.width / h);
  return [...Array(n).keys()].map((i) => new Texture({ source: sheet.source, frame: new Rectangle(i * h, 0, h, h) }));
}

/**
 * Onde ficam as marcas: logo dentro da entrada ('E', coluna da esquerda) e da saída ('D', coluna da direita), no meio
 * das casas da passagem (a heroína passa por cima ao sair); na sala do chefe (sem saída), o altar no alto, em frente
 * ao portão do fundo.
 */
export function brandSpots(tiles: readonly string[]): MarkSpot[] {
  const H = tiles.length;
  const W = tiles[0]?.length ?? 0;
  const rowsWith = (col: number, ch: string) => [...Array(H).keys()].filter((y) => tiles[y]?.[col] === ch);
  const spots: MarkSpot[] = [];
  const door = (rows: number[], role: MarkRole, x: number) => {
    if (!rows.length) return;
    spots.push({ role, x, y: ((rows[0]! + rows.at(-1)! + 1) / 2) * TILE, big: false });
  };
  door(rowsWith(0, 'E'), 'entrance', 2 * TILE);
  const exit = rowsWith(W - 1, 'D');
  if (exit.length) door(exit, 'exit', (W - 2) * TILE);
  else if (W && H) spots.push({ role: 'altar', x: (W / 2) * TILE, y: 3.5 * TILE, big: true });
  return spots;
}

/** Acesa ou apagada nesta fase: a entrada sempre; saída e altar quando a sala fica limpa (a heroína segue). */
export function isLit(role: MarkRole, phase: RunPhase): boolean {
  if (role === 'entrance') return true;
  return phase === 'toExit' || phase === 'transition' || phase === 'done';
}

interface Mark { spot: MarkSpot; frames: Texture[]; cold: Sprite; lit: Sprite; glow: Sprite; glowScale: number; on: boolean; since: number; seed: number }

export class BrandMarks {
  /** Sulcos apagados: logo acima do chão, embaixo da escuridão da sala. */
  readonly floorLayer = new Container();
  /** Rachaduras acesas e poça de luz: na camada de luz somada, acima da escuridão. */
  readonly lightLayer = new Container();
  private marks: Mark[] = [];
  private time = 0;

  /**
   * @param tex texturas da marca (arte das salas: `hd` pixels de arte por pixel lógico)
   * @param glow disco de luz da arena (tingido de brasa)
   * @param reduce "Reduzir tremidas e flashes": acende de uma vez, sem a poça que abre nem o tremular
   */
  constructor(private readonly tex: BrandTextures, private readonly glow: Texture, private readonly hd: number, private readonly reduce: () => boolean) {}

  setRoom(view: RoomView): void {
    for (const m of this.marks) for (const s of [m.cold, m.lit, m.glow]) s.destroy();
    this.marks = brandSpots(view.tiles).map((spot, i) => {
      const t = spot.big ? this.tex.altar : this.tex.door;
      const make = (texture: Texture, layer: Container) => {
        const s = new Sprite(texture);
        s.anchor.set(0.5);
        s.scale.set(1 / this.hd);
        s.position.set(spot.x, spot.y);
        layer.addChild(s);
        return s;
      };
      const cold = make(t.cold, this.floorLayer);
      const glow = make(this.glow, this.lightLayer);
      glow.tint = 0xf07a24;
      // A poça cobre o anel e um pouco das rachaduras (o disco de luz da arena tem 48 px).
      const glowScale = ((spot.big ? 30 : 20) * 2) / 48;
      glow.scale.set(glowScale);
      const lit = make(t.frames.at(-1) ?? t.cold, this.lightLayer);
      const on = spot.role === 'entrance';
      lit.visible = on;
      glow.visible = on;
      return { spot, frames: t.frames, cold, lit, glow, glowScale, on, since: -Infinity, seed: i * 1.7 };
    });
  }

  /** Fase da corrida no frame: a marca que passa de apagada para acesa começa a acender. */
  setPhase(phase: RunPhase): void {
    for (const m of this.marks) {
      const on = isLit(m.spot.role, phase);
      if (on && !m.on) m.since = this.time;
      m.on = on;
    }
  }

  update(dt: number): void {
    this.time += dt;
    const reduce = this.reduce();
    for (const m of this.marks) {
      m.lit.visible = m.on;
      m.glow.visible = m.on;
      if (!m.on) continue;
      const t = this.time - m.since;
      const igniting = !reduce && t >= 0 && t < IGNITE_S;
      const last = m.frames.length - 1;
      m.lit.texture = m.frames[igniting ? Math.min(last - 1, Math.floor(t / FRAME_S)) : last] ?? m.lit.texture;
      // Acesa: tremula em degraus, como as tochas. Acendendo: a poça de luz abre maior e mais forte e assenta.
      const flick = reduce ? 0 : Math.round((Math.sin(this.time * 7 + m.seed) * 0.6 + Math.sin(this.time * 17 + m.seed * 2) * 0.4) * 2) / 2;
      const k = Math.min(1, Math.max(0, t / IGNITE_S));
      m.lit.alpha = igniting ? 1 : 0.88 + flick * 0.1;
      m.glow.alpha = (igniting ? 0.5 - k * 0.24 : 0.24) + flick * 0.04;
      m.glow.scale.set(m.glowScale * (igniting ? 1.4 - k * 0.4 : 1));
    }
  }

  /**
   * Para os testes e a depuração: estado de cada marca (`flashing`: acendendo agora; `frame`: quadro da folha na tela,
   * -1 quando apagada).
   */
  states(): { role: MarkRole; lit: boolean; flashing: boolean; frame: number }[] {
    const reduce = this.reduce();
    return this.marks.map((m) => {
      const t = this.time - m.since;
      return {
        role: m.spot.role, lit: m.lit.visible, flashing: m.on && !reduce && t >= 0 && t < IGNITE_S,
        frame: m.lit.visible ? m.frames.indexOf(m.lit.texture) : -1,
      };
    });
  }
}
