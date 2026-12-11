import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { clearSpot, useSpecialPrefab, type MapPlan } from '../map';
import type { EventView, MapEvent } from './types';

/**
 * Santuário: buff temporário quando o herói passa perto. Sem escolha. Com o plano do mapa, fica no nicho iluminado do
 * desenho `events.special.nichePrefab` (proposta de salas, 3.2).
 */
export class ShrineEvent implements MapEvent {
  readonly id = 'shrine';
  readonly room: number;
  private x: number;
  private y: number;
  private used = false;
  private kind: number;
  private readonly rng: Rng;

  constructor(seed: number, roomCount: number, plan?: MapPlan) {
    this.rng = new Rng(hash32(seed, 0x73687269));
    this.room = this.rng.int(0, Math.max(0, roomCount - 2));
    this.x = this.rng.range(5, 15);
    this.y = this.rng.range(3.5, 9.5);
    this.kind = this.rng.int(0, DATA.events.shrine.kinds.length - 1);
    // Sala do chefe ou sala que já virou especial (outro evento): fica como está, na posição sorteada.
    if (!plan || !plan.rooms[this.room] || plan.rooms[this.room]!.boss || DATA.rooms.specialPrefabs[plan.rooms[this.room]!.prefab]) return;
    const spot = useSpecialPrefab(plan, this.room, DATA.events.special.nichePrefab);
    this.x = spot.x;
    this.y = spot.y + 0.4;
  }

  onMapStart(run: MapRun): void {
    // Fora do trono, do poço e dos pilares (map.ts, clearSpot).
    ({ x: this.x, y: this.y } = clearSpot(run.plan, this.room, this.x, this.y));
  }
  onRoomStart(): void {}

  onTick(run: MapRun): void {
    if (this.used || run.roomIndex !== this.room) return;
    const S = DATA.events.shrine;
    if (Math.hypot(run.hero.x - this.x, run.hero.y - this.y) < S.triggerDistance) {
      const k = S.kinds[this.kind];
      if (!k) return;
      this.used = true;
      run.addBuff(`shrine_${k.id}`, k.mods, S.duration);
      run.pushFx({ t: 'event', id: this.id, state: k.id, x: this.x, y: this.y });
    }
  }

  onKill(): void {}
  onMapEnd(): void {}

  blocking(run: MapRun): boolean {
    return !this.used && run.roomIndex === this.room;
  }

  attractPoint(run: MapRun): { x: number; y: number } | null {
    return !this.used && run.roomIndex === this.room ? { x: this.x, y: this.y } : null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room) return null;
    return { id: this.id, state: this.used ? 'used' : (DATA.events.shrine.kinds[this.kind]?.id ?? 'fury'), x: this.x, y: this.y, r: 0, t: 0 };
  }

  rewards(): { key: string; amount: number }[] {
    return this.used ? [{ key: 'event.shrine', amount: 1 }] : [];
  }
}
