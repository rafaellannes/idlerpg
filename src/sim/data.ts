import configJson from '../data/config.json';
import flagsJson from '../data/flags.json';
import progressionJson from '../data/progression.json';
import affixesJson from '../data/affixes.json';
import itemsJson from '../data/items.json';
import classesJson from '../data/classes.json';
import insigniasJson from '../data/insignias.json';
import monstersJson from '../data/monsters.json';
import zonesJson from '../data/zones.json';
import roomsJson from '../data/rooms.json';
import economyJson from '../data/economy.json';
import filtersJson from '../data/filters.json';
import eventsJson from '../data/events.json';
import onboardingJson from '../data/onboarding.json';
import potionsJson from '../data/potions.json';
import triggersJson from '../data/triggers.json';
import uniquesJson from '../data/uniques.json';
import presetsJson from '../data/presets.json';
import circleRulesJson from '../data/circleRules.json';
import {
  affixesSchema, circleRulesSchema, classesSchema, configSchema, economySchema, eventsSchema, filtersSchema, flagsSchema,
  insigniasSchema, itemsSchema, monstersSchema, onboardingSchema, potionsSchema, triggersDataSchema, progressionSchema, roomsSchema, uniquesSchema, zonesSchema,
  SLOT_IDS, type AffixDef, type BaseDef, type SlotId, type StatKey, type TriggerDef, type ClassDef, type InsigniaDef, type MonsterKindDef, type SkillDef, type UniqueDef, type ZoneDef,
} from '../data/schemas';
import { raritySchema } from './state';
import { checkAwaken } from './awaken';

export interface TriggerSource { where: string; list: readonly TriggerDef[] }

/**
 * Gatilhos de todas as fontes (docs/especificacao-unicos-gatilhos.md, 1.1): o id é único no jogo inteiro (a recarga e
 * o "uma vez por cadeia" usam o id), a invocação existe em `triggers.json` e a skill de `when` existe. Lança erro legível.
 */
export function indexTriggers(sources: readonly TriggerSource[], summonIds: ReadonlySet<string>, skillIds: ReadonlySet<string>): Map<string, TriggerDef> {
  const out = new Map<string, TriggerDef>();
  for (const { where, list } of sources) for (const t of list) {
    if (out.has(t.id)) throw new Error(`Gatilho repetido: ${t.id} (${where})`);
    out.set(t.id, t);
    if (t.effect === 'summon' && !summonIds.has(t.summon)) throw new Error(`Gatilho ${t.id}: invocação desconhecida ${t.summon}`);
    for (const sid of [t.when?.skill, t.when?.heroBuff]) if (sid && !skillIds.has(sid)) throw new Error(`Gatilho ${t.id}: skill desconhecida ${sid}`);
  }
  return out;
}

/** O implícito de cada base precisa estar na lista da peça (a arma nunca tem resistência); bases especiais ficam de fora. */
export function checkBaseImplicits(bases: readonly BaseDef[], slotStats: ReadonlyMap<SlotId, ReadonlySet<StatKey>>): void {
  for (const b of bases) {
    if (b.special) continue;
    for (const fx of b.fixedImplicits) if (!slotStats.get(b.slot)?.has(fx.stat)) throw new Error(`Base ${b.id}: implícito ${fx.stat} fora da lista da peça ${b.slot}`);
  }
}

/** Ids dos presets de build (`presets.json`), só para conferir as referências dos Abrasados. */
const PRESET_IDS: ReadonlySet<string> = new Set(
  (Array.isArray((presetsJson as { presets?: unknown }).presets) ? (presetsJson as { presets: { id: string }[] }).presets : []).map((p) => p.id),
);

/**
 * Referências dos Abrasados (especificação 2.5): base existe e é do espaço; chefe existe; todo id das fontes e do 1º
 * garantido existe; cada Abrasado cai de alguma fonte; o despertar aponta para campos que existem; `builds` são
 * presets ou skills. Lança erro legível.
 */
export function checkUniques(
  list: readonly UniqueDef[], data: { sources: readonly { boss: string; uniques: readonly string[] }[]; first: Readonly<Record<string, string>> },
  baseById: ReadonlyMap<string, BaseDef>, monsterById: ReadonlyMap<string, MonsterKindDef>, skillById: ReadonlyMap<string, SkillDef>,
): Map<string, UniqueDef> {
  const out = new Map<string, UniqueDef>();
  for (const u of list) {
    if (out.has(u.id)) throw new Error(`Abrasado repetido: ${u.id}`);
    out.set(u.id, u);
    for (const b of u.bases) {
      const base = baseById.get(b);
      if (!base) throw new Error(`Abrasado ${u.id}: base desconhecida ${b}`);
      if (base.slot !== u.slot) throw new Error(`Abrasado ${u.id}: base ${b} não é do espaço ${u.slot}`);
    }
    for (const b of u.builds) if (!PRESET_IDS.has(b) && !skillById.has(b)) throw new Error(`Abrasado ${u.id}: build desconhecida ${b}`);
    const err = checkAwaken(u.id, u.mechanic, u.awaken);
    if (err) throw new Error(err);
  }
  const dropped = new Set<string>();
  for (const s of data.sources) {
    if (!monsterById.has(s.boss)) throw new Error(`Abrasados: chefe desconhecido ${s.boss}`);
    for (const id of s.uniques) {
      if (!out.has(id)) throw new Error(`Abrasados: ${s.boss} solta ${id}, que não existe`);
      dropped.add(id);
    }
  }
  for (const [preset, id] of Object.entries(data.first)) {
    if (!out.has(id)) throw new Error(`Abrasados: o 1º de ${preset} é ${id}, que não existe`);
    if (preset !== '*' && !PRESET_IDS.has(preset)) throw new Error(`Abrasados: preset desconhecido ${preset}`);
  }
  for (const id of out.keys()) if (!dropped.has(id)) throw new Error(`Abrasado ${id} não cai de nenhuma fonte`);
  return out;
}

/** Carrega e valida todos os JSON de balanceamento. Lança erro legível se algum dado estiver inválido. */
function loadData() {
  const parse = <T>(name: string, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: unknown } }, v: unknown): T => {
    const r = schema.safeParse(v);
    if (!r.success) throw new Error(`Dados inválidos em ${name}.json: ${String(r.error)}`);
    return r.data;
  };
  const config = parse('config', configSchema, configJson);
  const flags = parse('flags', flagsSchema, flagsJson);
  const progression = parse('progression', progressionSchema, progressionJson);
  const affixes = parse('affixes', affixesSchema, affixesJson);
  const items = parse('items', itemsSchema, itemsJson);
  const classes = parse('classes', classesSchema, classesJson);
  const insignias = parse('insignias', insigniasSchema, insigniasJson);
  const monsters = parse('monsters', monstersSchema, monstersJson);
  const zones = parse('zones', zonesSchema, zonesJson);
  const rooms = parse('rooms', roomsSchema, roomsJson);
  const economy = parse('economy', economySchema, economyJson);
  const filters = parse('filters', filtersSchema, filtersJson);
  const events = parse('events', eventsSchema, eventsJson);
  const circleRules = parse('circleRules', circleRulesSchema, circleRulesJson);
  const onboarding = parse('onboarding', onboardingSchema, onboardingJson);
  const potions = parse('potions', potionsSchema, potionsJson);
  const triggers = parse('triggers', triggersDataSchema, triggersJson);
  const uniques = parse('uniques', uniquesSchema, uniquesJson);

  const affixById = new Map<string, AffixDef>();
  for (const a of affixes.affixes) affixById.set(a.id, a);
  const familyStats = new Set(Object.values(affixes.families).flat());
  for (const a of affixes.affixes) if (!familyStats.has(a.stat)) throw new Error(`Afixo ${a.id}: stat ${a.stat} sem família (affixes.json → families)`);
  // Lista da peça: os stats que os afixos de cada espaço podem dar. O implícito da base precisa estar nela (a arma nunca
  // tem resistência); as bases especiais (o anel da Ruptura) e os Abrasados têm identidade própria e ficam de fora.
  const slotStats = new Map<SlotId, ReadonlySet<StatKey>>(SLOT_IDS.map((sl) => [sl, new Set(affixes.affixes.filter((a) => a.slots.includes(sl)).map((a) => a.stat))]));
  const baseById = new Map<string, BaseDef>(items.bases.map((b) => [b.id, b]));
  checkBaseImplicits(items.bases, slotStats);
  const classById = new Map<string, ClassDef>(classes.classes.map((c) => [c.id, c]));
  const skillById = new Map<string, SkillDef>();
  for (const c of classes.classes) for (const s of c.skills) skillById.set(s.id, s);
  const insigniaById = new Map<string, InsigniaDef>(insignias.insignias.map((i) => [i.id, i]));
  const monsterById = new Map<string, MonsterKindDef>();
  for (const m of [...monsters.kinds, ...monsters.bosses]) monsterById.set(m.id, m);
  const zoneById = new Map<string, ZoneDef>(zones.zones.map((z) => [z.id, z]));
  zoneById.set(zones.ruptureBoss.id, zones.ruptureBoss);

  // Integridade referencial (o que o zod não vê).
  for (const z of zoneById.values()) {
    for (const f of z.families) if (!monsterById.has(f)) throw new Error(`Zona ${z.id}: família desconhecida ${f}`);
    if (!monsterById.has(z.boss)) throw new Error(`Zona ${z.id}: boss desconhecido ${z.boss}`);
    if (!rooms.biomes[z.biome]) throw new Error(`Zona ${z.id}: bioma desconhecido ${z.biome}`);
  }
  for (const [id, b] of Object.entries(rooms.biomes)) {
    const lm = b.landmark;
    if (!lm) continue;
    if (lm.some((row) => row.length !== lm[0]!.length)) throw new Error(`Bioma ${id}: carimbo com linhas de tamanhos diferentes`);
    for (const ch of lm.join('')) if (!rooms.legend[ch]) throw new Error(`Bioma ${id}: carimbo com ${ch} fora da legenda`);
    if (lm.join('').includes('o') && !b.landmarkBlock) throw new Error(`Bioma ${id}: carimbo com a peça o sem landmarkBlock`);
  }
  if (rooms.circleAtmosphere.length < zones.circles.length) throw new Error('rooms.circleAtmosphere: falta o tom de algum Círculo');
  const SP = events.special;
  for (const name of [SP.vaultPrefab, SP.nichePrefab, SP.ambush.prefab]) {
    const p = rooms.specialPrefabs[name];
    if (!p) throw new Error(`Sala especial desconhecida: ${name}`);
    if (p.length !== config.room.h || p.some((row) => row.length !== config.room.w)) throw new Error(`Sala especial ${name}: tamanho errado`);
    if (p.join('').split('v').length !== 2) throw new Error(`Sala especial ${name}: precisa de exatamente um ponto v`);
    for (const ch of p.join('')) if (!rooms.legend[ch] && !rooms.variants[ch]) throw new Error(`Sala especial ${name}: ${ch} fora da legenda`);
  }
  for (const id of [SP.swarm.leader, SP.swarm.brood]) {
    if (!monsters.kinds.some((k) => k.id === id)) throw new Error(`Sala de enxame: monstro desconhecido ${id}`);
  }
  for (const [ch, v] of Object.entries(rooms.variants)) {
    if (rooms.legend[ch]) throw new Error(`Peça variável ${ch}: já é um caractere da legenda`);
    for (const [to] of v.pick) if (!rooms.legend[to]) throw new Error(`Peça variável ${ch}: ${to} não está na legenda`);
  }
  for (const [id, b] of Object.entries(rooms.biomes)) {
    for (const r of [...b.rooms, b.boss]) {
      const p = rooms.prefabs[r];
      if (!p) throw new Error(`Bioma ${id}: sala desconhecida ${r}`);
      if (p.length !== config.room.h || p.some((row) => row.length !== config.room.w)) {
        throw new Error(`Sala ${r}: tamanho diferente de ${config.room.w}x${config.room.h}`);
      }
    }
  }
  // A tabela da aposta só pode ter raridades que o item aceita (o Abrasado entra quando o save souber dele).
  for (const r of economy.gamble.rarities) {
    if (!raritySchema.safeParse(r.rarity).success) throw new Error(`Aposta: raridade desconhecida ${r.rarity}`);
  }
  for (const m of monsters.bosses) for (const a of m.abilities ?? []) {
    if (a.type === 'summon' && (!a.kind || !monsterById.has(a.kind))) throw new Error(`Boss ${m.id}: invocação inválida`);
  }
  for (const cls of classes.classes) {
    for (const [kind, rule] of Object.entries(cls.slotUnlock)) {
      for (const z of [rule?.cleared, rule?.reached, rule?.zoneMaps?.zone]) if (z && !zoneById.has(z)) throw new Error(`Classe ${cls.id}: vaga ${kind} abre por zona desconhecida ${z}`);
    }
    for (const kind of cls.slotKinds) if (!cls.skills.some((s) => s.kind === kind)) throw new Error(`Classe ${cls.id}: vaga ${kind} sem skill`);
    for (const sid of cls.startLoadout) if (sid && !cls.skills.some((s) => s.id === sid)) throw new Error(`Classe ${cls.id}: skill inicial desconhecida ${sid}`);
  }
  for (const baseId of Object.keys(potions.beltSlots)) {
    if (baseById.get(baseId)?.slot !== 'belt') throw new Error(`Poções: ${baseId} não é um cinto`);
  }
  const potionTypeById = new Map(potions.types.map((p) => [p.id, p]));
  const potionTriggerById = new Map(potions.triggers.map((p) => [p.id, p]));
  if (potionTypeById.size !== potions.types.length) throw new Error('Poções: tipo repetido');
  if (potionTriggerById.size !== potions.triggers.length) throw new Error('Poções: gatilho repetido');
  if (!potionTriggerById.has(potions.slotDefault.trigger)) throw new Error(`Poções: gatilho padrão desconhecido ${potions.slotDefault.trigger}`);
  const sources: TriggerSource[] = insignias.insignias.map((ins) => ({ where: `Insígnia ${ins.id}`, list: ins.triggers ?? [] }));
  for (const cls of classes.classes) {
    for (const n of cls.nodes) sources.push({ where: `talento ${n.id}`, list: n.triggers ?? [] });
    for (const sk of cls.skills) for (const r of sk.ranks) {
      sources.push({ where: `${sk.id} rank ${r.at}`, list: r.triggers ?? [] });
      for (const o of r.options ?? []) sources.push({ where: `${sk.id} rank ${r.at} ${o.id}`, list: o.triggers ?? [] });
    }
  }
  if (onboarding.insigniaGift && !insigniaById.has(onboarding.insigniaGift.insignia)) throw new Error(`Presente: Insígnia desconhecida ${onboarding.insigniaGift.insignia}`);
  for (const u of uniques.uniques) {
    sources.push({ where: `Abrasado ${u.id}`, list: u.mechanic });
    for (const st of u.awaken) sources.push({ where: `Abrasado ${u.id} despertar ${st.at}`, list: st.triggers ?? [] });
  }
  const triggerById = indexTriggers(sources, new Set(triggers.summons.map((x) => x.id)), new Set(skillById.keys()));
  const uniqueById = checkUniques(uniques.uniques, uniques, baseById, monsterById, skillById);
  const circleRuleById = new Map(circleRules.rules.map((r) => [r.id, r]));
  if (circleRuleById.size !== circleRules.rules.length) throw new Error('Regras dos Círculos: id repetido');
  if (circleRules.byCircle.length !== zones.circles.length) throw new Error(`Regras dos Círculos: ${circleRules.byCircle.length} regras para ${zones.circles.length} Círculos`);
  if (new Set(circleRules.byCircle).size !== circleRules.byCircle.length) throw new Error('Regras dos Círculos: dois Círculos com a mesma regra');
  for (const id of circleRules.byCircle) if (!circleRuleById.has(id)) throw new Error(`Regras dos Círculos: regra desconhecida ${id}`);
  const late = circleRules.late.byCircle;
  if (late.length !== zones.circles.length) throw new Error(`Segunda regra: ${late.length} entradas para ${zones.circles.length} Círculos`);
  const lateIds = late.filter((id) => id !== null);
  if (new Set(lateIds).size !== lateIds.length) throw new Error('Segunda regra: dois Círculos com a mesma');
  late.forEach((id, i) => {
    if (id === null) return;
    const add = circleRuleById.get(id);
    const base = circleRuleById.get(circleRules.byCircle[i]!);
    if (!add || !base) throw new Error(`Segunda regra: regra desconhecida ${id}`);
    if (circleRules.byCircle.includes(id)) throw new Error(`Segunda regra: ${id} já é a regra de um Círculo`);
    for (const k of Object.keys(add) as (keyof typeof add)[]) {
      if (k !== 'id' && base[k] !== undefined) throw new Error(`Segunda regra ${id}: repete o efeito ${k} da regra do Círculo ${i + 1}`);
    }
  });
  for (const r of circleRules.rules) {
    const k = r.bossAbility?.kind;
    if (k && !monsterById.has(k)) throw new Error(`Regra ${r.id}: monstro desconhecido ${k}`);
  }

  return {
    config, flags, progression, affixes, items, classes, insignias, monsters, zones, rooms, economy, filters, events, onboarding, potions,
    affixById, baseById, classById, skillById, insigniaById, monsterById, zoneById, potionTypeById, potionTriggerById,
    triggers, triggerById, uniques, uniqueById, circleRules, circleRuleById, slotStats,
  };
}

export type GameData = ReturnType<typeof loadData>;
export const DATA: GameData = loadData();
