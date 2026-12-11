/**
 * Estoque do Mercador por área (adendo da auditoria de diversão, seção 2): no Pátio, no Salão e em cada Círculo, de 4 a
 * 6 itens Encantados e Primorosos do nível da área. O estoque renova a cada N mapas jogados, nunca pelo relógio (não
 * pune a ausência nem cria pressa, `docs/retencao.md`), e o preço cresce com o nível do item, no mesmo ritmo do ouro dos
 * monstros (o gasto acompanha a renda).
 *
 * O save guarda só a renovação atual e os índices comprados: o estoque é função pura da semente, da renovação e da
 * área, e o item comprado é gerado de novo pela mesma semente (sai idêntico ao que a tela mostrou).
 */
import { DATA } from './data';
import { Rng, hash32 } from './rng';
import { generateItem } from './items';
import { contentFor } from './map';
import type { Character, GameStateData, Item, Rarity } from './state';
import { INSIGNIA_FAMILIES, type SlotId } from '../data/schemas';
import { gambleCandidates, gambleUniqueChance } from './uniques';
import type { Game } from './game';

export interface ShopArea { key: string; level: number }
export interface StockEntry { index: number; item: Item; price: number; bought: boolean }

/** Áreas com estoque: zonas da campanha desta versão já abertas e os Círculos até o atual (quando abertos). */
export function shopAreas(g: Game, c: Character): ShopArea[] {
  const out: ShopArea[] = [];
  for (const z of DATA.zones.acts[0]?.zones ?? []) {
    if (!g.inLimit(z) || !g.zoneUnlocked(c, z)) continue;
    out.push({ key: z, level: DATA.zoneById.get(z)?.level ?? 1 });
  }
  if (c.progress.circles && g.circlesAvailable) {
    const top = Math.max(1, c.mapChoice.circle);
    for (const ci of DATA.zones.circles) if (ci.n <= top) out.push({ key: `c${ci.n}`, level: ci.level });
  }
  return out;
}

/** Área do mapa escolhido agora (o Covil não tem estoque: vale a escolha de mapa). */
export function currentAreaKey(c: Character): string {
  return c.mapChoice.circle > 0 ? `c${c.mapChoice.circle}` : c.mapChoice.zone;
}

/** Preço em ouro: base por raridade × crescimento por nível do item (economy.json → shop). */
export function shopPrice(item: Item): number {
  const S = DATA.economy.shop;
  return Math.round((S.price[item.rarity] ?? 0) * Math.pow(S.priceGrowth, item.ilvl - 1));
}

function keyHash(key: string): number {
  let h = 0x5d0;
  for (let i = 0; i < key.length; i++) h = hash32(h, key.charCodeAt(i));
  return h;
}

/** Estoque de uma área na renovação atual (puro: mesma semente, renovação e área = mesmos itens). */
export function stockOf(s: GameStateData, area: ShopArea, tick = 0): StockEntry[] {
  const S = DATA.economy.shop;
  const rng = new Rng(hash32(s.seed, s.shop.gen, keyHash(area.key), 0x73686f70));
  const n = rng.int(S.size[0], S.size[1]);
  const bought = s.shop.bought[area.key] ?? [];
  const cap = rarityCap(area);
  const out: StockEntry[] = [];
  for (let index = 0; index < n; index++) {
    const rarity = Math.min(rng.chance(S.exquisiteChance) ? 2 : 1, cap) as Rarity;
    const item = generateItem({
      id: `loja:${s.shop.gen}:${area.key}:${index}`, seed: rng.u32(), ilvl: area.level, rarity, src: `shop:${area.key}`, tick, era: s.era.id,
    });
    out.push({ index, item, price: shopPrice(item), bought: bought.includes(index) });
  }
  return out;
}

/** Conta um mapa jogado; na N-ésima conta, o estoque de todas as áreas renova (e o que foi comprado volta). */
export function noteShopMap(s: GameStateData): boolean {
  s.shop.maps++;
  if (s.shop.maps < DATA.economy.shop.refreshMaps) return false;
  s.shop.maps = 0;
  s.shop.gen++;
  s.shop.bought = {};
  s.shop.gambles = {};
  return true;
}

/**
 * As ofertas da prateleira de Insígnias: uma de cada família, funções puras da semente e dos mapas jogados (mudam a cada
 * mapa, e a mesma tela mostra sempre as mesmas até o mapa acabar).
 */
export function shelfOffers(s: GameStateData, c: Character): string[] {
  const rng = new Rng(hash32(s.seed, c.stats.maps, 0x7368656c));
  return INSIGNIA_FAMILIES.map((family) => rng.pick(DATA.insignias.insignias.filter((i) => i.family === family)).id);
}

/** Preço de uma aposta na área: base × o mesmo crescimento por nível do estoque (economy.json → gamble). */
export function gamblePrice(area: ShopArea): number {
  return Math.round(DATA.economy.gamble.price * Math.pow(DATA.economy.shop.priceGrowth, area.level - 1));
}

/**
 * Teto de raridade da área: o mesmo do conteúdo dela (`contentFor`), que é a fonte da regra para o drop, o estoque, a
 * aposta e o Mercador Errante (o Pátio da campanha não dá Primoroso; os Círculos não têm teto).
 */
export function rarityCap(area: ShopArea): number {
  if (area.key.startsWith('c')) {
    const n = Number(area.key.slice(1));
    return contentFor(DATA.zones.circleZones[0] ?? 'z1', n, 0, 0).rarityMax;
  }
  return contentFor(area.key, 0, 0, 0).rarityMax;
}

/**
 * Chance de cada raridade na aposta da área, somando 1: os pesos da tabela (economy.json → gamble.rarities), com 0 para
 * o que passa do teto da área. A tela mostra exatamente isto e o sorteio usa exatamente isto. Na aposta garantida pela
 * proteção contra azar do Primoroso, a tabela é Primoroso com 100%. Com o espaço (`slot`), o Abrasado (especificação 3.11)
 * entra antes desta tabela: sai com p, e as outras linhas multiplicam por (1 − p); sem Abrasado possível no espaço, a
 * linha dele não aparece. A tela mostra a garantia com o mesmo número que o sorteio usa.
 */
export function gambleChances(area: ShopArea, s: GameStateData, slot?: SlotId): { rarity: number; chance: number }[] {
  const p = slot ? gambleUniqueChance(s, slot, area.level).chance : 0;
  const withUnique = (rows: { rarity: number; chance: number }[]) =>
    (p > 0 ? [...rows.map((r) => ({ rarity: r.rarity, chance: r.chance * (1 - p) })), { rarity: 3, chance: p }] : rows);
  if (exquisiteIn(s, area) === 1) return withUnique(DATA.economy.gamble.rarities.map((r) => ({ rarity: r.rarity, chance: r.rarity === EXQUISITE ? 1 : 0 })));
  const cap = rarityCap(area);
  const rows = DATA.economy.gamble.rarities.map((r) => ({ rarity: r.rarity, w: r.rarity <= cap ? r.weight : 0 }));
  const total = rows.reduce((sum, r) => sum + r.w, 0) || 1;
  return withUnique(rows.map((r) => ({ rarity: r.rarity, chance: r.w / total })));
}

/**
 * Sorteio da aposta, pela renovação, área e número da aposta: primeiro "sai Abrasado?" (só quando o espaço pode dar um;
 * sem isso o sorteio é o mesmo de antes), depois a raridade pela tabela visível, e a semente do item.
 */
export function rollGamble(s: GameStateData, area: ShopArea, n: number, slot?: SlotId): { rarity: Rarity; seed: number; unique: string | null } {
  const rng = new Rng(hash32(s.seed, s.shop.gen, keyHash(area.key), n, 0x67616d62));
  const p = slot ? gambleUniqueChance(s, slot, area.level).chance : 0;
  if (slot && p > 0 && (p >= 1 || rng.next() < p)) {
    const ids = gambleCandidates(s, slot, area.level);
    const unique = ids.length === 1 ? ids[0]! : rng.pick(ids);
    return { rarity: 3, seed: rng.u32(), unique };
  }
  const row = rng.weighted(gambleChances(area, s).filter((r) => r.chance > 0), (r) => r.chance);
  return { rarity: row.rarity as Rarity, seed: rng.u32(), unique: null };
}

/** Chave da proteção contra azar do Primoroso na aposta, no `pity` do save (a do Abrasado será `gamble:unique`). */
export const GAMBLE_EXQUISITE = 'gamble:exquisite';
/** Raridade que a proteção garante: Primoroso. */
const EXQUISITE = 2;

/**
 * Apostas até o Primoroso garantido, contando a garantida (1 = esta aposta é garantida), ou null onde o teto de raridade
 * da área não deixa sair Primoroso (o Pátio da campanha): lá a aposta não conta nem garante.
 */
export function exquisiteIn(s: GameStateData, area: ShopArea): number | null {
  if (rarityCap(area) < EXQUISITE) return null;
  return Math.max(1, DATA.economy.gamble.exquisite.guaranteeAt - (s.pity[GAMBLE_EXQUISITE] ?? 0));
}

/**
 * Conta a aposta feita na proteção contra azar: zera quando sai Primoroso (ou melhor) e sobe 1 quando podia sair e não
 * saiu. Um contador só para todas as áreas, que a renovação do estoque não zera (o limite por área não apaga o azar).
 */
export function noteGamble(s: GameStateData, area: ShopArea, rarity: number): void {
  if (rarityCap(area) < EXQUISITE) return;
  s.pity[GAMBLE_EXQUISITE] = rarity >= EXQUISITE ? 0 : (s.pity[GAMBLE_EXQUISITE] ?? 0) + 1;
}
