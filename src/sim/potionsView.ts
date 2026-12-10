import { DATA } from './data';
import { POTION_TRIGGERS, POTION_TYPES, type PotionTrigger, type PotionType } from '../data/schemas';
import type { HeroStats } from './stats';

/**
 * O que a janela de comportamento precisa para configurar as poções: vagas abertas pelo cinto, limites de vida
 * oferecidos e os números de cada tipo já calculados (a tela só mostra; regra e conta ficam aqui).
 */
export interface PotionsView {
  /** Vagas extras abertas pelo cinto equipado. */
  slots: number;
  /** Limites de vida (fração) para o gatilho "vida". */
  thresholds: number[];
  /** Gatilho e limite de uma vaga recém-escolhida. */
  slotDefault: { trigger: PotionTrigger; at: number };
  /** A Cura (vaga fixa): cargas e cura em % da vida. */
  heal: { charges: number; pct: number };
  /** Cada tipo do cinto: cargas (com as de item) e os números do texto. */
  types: Record<PotionType, { charges: number; params: Record<string, number> }>;
  /** Ordem das opções na janela. */
  typeIds: PotionType[];
  triggers: PotionTrigger[];
}

export function potionsView(st: HeroStats): PotionsView {
  const T = DATA.potions.types;
  const extra = Math.round(st.mods.potionCharges);
  const healInc = 1 + st.mods.potionHealInc / 100;
  const params: Record<PotionType, Record<string, number>> = {
    regen: { pct: Math.round(T.regen.lifeTotal * healInc * 100), s: T.regen.duration },
    fury: { as: Math.round(T.fury.mods.attackSpeedInc ?? 0), s: T.fury.duration },
    guard: { pct: Math.round(T.guard.absorb * 100), s: T.guard.duration },
    antidote: { s: T.antidote.immune },
  };
  const types = {} as PotionsView['types'];
  for (const id of POTION_TYPES) types[id] = { charges: Math.max(1, T[id].charges + extra), params: params[id] };
  return {
    slots: st.potionSlots,
    thresholds: [...DATA.potions.thresholds],
    slotDefault: { ...DATA.potions.slotDefault },
    heal: { charges: st.potionCharges, pct: Math.round(st.potionHeal * 100) },
    types,
    typeIds: [...POTION_TYPES],
    triggers: [...POTION_TRIGGERS],
  };
}
