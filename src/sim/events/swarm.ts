import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { EV_BROOD } from '../monsters';
import type { MapPlan } from '../map';
import type { EventView, MapEvent } from './types';

type State = 'idle' | 'active' | 'done';

/**
 * Sala de enxame (pedido do usuário): um Elite Conjurador cercado de crias fracas e bem juntas, o alvo das explosões e
 * das cadeias. Ele conjura mais crias a cada poucos segundos, com teto de vivas e teto por mapa (uma build fraca nunca
 * fica presa em ondas sem fim). Matá-lo encerra as conjurações e dá a recompensa; as crias que sobrarem continuam vivas.
 * Ocupa o lugar dos grupos da sala, para o ritmo não acelerar. O recuo por mortes vale como em qualquer sala.
 */
export class SwarmEvent implements MapEvent {
  readonly id = 'swarm';
  readonly room: number;
  private readonly rng: Rng;
  private state: State = 'idle';
  /** Id (não o índice) do Conjurador: o índice de um morto é reaproveitado pelas crias. */
  private leader = -1;
  private spawned = 0;
  private cd = 0;
  private castT = -1;
  private given = 0;

  /** Sorteia uma sala comum sem outro evento e tira os grupos dela; null se não houver sala livre. */
  static create(seed: number, plan: MapPlan, taken: ReadonlySet<number>): SwarmEvent | null {
    const free = plan.rooms.map((r, i) => (!r.boss && !taken.has(i) ? i : -1)).filter((i) => i >= 0);
    if (free.length === 0) return null;
    const rng = new Rng(hash32(seed, 0x656e7861));
    const room = rng.pick(free);
    plan.rooms[room]!.packs = [];
    plan.rooms[room]!.waves = [];
    return new SwarmEvent(rng, room);
  }

  private constructor(rng: Rng, room: number) {
    this.rng = rng;
    this.room = room;
  }

  onMapStart(): void {}

  onRoomStart(run: MapRun, room: number): void {
    if (room !== this.room || this.state !== 'idle') return;
    const S = DATA.events.special.swarm;
    const i = run.spawnMonster(S.leader, 'elite', S.x, S.y, EV_BROOD);
    if (i < 0) return;
    this.leader = run.mon.id[i]!;
    this.state = 'active';
    this.cd = S.interval;
    this.brood(run, i, S.initial);
    run.pushFx({ t: 'event', id: this.id, state: 'active', x: run.mon.x[i]!, y: run.mon.y[i]! });
  }

  onTick(run: MapRun): void {
    if (this.state !== 'active' || run.roomIndex !== this.room) return;
    const i = this.leaderIndex(run);
    if (i < 0) return;
    const m = run.mon;
    // Atordoado ou congelado, o Conjurador perde a conjuração (e começa outra depois).
    if (m.stun[i]! > 0 || m.freezeT[i]! > 0) { this.castT = -1; return; }
    const S = DATA.events.special.swarm;
    const dt = 1 / DATA.config.tickRate;
    if (this.castT >= 0) {
      this.castT -= dt;
      if (this.castT < 0) this.brood(run, i, S.wave);
      return;
    }
    this.cd -= dt;
    if (this.cd > 0 || !m.aggro[i] || this.spawned >= S.total || this.alive(run) >= S.maxAlive) return;
    this.cd = S.interval;
    this.castT = S.cast;
    run.pushFx({ t: 'conjure', x: m.x[i]!, y: m.y[i]!, wind: S.cast });
  }

  /** Conjura até `n` crias em volta do Conjurador, respeitando os dois tetos. */
  private brood(run: MapRun, leader: number, n: number): void {
    const S = DATA.events.special.swarm;
    const count = Math.min(n, S.total - this.spawned, S.maxAlive - this.alive(run));
    const x = run.mon.x[leader]!;
    const y = run.mon.y[leader]!;
    let made = 0;
    for (let k = 0; k < count; k++) {
      const a = this.rng.next() * Math.PI * 2;
      const d = 0.5 + this.rng.next() * S.radius;
      if (run.spawnMonster(S.brood, 'normal', x + Math.cos(a) * d, y + Math.sin(a) * d, EV_BROOD) >= 0) made++;
    }
    this.spawned += made;
    if (made > 0) run.pushFx({ t: 'brood', x, y, n: made });
  }

  /** Crias vivas (o Conjurador não conta). */
  private alive(run: MapRun): number {
    const m = run.mon;
    let c = 0;
    for (let i = 0; i < m.n; i++) if (m.alive[i] && m.event[i] === EV_BROOD && m.id[i] !== this.leader) c++;
    return c;
  }

  private leaderIndex(run: MapRun): number {
    const m = run.mon;
    for (let i = 0; i < m.n; i++) if (m.alive[i] && m.id[i] === this.leader) return i;
    return -1;
  }

  onKill(run: MapRun, monster: number): void {
    if (this.state !== 'active' || run.mon.id[monster] !== this.leader) return;
    const S = DATA.events.special.swarm;
    const x = run.mon.x[monster]!;
    const y = run.mon.y[monster]!;
    this.state = 'done';
    this.castT = -1;
    this.given = S.items;
    run.dropFromEvent({ x, y, items: S.items, rarityBonus: S.rarityBonus, gold: S.goldMult });
    run.pushFx({ t: 'event', id: this.id, state: 'done', x, y });
  }

  onMapEnd(): void {}

  blocking(): boolean {
    return false; // a sala só termina com todos mortos, o Conjurador incluído
  }

  attractPoint(): { x: number; y: number } | null {
    return null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room) return null;
    const S = DATA.events.special.swarm;
    // Crias só saem do quadro morrendo: as que surgiram menos as vivas são as mortas.
    const n = this.spawned - this.alive(run);
    return { id: this.id, state: this.state, x: S.x, y: S.y, r: 0, t: 0, n, of: this.state === 'done' ? this.spawned : S.total };
  }

  rewards(): { key: string; amount: number }[] {
    return this.given > 0 ? [{ key: 'event.swarm', amount: this.given }] : [];
  }
}
