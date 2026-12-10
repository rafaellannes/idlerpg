import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapPlan } from '../map';
import { CofferEvent } from './coffer';
import { MerchantEvent } from './merchant';
import { RuptureEvent } from './rupture';
import { ShrineEvent } from './shrine';
import type { MapEvent } from './types';

/** Sorteia os eventos do mapa (máx. N por mapa, cada um atrás de feature flag). */
/** `merchantUnlocked`: a Bancada (onde fica o Mercador) já abriu; o Mercador Errante só aparece depois. */
export function rollEvents(plan: MapPlan, ruptureChoice: () => 'enter' | 'ignore', ruptureUnlocked: boolean, merchantUnlocked = false, era = 1): MapEvent[] {
  if (plan.content.lair || plan.rooms.length < 2) return [];
  const rng = new Rng(hash32(plan.seed, 0x65766e74));
  const F = DATA.flags.events;
  const E = DATA.events;
  const out: MapEvent[] = [];
  const max = DATA.config.maxEventsPerMap;
  const c = plan.content;
  const rooms = plan.rooms.length;
  const ruptureOk = F.rupture && ruptureUnlocked;
  if (ruptureOk && rng.chance(E.rupture.chance + c.circle * E.rupture.circleChanceBonus)) {
    out.push(new RuptureEvent(hash32(plan.seed, 1), rooms, ruptureChoice, c.circle));
  }
  if (F.shrine && out.length < max && rng.chance(E.shrine.chance)) out.push(new ShrineEvent(hash32(plan.seed, 2), rooms));
  if (F.coffer && out.length < max && rng.chance(E.coffer.chance)) out.push(new CofferEvent(hash32(plan.seed, 3), rooms));
  // Sorteado depois dos outros: não muda quais eventos os mapas de antes tinham.
  if (F.merchant && merchantUnlocked && out.length < max && rng.chance(E.merchant.chance)) out.push(new MerchantEvent(hash32(plan.seed, 4), rooms, era));
  return out;
}
