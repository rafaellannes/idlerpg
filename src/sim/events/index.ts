import { DATA } from '../data';
import { Rng, hash32 } from '../rng';
import type { MapPlan } from '../map';
import { AmbushEvent } from './ambush';
import { CofferEvent } from './coffer';
import { MerchantEvent } from './merchant';
import { RuptureEvent } from './rupture';
import { ShrineEvent } from './shrine';
import { SwarmEvent } from './swarm';
import { TreasureEvent } from './treasure';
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
  if (F.shrine && out.length < max && rng.chance(E.shrine.chance)) out.push(new ShrineEvent(hash32(plan.seed, 2), rooms, plan));
  if (F.coffer && out.length < max && rng.chance(E.coffer.chance)) out.push(new CofferEvent(hash32(plan.seed, 3), rooms, plan));
  // Sorteado depois dos outros: não muda quais eventos os mapas de antes tinham.
  if (F.merchant && merchantUnlocked && out.length < max && rng.chance(E.merchant.chance)) out.push(new MerchantEvent(hash32(plan.seed, 4), rooms, era));
  // Salas especiais (proposta de salas, 3.2), fora do limite de eventos e sorteadas por último. Nunca nos mapas de
  // aprendizado; a emboscada só a partir do nível de área `minLevel` (o Pátio ensina o jogo sem elites em bando).
  const S = E.special;
  if (!plan.gentle) {
    if (F.ambush && c.level >= S.ambush.minLevel && rng.chance(S.ambush.chance)) {
      const ambush = AmbushEvent.create(hash32(plan.seed, 5), plan, new Set(out.map((e) => e.room)));
      if (ambush) out.push(ambush);
    }
    const bossRoom = plan.rooms.findIndex((r) => r.boss);
    if (F.treasure && bossRoom >= 0 && rng.chance(S.treasure.chance)) out.push(new TreasureEvent(bossRoom));
    // Depois de tudo: ligar ou desligar o enxame não muda os outros eventos dos mapas.
    if (F.swarm && c.level >= S.swarm.minLevel && rng.chance(S.swarm.chance)) {
      const swarm = SwarmEvent.create(hash32(plan.seed, 6), plan, new Set(out.map((e) => e.room)));
      if (swarm) out.push(swarm);
    }
  }
  return out;
}
