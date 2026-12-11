import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapRun } from '../combat';
import { clearSpot } from '../map';
import { generateItem } from '../items';
import { shopPrice } from '../shop';
import type { MerchantOffer, Rarity } from '../state';
import type { EventView, MapEvent } from './types';

export type { MerchantOffer } from '../state';

/**
 * Mercador Errante (nome provisório; adendo da auditoria de diversão, seção 2): numa sala do mapa, com 3 ofertas com
 * preço à vista e sem sorteio na compra (o item mostrado é o que se leva). O herói anda até ele quando a sala está
 * limpa. Quando ele chega, as ofertas passam para o estado do jogo (`wanderer`) e ficam no Mercador por alguns mapas
 * (`events.json → merchant.offerMaps`); no modo automático, a lista de compras compra no fim de cada mapa pelas regras
 * do jogador. A sala do Errante anuncia a chegada dele (luz e som na arena) quando o herói entra nela.
 */
export class MerchantEvent implements MapEvent {
  readonly id = 'merchant';
  readonly room: number;
  private x: number;
  private y: number;
  private readonly rng: Rng;
  met = false;
  private announced = false;
  /** As ofertas já passaram para o estado do jogo (`wanderer`). */
  absorbed = false;
  offers: MerchantOffer[] = [];

  /** `room`: sala escolhida (sem ela, sorteia uma que não seja a última). */
  constructor(private readonly seed: number, roomCount: number, private readonly era: number, room?: number) {
    this.rng = new Rng(hash32(seed, 0x6d657263));
    const r = this.rng.int(0, Math.max(0, roomCount - 2));
    this.room = room ?? r;
    this.x = this.rng.range(6, 14);
    this.y = this.rng.range(3.5, 9.5);
  }

  onMapStart(run: MapRun): void {
    // Fora do trono, do poço e dos pilares (map.ts, clearSpot).
    ({ x: this.x, y: this.y } = clearSpot(run.plan, this.room, this.x, this.y));
    const M = DATA.events.merchant;
    const level = run.level;
    const ashUnit = M.ashPrice * Math.pow(DATA.economy.shop.priceGrowth, level - 1);
    this.offers = Array.from({ length: M.offers }, (_, index) => {
      if (this.rng.chance(M.ashChance)) {
        const amount = this.rng.int(M.ashAmount[0], M.ashAmount[1]);
        return { index, kind: 'ash' as const, item: null, amount, price: Math.max(1, Math.round(amount * ashUnit)), bought: false };
      }
      // O teto de raridade do conteúdo vale aqui também (o Pátio da campanha não dá Primoroso).
      const rarity = Math.min(this.rng.chance(M.exquisiteChance) ? 2 : 1, run.plan.content.rarityMax) as Rarity;
      const item = generateItem({
        id: `mercador:${this.seed}:${index}`, seed: this.rng.u32(), ilvl: level, rarity, src: 'merchant', tick: 0, era: this.era,
      });
      return { index, kind: 'item' as const, item, amount: 0, price: Math.max(1, Math.round(shopPrice(item) * M.priceMult)), bought: false };
    });
  }

  /** Na sala do Errante: luz e som de chegada (efeito só de aparência; a arena e o som leem o `event` "appear"). */
  onRoomStart(run: MapRun, room: number): void {
    if (room === this.room && !this.met) run.pushFx({ t: 'event', id: this.id, state: 'appear', x: this.x, y: this.y });
  }

  onTick(run: MapRun): void {
    if (this.met || run.roomIndex !== this.room) return;
    if (Math.hypot(run.hero.x - this.x, run.hero.y - this.y) < DATA.events.merchant.triggerDistance) {
      this.met = true;
      run.pushFx({ t: 'event', id: this.id, state: 'met', x: this.x, y: this.y });
    }
  }

  /** O herói acabou de chegar (true uma vez só): o jogo avisa o jogador. */
  takeMet(): boolean {
    if (!this.met || this.announced) return false;
    this.announced = true;
    return true;
  }

  onKill(): void {}
  onMapEnd(): void {}

  blocking(run: MapRun): boolean {
    return !this.met && run.roomIndex === this.room;
  }

  attractPoint(run: MapRun): { x: number; y: number } | null {
    return !this.met && run.roomIndex === this.room ? { x: this.x, y: this.y } : null;
  }

  view(run: MapRun): EventView | null {
    if (run.roomIndex !== this.room) return null;
    return { id: this.id, state: this.met ? 'met' : 'idle', x: this.x, y: this.y, r: 0, t: 0 };
  }

  rewards(): { key: string; amount: number }[] {
    const n = this.offers.filter((o) => o.bought).length;
    return n > 0 ? [{ key: 'event.merchant', amount: n }] : [];
  }
}
