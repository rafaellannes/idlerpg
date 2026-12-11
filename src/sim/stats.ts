import { DATA } from './data';
import { STAT_KEYS, type ClassDef, type DmgType, type SkillDef, type StatKey, type TriggerDef, type VowDef } from '../data/schemas';
import { affixValue, baseStats, resolveAffix } from './items';
import { EQUIP_SLOTS, type Attrs, type Character, type EquipSlot, type Item } from './state';
import { uniqueExtraMods, uniqueRules } from './uniques';

export type Mods = Record<StatKey, number>;

export function zeroMods(): Mods {
  const m = {} as Mods;
  for (const k of STAT_KEYS) m[k] = 0;
  return m;
}

export function addMods(target: Mods, src: Partial<Record<StatKey, number>>, mult = 1): void {
  for (const k in src) {
    const key = k as StatKey;
    target[key] += (src[key] ?? 0) * mult;
  }
}

export interface WeaponInfo { min: number; max: number; aps: number; crit: number }

export interface HeroStats {
  level: number;
  attrs: Attrs;
  mods: Mods;
  life: number;
  mana: number;
  lifeRegen: number;
  manaRegen: number;
  leech: number;
  /** Desvantagem do Flegetonte: nenhum acerto rouba vida (nem o da skill ou da Insígnia). */
  noLeech: boolean;
  armor: number;
  evade: number;
  block: number;
  res: Record<Exclude<DmgType, 'phys'>, number>;
  weapon: WeaponInfo;
  critChance: number;
  critMulti: number;
  attackSpeedMult: number;
  moveSpeed: number;
  itemFind: number;
  goldFind: number;
  cdr: number;
  areaMult: number;
  furyOnHit: number;
  furyMax: number;
  furyDecay: number;
  reflect: number;
  /** Uso de skills que não são ataque (gritos, buffs, supremas): multiplica a velocidade. */
  castSpeedMult: number;
  /** Multiplicador de dano contra chefes. */
  bossDamageMult: number;
  /** Fração do dano recebido que some (com teto). */
  damageTakenRed: number;
  lifeOnKill: number;
  /** Dano físico devolvido a quem bate corpo a corpo. */
  thorns: number;
  /** Fração da vida que a poção cura e cargas máximas. */
  potionHeal: number;
  potionCharges: number;
  /** Vagas de poção do cinto equipado (`potions.json → beltSlots`). */
  potionSlots: number;
  /** Resistência ignorada por elemento (fração). */
  pen: { fire: number; cold: number; light: number };
  /** Multiplicador de dano contra monstro com doença (sangrando, queimando, lento, congelado ou chocado). */
  ailingDamageMult: number;
  xpMult: number;
  /** Acúmulos máximos de sangramento num monstro (regra global + `bleedMaxStacks`). */
  bleedMaxStacks: number;
  /** Votos comprados, já somados (docs/proposta-arvore.md, seção 6). */
  vow: VowStats;
}

/** O que os Votos comprados mudam fora da ficha simples: dano, cadeias e a Pira Adormecida. */
export interface VowStats {
  /** Ids dos Votos comprados, na ordem da árvore. */
  ids: string[];
  /** "Mais" no dano de acerto (0,4 = 40% mais). */
  hitMore: number;
  /** Cada elo da cadeia causa esta fração a mais que o anterior. */
  perLinkMore: number;
  maxDepth: number;
  keepRootCoef: boolean;
  noCrit: boolean;
  bank: NonNullable<VowDef['bank']> | null;
}

/** Soma dos Votos comprados. "Mais" e "menos" multiplicam entre si; os tetos ficam no maior. */
export function vowsOf(c: Character): { stats: VowStats; armorMore: number; lifeOnKillMore: number; lifeLess: number; asLess: number; potionLess: number; regenLess: number; blockCap: number } {
  const st: VowStats = { ids: [], hitMore: 0, perLinkMore: 0, maxDepth: DATA.triggers.rules.maxDepth, keepRootCoef: false, noCrit: false, bank: null };
  let hit = 1;
  let armor = 1;
  let lok = 1;
  let life = 1;
  let as = 1;
  let potion = 1;
  let regen = 1;
  let blockCap: number = DATA.progression.caps.block;
  for (const n of classOf(c).nodes) {
    const v = n.vow;
    if (!v || (c.tree[n.id] ?? 0) <= 0) continue;
    st.ids.push(n.id);
    hit *= 1 + (v.more.hit ?? 0);
    armor *= 1 + (v.more.armor ?? 0);
    lok *= 1 + (v.more.lifeOnKill ?? 0);
    st.perLinkMore += v.more.perChainLink ?? 0;
    life *= 1 - (v.less.life ?? 0);
    as *= 1 - (v.less.attackSpeed ?? 0);
    potion *= 1 - (v.less.potionHeal ?? 0);
    regen *= 1 - (v.less.lifeRegen ?? 0);
    if (v.noCrit) st.noCrit = true;
    if (v.blockCap !== undefined) blockCap = Math.max(blockCap, v.blockCap);
    if (v.maxDepth !== undefined) st.maxDepth = Math.max(st.maxDepth, v.maxDepth);
    if (v.keepRootCoef) st.keepRootCoef = true;
    if (v.bank) st.bank = v.bank;
  }
  st.hitMore = hit - 1;
  return { stats: st, armorMore: armor - 1, lifeOnKillMore: lok - 1, lifeLess: 1 - life, asLess: 1 - as, potionLess: 1 - potion, regenLess: 1 - regen, blockCap };
}

export function classOf(c: Character): ClassDef {
  const d = DATA.classById.get(c.classId);
  if (!d) throw new Error(`Classe desconhecida: ${c.classId}`);
  return d;
}

export function skillDef(id: string): SkillDef {
  const s = DATA.skillById.get(id);
  if (!s) throw new Error(`Skill desconhecida: ${id}`);
  return s;
}

/** Aplica os "set" de rank (5 e 10) sobre a definição. */
/** Escolha em cada marco (rank do marco → id da opção). */
export type BranchChoices = Readonly<Record<string, string>>;

/** Marco (ou opção escolhida dele) que vale no rank. */
export interface ActiveStep { set?: Record<string, number | boolean>; add?: Record<string, number>; triggers?: TriggerDef[] }

/** Os marcos que valem no rank, com a opção escolhida (sem escolha, a primeira), na ordem dos ranks. */
export function activeSteps(def: SkillDef, rank: number, choices: BranchChoices): ActiveStep[] {
  const out: ActiveStep[] = [];
  for (const r of def.ranks) {
    if (rank < r.at) continue;
    if (r.options) out.push(r.options.find((o) => o.id === choices[String(r.at)]) ?? r.options[0]!);
    else out.push(r);
  }
  return out;
}

/** Valores que os marcos substituem (`set`), em ordem de rank. */
export function rankSets(def: SkillDef, rank: number, choices: BranchChoices = {}): Record<string, number | boolean> {
  const out: Record<string, number | boolean> = {};
  for (const r of activeSteps(def, rank, choices)) Object.assign(out, r.set ?? {});
  return out;
}

/** Valores que os marcos somam (`add`). */
export function rankAdds(def: SkillDef, rank: number, choices: BranchChoices = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of activeSteps(def, rank, choices)) for (const [k, v] of Object.entries(r.add ?? {})) out[k] = (out[k] ?? 0) + v;
  return out;
}

export function auraMods(def: SkillDef, rank: number, choices: BranchChoices = {}): { mods: Partial<Record<StatKey, number>>; reflect: number } {
  const mods: Partial<Record<StatKey, number>> = {};
  for (const [k, v] of Object.entries(def.mods ?? {})) {
    if (!v) continue;
    mods[k as StatKey] = v[0] + v[1] * (rank - 1);
  }
  const sets = rankSets(def, rank, choices);
  const adds = rankAdds(def, rank, choices);
  const n = (v: number | boolean | undefined) => (typeof v === 'number' ? v : 0);
  const block = n(sets.auraBlock) + (adds.auraBlock ?? 0);
  if (block) mods.block = (mods.block ?? 0) + block;
  if (n(sets.auraThornsPerRank)) mods.thorns = (mods.thorns ?? 0) + n(sets.auraThornsPerRank) * rank;
  if (n(sets.auraDtr)) mods.damageTakenRed = (mods.damageTakenRed ?? 0) + n(sets.auraDtr);
  return { mods, reflect: n(sets.reflect) + (adds.reflect ?? 0) };
}

export type Equipment = Partial<Record<EquipSlot, Item>>;

export interface StatsOpts {
  equipment?: Equipment;
  extraMods?: Partial<Record<StatKey, number>>;
}

/** Stats finais do herói: classe + atributos + itens + árvore + auras (+ mods extras, ex.: buffs). */
export function computeStats(c: Character, opts: StatsOpts = {}): HeroStats {
  const cls = classOf(c);
  const P = DATA.progression;
  const equipment = opts.equipment ?? c.equipment;
  const mods = zeroMods();
  let weapon: WeaponInfo = { min: cls.base.unarmed.dmg[0], max: cls.base.unarmed.dmg[1], aps: cls.base.unarmed.aps, crit: cls.base.unarmed.crit };
  let noLeech = false;

  for (const slot of EQUIP_SLOTS) {
    const it = equipment[slot];
    if (!it) continue;
    const bs = baseStats(it);
    if (bs.dmg && bs.aps !== undefined) weapon = { min: bs.dmg[0], max: bs.dmg[1], aps: bs.aps, crit: bs.crit ?? 5 };
    if (bs.armor) mods.armor += bs.armor;
    if (bs.block) mods.block += bs.block;
    if (bs.life) mods.life += bs.life;
    for (const a of [...it.implicits, ...it.affixes]) {
      const { stat } = resolveAffix(a, it);
      mods[stat] += affixValue(a, it);
    }
    // Abrasado: desvantagem (encolhe com o despertar) e mods do despertar.
    if (it.unique) {
      addMods(mods, uniqueExtraMods(it));
      if (uniqueRules(it).includes('noLeech')) noLeech = true;
    }
  }

  for (const node of cls.nodes) {
    const rank = c.tree[node.id] ?? 0;
    if (rank > 0) addMods(mods, node.mods, rank);
  }

  let reflect = 0;
  for (const sid of c.loadout) {
    if (!sid) continue;
    const def = skillDef(sid);
    if (def.shape !== 'aura') continue;
    const rank = c.tree[sid] ?? 0;
    if (rank <= 0) continue;
    const a = auraMods(def, rank, c.branches[sid] ?? {});
    addMods(mods, a.mods);
    reflect += a.reflect;
  }

  if (opts.extraMods) addMods(mods, opts.extraMods);

  const attrs: Attrs = {
    str: c.attrs.str + mods.str,
    dex: c.attrs.dex + mods.dex,
    int: c.attrs.int + mods.int,
    vit: c.attrs.vit + mods.vit,
  };
  addMods(mods, P.attrEffects.str, attrs.str);
  addMods(mods, P.attrEffects.dex, attrs.dex);
  addMods(mods, P.attrEffects.int, attrs.int);
  addMods(mods, P.attrEffects.vit, attrs.vit);

  const lvl = c.level;
  const V = vowsOf(c);
  const life = (cls.base.life + cls.base.lifePerLevel * (lvl - 1) + mods.life) * (1 + mods.lifeInc / 100) * (1 - V.lifeLess);
  const armor = Math.round(mods.armor * (1 + mods.armorInc / 100) * (1 + V.armorMore));
  const mana = cls.base.mana + cls.base.manaPerLevel * (lvl - 1) + mods.mana;
  const mf = mods.itemFind;
  const mfEff = Math.min(P.itemFind.max, mf <= P.itemFind.softCap ? mf : P.itemFind.softCap + (mf - P.itemFind.softCap) * 0.5);

  return {
    level: lvl,
    attrs,
    mods,
    life: Math.round(life),
    mana: Math.round(mana),
    lifeRegen: (cls.base.lifeRegen + mods.lifeRegen + (life * mods.lifeRegenPct) / 100) * (1 - V.regenLess),
    manaRegen: cls.base.manaRegen + mods.manaRegen,
    leech: noLeech ? 0 : mods.lifeLeech,
    noLeech,
    armor,
    evade: Math.min(P.caps.evade, mods.evade),
    block: Math.min(V.blockCap, mods.block),
    res: {
      fire: mods.resFire + mods.resAll,
      cold: mods.resCold + mods.resAll,
      light: mods.resLight + mods.resAll,
    },
    weapon,
    critChance: V.stats.noCrit ? 0 : Math.min(P.caps.crit, weapon.crit * (1 + mods.critChanceInc / 100)),
    critMulti: P.baseCritMulti + mods.critMulti,
    attackSpeedMult: (1 + mods.attackSpeedInc / 100) * (1 - V.asLess),
    moveSpeed: cls.base.moveSpeed * (1 + mods.moveSpeedInc / 100),
    itemFind: mfEff,
    goldFind: mods.goldFind,
    cdr: Math.min(P.caps.cdr, mods.cdr),
    areaMult: 1 + mods.areaInc / 100,
    furyOnHit: mods.furyOnHit,
    furyMax: cls.base.furyMax + mods.furyMax,
    furyDecay: cls.base.furyDecay,
    reflect,
    castSpeedMult: 1 + mods.castSpeedInc / 100,
    bossDamageMult: 1 + mods.bossDamageInc / 100,
    damageTakenRed: Math.min(P.caps.damageTakenRed, mods.damageTakenRed) / 100,
    lifeOnKill: mods.lifeOnKill * (1 + V.lifeOnKillMore),
    thorns: mods.thorns + (armor * mods.thornsArmorPct) / 100,
    potionHeal: DATA.config.potion.healPct * (1 + mods.potionHealInc / 100) * (1 - V.potionLess),
    potionCharges: DATA.config.potion.maxCharges + Math.round(mods.potionCharges),
    potionSlots: equipment.belt ? DATA.potions.beltSlots[equipment.belt.baseId] ?? 0 : 0,
    pen: { fire: mods.firePen / 100, cold: mods.coldPen / 100, light: mods.lightPen / 100 },
    ailingDamageMult: 1 + mods.ailingDamageInc / 100,
    xpMult: 1 + mods.xpGainInc / 100,
    bleedMaxStacks: P.ailments.bleed.maxStacks + Math.round(mods.bleedMaxStacks),
    vow: V.stats,
  };
}

/** Resistência efetiva (com penalidade do Círculo), limitada ao teto. */
export function effectiveRes(stats: HeroStats, type: Exclude<DmgType, 'phys'>, penalty: number): number {
  return Math.min(DATA.progression.caps.res, stats.res[type] - penalty);
}

export function armorReduction(armor: number, monsterLevel: number): number {
  const P = DATA.progression;
  return Math.min(P.caps.armorReduction, armor / (armor + P.armorConstant * Math.max(1, monsterLevel)));
}

export interface EhpInfo { total: number; phys: number; fire: number; cold: number; light: number }

/**
 * Cura esperada da poção por luta, em vida: cargas × cura × fator de uso (`config.json → potion.useFactor`).
 * Sem ela, a vida efetiva ignorava a poção e "Equipar melhorias" nunca escolhia um afixo de poção.
 */
export function potionPool(stats: HeroStats): number {
  return stats.life * Math.max(0, stats.potionCharges) * stats.potionHeal * DATA.config.potion.useFactor;
}

/**
 * O que a heroína recupera numa luta (para o "e se" dos Votos, `config.json → whatIf`): regeneração e roubo de vida
 * sobre o DPS por `fightSeconds`, e vida e cura por abate com `killsPerSecond` abates por segundo. `killHeal`: fração da
 * vida curada por abate pelos gatilhos (ex.: Pacto de Sangue).
 */
export interface Sustain { dps: number; killHeal: number }

export function sustainPool(stats: HeroStats, sus: Sustain): number {
  const W = DATA.config.whatIf;
  const perSec = stats.lifeRegen + (stats.leech / 100) * sus.dps + W.killsPerSecond * (stats.lifeOnKill + sus.killHeal * stats.life);
  return perSec * W.fightSeconds;
}

/**
 * Vida efetiva contra o conteúdo (nível do monstro e penalidade de resistência), com a cura esperada da poção. Com
 * `sus`, soma o sustento de uma luta (`sustainPool`): é a medida do "e se" dos Votos, que trocam poção por sustento.
 */
export function computeEhp(stats: HeroStats, monsterLevel: number, resPenalty: number, sus?: Sustain): EhpInfo {
  const life = stats.life + potionPool(stats) + (sus ? sustainPool(stats, sus) : 0);
  const avoid = (1 - stats.evade / 100) * (1 - stats.block / 100);
  const physTaken = (1 - armorReduction(stats.armor, monsterLevel)) * avoid;
  const taken = (t: Exclude<DmgType, 'phys'>) => (1 - effectiveRes(stats, t, resPenalty) / 100) * avoid;
  const f = taken('fire');
  const c = taken('cold');
  const l = taken('light');
  // Metade físico, metade elemental; o elemental pesa o pior elemento (o furo que mata).
  const ele = 0.5 * Math.max(f, c, l) + 0.5 * ((f + c + l) / 3);
  // O dano reduzido vale para todo tipo (vem depois da armadura e da resistência, como no combate).
  const keep = 1 - stats.damageTakenRed;
  const avg = (physTaken * 0.5 + ele * 0.5) * keep;
  return {
    total: Math.round(life / avg),
    phys: Math.round(life / (physTaken * keep)),
    fire: Math.round(life / (f * keep)),
    cold: Math.round(life / (c * keep)),
    light: Math.round(life / (l * keep)),
  };
}
