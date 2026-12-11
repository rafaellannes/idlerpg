import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import type { MapPlan } from '../map';
import { EV_MARK } from '../monsters';
import type { EventView, MapEvent } from './types';

/**
 * Elite marcado (objetivo pequeno, proposta de salas, 3.4): numa sala comum, um elite a mais com a marca; o objetivo é
 * matá-lo, o que a heroína faz sozinha na luta da sala (não bloqueia nada além da própria luta).
 */
export class MarkedEvent implements MapEvent {
  readonly id = 'marked';
  readonly room: number;
  private readonly kind: string;
  private readonly x: number;
  private readonly y: number;
  private monster = -1;
  private killed = false;

  /** Sala comum sem outro evento; null se não houver. */
  static create(seed: number, plan: MapPlan, taken: ReadonlySet<number>): MarkedEvent | null {
    const free = plan.rooms.map((r, i) => (!r.boss && !taken.has(i) ? i : -1)).filter((i) => i >= 0);
    if (free.length === 0) return null;
    const rng = new Rng(hash32(seed, 0x6d61726b));
    return new MarkedEvent(rng.pick(free), rng.pick(plan.content.zone.families), rng.range(10, 15), rng.range(3.5, 8.5));
  }

  private constructor(room: number, kind: string, x: number, y: number) {
    this.room = room;
    this.kind = kind;
    this.x = x;
    this.y = y;
  }

  onMapStart(): void {}

  onRoomStart(run: MapRun, room: number): void {
    if (room !== this.room || this.killed || this.monster >= 0) return;
    this.monster = run.spawnMonster(this.kind, 'elite', this.x, this.y, EV_MARK, false);
    if (this.monster >= 0) run.pushFx({ t: 'event', id: this.id, state: 'marked', x: this.x, y: this.y });
  }

  onTick(run: MapRun): void {
    if (this.killed || this.monster < 0 || run.roomIndex !== this.room) return;
    for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i] && run.mon.event[i] === EV_MARK) return;
    this.killed = true;
    run.pushFx({ t: 'event', id: this.id, state: 'killed', x: this.x, y: this.y });
  }

  onKill(): void {}
  onMapEnd(): void {}

  blocking(): boolean {
    return false;
  }

  attractPoint(): { x: number; y: number } | null {
    return null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room || this.killed || this.monster < 0) return null;
    const m = run.mon;
    if (!m.alive[this.monster] || m.event[this.monster] !== EV_MARK) return null;
    return { id: this.id, state: 'marked', x: m.x[this.monster]!, y: m.y[this.monster]!, r: 0, t: 0 };
  }

  rewards(): { key: string; amount: number }[] {
    return [];
  }

  goalDone(): boolean {
    return this.killed;
  }
}
