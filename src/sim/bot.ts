import presetsJson from '../data/presets.json';
import { z } from 'zod';
import { DATA } from './data';
import { checkCraft } from './crafting';
import { bestTierForIlvl } from './items';
import type { Game } from './game';
import { classOf } from './stats';
import { EQUIP_SLOTS, type AttrKey, type Character } from './state';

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

/** Distribui pontos de atributo seguindo as proporções do preset. */
export function spendAttrs(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c || c.attrPoints <= 0) return;
  const cls = classOf(c);
  const keys: AttrKey[] = ['str', 'dex', 'int', 'vit'];
  while (c.attrPoints > 0) {
    // Atributo mais atrás da proporção alvo.
    const spent = keys.map((k) => Math.max(0, c.attrs[k] - cls.startAttrs[k]));
    const total = spent.reduce((a, b) => a + b, 0) + 1;
    let best: AttrKey = 'vit';
    let bestGap = -Infinity;
    keys.forEach((k, i) => {
      const gap = p.attrs[k] - (spent[i] ?? 0) / total;
      if (p.attrs[k] > 0 && gap > bestGap) { bestGap = gap; best = k; }
    });
    game.apply({ type: 'allocAttr', attr: best, n: 1 });
  }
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
  // Afinar: o afixo de pior tier de cada equipado, uma vez por passo, enquanto houver Calor e dinheiro.
  for (const slot of EQUIP_SLOTS) {
    const it = c.equipment[slot];
    if (!it) continue;
    const worst = it.affixes.filter((a) => checkCraft('refine', it, game.eco, a.id).ok).toSorted((a, b) => b.tier - a.tier)[0];
    if (worst) game.apply({ type: 'craft', recipe: 'refine', itemId: it.id, affixId: worst.id });
  }
}

/**
 * Conteúdo: o avanço/recuo automático do jogo (autoMode "advance") já escolhe zona e Círculo.
 * O bot só forja o Coração da Ruptura e enfrenta o Arauto quando passa nos checks.
 */
const lairState = new WeakMap<Game, { hearts: number; waitUntilLevel: number }>();

export function chooseContent(game: Game, c: Character): void {
  if (game.eco.balance('shard') >= DATA.events.rupture.heartCost) game.apply({ type: 'forgeHeart' });
  const st = lairState.get(game) ?? { hearts: game.eco.balance('heart'), waitUntilLevel: 0 };
  // Coração gasto sem o covil pendente = tentativa falhou (o jogo cancela o covil depois de 2 mortes): espera 3 níveis.
  if (!game.s.pendingLair && game.lastReport?.content !== DATA.zones.ruptureBoss.id && st.hearts > game.eco.balance('heart')) {
    st.waitUntilLevel = c.level + 3;
  }
  if (game.eco.balance('heart') > 0 && !game.s.pendingLair && c.progress.circles && c.level >= st.waitUntilLevel) {
    const lair = DATA.zones.ruptureBoss;
    const content = { ...game.currentContent(), checks: lair.checks, resPenalty: lair.resPenalty ?? 0, level: lair.level };
    if (game.evaluateChecks(content).filter((r) => !r.ok).length === 0) game.apply({ type: 'enterLair' });
  }
  st.hearts = game.eco.balance('heart');
  lairState.set(game, st);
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

/** Rotina do jogador automático entre mapas. */
export function botStep(game: Game, p: BuildPreset): void {
  const c = game.char;
  if (!c) return;
  spendAttrs(game, p);
  spendSkills(game, p);
  socketInsignias(game, p);
  game.equipUpgrades();
  useVendor(game);
  craftEquipped(game);
  // O bot não guarda coleção: desmancha tudo que não melhora o equipamento atual.
  const junk = c.inventory.filter((it) => !it.locked && !game.isBetter(it)).map((it) => it.id);
  for (const itemId of junk) game.apply({ type: 'disenchant', itemId, confirm: true });
  chooseContent(game, c);
}
