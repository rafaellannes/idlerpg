import { DATA } from './data';
import type { DmgType, InsigniaDef, SkillDef } from '../data/schemas';
import { classOf, rankSets, skillDef, type HeroStats } from './stats';
import type { Character } from './state';

export type DmgPacket = Record<DmgType, number>;

/** Skill com rank e Insígnias aplicados: tudo que o combate precisa, sem consultar dados de novo. */
export interface ResolvedSkill {
  def: SkillDef;
  rank: number;
  eff: number;
  cooldown: number;
  mana: number;
  attackTimeMult: number;
  range: number;
  targets: number;
  radius: number;
  pulses: number;
  pulseInterval: number;
  length: number;
  width: number;
  waves: number;
  projectiles: number;
  spread: number;
  speed: number;
  pierce: number;
  returning: boolean;
  furyGain: number;
  furyCost: number;
  furyMin: number;
  furyMorePer: number;
  stunChance: number;
  stunDuration: number;
  stunAll: number;
  splash: number;
  pull: boolean;
  fissure: number;
  aftershocks: number;
  projectileEvery: number;
  executeBelow: number;
  furyGrant: number;
  duration: number;
  minEnemies: number;
  more: DmgPacket;
  areaMore: number;
  bleed: number;
  convert: { to: DmgType; pct: number } | null;
  chill: number;
  speedMore: number;
  executeMore: number;
  executeMoreBelow: number;
  leech: number;
  insignias: string[];
}

export function insigniaFits(ins: InsigniaDef, def: SkillDef): boolean {
  if (def.shape === 'aura') return false;
  if (ins.cooldownOnly) return def.cooldown > 0;
  if (ins.allTags && !ins.allTags.every((t) => def.tags.includes(t))) return false;
  if (ins.anyTags && !ins.anyTags.some((t) => def.tags.includes(t))) return false;
  return true;
}

const num = (v: number | boolean | undefined, d: number): number => (typeof v === 'number' ? v : d);

export function resolveSkill(def: SkillDef, rank: number, insigniaIds: readonly (string | null)[]): ResolvedSkill {
  const sets = rankSets(def, rank);
  const r: ResolvedSkill = {
    def,
    rank,
    eff: (def.eff ?? 1) + (def.effPerRank ?? 0) * (rank - 1),
    cooldown: def.cooldown,
    mana: def.mana,
    attackTimeMult: def.attackTimeMult ?? 1,
    range: num(sets.range, def.range ?? 1.4),
    targets: num(sets.targets, def.targets ?? 1),
    radius: num(sets.radius, def.radius ?? 0),
    pulses: num(sets.pulses, def.pulses ?? 1),
    pulseInterval: def.pulseInterval ?? 0.3,
    length: def.length ?? 0,
    width: def.width ?? 0,
    waves: num(sets.waves, 1),
    projectiles: num(sets.projectiles, def.projectiles ?? 0),
    spread: def.spread ?? 0,
    speed: def.speed ?? 10,
    pierce: def.pierce ?? 0,
    returning: sets.returning === true,
    furyGain: def.furyGain ?? 0,
    furyCost: def.furyCost ?? 0,
    furyMin: def.furyMin ?? 0,
    furyMorePer: def.furyMorePer ?? 0,
    stunChance: def.stunChance ?? 0,
    stunDuration: def.stunDuration ?? 1,
    stunAll: num(sets.stunAll, 0),
    splash: num(sets.splash, 0),
    pull: sets.pull === true,
    fissure: num(sets.fissure, 0),
    aftershocks: num(sets.aftershocks, 0),
    projectileEvery: num(sets.projectileEvery, 0),
    executeBelow: num(sets.executeBelow, 0),
    furyGrant: num(sets.furyGrant, 0),
    duration: (def.duration ?? 0) * num(sets.durationMult, 1),
    minEnemies: def.minEnemies ?? 1,
    more: { phys: 0, fire: 0, cold: 0, light: 0 },
    areaMore: 0,
    bleed: 0,
    convert: null,
    chill: 0,
    speedMore: 0,
    executeMore: 0,
    executeMoreBelow: 0,
    leech: 0,
    insignias: [],
  };
  let cdMore = 0;
  let durMore = 0;
  for (const id of insigniaIds) {
    if (!id) continue;
    const ins = DATA.insigniaById.get(id);
    if (!ins || !insigniaFits(ins, def)) continue;
    r.insignias.push(id);
    for (const [t, v] of Object.entries(ins.more ?? {})) r.more[t as DmgType] += v ?? 0;
    r.areaMore += ins.areaMore ?? 0;
    r.bleed += ins.bleed ?? 0;
    if (ins.convert) r.convert = r.convert ? { to: r.convert.to, pct: Math.min(1, r.convert.pct + ins.convert.pct) } : { ...ins.convert };
    r.chill += ins.chill ?? 0;
    r.targets += ins.addTargets ?? 0;
    r.pierce += ins.addTargets ?? 0;
    r.speedMore += ins.speedMore ?? 0;
    cdMore += ins.cdMore ?? 0;
    if (ins.executeMore) { r.executeMore += ins.executeMore; r.executeMoreBelow = Math.max(r.executeMoreBelow, ins.executeBelow ?? 0.35); }
    r.stunChance += ins.stunChance ?? 0;
    r.leech += ins.leech ?? 0;
    durMore += ins.durationMore ?? 0;
  }
  r.cooldown = r.cooldown * Math.max(0.2, 1 + cdMore);
  r.duration = r.duration * (1 + durMore);
  if (r.areaMore) {
    r.radius *= 1 + r.areaMore;
    r.length *= 1 + r.areaMore * 0.5;
    r.width *= 1 + r.areaMore;
    r.splash *= 1 + r.areaMore;
  }
  return r;
}

export function skillRankCap(c: Character): number {
  const cap = classOf(c).skillRankCap;
  return Math.min(cap.max, cap.base + Math.floor(c.level / cap.perLevels));
}

/** Skills equipadas e resolvidas (null quando o slot está vazio ou a skill não tem rank). */
export function loadoutSkills(c: Character): (ResolvedSkill | null)[] {
  return c.loadout.map((sid) => {
    if (!sid) return null;
    const rank = c.tree[sid] ?? 0;
    if (rank <= 0) return null;
    return resolveSkill(skillDef(sid), rank, c.insignias[sid] ?? [null, null]);
  });
}

export interface HitContext {
  furyConsumed?: number;
  furyHigh?: boolean;
  targetLowLife?: boolean;
}

/** Dano médio por acerto (antes do crítico), por tipo. Fórmula: Base × (1+Σaumentado) × Π(1+mais). */
export function hitDamage(stats: HeroStats, s: ResolvedSkill, ctx: HitContext = {}): DmgPacket {
  const m = stats.mods;
  const w = stats.weapon;
  const pk: DmgPacket = {
    phys: ((w.min + w.max) / 2 + m.physAdd) * s.eff,
    fire: m.fireAdd * s.eff,
    cold: m.coldAdd * s.eff,
    light: m.lightAdd * s.eff,
  };
  if (s.convert) {
    const moved = pk.phys * s.convert.pct;
    pk.phys -= moved;
    pk[s.convert.to] += moved;
  }
  const furyInc = ctx.furyHigh ? m.furyDamageInc : 0;
  const physMult = 1 + (m.physInc + m.damageInc + furyInc) / 100;
  const eleMult = 1 + (m.eleInc + m.damageInc + furyInc) / 100;
  let more = 1 + (s.furyMorePer * (ctx.furyConsumed ?? 0)) / 100;
  if (ctx.targetLowLife && s.executeMore) more *= 1 + s.executeMore;
  pk.phys *= physMult * (1 + s.more.phys) * more;
  pk.fire *= eleMult * (1 + s.more.fire) * more;
  pk.cold *= eleMult * (1 + s.more.cold) * more;
  pk.light *= eleMult * (1 + s.more.light) * more;
  return pk;
}

export function packetTotal(p: DmgPacket): number {
  return p.phys + p.fire + p.cold + p.light;
}

export function critFactor(stats: HeroStats): number {
  const c = stats.critChance / 100;
  return 1 + c * (stats.critMulti / 100 - 1);
}

/** Tempo de um uso da skill em segundos. */
export function attackTime(stats: HeroStats, s: ResolvedSkill): number {
  if (!s.def.tags.includes('attack')) return 0.5;
  return (s.attackTimeMult / (stats.weapon.aps * stats.attackSpeedMult * (1 + s.speedMore)));
}

/** DPS contra alvo único da skill principal (o número que a UI mostra). */
export function mainDps(stats: HeroStats, s: ResolvedSkill | null): number {
  if (!s) return 0;
  const hit = packetTotal(hitDamage(stats, s, { furyHigh: true })) * critFactor(stats);
  const bleed = s.bleed * hit;
  return (hit + bleed) / attackTime(stats, s);
}

/**
 * Insígnia de presente para a skill principal: sorteada por `roll` (0–1) entre as que cabem nela e aumentam o DPS dela
 * em pelo menos 5% agora (a primeira Insígnia tem de mostrar efeito; as de conversão reduziam o dano físico do
 * começo). Sem nenhuma assim, a de maior ganho.
 */
export function giftInsignia(c: Character, stats: HeroStats, roll: number): string {
  const all = DATA.insignias.insignias;
  const sid = c.loadout[0];
  if (!sid) return all[Math.min(all.length - 1, Math.floor(roll * all.length))]!.id;
  const def = skillDef(sid);
  const rank = Math.max(1, c.tree[sid] ?? 1);
  const base = mainDps(stats, resolveSkill(def, rank, [null, null]));
  const scored = all.filter((i) => insigniaFits(i, def))
    .map((i) => ({ id: i.id, gain: base > 0 ? mainDps(stats, resolveSkill(def, rank, [i.id, null])) / base - 1 : 0 }));
  const good = scored.filter((s) => s.gain >= 0.05);
  if (good.length) return good[Math.min(good.length - 1, Math.floor(roll * good.length))]!.id;
  return scored.toSorted((a, b) => b.gain - a.gain)[0]?.id ?? all[0]!.id;
}
