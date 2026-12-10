/**
 * Marca em brasa no chão (parte 3 de docs/identidade-visual.md): o anel da marca do peito da heroína gravado nas portas
 * de cada sala e no altar do chefe. Acende quando a sala fica limpa e a heroína segue (a entrada já vem acesa: é a
 * saída da sala anterior). Só desenha o que o snapshot diz (a fase da corrida); não decide nada do jogo.
 *
 * Três estados com a mesma forma (scripts/art/marca.mjs): apagada (sulco carbonizado, por cima do chão e por baixo da
 * escuridão da sala), acesa (luz somada, acima da escuridão) e brilho (o clarão de acender, que some em ~0,4 s).
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import type { RoomView } from '../bridge/snapshots';
import type { RunPhase } from '../sim/combat';
import { TILE } from './room';

export type MarkRole = 'entrance' | 'exit' | 'altar';

/** Uma marca na sala, em pixels lógicos (centro); `big` usa a arte maior (altar do chefe). */
export interface MarkSpot { role: MarkRole; x: number; y: number; big: boolean }

export interface MarkTextures { cold: Texture; lit: Texture; flash: Texture }
export interface BrandTextures { door: MarkTextures; altar: MarkTextures }

/** Duração do clarão ao acender (s). */
export const FLASH_S = 0.4;

/**
 * Onde ficam as marcas: na frente da entrada ('E', coluna da esquerda) e da saída ('D', coluna da direita), no meio
 * das casas da passagem; na sala do chefe (sem saída), o altar no alto, em frente ao portão do fundo.
 */
export function brandSpots(tiles: readonly string[]): MarkSpot[] {
  const H = tiles.length;
  const W = tiles[0]?.length ?? 0;
  const rowsWith = (col: number, ch: string) => [...Array(H).keys()].filter((y) => tiles[y]?.[col] === ch);
  const spots: MarkSpot[] = [];
  const door = (rows: number[], role: MarkRole, col: number) => {
    if (!rows.length) return;
    spots.push({ role, x: (col + 0.5) * TILE, y: ((rows[0]! + rows.at(-1)! + 1) / 2) * TILE, big: false });
  };
  door(rowsWith(0, 'E'), 'entrance', 2);
  const exit = rowsWith(W - 1, 'D');
  if (exit.length) door(exit, 'exit', W - 3);
  else if (W && H) spots.push({ role: 'altar', x: (W / 2) * TILE, y: 3.5 * TILE, big: true });
  return spots;
}

/** Acesa ou apagada nesta fase: a entrada sempre; saída e altar quando a sala fica limpa (a heroína segue). */
export function isLit(role: MarkRole, phase: RunPhase): boolean {
  if (role === 'entrance') return true;
  return phase === 'toExit' || phase === 'transition' || phase === 'done';
}

interface Mark { spot: MarkSpot; cold: Sprite; lit: Sprite; flash: Sprite; glow: Sprite; glowScale: number; on: boolean; since: number; seed: number }

export class BrandMarks {
  /** Marcas apagadas: logo acima do chão, embaixo da escuridão da sala. */
  readonly floorLayer = new Container();
  /** Marcas acesas, clarão e poça de luz: na camada de luz somada, acima da escuridão. */
  readonly lightLayer = new Container();
  private marks: Mark[] = [];
  private time = 0;

  /**
   * @param tex texturas da marca (arte das salas: `hd` pixels de arte por pixel lógico)
   * @param glow disco de luz da arena (tingido de brasa)
   * @param reduce "Reduzir tremidas e flashes": sem clarão nem tremular
   */
  constructor(private readonly tex: BrandTextures, private readonly glow: Texture, private readonly hd: number, private readonly reduce: () => boolean) {}

  setRoom(view: RoomView): void {
    for (const m of this.marks) for (const s of [m.cold, m.lit, m.flash, m.glow]) s.destroy();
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
      // A poça cobre um pouco além do anel (o disco de luz da arena tem 48 px).
      const glowScale = ((spot.big ? 36 : 28) * 2) / 48;
      glow.scale.set(glowScale);
      const lit = make(t.lit, this.lightLayer);
      const flash = make(t.flash, this.lightLayer);
      const on = spot.role === 'entrance';
      lit.visible = on;
      glow.visible = on;
      flash.visible = false;
      return { spot, cold, lit, flash, glow, glowScale, on, since: -Infinity, seed: i * 1.7 };
    });
  }

  /** Fase da corrida no frame: a marca que passa de apagada para acesa ganha o clarão. */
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
      const k = (this.time - m.since) / FLASH_S;
      const flashing = m.on && !reduce && k >= 0 && k < 1;
      m.flash.visible = flashing;
      if (flashing) m.flash.alpha = 1 - k;
      if (!m.on) continue;
      // Tremula em degraus, como as tochas; no acender, a acesa entra junto com o clarão que some.
      const flick = reduce ? 0 : Math.round((Math.sin(this.time * 7 + m.seed) * 0.6 + Math.sin(this.time * 17 + m.seed * 2) * 0.4) * 2) / 2;
      m.lit.alpha = flashing ? Math.min(1, 0.4 + k) : 0.9 + flick * 0.08;
      // No acender, a poça de luz no chão abre maior e mais forte e assenta: é o que diferencia o clarão da brasa acesa.
      m.glow.alpha = (flashing ? 0.6 - k * 0.32 : 0.28) + flick * 0.04;
      m.glow.scale.set(m.glowScale * (flashing ? 1.5 - k * 0.5 : 1));
    }
  }

  /** Para os testes e a depuração: estado de cada marca. */
  states(): { role: MarkRole; lit: boolean; flashing: boolean }[] {
    return this.marks.map((m) => ({ role: m.spot.role, lit: m.lit.visible, flashing: m.flash.visible }));
  }
}
