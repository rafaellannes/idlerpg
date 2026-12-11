import presetsJson from '../data/presets.json';
import { z } from 'zod';
import { statKey, type StatKey } from '../data/schemas';
import { DATA } from './data';
import { checkCraft, craftCosts } from './crafting';
import { bestTierForIlvl, equipSlotsFor, resolveAffix, slotOf } from './items';
import { checkCrucible, crucibleCosts } from './crucible';
import type { Game } from './game';
import { classOf } from './stats';
import { EQUIP_SLOTS, type AttrKey, type Item } from './state';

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
  /** Stats que a build procura nos afixos (o Crisol do jogador marca só estes; medido em docs/analise-afixos-por-peca.md). */
  wants: z.array(statKey).default([]),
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

/**
 * Item da prioridade do preset: `"id"` compra até o máximo; `"id:n"` só até o rank n (o preset passa adiante e volta
 * depois, como um jogador que põe 2 pontos na raiz e segue o caminho até o notável).
 */
export function priorityEntry(e: string): { id: string; upTo: number } {
  const [id, n] = e.split(':');
  return { id: id ?? e, upTo: n === undefined ? Number.POSITIVE_INFINITY : Number(n) };
}

/** Gasta os pontos de skill e de Talento pela prioridade do preset (cada item usa o tipo de ponto dele). */
export function spendSkills(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c) return;
  let guard = 0;
  while ((c.skillPoints > 0 || c.talentPoints > 0) && guard++ < 400) {
    const entry = p.priority.find((e) => {
      const { id, upTo } = priorityEntry(e);
      return (c.tree[id] ?? 0) < upTo && game.pointsFor(c, id) > 0 && game.nodeAvailability(c, id).ok;
    });
    if (!entry) break;
    game.apply({ type: 'allocNode', nodeId: priorityEntry(entry).id });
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

/** Opções do jogador automático (só simulador e sondas): o Crisol é o sorvedouro de Cinza de quem joga, então vem ligado. */
export const botOptions = { crucible: true };
/** Medida do Crisol no simulador: fusões, doadoras gastas e Cinza paga. */
export const botCrucibleStats = { fusions: 0, donors: 0, ash: 0 };

/**
 * Cinza que o Crisol do jogador guarda para a Têmpera: `all` = a próxima Têmpera de cada equipado; `cheapest` = só a
 * mais barata delas (a Têmpera nunca fica sem o próximo passo); `none` = nada.
 */
export type TemperReserve = 'all' | 'cheapest' | 'none';
export function temperReserve(game: Game, mode: TemperReserve = 'all'): number {
  const c = game.char;
  if (!c || mode === 'none') return 0;
  const costs: number[] = [];
  for (const slot of EQUIP_SLOTS) {
    const it = c.equipment[slot];
    if (it && it.temper < DATA.items.temper.max) costs.push(craftCosts('temper', it).find((x) => x.kind === 'ash')?.amount ?? 0);
  }
  if (costs.length === 0) return 0;
  return mode === 'cheapest' ? Math.min(...costs) : costs.reduce((a, b) => a + b, 0);
}

/**
 * Crisol como um jogador faria: nunca mexe no equipado. Para cada espaço, procura o par de peças da bolsa daquele tipo
 * com mais stats que a build quer (`wants` do preset; sem lista, os afixos que mais valem pelo critério do "Equipar
 * melhorias"), marca os 2 melhores (stats diferentes) e funde; depois o "Equipar melhorias" veste o resultado se ele for
 * melhor. Com `wants`, só funde se o par traz 2 stats queridos diferentes e mais do que o equipado já tem, e guarda a
 * Cinza da próxima Têmpera dos equipados; sem `wants`, guarda o dobro do custo. Uma fusão por chamada. Devolve se fundiu.
 */
export function useCrucible(game: Game, wants: readonly StatKey[] | null = null, reserveMode: TemperReserve = 'all'): boolean {
  const c = game.char;
  if (!c) return false;
  const want = wants ? new Set(wants) : null;
  for (const slot of EQUIP_SLOTS) {
    const worn = c.equipment[slot];
    if (!worn || worn.rarity === 3) continue;
    const bag = c.inventory.filter((i) => i.rarity > 0 && i.rarity < 3 && !i.locked && slotOf(i) === slotOf(worn));
    if (bag.length < 2) continue;
    const statOf = (it: Item, affixId: string): StatKey => resolveAffix(it.affixes.find((x) => x.id === affixId)!, it).stat;
    const value = (it: Item, affixId: string): number => {
      const stat = statOf(it, affixId);
      if (want && !want.has(stat)) return 0;
      const a = it.affixes.find((x) => x.id === affixId)!;
      const g = game.compare({ ...it, id: '__crisol', affixes: [a] }).gain;
      return want ? Math.max(g, 1e-6) : g;
    };
    const vals = new Map(bag.map((it) => [it.id, it.affixes.map((a) => ({ itemId: it.id, affixId: a.id, stat: statOf(it, a.id), v: value(it, a.id) }))]));
    const wornWanted = want ? new Set(worn.affixes.map((a) => statOf(worn, a.id)).filter((st) => want.has(st))).size : 0;
    const wornFloor = worn.affixes.length ? Math.min(...worn.affixes.map((a) => value(worn, a.id))) : 0;
    let best: { base: Item; donor: Item; keep: { itemId: string; affixId: string }[]; score: number } | null = null;
    for (let x = 0; x < bag.length; x++) for (let y = x + 1; y < bag.length; y++) {
      const [base, donor] = bag[x]!.rarity >= bag[y]!.rarity ? [bag[x]!, bag[y]!] : [bag[y]!, bag[x]!];
      const ranked = [...vals.get(base.id)!, ...vals.get(donor.id)!].filter((k) => k.v > 0).toSorted((a, b) => b.v - a.v);
      const keep: { itemId: string; affixId: string }[] = [];
      const stats = new Set<StatKey>();
      let score = 0;
      for (const k of ranked) {
        if (keep.length >= 2) break;
        if (stats.has(k.stat)) continue;
        if (!checkCrucible({ baseId: base.id, donorIds: [donor.id], keep: [...keep, { itemId: k.itemId, affixId: k.affixId }] }, game.cruciblePieces(c)).ok) continue;
        keep.push({ itemId: k.itemId, affixId: k.affixId });
        stats.add(k.stat);
        score += k.v;
      }
      if (want ? stats.size < 2 || stats.size <= wornWanted : (ranked[0]?.v ?? 0) <= wornFloor) continue;
      if (!best || score > best.score) best = { base, donor, keep, score };
    }
    if (!best) continue;
    const cost = crucibleCosts([best.base, best.donor]).find((x) => x.kind === 'ash')?.amount ?? 0;
    const reserve = want ? temperReserve(game, reserveMode) : cost;
    if (game.eco.balance('ash') < cost + reserve) return false;
    const r = game.apply({ type: 'recombine', baseId: best.base.id, donorIds: [best.donor.id], keep: best.keep, confirm: true });
    if (r.ok) {
      botCrucibleStats.fusions++;
      botCrucibleStats.donors++;
      botCrucibleStats.ash += cost;
    }
    return r.ok;
  }
  return false;
}

/** Onde o Crisol entra na ordem da forja do jogador. */
export type CrucibleOrder = 'off' | 'first' | 'afterTemper';

/**
 * Forja à mão de quem joga (personas ativas): a Têmpera de cada equipado (o próximo nível mais barato antes), o Crisol e
 * o Afinar no pior afixo de cada equipado. `order`: `first` põe o Crisol antes (guardando só a Cinza da Têmpera mais
 * barata, então a Têmpera nunca fica sem o próximo passo); `afterTemper` só usa o que a Têmpera deixou; `off` sem Crisol.
 */
export function playerForge(game: Game, wants: readonly StatKey[], order: CrucibleOrder): void {
  const c = game.char;
  if (!c || !game.unlockedTabs(c).has('bench')) return;
  const items = (): Item[] => EQUIP_SLOTS.map((s) => c.equipment[s]).filter((x): x is Item => x !== undefined);
  const crucible = (mode: TemperReserve): void => {
    if (useCrucible(game, wants, mode)) game.apply({ type: 'equipUpgrades' });
  };
  if (order === 'first') crucible('cheapest');
  const cheapest = items().filter((it) => checkCraft('temper', it, game.eco).ok)
    .toSorted((a, b) => (craftCosts('temper', a)[0]?.amount ?? 0) - (craftCosts('temper', b)[0]?.amount ?? 0));
  for (const it of cheapest) if (checkCraft('temper', it, game.eco).ok) game.apply({ type: 'craft', recipe: 'temper', itemId: it.id });
  if (order === 'afterTemper') crucible('none');
  for (const it of items()) {
    const worst = it.affixes.filter((a) => checkCraft('refine', it, game.eco, a.id).ok).toSorted((a, b) => b.tier - a.tier)[0];
    if (worst) game.apply({ type: 'craft', recipe: 'refine', itemId: it.id, affixId: worst.id });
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
  // O veterano tem a forja automática: o ouro que sobra acima da reserva vira Reforja rumo aos `wants`.
  game.surplusReforge(c);
  if (botOptions.crucible) { useCrucible(game); game.equipUpgrades(); }
  // Desmancha o que não é melhoria só enquanto falta Cinza (o mesmo `ashWant` do Mercador automático); o resto fica para
  // o filtro e a mochila cheia vender. Desmanchando tudo, o bot terminava 10 h com 24 a 46 mil de Cinza (F1, parte 14).
  const junk = c.inventory.filter((it) => !it.locked && !game.isBetter(it)).map((it) => it.id);
  for (const itemId of junk) {
    if (game.eco.balance('ash') >= DATA.economy.shopList.ashWant) break;
    game.apply({ type: 'disenchant', itemId, confirm: true });
  }
  // Conteúdo, Coração e Covil: o próprio jogo decide (avanço automático, forja do Coração e Covil automático).
}
