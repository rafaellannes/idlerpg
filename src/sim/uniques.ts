/**
 * Abrasados (docs/especificacao-unicos-gatilhos.md, partes 2 e 3): despertar pelos abates com o item equipado, os
 * gatilhos e a desvantagem no nível atual, o drop dos chefes (faixa, `newBias`, proteção contra azar e garantia), o 1º
 * garantido pelo preset, o drop raro de qualquer monstro e o Abrasado da aposta do Mercador. A chance que a tela mostra
 * vem destas mesmas funções.
 */
import { DATA } from './data';
import { applyAwaken, type AwakenResult } from './awaken';
import type { Rng } from './rng';
import type { ContentInfo } from './map';
import type { SlotId, StatKey, UniqueDef } from '../data/schemas';
import type { EquipSlot, GameStateData, Item } from './state';

export function uniqueDef(id: string): UniqueDef {
  const d = DATA.uniqueById.get(id);
  if (!d) throw new Error(`Abrasado desconhecido: ${id}`);
  return d;
}

/** Nível do despertar (0–3) pelos abates, na tabela atual (mudar `awakenKills` recalcula itens antigos). */
export function awakenLevel(kills: number): number {
  let n = 0;
  for (const k of DATA.uniques.awakenKills) if (kills >= k) n++;
  return n;
}

/** Abates para o próximo nível do despertar (null no nível 3). */
export function nextAwakenKills(kills: number): number | null {
  return DATA.uniques.awakenKills.find((k) => kills < k) ?? null;
}

const memo = new Map<string, AwakenResult>();

/** Gatilhos, mods e desvantagem do Abrasado no nível (memorizado: os dados não mudam durante o jogo). */
export function awakened(id: string, level: number): AwakenResult {
  const key = `${id}@${level}`;
  let r = memo.get(key);
  if (!r) {
    const d = uniqueDef(id);
    r = applyAwaken(d.mechanic, d.awaken, level);
    memo.set(key, r);
  }
  return r;
}

/** Abrasado e nível do item, ou null. */
export function uniqueOf(item: Item | undefined): { def: UniqueDef; level: number } | null {
  if (!item?.unique) return null;
  const def = DATA.uniqueById.get(item.unique.id);
  return def ? { def, level: awakenLevel(item.unique.kills) } : null;
}

/** Mods do Abrasado além dos fixos: a desvantagem (× o despertar) e os mods do despertar. */
export function uniqueExtraMods(item: Item): Partial<Record<StatKey, number>> {
  const u = uniqueOf(item);
  if (!u) return {};
  const a = awakened(u.def.id, u.level);
  const out: Partial<Record<StatKey, number>> = { ...a.mods };
  for (const [k, v] of Object.entries(u.def.drawback.mods)) out[k as StatKey] = (out[k as StatKey] ?? 0) + (v ?? 0) * a.drawbackMult;
  return out;
}

/** Regras da desvantagem do item (ex.: `noLeech`), que somem com `drawbackMult` 0. */
export function uniqueRules(item: Item): readonly string[] {
  const u = uniqueOf(item);
  if (!u) return [];
  return awakened(u.def.id, u.level).drawbackMult > 0 ? u.def.drawback.rules : [];
}

/**
 * Abrasados equipados, um por id (dois Anéis de Caronte não dobram a mecânica: os mods somam, os gatilhos não), com o
 * nível da cópia mais desperta.
 */
export function equippedUniques(equipment: Partial<Record<EquipSlot, Item>>): { id: string; level: number }[] {
  const best = new Map<string, number>();
  for (const it of Object.values(equipment)) {
    const u = uniqueOf(it);
    if (u) best.set(u.def.id, Math.max(best.get(u.def.id) ?? 0, u.level));
  }
  return [...best].map(([id, level]) => ({ id, level })).toSorted((a, b) => (a.id < b.id ? -1 : 1));
}

// ───────────────────────────── drop ─────────────────────────────

export type UniqueSource = (typeof DATA.uniques.sources)[number];

/** Contador da proteção contra azar da fonte (`u:<pityKey>`, ou `u:<chefe>` sem ele). */
export function bossPityKey(src: Pick<UniqueSource, 'boss' | 'pityKey'>): string {
  return `u:${src.pityKey ?? src.boss}`;
}

/** Tabela do chefe no conteúdo: o chefe e o Círculo mínimo (a campanha, Círculo 0, só vale se a fonte aceitar 0). */
export function sourceFor(content: Pick<ContentInfo, 'circle'>, boss: string): UniqueSource | null {
  return DATA.uniques.sources.find((s) => s.boss === boss && content.circle >= s.minCircle) ?? null;
}

/**
 * Chance por vitória agora (com a proteção contra azar) e em quantas vitórias, no máximo, sai garantido. Vitórias
 * seguidas sem Abrasado no contador da fonte: `pity[bossPityKey(src)]`.
 */
export function bossUniqueChance(pity: Readonly<Record<string, number>>, src: UniqueSource): { chance: number; guaranteeIn: number } {
  const n = pity[bossPityKey(src)] ?? 0;
  const guaranteeIn = Math.max(1, src.guaranteeAt - n);
  const chance = guaranteeIn <= 1 ? 1 : Math.min(1, src.chance * Math.min(src.pity.max, 1 + src.pity.perWin * n));
  return { chance, guaranteeIn };
}

/** Abrasados que podem sair no nível da área (`minLevel`). */
export function candidatesAt(ids: readonly string[], level: number): string[] {
  return ids.filter((id) => uniqueDef(id).minLevel <= level);
}

/**
 * Qual Abrasado sai: primeiro a faixa (pesos `bandWeights`, só entre as faixas presentes), depois o item, com o que
 * ainda não está no Registro pesando `newBias`. Como no PoE 2.
 */
export function pickUnique(rng: Rng, ids: readonly string[], log: GameStateData['uniqueLog']): string {
  const U = DATA.uniques;
  const bands = [...new Set(ids.map((id) => uniqueDef(id).band))].toSorted((a, b) => a - b);
  const band = rng.weighted(bands, (b) => U.bandWeights[b - 1] ?? 1);
  const inBand = ids.filter((id) => uniqueDef(id).band === band);
  return rng.weighted(inBand, (id) => (log[id] ? 1 : U.newBias));
}

/** O 1º Abrasado garantido: primeira vitória no Círculo de `firstCircle`, com o Registro vazio, pelo preset. */
export function firstUnique(s: GameStateData, content: Pick<ContentInfo, 'circle' | 'lair'>, preset: string): string | null {
  if (Object.keys(s.uniqueLog).length > 0 || content.lair || content.circle !== DATA.uniques.firstCircle) return null;
  return DATA.uniques.first[preset] ?? DATA.uniques.first['*'] ?? null;
}

export interface UniqueDrop { id: string; first: boolean }

/**
 * Vitória sobre um chefe: o 1º garantido, ou a tabela do chefe com a proteção contra azar (sobe a cada vitória que podia
 * dar Abrasado e não deu, zera quando sai; o contador pode ser dividido entre chefes, `pityKey`). Muta `s.pity`. O sorteio usa um fluxo próprio, então sem Abrasado o loot
 * do mapa sai igual ao de antes.
 */
export function rollBossUnique(s: GameStateData, content: Pick<ContentInfo, 'circle' | 'lair' | 'level'>, boss: string, preset: string, rng: Rng): UniqueDrop | null {
  // O 1º garantido ignora a tabela do chefe (vale para o chefe da zona que for escolhida no Círculo I).
  const first = firstUnique(s, content, preset);
  if (first) return { id: first, first: true };
  const src = sourceFor(content, boss);
  if (!src) return null;
  const ids = candidatesAt(src.uniques, content.level);
  if (ids.length === 0) return null;
  const { chance } = bossUniqueChance(s.pity, src);
  const hit = chance >= 1 || rng.next() < chance;
  const key = bossPityKey(src);
  if (!hit) {
    s.pity[key] = (s.pity[key] ?? 0) + 1;
    return null;
  }
  s.pity[key] = 0;
  return { id: pickUnique(rng, ids, s.uniqueLog), first: false };
}

/** Chance de um item que cai virar Abrasado: `globalChance` × o multiplicador de raridade do Primoroso. Só fora da campanha. */
export function globalUniqueChance(content: Pick<ContentInfo, 'circle' | 'lair' | 'rarity'>, itemFind: number, bonus: number): number {
  if (content.circle === 0 && !content.lair) return 0;
  return DATA.uniques.globalChance * (1 + itemFind / 100 + content.rarity) * (1 + bonus * 2);
}

/** Drop de qualquer monstro: todos os Abrasados do nível, pelas faixas. */
export function rollGlobalUnique(rng: Rng, chance: number, level: number, log: GameStateData['uniqueLog']): string | null {
  if (chance <= 0 || !(rng.next() < chance)) return null;
  const ids = candidatesAt(DATA.uniques.uniques.map((u) => u.id), level);
  return ids.length > 0 ? pickUnique(rng, ids, log) : null;
}

/** Guarda o achado no Registro (fora da Era): contagem, 1º achado e o melhor nível de item. */
export function recordUnique(s: GameStateData, item: Item): void {
  if (!item.unique) return;
  const e = s.uniqueLog[item.unique.id];
  if (e) {
    e.found++;
    e.bestLevel = Math.max(e.bestLevel, item.ilvl);
  } else {
    s.uniqueLog[item.unique.id] = { found: 1, firstTick: s.tick, bestLevel: item.ilvl, maxKills: 0 };
  }
}

// ───────────────────────────── aposta do Mercador (3.11) ─────────────────────────────

export const GAMBLE_PITY = 'gamble:unique';

/** Abrasados que a aposta pode dar no espaço e no nível da área (faixa alta só depois de achada). */
export function gambleCandidates(s: GameStateData, slot: SlotId, level: number): string[] {
  const G = DATA.economy.gamble.unique;
  if (G.afterFirst && Object.keys(s.uniqueLog).length === 0) return [];
  return DATA.uniques.uniques
    .filter((u) => u.slot === slot && u.minLevel <= level && (u.band < G.foundOnlyBand || s.uniqueLog[u.id] !== undefined))
    .map((u) => u.id);
}

/** Chance de Abrasado na aposta agora e em quantas apostas, no máximo, sai garantido (0 quando o espaço não dá). */
export function gambleUniqueChance(s: GameStateData, slot: SlotId, level: number): { chance: number; guaranteeIn: number } {
  if (gambleCandidates(s, slot, level).length === 0) return { chance: 0, guaranteeIn: 0 };
  const G = DATA.economy.gamble.unique;
  const n = s.pity[GAMBLE_PITY] ?? 0;
  const guaranteeIn = Math.max(1, G.guaranteeAt - n);
  const chance = guaranteeIn <= 1 ? 1 : Math.min(1, G.chance * Math.min(G.pity.max, 1 + G.pity.perBet * n));
  return { chance, guaranteeIn };
}
