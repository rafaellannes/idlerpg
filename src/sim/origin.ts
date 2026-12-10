import type { StatKey } from '../data/schemas';
import { DATA } from './data';
import { affixValue, baseStats, resolveAffix } from './items';
import { EQUIP_SLOTS, type AttrKey, type Character } from './state';
import { addMods, auraMods, classOf, skillDef, zeroMods, type HeroStats, type Mods } from './stats';

/**
 * De onde vem cada número da ficha (tela de Atributos): os modificadores separados por fonte. As mesmas contas de
 * `computeStats` (itens, talentos, auras e o que cada atributo dá), sem mexer nela; um teste de propriedade garante
 * que as fontes somam os modificadores da ficha (tests/sim/attrScreen.test.ts).
 */
export type ModSource = 'items' | 'talents' | 'auras';
export type OriginSrc = ModSource | AttrKey;
export interface OriginPart { src: OriginSrc; stat: StatKey; v: number }

const ATTRS: AttrKey[] = ['str', 'dex', 'int', 'vit'];

/** Modificadores de itens (base e afixos), talentos e auras da barra, cada um à parte. */
export function modSources(c: Character): Record<ModSource, Mods> {
  const cls = classOf(c);
  const items = zeroMods();
  for (const slot of EQUIP_SLOTS) {
    const it = c.equipment[slot];
    if (!it) continue;
    const bs = baseStats(it);
    if (bs.armor) items.armor += bs.armor;
    if (bs.block) items.block += bs.block;
    if (bs.life) items.life += bs.life;
    for (const a of [...it.implicits, ...it.affixes]) items[resolveAffix(a, it).stat] += affixValue(a, it);
  }
  const talents = zeroMods();
  for (const node of cls.nodes) {
    const rank = c.tree[node.id] ?? 0;
    if (rank > 0) addMods(talents, node.mods, rank);
  }
  const auras = zeroMods();
  for (const sid of c.loadout) {
    if (!sid) continue;
    const def = skillDef(sid);
    const rank = c.tree[sid] ?? 0;
    if (def.shape !== 'aura' || rank <= 0) continue;
    addMods(auras, auraMods(def, rank, c.branches[sid] ?? {}).mods);
  }
  return { items, talents, auras };
}

/** O que cada atributo dá com o total que a heroína tem (seus pontos + itens e talentos). */
export function attrSourceMods(st: HeroStats): Record<AttrKey, Mods> {
  const out = {} as Record<AttrKey, Mods>;
  for (const k of ATTRS) {
    const m = zeroMods();
    addMods(m, DATA.progression.attrEffects[k], st.attrs[k]);
    out[k] = m;
  }
  return out;
}

/** As partes de um número: cada fonte que mexe nos modificadores `stats`, na ordem itens, talentos, auras, atributos. */
export function originParts(src: Record<ModSource, Mods>, fromAttrs: Record<AttrKey, Mods>, stats: readonly StatKey[]): OriginPart[] {
  const out: OriginPart[] = [];
  const push = (s: OriginSrc, m: Mods) => {
    for (const stat of stats) {
      const v = m[stat];
      if (Math.abs(v) > 1e-9) out.push({ src: s, stat, v: Math.round(v * 100) / 100 });
    }
  };
  push('items', src.items);
  push('talents', src.talents);
  push('auras', src.auras);
  for (const k of ATTRS) push(k, fromAttrs[k]);
  return out;
}
