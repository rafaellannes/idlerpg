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
