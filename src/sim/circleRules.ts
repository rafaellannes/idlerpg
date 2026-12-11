import type { CircleRuleDef } from '../data/schemas';
import { DATA } from './data';

/**
 * A regra do conteúdo (achado D1): cada Círculo tem a sua, em `circleRules.json → byCircle`. A campanha (os
 * Fundamentos) e o Covil ficam sem regra.
 */
export function circleRule(content: { circle: number; lair: boolean; late?: boolean }): CircleRuleDef | null {
  if (content.circle <= 0 || content.lair) return null;
  const id = DATA.circleRules.byCircle[content.circle - 1];
  const base = id ? DATA.circleRuleById.get(id) ?? null : null;
  const add = content.late ? lateRule(content) : null;
  // Os efeitos não se repetem (conferido em `data.ts`); o id continua o da regra do Círculo.
  return base && add ? { ...add, ...base } : base;
}

/** A segunda regra do Círculo, que entra depois de `late.afterMaps` mapas concluídos nele; `null` se ele não tem. */
export function lateRule(content: { circle: number; lair: boolean }): CircleRuleDef | null {
  if (content.circle <= 0 || content.lair) return null;
  const id = DATA.circleRules.late.byCircle[content.circle - 1];
  return id ? DATA.circleRuleById.get(id) ?? null : null;
}

/** Números do texto `rule.<id>.desc` (a tela só mostra). */
export function ruleParams(r: CircleRuleDef): Record<string, number> {
  const p: Record<string, number> = {};
  if (r.rally) { p.rallySpeed = r.rally.speed; p.rallySeconds = r.rally.seconds; }
  if (r.deathBurst) p.burstChance = Math.round(r.deathBurst.chance * 100);
  if (r.deathPool) { p.poolChance = Math.round(r.deathPool.chance * 100); p.poolSeconds = r.deathPool.seconds; }
  if (r.hitAdds) p.hitAdds = Math.round(r.hitAdds.frac * 100);
  if (r.ward) p.ward = Math.round(r.ward.reduce * 100);
  if (r.haste) p.haste = r.haste.speed;
  return p;
}
