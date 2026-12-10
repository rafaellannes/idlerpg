import { DATA } from './data';
import type { HeroStats } from './stats';

/**
 * O que a janela de comportamento precisa para configurar as poções: vagas abertas pelo cinto, limites de vida
 * oferecidos, gatilhos e tipos (dos dados, na ordem deles) e os números de cada tipo já calculados (a tela só mostra;
 * regra e conta ficam aqui).
 */
export interface PotionsView {
  /** Vagas extras abertas pelo cinto equipado. */
  slots: number;
  /** Limites de vida (fração) para o gatilho de vida. */
  thresholds: number[];
  /** Gatilho e limite de uma vaga recém-escolhida. */
  slotDefault: { trigger: string; at: number };
  /** A Cura (vaga fixa): cargas e cura em % da vida. */
  heal: { charges: number; pct: number };
  /** Tipos do cinto, na ordem dos dados: cargas (com as de item) e os números do texto `potion.desc.<id>`. */
  types: { id: string; charges: number; params: Record<string, number> }[];
  /** Gatilhos, na ordem dos dados; `life` diz quais usam o limite de vida. */
  triggers: { id: string; life: boolean }[];
}

export function potionsView(st: HeroStats): PotionsView {
  const extra = Math.round(st.mods.potionCharges);
  const healInc = 1 + st.mods.potionHealInc / 100;
  return {
    slots: st.potionSlots,
    thresholds: [...DATA.potions.thresholds],
    slotDefault: { ...DATA.potions.slotDefault },
    heal: { charges: st.potionCharges, pct: Math.round(st.potionHeal * 100) },
    types: DATA.potions.types.map((p) => {
      const params: Record<string, number> = { s: p.duration };
      if (p.lifeOverTime) params.pct = Math.round(p.lifeOverTime * healInc * 100);
      if (p.ward) params.ward = Math.round(p.ward * 100);
      if (p.furyFill !== undefined) params.fury = Math.round(p.furyFill * 100);
      for (const [k, v] of Object.entries(p.mods ?? {})) params[k] = Math.round(v ?? 0);
      return { id: p.id, charges: Math.max(1, p.charges + extra), params };
    }),
    triggers: DATA.potions.triggers.map((g) => ({ id: g.id, life: g.when === 'lifeBelow' })),
  };
}
