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
import {
  affixesSchema, classesSchema, configSchema, economySchema, eventsSchema, filtersSchema, flagsSchema,
  insigniasSchema, itemsSchema, monstersSchema, onboardingSchema, potionsSchema, triggersDataSchema, progressionSchema, roomsSchema, zonesSchema,
  type AffixDef, type BaseDef, type TriggerDef, type ClassDef, type InsigniaDef, type MonsterKindDef, type SkillDef, type ZoneDef,
} from '../data/schemas';
import { raritySchema } from './state';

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
  const onboarding = parse('onboarding', onboardingSchema, onboardingJson);
  const potions = parse('potions', potionsSchema, potionsJson);
  const triggers = parse('triggers', triggersDataSchema, triggersJson);

  const affixById = new Map<string, AffixDef>();
  for (const a of [...affixes.affixes, ...affixes.implicits]) affixById.set(a.id, a);
  const baseById = new Map<string, BaseDef>(items.bases.map((b) => [b.id, b]));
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
  const triggerById = indexTriggers(sources, new Set(triggers.summons.map((x) => x.id)), new Set(skillById.keys()));

  return {
    config, flags, progression, affixes, items, classes, insignias, monsters, zones, rooms, economy, filters, events, onboarding, potions,
    affixById, baseById, classById, skillById, insigniaById, monsterById, zoneById, potionTypeById, potionTriggerById,
    triggers, triggerById,
  };
}

export type GameData = ReturnType<typeof loadData>;
export const DATA: GameData = loadData();
