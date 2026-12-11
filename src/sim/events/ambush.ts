import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { useSpecialPrefab, type MapPlan, type PackPlan } from '../map';
import type { EventView, MapEvent } from './types';

type State = 'idle' | 'sealed' | 'chest' | 'open';

/**
 * Emboscada (proposta de salas, 3.2; o desafio do Isaac e o Strongbox do PoE): a sala do desenho
 * `events.special.ambush.prefab` fecha as portas quando a heroína entra e manda `waves` ondas, cada uma com um grupo
 * elite. Com a última morta, as portas abrem e um baú aparece no ponto `v`. A heroína luta sozinha (idle), e o recuo
 * por mortes vale aqui como em qualquer sala.
 */
export class AmbushEvent implements MapEvent {
  readonly id = 'ambush';
  readonly room: number;
  private readonly x: number;
  private readonly y: number;
  private state: State = 'idle';
  private given = 0;
  /** As portas acabaram de fechar: o jogo avisa uma vez ("Emboscada!"). */
  private sealedNotice = false;

  /** Sorteia a sala (uma sala comum sem outro evento) e monta as ondas; null se não houver sala livre. */
  static create(seed: number, plan: MapPlan, taken: ReadonlySet<number>): AmbushEvent | null {
    const free = plan.rooms.map((r, i) => (!r.boss && !taken.has(i) ? i : -1)).filter((i) => i >= 0);
    if (free.length === 0) return null;
    const rng = new Rng(hash32(seed, 0x616d6275));
    return new AmbushEvent(rng, plan, rng.pick(free));
  }

  private constructor(rng: Rng, plan: MapPlan, room: number) {
    const A = DATA.events.special.ambush;
    this.room = room;
    const spot = useSpecialPrefab(plan, room, A.prefab);
    this.x = spot.x;
    this.y = spot.y + 0.4;
    const families = plan.content.zone.families;
    const waves: PackPlan[][] = [];
    for (let w = 0; w < A.waves; w++) {
      const left = w % 2 === 0;
      const size = () => rng.int(A.waveSize[0], A.waveSize[1]);
      waves.push([
        { kind: rng.pick(families), tier: 'elite', count: 1, x: left ? 1.6 : 18.4, y: 5.5 + rng.next(), mods: [] },
        { kind: rng.pick(families), tier: 'normal', count: size(), x: left ? 18.4 : 1.6, y: 5.5 + rng.next(), mods: [] },
      ]);
    }
    plan.rooms[room]!.waves = waves;
  }

  /** Lê e limpa o aviso de portas fechadas (o jogo mostra "Emboscada!" uma vez por emboscada). */
  takeSealed(): boolean {
    const n = this.sealedNotice;
    this.sealedNotice = false;
    return n;
  }

  onMapStart(): void {}

  onRoomStart(run: MapRun, room: number): void {
    if (room !== this.room || this.state !== 'idle') return;
    this.state = 'sealed';
    this.sealedNotice = true;
    run.pushFx({ t: 'event', id: this.id, state: 'sealed', x: this.x, y: this.y });
  }

  onTick(run: MapRun): void {
    if (run.roomIndex !== this.room) return;
    if (this.state === 'sealed' && run.waveIndex >= run.room.waves.length && run.mon.aliveCount() === 0) {
      this.state = 'chest';
      run.pushFx({ t: 'event', id: this.id, state: 'chest', x: this.x, y: this.y });
      return;
    }
    const A = DATA.events.special.ambush;
    if (this.state === 'chest' && Math.hypot(run.hero.x - this.x, run.hero.y - this.y) < A.triggerDistance) {
      this.state = 'open';
      this.given = A.items;
      run.dropFromEvent({ x: this.x, y: this.y, items: A.items, rarityBonus: A.rarityBonus, gold: A.goldMult });
      run.pushFx({ t: 'event', id: this.id, state: 'open', x: this.x, y: this.y });
    }
  }

  onKill(): void {}
  onMapEnd(): void {}

  blocking(run: MapRun): boolean {
    return run.roomIndex === this.room && this.state !== 'open';
  }

  attractPoint(run: MapRun): { x: number; y: number } | null {
    return run.roomIndex === this.room && this.state === 'chest' ? { x: this.x, y: this.y } : null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room) return null;
    return { id: this.id, state: this.state, x: this.x, y: this.y, r: 0, t: 0 };
  }

  rewards(): { key: string; amount: number }[] {
    return this.given > 0 ? [{ key: 'event.ambush', amount: this.given }] : [];
  }

  goalDone(): boolean {
    return this.state === 'open';
  }
}
