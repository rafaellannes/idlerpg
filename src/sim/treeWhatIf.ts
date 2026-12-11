/**
 * "E se" da árvore (F11, `docs/proposta-arvore.md` seções 6 e 8b): a ficha com e sem 1 ponto num nó, para a tela de
 * Talentos mostrar ganho e fraqueza antes da compra, e os avisos de Votos que se anulam com a build. A vida efetiva conta
 * o sustento de uma luta (`config.json → whatIf`), porque os Votos trocam poção e regeneração por cura no abate.
 */
import { DATA } from './data';
import { resolveTriggers } from './triggers';
import { loadoutSkills, mainDps } from './skills';
import { classOf, computeEhp, computeStats, type HeroStats } from './stats';
import type { Character } from './state';

/** Números da ficha que um nó pode mudar (o que a tela compara antes e depois). */
export const SHEET_KEYS = ['dps', 'ehp', 'life', 'armor', 'block', 'critChance', 'attackSpeed', 'lifeRegen', 'lifeOnKill', 'leech', 'potionHeal', 'thorns'] as const;
export type SheetKey = (typeof SHEET_KEYS)[number];
export type Sheet = Record<SheetKey, number>;

export interface WhatIf {
  /** Variação (fração) do DPS da skill principal e da vida efetiva com sustento. */
  dps: number;
  ehp: number;
  /** Só os números que mudam, com o antes e o depois. */
  sheet: { key: SheetKey; before: number; after: number }[];
}

/** Onde a vida efetiva é medida: o conteúdo atual (nível do monstro e penalidade de resistência). */
export interface Where { level: number; resPenalty: number }

/** Fração da vida curada por abate pelos gatilhos da build (o Pacto de Sangue). A Pira Adormecida desliga todos. */
export function killHealOf(c: Character, stats: HeroStats): number {
  if (stats.vow.bank) return 0;
  let heal = 0;
  for (const t of resolveTriggers(c, loadoutSkills(c))) {
    const d = t.def;
    if (d.on === 'kill' && d.effect === 'grant' && d.grant.heal && !d.when) heal += d.chance * d.grant.heal;
  }
  return heal;
}

/** A ficha da heroína (com a árvore `c.tree`) contra o conteúdo `at`. */
export function sheetOf(c: Character, at: Where): Sheet {
  const st = computeStats(c);
  const main = loadoutSkills(c)[0] ?? null;
  const dps = mainDps(st, main);
  return {
    dps,
    ehp: computeEhp(st, at.level, at.resPenalty, { dps, killHeal: killHealOf(c, st) }).total,
    life: st.life, armor: st.armor, block: st.block, critChance: st.critChance,
    attackSpeed: st.weapon.aps * st.attackSpeedMult, lifeRegen: st.lifeRegen, lifeOnKill: st.lifeOnKill, leech: st.leech,
    potionHeal: st.potionHeal, thorns: st.thorns,
  };
}

/** Compara duas fichas: variação de DPS e vida efetiva e a lista do que mudou. */
export function compareSheets(before: Sheet, after: Sheet): WhatIf {
  const rel = (a: number, b: number): number => (a > 0 ? b / a - 1 : 0);
  const sheet = SHEET_KEYS.filter((k) => Math.abs(after[k] - before[k]) > 1e-9).map((key) => ({ key, before: before[key], after: after[key] }));
  return { dps: rel(before.dps, after.dps), ehp: rel(before.ehp, after.ehp), sheet };
}

/** A heroína com `delta` ranks a mais no nó (sem mexer na original). */
export function withRank(c: Character, id: string, delta: number): Character {
  return { ...c, tree: { ...c.tree, [id]: Math.max(0, (c.tree[id] ?? 0) + delta) } };
}

/**
 * "E se" de cada nó: +1 ponto nos que ainda não estão no máximo (mesmo os travados, para planejar); null nos cheios.
 * Para um Voto já comprado, mostra o que ele faz hoje (a ficha sem ele → com ele).
 */
export function treeWhatIf(c: Character, at: Where): Record<string, WhatIf | null> {
  const base = sheetOf(c, at);
  const out: Record<string, WhatIf | null> = {};
  for (const n of classOf(c).nodes) {
    const rank = c.tree[n.id] ?? 0;
    if (rank < n.max) out[n.id] = compareSheets(base, sheetOf(withRank(c, n.id, 1), at));
    else if (n.vow) out[n.id] = compareSheets(sheetOf(withRank(c, n.id, -1), at), base);
    else out[n.id] = null;
  }
  return out;
}

/** Aviso de Voto que se anula com a build: o que ele desliga (`key` no i18n, `ids` = fontes afetadas). */
/** `pts`: pontos comprados nos nós de `ids` que deixam de valer (Mão Firme: "os seus N pontos em Crítico"); 0 nos outros. */
export interface VowWarning { vow: string; bought: boolean; key: 'tree.warn.noCrit' | 'tree.warn.bank' | 'tree.warn.vows'; ids: string[]; pts: number }

/**
 * Votos que se anulam com o que a heroína tem (antes e depois da compra): Mão Firme apaga os nós de crítico comprados;
 * a Pira Adormecida desliga todo gatilho de abate (nós, marcos, Insígnias, Abrasados e o Pacto de Sangue) e briga com a
 * Ruína em Cadeia, que vive de cadeias de abate.
 */
export function vowWarnings(c: Character): VowWarning[] {
  const cls = classOf(c);
  const out: VowWarning[] = [];
  const bought = (id: string): boolean => (c.tree[id] ?? 0) > 0;
  const killSources = [...new Set(resolveTriggers(c, loadoutSkills(c)).filter((t) => t.def.on === 'kill').map((t) => t.key))];
  for (const n of cls.nodes) {
    const v = n.vow;
    if (!v) continue;
    if (v.noCrit) {
      const ids = cls.nodes.filter((x) => bought(x.id) && ((x.mods.critChanceInc ?? 0) > 0 || (x.mods.critMulti ?? 0) > 0)).map((x) => x.id);
      if (ids.length) out.push({ vow: n.id, bought: bought(n.id), key: 'tree.warn.noCrit', ids, pts: ids.reduce((a, id) => a + (c.tree[id] ?? 0), 0) });
    }
    if (v.bank) {
      const ids = killSources.filter((k) => k !== `node:${n.id}`);
      if (ids.length) out.push({ vow: n.id, bought: bought(n.id), key: 'tree.warn.bank', ids, pts: 0 });
      const chains = cls.nodes.filter((x) => x.id !== n.id && x.vow?.keepRootCoef && bought(x.id)).map((x) => x.id);
      if (chains.length) out.push({ vow: n.id, bought: bought(n.id), key: 'tree.warn.vows', ids: chains, pts: 0 });
    }
    if (v.keepRootCoef) {
      const banks = cls.nodes.filter((x) => x.id !== n.id && x.vow?.bank && bought(x.id)).map((x) => x.id);
      if (banks.length) out.push({ vow: n.id, bought: bought(n.id), key: 'tree.warn.vows', ids: banks, pts: 0 });
    }
  }
  return out;
}

/** Pontos gastos em cada ramo e o próximo anel (quantos faltam para ele). */
export function branchProgress(c: Character): { id: 'blood' | 'iron' | 'fury'; spent: number; ring: number; nextRing: number | null; need: number }[] {
  const rings = DATA.classes.treeTiers;
  return (['blood', 'iron', 'fury'] as const).map((id) => {
    const spent = classOf(c).nodes.reduce((n, nd) => n + (nd.branch === id ? c.tree[nd.id] ?? 0 : 0), 0);
    let ring = 0;
    while (ring + 1 < rings.length && spent >= rings[ring + 1]!) ring++;
    const nextRing = ring + 1 < rings.length ? ring + 1 : null;
    return { id, spent, ring, nextRing, need: nextRing === null ? 0 : rings[nextRing]! - spent };
  });
}
