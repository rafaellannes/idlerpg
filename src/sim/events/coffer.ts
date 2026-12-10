import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { EV_COFFER } from '../monsters';
import type { EventView, MapEvent } from './types';

type State = 'idle' | 'guarded' | 'open';

/** Cofre Selado: ao se aproximar, guardas aparecem; com os guardas mortos, o cofre abre e solta itens. */
export class CofferEvent implements MapEvent {
  readonly id = 'coffer';
  readonly room: number;
  private x: number;
  private y: number;
  private state: State = 'idle';
  private items = 0;
  private readonly rng: Rng;

  constructor(seed: number, roomCount: number) {
    this.rng = new Rng(hash32(seed, 0x636f6666));
    this.room = this.rng.int(0, Math.max(0, roomCount - 2));
    this.x = this.rng.range(8, 16);
    this.y = this.rng.range(3.5, 9.5);
  }

  onMapStart(): void {}
  onRoomStart(): void {}

  onTick(run: MapRun): void {
    if (run.roomIndex !== this.room) return;
    const C = DATA.events.coffer;
    if (this.state === 'idle' && Math.hypot(run.hero.x - this.x, run.hero.y - this.y) < C.triggerDistance) {
      this.state = 'guarded';
      const n = this.rng.int(C.guards[0], C.guards[1]);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        run.spawnMonster('coffer_guard', k === 0 && !run.plan.gentle ? 'elite' : 'normal', this.x + Math.cos(a) * 1.6, this.y + Math.sin(a) * 1.2, EV_COFFER);
      }
      run.pushFx({ t: 'event', id: this.id, state: 'guarded', x: this.x, y: this.y });
      return;
    }
    if (this.state === 'guarded') {
      for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i] && run.mon.event[i] === EV_COFFER) return;
      this.state = 'open';
      this.items = this.rng.int(C.items[0], C.items[1]);
      run.dropFromEvent({ x: this.x, y: this.y, items: this.items, rarityBonus: C.rarityBonus, gold: C.goldMult });
      run.pushFx({ t: 'event', id: this.id, state: 'open', x: this.x, y: this.y });
    }
  }

  onKill(): void {}
  onMapEnd(): void {}

  blocking(run: MapRun): boolean {
    return run.roomIndex === this.room && this.state !== 'open';
  }

  attractPoint(run: MapRun): { x: number; y: number } | null {
    return run.roomIndex === this.room && this.state === 'idle' ? { x: this.x, y: this.y } : null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room) return null;
    return { id: this.id, state: this.state, x: this.x, y: this.y, r: 0, t: 0 };
  }

  rewards(): { key: string; amount: number }[] {
    return this.items > 0 ? [{ key: 'event.coffer', amount: this.items }] : [];
  }
}
