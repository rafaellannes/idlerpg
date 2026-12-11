import { DATA } from '../data';
import type { MapRun } from '../combat';
import type { EventView, MapEvent } from './types';

type State = 'waiting' | 'chest' | 'open';

/**
 * Tesouro do chefe (proposta de salas, 3.2): com o chefe morto e a sala limpa, um baú aparece no altar, em frente ao
 * portão do fundo da sala dele (`events.special.treasure.x/y`). A heroína anda até ele e o mapa termina com o baú aberto:
 * um marco no fim do mapa. A sala do chefe termina o mapa, então o baú fica nela, e não numa câmara depois.
 */
export class TreasureEvent implements MapEvent {
  readonly id = 'treasure';
  readonly room: number;
  private state: State = 'waiting';
  private given = 0;

  constructor(bossRoom: number) {
    this.room = bossRoom;
  }

  onMapStart(): void {}
  onRoomStart(): void {}

  onTick(run: MapRun): void {
    if (run.roomIndex !== this.room) return;
    const T = DATA.events.special.treasure;
    if (this.state === 'waiting' && run.waveIndex >= run.room.waves.length && run.mon.aliveCount() === 0) {
      this.state = 'chest';
      run.pushFx({ t: 'event', id: this.id, state: 'chest', x: T.x, y: T.y });
      return;
    }
    if (this.state === 'chest' && Math.hypot(run.hero.x - T.x, run.hero.y - T.y) < T.triggerDistance) {
      this.state = 'open';
      this.given = T.items;
      run.dropFromEvent({ x: T.x, y: T.y, items: T.items, rarityBonus: T.rarityBonus, gold: T.goldMult });
      run.pushFx({ t: 'event', id: this.id, state: 'open', x: T.x, y: T.y });
    }
  }

  onKill(): void {}
  onMapEnd(): void {}

  blocking(run: MapRun): boolean {
    return run.roomIndex === this.room && this.state !== 'open';
  }

  attractPoint(run: MapRun): { x: number; y: number } | null {
    const T = DATA.events.special.treasure;
    return run.roomIndex === this.room && this.state === 'chest' ? { x: T.x, y: T.y } : null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room || this.state === 'waiting') return null;
    const T = DATA.events.special.treasure;
    return { id: this.id, state: this.state, x: T.x, y: T.y, r: 0, t: 0 };
  }

  rewards(): { key: string; amount: number }[] {
    return this.given > 0 ? [{ key: 'event.treasure', amount: this.given }] : [];
  }
}
