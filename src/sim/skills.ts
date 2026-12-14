import { DATA } from './data';
import { STAT_KEYS, type DmgType, type InsigniaDef, type SkillDef, type StatKey } from '../data/schemas';
import { classOf, rankAdds, rankSets, skillDef, type BranchChoices, type HeroStats } from './stats';
import type { Character } from './state';
import { mitigate, type AilmentChances, type EleRes } from './ailments';
import { affixValue, resolveAffix } from './items';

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
  /** Chance somada de sangrar (fração). */
  bleed: number;
  convert: { to: DmgType; pct: number } | null;
  /** Chance somada de congelar com o frio no máximo (fração). */
  chill: number;
  /** Chance somada de queimar e de chocar (fração). */
  ignite: number;
  shock: number;
  // ── marcos das skills (docs/analise-sistemas.md, 3.1) ──
  /** Aumento da chance de crítico só nesta skill (fração). */
  critMore: number;
  /** A cada N golpes, o golpe dá `comboMore` a mais (Ritmo). */
  comboEvery: number;
  comboMore: number;
  /** "Mais" contra chefes nesta skill. */
  bossMore: number;
  /** O alvo atingido toma `vuln` a mais por `vulnDur` s (Quebra-Armadura). */
  vuln: number;
  vulnDur: number;
  /** Segundos extras da fenda no chão. */
  fissureDur: number;
  /** Grito: os monstros em volta sangram, ficam chocados ou causam menos dano (fração). */
  cryBleed: boolean;
  cryShock: boolean;
  cryWeak: number;
  /** Grito de Batalha: os próximos N golpes dão `empowerMore` a mais. */
  empowerHits: number;
  empowerMore: number;
  /** Depois da suprema: s de +`frenzyAs`% de velocidade de ataque; s sem cair abaixo de 1 de vida. */
  frenzy: number;
  frenzyAs: number;
  undying: number;
  /** Redemoinhos que saem andando ao girar (Tornado). */
  tornado: number;
  /** Aura: onda em volta a cada N s com `pulseEff` do golpe principal; quem bate fica lento. */
  pulseEvery: number;
  pulseEff: number;
  chillAttackers: boolean;
  speedMore: number;
  executeMore: number;
  executeMoreBelow: number;
  leech: number;
  // ── Revide ──
  /** s depois de acertar em que o próximo golpe recebido é revidado; quanto esse golpe sai mais fraco (fração). */
  riposteWindow: number;
  riposteCd: number;
  riposteGuard: number;
  /** Força do revide (fração do golpe); atordoa por `ripStun` s; acerta todos a até `ripAoe` casas; bloqueio revida. */
  riposteEff: number;
  ripStun: number;
  ripAoe: number;
  blockRiposte: boolean;
  /** % aumentado de dano por 1% de chance de bloqueio. */
  blockDmgPer: number;
  // ── Salto ──
  leapMin: number;
  leapTime: number;
  leapChain: number;
  furyPerHit: number;
  // ── Febre ──
  lifeCost: number;
  minLifeFrac: number;
  killExtend: number;
  extendCap: number;
  /** Acúmulos por abate: até `stackMax`, cada um soma `stackMods` ao buff; ao acabar, cura `healPerStack` por acúmulo. */
  stackMax: number;
  stackMods: Partial<Record<StatKey, number>>;
  healPerStack: number;
  furyOnKill: number;
  /** Somas dos marcos nos números do buff (chaves "mod_<stat>"). */
  modAdds: Partial<Record<StatKey, number>>;
  // ── Marca ──
  modeConvert: { to: DmgType; pct: number } | null;
  modeIgnite: number;
  modeShock: number;
  endEff: number;
  endRadius: number;
  furyFull: boolean;
  awakenStun: number;
  insignias: string[];
  /** Alvos que só a Insígnia da Corrente somou (a arena desenha a ligação até eles). */
  addedTargets: number;
}

/**
 * Por que a Insígnia não cabe na skill, como chave de texto (`ins.no.*`: "só skills de área", "só com recarga"…), ou
 * null se cabe. É a única regra de encaixe: o comando recusa com a mesma chave que a tela mostra.
 */
export function insigniaRefusal(ins: InsigniaDef, def: SkillDef): string | null {
  if (def.shape === 'aura') return 'ins.no.aura';
  if (ins.cooldownOnly) return def.cooldown > 0 ? null : 'ins.no.cooldown';
  if (ins.allTags && !ins.allTags.every((t) => def.tags.includes(t))) return `ins.no.${ins.allTags.join('_')}`;
  if (ins.anyTags && !ins.anyTags.some((t) => def.tags.includes(t))) return `ins.no.${ins.anyTags.join('_')}`;
  const x = ins.exclude;
  if (x && (x.tags?.some((t) => def.tags.includes(t)) || x.shapes?.includes(def.shape))) return `ins.no.${x.reason}`;
  return null;
}

export function insigniaFits(ins: InsigniaDef, def: SkillDef): boolean {
  return insigniaRefusal(ins, def) === null;
}

export type InsigniaPair = [string | null, string | null];

/**
 * Onde a Insígnia vai parar. Só um elemento por skill: pedir um segundo no outro encaixe troca o elemento que já está
 * lá (`swaps` = quem sai), e o encaixe pedido fica como estava. `swaps` null: entra no encaixe `index`.
 */
export function socketPlan(pair: Readonly<InsigniaPair>, index: number, insId: string): { index: number; swaps: string | null } {
  const other = pair[1 - index];
  const element = (id: string | null | undefined) => !!id && DATA.insigniaById.get(id)?.family === 'element';
  return element(insId) && element(other) ? { index: 1 - index, swaps: other! } : { index, swaps: null };
}

const num = (v: number | boolean | undefined, d: number): number => (typeof v === 'number' ? v : d);

export function resolveSkill(def: SkillDef, rank: number, insigniaIds: readonly (string | null)[], choices: BranchChoices = {}): ResolvedSkill {
  const sets = rankSets(def, rank, choices);
  const adds = rankAdds(def, rank, choices);
  const add = (k: string) => adds[k] ?? 0;
  const r: ResolvedSkill = {
    def,
    rank,
    eff: ((def.eff ?? 1) + (def.effPerRank ?? 0) * (rank - 1)) * (1 + add('effMore')),
    cooldown: def.cooldown,
    mana: def.mana,
    attackTimeMult: def.attackTimeMult ?? 1,
    range: num(sets.range, def.range ?? 1.4),
    targets: num(sets.targets, def.targets ?? 1) + add('targets'),
    radius: num(sets.radius, def.radius ?? 0) + add('radius'),
    pulses: num(sets.pulses, def.pulses ?? 1) + add('pulses'),
    pulseInterval: def.pulseInterval ?? 0.3,
    length: (def.length ?? 0) + add('length'),
    width: (def.width ?? 0) + add('width'),
    waves: num(sets.waves, 1),
    projectiles: num(sets.projectiles, def.projectiles ?? 0) + add('projectiles'),
    spread: def.spread ?? 0,
    speed: (def.speed ?? 10) * (1 + add('projSpeedMore')),
    pierce: def.pierce ?? 0,
    returning: sets.returning === true,
    furyGain: def.furyGain ?? 0,
    furyCost: def.furyCost ?? 0,
    furyMin: def.furyMin ?? 0,
    furyMorePer: def.furyMorePer ?? 0,
    stunChance: (def.stunChance ?? 0) + add('stunChance'),
    stunDuration: num(sets.stunDuration, def.stunDuration ?? 1),
    stunAll: num(sets.stunAll, 0),
    splash: num(sets.splash, 0) + add('splash'),
    pull: sets.pull === true,
    fissure: num(sets.fissure, 0) + add('fissure'),
    aftershocks: num(sets.aftershocks, 0),
    projectileEvery: num(sets.projectileEvery, 0),
    executeBelow: num(sets.executeBelow, 0),
    furyGrant: num(sets.furyGrant, 0) + add('furyGrant'),
    duration: (def.duration ?? 0) * num(sets.durationMult, 1) * (1 + add('durationMore')),
    minEnemies: def.minEnemies ?? 1,
    more: { phys: 0, fire: 0, cold: 0, light: 0 },
    areaMore: 0,
    bleed: add('bleed'),
    convert: branchConvert(sets),
    chill: add('chill'),
    ignite: add('ignite'),
    shock: add('shock'),
    speedMore: add('speedMore'),
    executeMore: 0,
    executeMoreBelow: 0,
    leech: add('leech'),
    insignias: [],
    addedTargets: 0,
    critMore: add('critMore'),
    comboEvery: num(sets.comboEvery, 0),
    comboMore: num(sets.comboMore, 0),
    bossMore: add('bossMore'),
    vuln: add('vuln'),
    vulnDur: num(sets.vulnDur, 4),
    fissureDur: add('fissureDur'),
    cryBleed: sets.cryBleed === true,
    cryShock: sets.cryShock === true,
    cryWeak: num(sets.cryWeak, 0),
    empowerHits: num(sets.empowerHits, 0),
    empowerMore: num(sets.empowerMore, 0),
    frenzy: num(sets.frenzy, 0),
    frenzyAs: num(sets.frenzyAs, 0),
    undying: num(sets.undying, 0),
    tornado: num(sets.tornado, 0),
    pulseEvery: num(sets.pulseEvery, 0),
    pulseEff: num(sets.pulseEff, 0),
    chillAttackers: sets.chillAttackers === true,
    riposteWindow: def.riposteWindow ?? 0,
    riposteCd: def.riposteCd ?? 0,
    riposteGuard: Math.min(0.9, ((def.riposteGuardPct ?? 0) + add('riposteGuardPct')) / 100),
    riposteEff: (def.riposteEff ?? 0) * (1 + add('riposteMorePct') / 100),
    ripStun: num(sets.ripStun, 0),
    ripAoe: num(sets.ripAoe, 0),
    blockRiposte: sets.blockRiposte === true,
    blockDmgPer: def.blockDmgPer ?? 0,
    leapMin: def.leapMin ?? 0,
    leapTime: def.leapTime ?? 0.4,
    leapChain: num(sets.leapChain, 0),
    furyPerHit: num(sets.furyPerHit, 0),
    lifeCost: num(sets.lifeCost, def.lifeCost ?? 0),
    minLifeFrac: num(sets.minLifeFrac, def.minLifeFrac ?? 0),
    killExtend: (def.killExtend ?? 0) + add('killExtend'),
    extendCap: def.extendCap ?? 1,
    stackMax: (def.stackMax ?? 0) + add('stackMax'),
    stackMods: { ...def.stackMods },
    healPerStack: num(sets.healPerStack, 0),
    furyOnKill: num(sets.furyOnKill, 0),
    modAdds: modAddsOf(adds),
    modeConvert: def.modeConvert ? { ...def.modeConvert } : null,
    modeIgnite: def.modeIgnite ?? 0,
    modeShock: 0,
    endEff: (def.endEff ?? 0) * (1 + add('endMorePct') / 100),
    endRadius: def.endRadius ?? 0,
    furyFull: sets.furyFull === true,
    awakenStun: num(sets.awakenStun, 0),
  };
  // Marca: a conversão escolhida no marco (raio) troca a do modo (fogo); a chance de queimar do marco soma.
  if (r.modeConvert && r.convert) { r.modeConvert = { ...r.convert }; r.convert = null; }
  if (r.modeConvert) { r.modeIgnite += r.ignite; r.modeShock += r.shock; }
  let cdMore = 0;
  let durMore = 0;
  for (const id of insigniaIds) {
    if (!id) continue;
    const ins = DATA.insigniaById.get(id);
    if (!ins || !insigniaFits(ins, def)) continue;
    // Um elemento por skill (o comando já garante; aqui vale para um save antigo com dois).
    if (ins.family === 'element' && r.insignias.some((x) => DATA.insigniaById.get(x)?.family === 'element')) continue;
    r.insignias.push(id);
    for (const [t, v] of Object.entries(ins.more ?? {})) r.more[t as DmgType] += v ?? 0;
    r.areaMore += ins.areaMore ?? 0;
    r.bleed += ins.bleed ?? 0;
    // Conversão do marco e da Insígnia: para o mesmo elemento somam; para elementos diferentes, vale a maior.
    if (ins.convert) r.convert = mergeConvert(r.convert, ins.convert);
    r.chill += ins.chill ?? 0;
    r.ignite += ins.ignite ?? 0;
    r.shock += ins.shock ?? 0;
    r.targets += ins.addTargets ?? 0;
    r.addedTargets += ins.addTargets ?? 0;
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

/** Somas dos marcos nos números de um buff: "mod_attackSpeedInc": 10 → attackSpeedInc + 10. */
function modAddsOf(adds: Record<string, number>): Partial<Record<StatKey, number>> {
  const out: Partial<Record<StatKey, number>> = {};
  for (const [k, v] of Object.entries(adds)) {
    if (!k.startsWith('mod_')) continue;
    const stat = k.slice(4);
    if ((STAT_KEYS as readonly string[]).includes(stat)) out[stat as StatKey] = v;
  }
  return out;
}

/** Duas conversões: para o mesmo elemento somam (até 100%); para elementos diferentes, vale a maior. */
export function mergeConvert(a: { to: DmgType; pct: number } | null, b: { to: DmgType; pct: number } | null): { to: DmgType; pct: number } | null {
  if (!a) return b ? { ...b } : null;
  if (!b) return { ...a };
  if (a.to === b.to) return { to: a.to, pct: Math.min(1, a.pct + b.pct) };
  return b.pct > a.pct ? { ...b } : { ...a };
}

/** Conversão escolhida num marco (convertFire / convertCold / convertLight). */
function branchConvert(sets: Record<string, number | boolean>): { to: DmgType; pct: number } | null {
  for (const to of ['fire', 'cold', 'light'] as const) {
    const v = sets[`convert${to[0]!.toUpperCase()}${to.slice(1)}`];
    if (typeof v === 'number' && v > 0) return { to, pct: v };
  }
  return null;
}

/** Skills equipadas e resolvidas (null quando o slot está vazio ou a skill não tem rank). */
export function loadoutSkills(c: Character): (ResolvedSkill | null)[] {
  const bonus = itemSkillRanks(c);
  const cap = classOf(c).skillRankCap;
  return c.loadout.map((sid, slot) => {
    if (!sid) return null;
    const rank = c.tree[sid] ?? 0;
    if (rank <= 0) return null;
    const def = skillDef(sid);
    // "+rank" de item só vale em skill aprendida e passa do teto do nível, até max + itemBonusMax (como "+skills").
    const extra = bonus.all + (slot === 0 ? bonus.main : 0) + (def.kind === 'area' ? bonus.area : 0);
    return resolveSkill(def, Math.min(cap.max + cap.itemBonusMax, rank + extra), c.insignias[sid] ?? [null, null], c.branches[sid] ?? {});
  });
}

/** Ranks somados pelo equipamento: em todas as skills, na principal e nas de área. */
export function itemSkillRanks(c: Character): { all: number; main: number; area: number } {
  const out = { all: 0, main: 0, area: 0 };
  for (const it of Object.values(c.equipment)) {
    if (!it) continue;
    for (const a of [...it.implicits, ...it.affixes]) {
      const { stat } = resolveAffix(a, it);
      if (stat === 'rankAll') out.all += affixValue(a, it);
      else if (stat === 'rankMain') out.main += affixValue(a, it);
      else if (stat === 'rankArea') out.area += affixValue(a, it);
    }
  }
  return { all: Math.round(out.all), main: Math.round(out.main), area: Math.round(out.area) };
}

export interface HitContext {
  furyConsumed?: number;
  furyHigh?: boolean;
  targetLowLife?: boolean;
  /** "Mais" de momento: golpe fortalecido pelo Grito de Batalha, 3º golpe do Ritmo. */
  extraMore?: number;
  /** Conversão de momento (Marca Desperta ativa): soma com a da skill pela regra de `mergeConvert`. */
  convert?: { to: DmgType; pct: number } | null;
}

/** Dano médio por acerto (antes do crítico), por tipo. Fórmula: Base × (1+Σaumentado) × Π(1+mais). */
/**
 * Dano de um acerto, na ordem fixa (docs/analise-sistemas.md, regra 3): base e somado → conversão → aumentado (soma
 * por grupo) → "mais" (multiplica). O dano convertido usa os aumentos e os "mais" do tipo de origem **e** do de destino
 * (como no PoE): converter abre escala nova sem tirar a antiga.
 */
export function hitDamage(stats: HeroStats, s: ResolvedSkill, ctx: HitContext = {}): DmgPacket {
  const m = stats.mods;
  const w = stats.weapon;
  const furyInc = ctx.furyHigh ? m.furyDamageInc : 0;
  // Revide: o bloqueio vira dano (aumentado, como os outros %).
  const generic = m.damageInc + furyInc + s.blockDmgPer * stats.block;
  const incOf: DmgPacket = {
    phys: m.physInc,
    fire: m.eleInc + m.fireInc,
    cold: m.eleInc + m.coldInc,
    light: m.eleInc + m.lightInc,
  };
  let more = 1 + (s.furyMorePer * (ctx.furyConsumed ?? 0)) / 100;
  if (ctx.targetLowLife && s.executeMore) more *= 1 + s.executeMore;
  more *= 1 + (ctx.extraMore ?? 0);
  // Voto (Pacto de Sangue, Mão Firme): "mais" no dano de acerto, de qualquer tipo.
  more *= 1 + stats.vow.hitMore;
  let phys = ((w.min + w.max) / 2 + m.physAdd) * s.eff;
  const added: DmgPacket = { phys: 0, fire: m.fireAdd * s.eff, cold: m.coldAdd * s.eff, light: m.lightAdd * s.eff };
  const scale = (t: DmgType, v: number) => v * (1 + (incOf[t] + generic) / 100) * (1 + s.more[t]) * more;
  const pk: DmgPacket = { phys: 0, fire: scale('fire', added.fire), cold: scale('cold', added.cold), light: scale('light', added.light) };
  const convert = ctx.convert ? mergeConvert(s.convert, ctx.convert) : s.convert;
  if (convert && convert.to !== 'phys') {
    const moved = phys * convert.pct;
    phys -= moved;
    const to = convert.to;
    pk[to] += moved * (1 + (incOf.phys + incOf[to] + generic) / 100) * (1 + s.more.phys) * (1 + s.more[to]) * more;
  }
  pk.phys = scale('phys', phys);
  return pk;
}

/** Chances de doença de um acerto (fração): base dos dados + afixos (pontos %) + skill e Insígnias. */
export function ailmentChances(stats: HeroStats, s: ResolvedSkill | null): AilmentChances {
  const A = DATA.progression.ailments;
  const m = stats.mods;
  return {
    bleed: A.bleed.baseChance + m.bleedChance / 100 + (s?.bleed ?? 0),
    ignite: A.ignite.baseChance + m.igniteChance / 100 + (s?.ignite ?? 0),
    shock: A.shock.baseChance + m.shockChance / 100 + (s?.shock ?? 0),
    freeze: A.chill.freezeChance + m.freezeChance / 100 + (s?.chill ?? 0),
    bleedStacks: stats.bleedMaxStacks,
  };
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
  if (!s.def.tags.includes('attack')) return 0.5 / stats.castSpeedMult;
  return (s.attackTimeMult / (stats.weapon.aps * stats.attackSpeedMult * (1 + s.speedMore)));
}

/** DPS contra alvo único da skill principal (o número que a UI mostra). */
export function mainDps(stats: HeroStats, s: ResolvedSkill | null): number {
  return s ? skillDps(stats, s, null) : 0;
}

/**
 * Um monstro para a conta de dano de verdade: resistências elementais (fração, antes da penetração da heroína), a
 * armadura (`dr`, só no físico) e se é chefe (o dano contra chefe vale). É a mesma redução do combate (`combat.ts`).
 */
export interface DpsTarget { res: EleRes; dr: number; boss: boolean }

/** DPS da skill contra o monstro `target` (a comparação de peças pela build: docs/propostas/comparar-itens.md). */
export function dpsAgainst(stats: HeroStats, s: ResolvedSkill, target: DpsTarget): number {
  return skillDps(stats, s, target);
}

function skillDps(stats: HeroStats, s: ResolvedSkill, target: DpsTarget | null): number {
  const A = DATA.progression.ailments;
  const raw = hitDamage(stats, s, { furyHigh: true });
  const pk = target
    ? mitigate(raw, target.dr, { fire: target.res.fire - stats.pen.fire, cold: target.res.cold - stats.pen.cold, light: target.res.light - stats.pen.light })
    : raw;
  const cf = critFactor(stats);
  const hit = packetTotal(pk) * cf;
  const time = attackTime(stats, s);
  const ch = ailmentChances(stats, s);
  // Dano ao longo do tempo esperado por acerto: sangramento (acumula) e queimadura (a mais forte vale; aproximada).
  const dots = Math.min(1, ch.bleed) * A.bleed.dotFrac * pk.phys * cf + Math.min(1, ch.ignite) * A.ignite.dotFrac * pk.fire * cf;
  // Choque: acúmulos médios num alvo que apanha sem parar.
  const shockStacks = pk.light > 0 ? Math.min(A.shock.maxStacks, (Math.min(1, ch.shock) * A.shock.duration) / time) : 0;
  const more = target?.boss ? stats.bossDamageMult * (1 + s.bossMore) : 1;
  return (((hit + dots) * (1 + A.shock.takenPerStack * shockStacks)) / time) * more;
}
