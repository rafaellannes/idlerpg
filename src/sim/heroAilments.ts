import type { DmgType, StatKey } from '../data/schemas';
import { DATA } from './data';
import type { MonsterTier } from './map';

/**
 * Doenças na heroína (parte C da F4; números em `config.json → heroAilments`). Cada uma vira um buff `ail_<id>` no
 * combate, então o cartão da heroína já mostra o nome e o tempo que falta. Fogo queima e sangue sangra (dano por
 * segundo); gelo deixa lenta e, em golpe grande, congela; raio aumenta o dano recebido. Valem só a partir do nível
 * `minLevel` do conteúdo: os Fundamentos (campanha) ficam sem elas.
 */
export const HERO_AILMENTS = ['ignite', 'bleed', 'chill', 'freeze', 'shock'] as const;
export type HeroAilment = (typeof HERO_AILMENTS)[number];

/** Buff que guarda a doença no combate (o cartão da heroína traduz `buff.<id>`). */
export function ailBuff(a: HeroAilment): string {
  return `ail_${a}`;
}

/** Doença que um golpe causou: quanto tempo dura, dano por segundo (fogo e sangue) e mods enquanto dura. */
export interface AilmentApply {
  id: HeroAilment;
  seconds: number;
  dps: number;
  mods: Partial<Record<StatKey, number>>;
}

const TIER_INDEX: Record<MonsterTier, number> = { normal: 0, elite: 1, rare: 2, boss: 3 };

/**
 * Que doenças um golpe na heroína causa. `dmg`: o golpe já reduzido por armadura e resistência; `level`: nível do
 * conteúdo; `roll`: sorteio em [0, 1) (o combate passa o RNG da semente). Um sorteio por doença possível.
 */
export function heroAilmentsFrom(
  hit: { type: DmgType; tier: MonsterTier; dmg: number; life: number; level: number },
  roll: () => number,
): AilmentApply[] {
  const A = DATA.config.heroAilments;
  if (hit.level < A.minLevel || hit.dmg <= 0) return [];
  const tier = TIER_INDEX[hit.tier];
  const out: AilmentApply[] = [];
  const chance = (c: readonly number[]): boolean => roll() < (c[tier] ?? 0);
  switch (hit.type) {
    case 'fire':
      if (chance(A.chance.ignite)) out.push({ id: 'ignite', seconds: A.ignite.seconds, dps: hit.dmg * A.ignite.dpsOfHit, mods: {} });
      break;
    case 'phys':
      if (chance(A.chance.bleed)) out.push({ id: 'bleed', seconds: A.bleed.seconds, dps: hit.dmg * A.bleed.dpsOfHit, mods: {} });
      break;
    case 'cold':
      if (chance(A.chance.chill)) {
        const s = A.chill.slow;
        out.push({ id: 'chill', seconds: A.chill.seconds, dps: 0, mods: { attackSpeedInc: -s, castSpeedInc: -s, moveSpeedInc: -s } });
      }
      if (hit.dmg >= hit.life * A.freeze.hitFrac) out.push({ id: 'freeze', seconds: A.freeze.seconds, dps: 0, mods: {} });
      break;
    case 'light':
      if (chance(A.chance.shock)) out.push({ id: 'shock', seconds: A.shock.seconds, dps: 0, mods: { damageTakenRed: -A.shock.takenInc } });
      break;
  }
  return out;
}

/** Condição de poção que a doença liga (`potions.json → triggers`). */
export function ailmentCondition(a: HeroAilment): 'burning' | 'chilled' | 'bleeding' | null {
  switch (a) {
    case 'ignite': return 'burning';
    case 'chill':
    case 'freeze': return 'chilled';
    case 'bleed': return 'bleeding';
    case 'shock': return null;
  }
}
