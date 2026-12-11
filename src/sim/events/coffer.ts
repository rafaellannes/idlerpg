import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { clearSpot, useSpecialPrefab, type MapPlan } from '../map';
import { EV_COFFER } from '../monsters';
import type { EventView, MapEvent } from './types';

type State = 'idle' | 'guarded' | 'open';

/**
 * Cofre Selado: ao se aproximar, guardas aparecem; com os guardas mortos, o cofre abre e solta itens. Com o plano do mapa,
 * o cofre fica na câmara do desenho `events.special.vaultPrefab` (proposta de salas, 3.2), guardada por elites: a heroína
 * só vai até ele com a sala limpa, então os elites são a "chave".
 */
export class CofferEvent implements MapEvent {
  readonly id = 'coffer';
  readonly room: number;
  private x: number;
  private y: number;
  private state: State = 'idle';
  private items = 0;
  /**
   * Guardas surgem ao chegar perto. Na câmara do cofre com guardiões, os guardiões já são a luta (a "chave"): somar os
   * dois deixava a sala-cofre com 2,1% de mortes por sala, contra 0,37% da sala comum (revisão das salas).
   */
  private guarded = true;
  private readonly rng: Rng;

  constructor(seed: number, roomCount: number, plan?: MapPlan) {
    this.rng = new Rng(hash32(seed, 0x636f6666));
    this.room = this.rng.int(0, Math.max(0, roomCount - 2));
    this.x = this.rng.range(8, 16);
    this.y = this.rng.range(3.5, 9.5);
    // Sala do chefe ou sala que já virou especial (outro evento): fica como está, na posição sorteada.
    if (!plan || !plan.rooms[this.room] || plan.rooms[this.room]!.boss || DATA.rooms.specialPrefabs[plan.rooms[this.room]!.prefab]) return;
    const SP = DATA.events.special;
    const spot = useSpecialPrefab(plan, this.room, SP.vaultPrefab);
    this.x = spot.x;
    this.y = spot.y + 0.4;
    const room = plan.rooms[this.room]!;
    if (!plan.gentle && SP.vaultKeepers > 0) {
      room.packs.push({ kind: this.rng.pick(plan.content.zone.families), tier: 'elite', count: SP.vaultKeepers, x: spot.x, y: spot.y + 2.5, mods: [] });
      this.guarded = false;
    }
  }

  onMapStart(run: MapRun): void {
    // Fora do trono, do poço e dos pilares (map.ts, clearSpot).
    ({ x: this.x, y: this.y } = clearSpot(run.plan, this.room, this.x, this.y));
  }
  onRoomStart(): void {}

  onTick(run: MapRun): void {
    if (run.roomIndex !== this.room) return;
    const C = DATA.events.coffer;
    if (this.state === 'idle' && Math.hypot(run.hero.x - this.x, run.hero.y - this.y) < C.triggerDistance) {
      this.state = 'guarded';
      if (!this.guarded) return; // sem guardas: abre no próximo passo (a sala já está limpa)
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

  goalDone(): boolean {
    return this.state === 'open';
  }
}
