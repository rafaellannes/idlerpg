import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { clearSpot } from '../map';
import { EV_RUPTURE } from '../monsters';
import type { EventView, MapEvent } from './types';

type State = 'idle' | 'open' | 'closed' | 'ignored';

/**
 * Ruptura: uma mão de brasa abre um círculo que cresce a cada kill e despeja crias.
 * Escolha do jogador (configuração permanente): entrar ou ignorar.
 * Recompensa: Lascas de Ruptura (100 = Coração da Ruptura) e chance de Anel da Ruptura.
 */
export class RuptureEvent implements MapEvent {
  readonly id = 'rupture';
  readonly room: number;
  private x: number;
  private y: number;
  private state: State = 'idle';
  private r = 0;
  private t = 0;
  private elapsed = 0;
  private spawnT = 0;
  private kills = 0;
  private shards = 0;
  private rings = 0;
  private readonly rng: Rng;

  constructor(seed: number, roomCount: number, private readonly choice: () => 'enter' | 'ignore', private readonly circle: number) {
    this.rng = new Rng(hash32(seed, 0x72757074));
    // Nunca na sala do boss.
    this.room = this.rng.int(0, Math.max(0, roomCount - 2));
    this.x = this.rng.range(7, 13);
    this.y = this.rng.range(4.5, 8.5);
  }

  onMapStart(run: MapRun): void {
    // Fora do trono, do poço e dos pilares (map.ts, clearSpot).
    ({ x: this.x, y: this.y } = clearSpot(run.plan, this.room, this.x, this.y));
  }
  onRoomStart(): void {}

  onTick(run: MapRun): void {
    if (run.roomIndex !== this.room) return;
    const E = DATA.events.rupture;
    if (this.state === 'idle') {
      if (Math.hypot(run.hero.x - this.x, run.hero.y - this.y) < E.triggerDistance) {
        if (this.choice() === 'ignore') {
          this.state = 'ignored';
          run.pushFx({ t: 'event', id: this.id, state: 'ignored', x: this.x, y: this.y });
          return;
        }
        this.state = 'open';
        this.r = E.radiusStart;
        this.t = E.durationStart;
        run.pushFx({ t: 'event', id: this.id, state: 'open', x: this.x, y: this.y });
      }
      return;
    }
    if (this.state !== 'open') return;
    const dt = 1 / DATA.config.tickRate;
    this.t -= dt;
    this.elapsed += dt;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = E.spawnInterval;
      const alive = this.aliveSpawns(run);
      if (alive < E.maxAlive + E.maxAlivePerCircle * this.circle) {
        const n = this.rng.int(E.spawnCount[0], E.spawnCount[1]) + Math.floor(this.circle / 2);
        for (let k = 0; k < n; k++) {
          const a = this.rng.next() * Math.PI * 2;
          const tier = this.kills > 0 && this.kills % E.rareEvery === 0 && k === 0 ? 'rare' : 'normal';
          run.spawnMonster('rupture_spawn', tier, this.x + Math.cos(a) * this.r * 0.9, this.y + Math.sin(a) * this.r * 0.6, EV_RUPTURE);
        }
      }
    }
    // Duração total limitada: kills estendem o tempo, mas nunca além de durationMax desde a abertura.
    if (this.t <= 0 || this.elapsed >= E.durationMax) this.close(run);
  }

  private aliveSpawns(run: MapRun): number {
    let c = 0;
    for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i] && run.mon.event[i] === EV_RUPTURE) c++;
    return c;
  }

  private close(run: MapRun): void {
    const E = DATA.events.rupture;
    this.state = 'closed';
    for (let i = 0; i < run.mon.n; i++) if (run.mon.alive[i] && run.mon.event[i] === EV_RUPTURE) run.vanish(i);
    run.pushFx({ t: 'event', id: this.id, state: 'closed', x: this.x, y: this.y });
    if (this.kills >= 10 && this.rng.chance(E.ringChance)) {
      this.rings++;
      run.dropFromEvent({ x: this.x, y: this.y, items: 1, rarityBonus: 1, baseId: 'rupture_ring' });
    }
  }

  onKill(run: MapRun, i: number): void {
    if (this.state !== 'open' || run.mon.event[i] !== EV_RUPTURE) return;
    const E = DATA.events.rupture;
    this.kills++;
    this.r = Math.min(E.radiusMax, this.r + E.radiusPerKill);
    this.t = Math.min(E.durationMax - this.elapsed, this.t + E.durationPerKill);
    const n = this.rng.int(E.shardsPerKill[0], E.shardsPerKill[1]) + (this.circle >= 2 && this.rng.chance(0.5) ? 1 : 0);
    if (n <= 0) return;
    this.shards += n;
    run.grantFromEvent('shard', n, 'event:rupture');
  }

  onMapEnd(): void {}

  blocking(run: MapRun): boolean {
    if (run.roomIndex !== this.room) return false;
    return this.state === 'open' || (this.state === 'idle' && this.choice() === 'enter');
  }

  attractPoint(run: MapRun): { x: number; y: number } | null {
    if (run.roomIndex !== this.room) return null;
    return this.state === 'idle' ? { x: this.x, y: this.y } : null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room || this.state === 'closed') return null;
    return { id: this.id, state: this.state, x: this.x, y: this.y, r: this.state === 'open' ? this.r : 0, t: this.t };
  }

  rewards(): { key: string; amount: number }[] {
    const out = [];
    if (this.shards > 0) out.push({ key: 'mat.shard', amount: this.shards });
    if (this.rings > 0) out.push({ key: 'base.rupture_ring', amount: this.rings });
    return out;
  }
}
