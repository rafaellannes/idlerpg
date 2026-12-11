import presetsJson from '../data/presets.json';
import { z } from 'zod';
import { DATA } from './data';
import { checkCraft } from './crafting';
import { bestTierForIlvl, equipSlotsFor, slotOf } from './items';
import { checkCrucible, crucibleCosts } from './crucible';
import type { Game } from './game';
import { classOf } from './stats';
import { EQUIP_SLOTS, type AttrKey } from './state';

/**
 * Presets de build + "jogador automático" usado pelo simulador e pelos testes.
 * Tudo passa por `game.apply(comando)`, então o bot respeita as mesmas regras da UI.
 */
const presetSchema = z.object({
  id: z.string(),
  classId: z.string(),
  attrs: z.object({ str: z.number(), dex: z.number(), int: z.number(), vit: z.number() }),
  loadout: z.array(z.string()).length(4),
  priority: z.array(z.string()),
  insignias: z.record(z.string(), z.array(z.string())),
});
export type BuildPreset = z.infer<typeof presetSchema>;
export const PRESETS: BuildPreset[] = z.object({ presets: z.array(presetSchema) }).parse(presetsJson).presets;

export function presetById(id: string): BuildPreset {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`Preset desconhecido: ${id}`);
  return p;
}

/**
 * A ordem em que a sugestão põe os pontos livres: um por vez no atributo mais atrás da proporção do preset. Pura, para
 * a tela de Atributos mostrar a distribuição antes do clique (a mesma que `spendAttrs` aplica).
 */
export function planAttrSequence(attrs: Readonly<Record<AttrKey, number>>, start: Readonly<Record<AttrKey, number>>, points: number, p: BuildPreset): AttrKey[] {
  const keys: AttrKey[] = ['str', 'dex', 'int', 'vit'];
  const cur = { ...attrs };
  const out: AttrKey[] = [];
  for (let left = points; left > 0; left--) {
    // Atributo mais atrás da proporção alvo.
    const spent = keys.map((k) => Math.max(0, cur[k] - start[k]));
    const total = spent.reduce((a, b) => a + b, 0) + 1;
    let best: AttrKey = 'vit';
    let bestGap = -Infinity;
    keys.forEach((k, i) => {
      const gap = p.attrs[k] - (spent[i] ?? 0) / total;
      if (p.attrs[k] > 0 && gap > bestGap) { bestGap = gap; best = k; }
    });
    cur[best] += 1;
    out.push(best);
  }
  return out;
}

/** Distribui pontos de atributo seguindo as proporções do preset. */
export function spendAttrs(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c || c.attrPoints <= 0) return;
  for (const k of planAttrSequence(c.attrs, classOf(c).startAttrs, c.attrPoints, p)) game.apply({ type: 'allocAttr', attr: k, n: 1 });
}

export function spendSkills(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c) return;
  let guard = 0;
  while (c.skillPoints > 0 && guard++ < 200) {
    const id = p.priority.find((n) => game.nodeAvailability(c, n).ok);
    if (!id) break;
    game.apply({ type: 'allocNode', nodeId: id });
  }
  // Só preenche vaga vazia (ou com skill sem rank): a troca que o jogador fez para experimentar não é desfeita a cada
  // mapa. A barra inteira do preset entra quando ele é escolhido (comando setPreset).
  const kinds = classOf(c).slotKinds;
  p.loadout.forEach((sid, slot) => {
    const cur = c.loadout[slot];
    const empty = !cur || (c.tree[cur] ?? 0) <= 0;
    if (empty && (c.tree[sid] ?? 0) > 0 && kinds[slot]) game.apply({ type: 'setLoadout', slot, skillId: sid });
  });
}

export function socketInsignias(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c) return;
  for (const [sid, wanted] of Object.entries(p.insignias)) {
    if (!c.loadout.includes(sid)) continue;
    const cur = c.insignias[sid] ?? [null, null];
    wanted.slice(0, 2).forEach((insId, idx) => {
      if (cur[idx] === insId) return;
      if (game.eco.balance(`ins:${insId}`) > 0) game.apply({ type: 'setInsignia', skillId: sid, index: idx, insigniaId: insId });
    });
  }
}

/** Crafting simples: Têmpera e Ascensão nos itens equipados. */
export function craftEquipped(game: Game): void {
  const c = game.char;
  if (!c) return;
  for (const slot of EQUIP_SLOTS) {
    const it = c.equipment[slot];
    if (!it) continue;
    if (it.rarity < 2 && checkCraft('ascension', it, game.eco).ok) game.apply({ type: 'craft', recipe: 'ascension', itemId: it.id });
  }
  for (const slot of ['weapon', 'chest', 'shield', 'helm'] as const) {
    const it = c.equipment[slot];
    if (it && checkCraft('temper', it, game.eco).ok) game.apply({ type: 'craft', recipe: 'temper', itemId: it.id });
  }
  // Avivar o Calor, pela mesma regra das ordens de forja do jogo (guardando a mesma parte do ouro).
  const cold = game.kindleTarget(c, game.eco.balance('gold') * (1 - DATA.config.autoForge.keepGold));
  if (cold) game.apply({ type: 'craft', recipe: 'kindle', itemId: cold.id });
  // Afinar: o afixo de pior tier de cada equipado, uma vez por passo, enquanto houver Calor e dinheiro.
  for (const slot of EQUIP_SLOTS) {
    const it = c.equipment[slot];
    if (!it) continue;
    const worst = it.affixes.filter((a) => checkCraft('refine', it, game.eco, a.id).ok).toSorted((a, b) => b.tier - a.tier)[0];
    if (worst) game.apply({ type: 'craft', recipe: 'refine', itemId: it.id, affixId: worst.id });
  }
}

/** Gasta ouro sobrando no vendedor (Pedras de Ascensão) — é o que um jogador faria, e mede o dreno de ouro. */
export function useVendor(game: Game): void {
  const price = DATA.economy.vendor.find((v) => v.id === 'ascension')?.price ?? Infinity;
  const c = game.char;
  if (!c) return;
  const wants = EQUIP_SLOTS.some((s) => {
    const it = c.equipment[s];
    return it !== undefined && (it.rarity < 2 || it.affixes.length < 5);
  });
  if (wants && game.eco.balance('gold') >= price * 2 && game.eco.balance('ascension') === 0) game.apply({ type: 'buy', id: 'ascension' });
  // Ouro sobrando: Martelo na arma Primorosa enquanto ela tiver afixos fracos (T4/T5).
  const w = c.equipment.weapon;
  const hammer = DATA.economy.vendor.find((v) => v.id === 'reforge')?.price ?? Infinity;
  if (w && w.rarity === 2 && bestTierForIlvl(w.ilvl) <= 3 && w.affixes.some((a) => a.tier >= 4)) {
    let guard = 0;
    while (guard++ < 5 && game.eco.balance('gold') >= hammer * 3) {
      if (game.eco.balance('reforge') === 0) game.apply({ type: 'buy', id: 'reforge' });
      if (!game.apply({ type: 'craft', recipe: 'reforge', itemId: w.id, confirm: true }).ok) break;
      if (!w.affixes.some((a) => a.tier >= 4)) break;
    }
  }
}

/**
 * Abrasados (especificação 2.3, "Bot do simulador"): a automação do jogo nunca troca um Abrasado sozinha, então o bot
 * equipa à mão o que serve ao preset (`uniques.json → builds`), para medir cada Abrasado na build dele.
 */
export function equipUniques(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c) return;
  // `equip` troca o array da bolsa (filter): iterar o array de antes é seguro.
  for (const it of c.inventory) {
    const def = it.unique ? DATA.uniqueById.get(it.unique.id) : undefined;
    if (!def || !def.builds.includes(p.id)) continue;
    const slots = equipSlotsFor(def.slot);
    const same = slots.find((s) => c.equipment[s]?.unique?.id === def.id);
    if (same) {
      // A versão nova começa sem despertar: o bot só troca por um salto de base (10 níveis de item).
      if ((c.equipment[same]?.ilvl ?? 0) + 10 <= it.ilvl) game.apply({ type: 'equip', itemId: it.id, slot: same });
      continue;
    }
    const free = slots.find((s) => c.equipment[s]?.rarity !== 3);
    if (free) game.apply({ type: 'equip', itemId: it.id, slot: free });
  }
}

/** Opções do jogador automático (só simulador e sondas): o Crisol fica desligado até a medida dele virar regra do bot. */
export const botOptions = { crucible: false };
/** Medida do Crisol no simulador: fusões, doadoras gastas e Cinza paga. */
export const botCrucibleStats = { fusions: 0, donors: 0, ash: 0 };

/**
 * Crisol como um jogador faria (simulador): nunca mexe no equipado. Para cada espaço, junta as 2 peças da bolsa daquele
 * tipo com os afixos que mais valem para a build (cada afixo medido numa peça só com ele, pelo critério do "Equipar
 * melhorias"), marca os 2 melhores e funde; o "Equipar melhorias" do mapa seguinte veste o resultado se ele for melhor.
 * Uma fusão por mapa, só com Cinza de sobra (o dobro do custo) e só se a melhor marca vale mais que o pior afixo do equipado.
 */
export function useCrucible(game: Game): void {
  const c = game.char;
  if (!c) return;
  for (const slot of EQUIP_SLOTS) {
    const worn = c.equipment[slot];
    if (!worn || worn.rarity === 3) continue;
    const bag = c.inventory.filter((i) => i.rarity > 0 && i.rarity < 3 && !i.locked && slotOf(i) === slotOf(worn));
    if (bag.length < 2) continue;
    const value = (it: typeof worn, affixId: string): number => {
      const a = it.affixes.find((x) => x.id === affixId)!;
      return game.compare({ ...it, id: '__crisol', affixes: [a] }).gain;
    };
    const scored = bag.map((it) => ({ it, vals: it.affixes.map((a) => ({ itemId: it.id, affixId: a.id, v: value(it, a.id) })).toSorted((a, b) => b.v - a.v) }));
    scored.sort((a, b) => (b.vals[0]?.v ?? 0) - (a.vals[0]?.v ?? 0) || b.it.rarity - a.it.rarity);
    const [first, second] = scored;
    if (!first || !second) continue;
    const wornFloor = worn.affixes.length ? Math.min(...worn.affixes.map((a) => value(worn, a.id))) : 0;
    if ((first.vals[0]?.v ?? 0) <= wornFloor) continue;
    // A base é a de raridade mais alta (mais afixos e o teto de marcados); a outra entra como doadora.
    const [base, donor] = first.it.rarity >= second.it.rarity ? [first.it, second.it] : [second.it, first.it];
    const ranked = [...first.vals, ...second.vals].toSorted((a, b) => b.v - a.v);
    const keep: { itemId: string; affixId: string }[] = [];
    for (const k of ranked) {
      if (keep.length >= 2 || k.v <= 0) break;
      const sel = { baseId: base.id, donorIds: [donor.id], keep: [...keep, { itemId: k.itemId, affixId: k.affixId }] };
      if (checkCrucible(sel, game.cruciblePieces(c)).ok) keep.push({ itemId: k.itemId, affixId: k.affixId });
    }
    const cost = crucibleCosts([base, donor]).find((x) => x.kind === 'ash')?.amount ?? 0;
    if (game.eco.balance('ash') < cost * 2) return;
    const r = game.apply({ type: 'recombine', baseId: base.id, donorIds: [donor.id], keep, confirm: true });
    if (r.ok) {
      botCrucibleStats.fusions++;
      botCrucibleStats.donors++;
      botCrucibleStats.ash += cost;
    }
    return;
  }
}

/** Rotina do jogador automático entre mapas. */
export function botStep(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c) return;
  spendAttrs(game, p);
  spendSkills(game, p);
  socketInsignias(game, p);
  game.equipUpgrades();
  equipUniques(game, p);
  useVendor(game);
  craftEquipped(game);
  if (botOptions.crucible) { useCrucible(game); game.equipUpgrades(); }
  // O bot não guarda coleção: desmancha tudo que não melhora o equipamento atual.
  const junk = c.inventory.filter((it) => !it.locked && !game.isBetter(it)).map((it) => it.id);
  for (const itemId of junk) game.apply({ type: 'disenchant', itemId, confirm: true });
  // Conteúdo, Coração e Covil: o próprio jogo decide (avanço automático, forja do Coração e Covil automático).
}
