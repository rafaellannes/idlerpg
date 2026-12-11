import { DATA } from './data';
import type { FilterConfig, FilterRule } from '../data/schemas';
import { countTierAtMost, resolveAffix, slotOf } from './items';
import type { GameStateData, Item } from './state';

export type FilterAction = 'keep' | 'sell' | 'disenchant';

export function activeFilter(s: GameStateData): FilterConfig {
  if (s.filter.preset === 'custom') return s.filter.custom;
  return DATA.filters.presets[s.filter.preset] ?? s.filter.custom;
}

export function ruleMatches(rule: FilterRule, item: Item, isBetter: boolean): boolean {
  if (rule.minRarity !== undefined && item.rarity < rule.minRarity) return false;
  if (rule.maxRarity !== undefined && item.rarity > rule.maxRarity) return false;
  if (rule.slots && !rule.slots.includes(slotOf(item))) return false;
  if (rule.tierAtMost !== undefined && countTierAtMost(item, rule.tierAtMost) < (rule.tierCount ?? 1)) return false;
  if (rule.stats && rule.stats.length > 0) {
    // Só os afixos: o implícito é da base (toda peça de armadura tem uma resistência fixa), então contar com ele faria a
    // regra "tem resistência a fogo" guardar todo peitoral.
    const has = new Set(item.affixes.map((a) => resolveAffix(a, item).stat));
    if (!rule.stats.some((st) => has.has(st))) return false;
  }
  if (rule.better && !isBetter) return false;
  return true;
}

/** Primeira regra que casa decide; senão, a ação padrão do filtro. */
export function evaluateFilter(cfg: FilterConfig, item: Item, isBetter: boolean): { action: FilterAction; rule: number } {
  for (let i = 0; i < cfg.rules.length; i++) {
    const r = cfg.rules[i];
    if (r && ruleMatches(r, item, isBetter)) return { action: r.action, rule: i };
  }
  return { action: cfg.fallback, rule: -1 };
}

/** Quem decidiu o destino de um item: o índice da regra, a regra de fora (-1), o "melhor que o equipado" ou o Abrasado. */
export type FilterDecider = number | 'better' | 'unique';

/**
 * Destino de um item que caiu, pela regra do jogo: Abrasado sempre guardado (especificação 2.3); melhor que o equipado
 * sempre guardado, antes de qualquer regra (a regra fixa da tela do Filtro); senão, a primeira regra que casa.
 * Não olha a bolsa cheia (isso é do `receiveItem`, que pode trocar "guardar" por "vender").
 */
export function decideDrop(cfg: FilterConfig, item: Item, isBetter: boolean): { action: FilterAction; by: FilterDecider } {
  if (item.rarity === 3) return { action: 'keep', by: 'unique' };
  if (isBetter) return { action: 'keep', by: 'better' };
  const r = evaluateFilter(cfg, item, isBetter);
  return { action: r.action, by: r.rule };
}

/** Por que uma condição de uma regra não muda nada: uma regra de cima já pega esses itens, ou o Comum não tem afixo. */
export type DeadWhy = number | 'noAffix';

/** O que não tem efeito numa regra: raridades que nunca chegam a ela, o "melhor" (a regra fixa já guarda) e a regra toda. */
export interface RuleDead {
  rarity: { r: number; why: DeadWhy }[];
  better: boolean;
  all: boolean;
}

/** Raridades que passam pelas regras (o Abrasado é guardado antes delas). */
const RULE_RARITIES = [0, 1, 2] as const;

function inRuleRange(r: FilterRule, x: number): boolean {
  return (r.minRarity ?? 0) <= x && x <= (r.maxRarity ?? 3);
}

/** A regra `j` pega todo item de raridade `x` que a regra `i` pegaria (condições de `j` iguais ou mais largas). */
function covers(j: FilterRule, i: FilterRule, x: number): boolean {
  if (j.better || !inRuleRange(j, x)) return false;
  if (j.tierAtMost !== undefined) {
    if (i.tierAtMost === undefined || j.tierAtMost < i.tierAtMost || (j.tierCount ?? 1) > (i.tierCount ?? 1)) return false;
  }
  if (j.slots?.length && !(i.slots?.length && i.slots.every((s) => j.slots?.includes(s)))) return false;
  if (j.stats?.length && !(i.stats?.length && i.stats.every((s) => j.stats?.includes(s)))) return false;
  return true;
}

/**
 * Condições mortas de cada regra, para a tela do Filtro marcar: uma raridade está morta quando uma regra de cima já pega
 * todo item dela que esta pegaria, ou quando a regra pede tier e a raridade é Comum (sem afixo). Uma regra com "melhor
 * que o equipado" nunca decide: a regra fixa guarda esses itens antes (`decideDrop`). A regra toda está morta quando
 * nenhuma raridade dela chega viva.
 */
export function deadConditions(cfg: FilterConfig): RuleDead[] {
  return cfg.rules.map((rule, i) => {
    const rarity: RuleDead['rarity'] = [];
    const live: number[] = [];
    for (const x of RULE_RARITIES) {
      if (!inRuleRange(rule, x)) continue;
      const by = cfg.rules.slice(0, i).findIndex((j) => covers(j, rule, x));
      if (by >= 0) rarity.push({ r: x, why: by });
      else if (x === 0 && rule.tierAtMost !== undefined) rarity.push({ r: x, why: 'noAffix' });
      else live.push(x);
    }
    const better = rule.better === true;
    return { rarity, better, all: better || live.length === 0 };
  });
}
