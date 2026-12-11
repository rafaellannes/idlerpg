import { DATA } from './data';
import { DMG_TYPES, type CircleRuleDef, type DmgType, type MonsterKindDef, type MoveDef } from '../data/schemas';
import type { MonsterTier } from './map';

/** Tabela de tipos de monstro (índice estável usado nos arrays). */
export const KIND_IDS: string[] = [...DATA.monsters.kinds, ...DATA.monsters.bosses].map((k) => k.id);
const KIND_INDEX = new Map(KIND_IDS.map((id, i) => [id, i]));
const TIER_RANK: Record<string, number> = { normal: 0, elite: 1, rare: 2, boss: 3 };

/**
 * Golpes especiais que o monstro tem (docs/analise-sistemas.md): elite e raro ganham os da espécie; o comum só a
 * partir de `minLevel` da área. Chefes usam `abilities`, não golpes.
 */
export function movesFor(def: MonsterKindDef, tier: MonsterTier | 'boss', level: number): MoveDef[] {
  if (tier === 'boss') return [];
  return (def.moves ?? []).filter((mv) => (TIER_RANK[tier] ?? 0) >= (TIER_RANK[mv.minTier] ?? 0) || (mv.minLevel !== undefined && level >= mv.minLevel));
}

export function kindIndex(id: string): number {
  const i = KIND_INDEX.get(id);
  if (i === undefined) throw new Error(`Monstro desconhecido: ${id}`);
  return i;
}
export function kindDef(i: number): MonsterKindDef {
  const id = KIND_IDS[i];
  const d = id ? DATA.monsterById.get(id) : undefined;
  if (!d) throw new Error(`Índice de monstro inválido: ${i}`);
  return d;
}

/** Curvas por nível de área: base × L^pot × cresc^L (dados em monsters.json → scaling); a vida ganha o degrau tardio. */
export function monsterHp(level: number): number {
  const S = DATA.monsters.scaling;
  const late = Math.pow(S.hpLateGrowth, Math.max(0, level - S.hpLateFrom));
  return S.hpBase * Math.pow(level, S.hpPow) * Math.pow(S.hpGrowth, level) * late;
}
/** Degrau tardio de vida do tier (`tiers.<tier>.lateHp`), acima de `scaling.hpLateFrom`; 1 sem ele. */
export function tierLateHp(tier: MonsterTier, level: number): number {
  const g = DATA.monsters.tiers[tier].lateHp ?? 1;
  return Math.pow(g, Math.max(0, level - DATA.monsters.scaling.hpLateFrom));
}
export function monsterDmg(level: number): number {
  const S = DATA.monsters.scaling;
  return S.dmgBase * Math.pow(level, S.dmgPow) * Math.pow(S.dmgGrowth, level);
}
export function monsterXp(level: number): number {
  const S = DATA.monsters.scaling;
  return S.xpBase * Math.pow(level, S.xpPow) * Math.pow(S.xpGrowth, level);
}

export const TIER_CODES: MonsterTier[] = ['normal', 'elite', 'rare', 'boss'];
export const DMG_CODE: Record<DmgType, number> = { phys: 0, fire: 1, cold: 2, light: 3 };
export function dmgTypeOf(code: number): DmgType {
  return DMG_TYPES[code] ?? 'phys';
}

export const EV_NONE = 0;
export const EV_RUPTURE = 1;
export const EV_COFFER = 2;
/** Elite marcado do objetivo pequeno (proposta de salas, 3.4). */
export const EV_MARK = 3;
/** Conjurador e crias da sala de enxame (ficam fora da medida de tempo para matar). */
export const EV_BROOD = 4;

/** Monstros da sala em struct-of-arrays (aguenta centenas sem alocar objetos por tick). */
export class MonsterPool {
  readonly cap: number;
  n = 0;
  private nextId = 1;
  id: Int32Array;
  alive: Uint8Array;
  kind: Uint16Array;
  tier: Uint8Array;
  aggro: Uint8Array;
  pack: Int16Array;
  event: Uint8Array;
  dmgType: Uint8Array;
  extraType: Int8Array;
  x: Float32Array;
  y: Float32Array;
  hp: Float32Array;
  maxHp: Float32Array;
  dmg: Float32Array;
  extraDmg: Float32Array;
  speed: Float32Array;
  range: Float32Array;
  atkTime: Float32Array;
  atkCd: Float32Array;
  windup: Float32Array;
  windupMax: Float32Array;
  projSpeed: Float32Array;
  dr: Float32Array;
  size: Float32Array;
  stun: Float32Array;
  chill: Float32Array;
  bleedDps: Float32Array;
  bleedT: Float32Array;
  bleedStacks: Uint8Array;
  burnDps: Float32Array;
  burnT: Float32Array;
  chillStacks: Uint8Array;
  shockStacks: Uint8Array;
  shockT: Float32Array;
  freezeT: Float32Array;
  resFire: Float32Array;
  resCold: Float32Array;
  resLight: Float32Array;
  /** Afixos de raro em bits (ordem de monsters.json → rareMods), para a arena e a barra do raro. */
  modBits: Uint8Array;
  /** Quebra-Armadura: toma `vulnAmt` a mais enquanto `vulnT` > 0. Grito Intimidador: causa `weakAmt` a menos. */
  vulnT: Float32Array;
  vulnAmt: Float32Array;
  weakT: Float32Array;
  weakAmt: Float32Array;
  flash: Float32Array;
  xp: Float32Array;
  level: Uint16Array;
  ab0: Float32Array;
  ab1: Float32Array;
  /** Recarga do 3º golpe (o próprio do chefe) e do 4º (o golpe que a regra do Círculo dá ao chefe). */
  ab2: Float32Array;
  ab3: Float32Array;
  /** Vingança (regra do Círculo): s que ainda faltam do bônus de velocidade. */
  rallyT: Float32Array;
  /** Regra do Círculo do mapa (pressa e golpe com elemento a mais valem no nascimento); `null` na campanha. */
  rule: CircleRuleDef | null = null;
  /** Tick da sala em que tomou o primeiro dano (-1: intacto). Mede o tempo para matar (metas do design). */
  hitAt: Int32Array;

  constructor(cap = 256) {
    this.cap = cap;
    this.id = new Int32Array(cap);
    this.alive = new Uint8Array(cap);
    this.kind = new Uint16Array(cap);
    this.tier = new Uint8Array(cap);
    this.aggro = new Uint8Array(cap);
    this.pack = new Int16Array(cap);
    this.event = new Uint8Array(cap);
    this.dmgType = new Uint8Array(cap);
    this.extraType = new Int8Array(cap);
    this.x = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.hp = new Float32Array(cap);
    this.maxHp = new Float32Array(cap);
    this.dmg = new Float32Array(cap);
    this.extraDmg = new Float32Array(cap);
    this.speed = new Float32Array(cap);
    this.range = new Float32Array(cap);
    this.atkTime = new Float32Array(cap);
    this.atkCd = new Float32Array(cap);
    this.windup = new Float32Array(cap);
    this.windupMax = new Float32Array(cap);
    this.projSpeed = new Float32Array(cap);
    this.dr = new Float32Array(cap);
    this.hitAt = new Int32Array(cap);
    this.size = new Float32Array(cap);
    this.stun = new Float32Array(cap);
    this.chill = new Float32Array(cap);
    this.bleedDps = new Float32Array(cap);
    this.bleedT = new Float32Array(cap);
    this.bleedStacks = new Uint8Array(cap);
    this.burnDps = new Float32Array(cap);
    this.burnT = new Float32Array(cap);
    this.chillStacks = new Uint8Array(cap);
    this.shockStacks = new Uint8Array(cap);
    this.shockT = new Float32Array(cap);
    this.freezeT = new Float32Array(cap);
    this.resFire = new Float32Array(cap);
    this.resCold = new Float32Array(cap);
    this.resLight = new Float32Array(cap);
    this.modBits = new Uint8Array(cap);
    this.vulnT = new Float32Array(cap);
    this.vulnAmt = new Float32Array(cap);
    this.weakT = new Float32Array(cap);
    this.weakAmt = new Float32Array(cap);
    this.flash = new Float32Array(cap);
    this.xp = new Float32Array(cap);
    this.level = new Uint16Array(cap);
    this.ab0 = new Float32Array(cap);
    this.ab1 = new Float32Array(cap);
    this.ab2 = new Float32Array(cap);
    this.ab3 = new Float32Array(cap);
    this.rallyT = new Float32Array(cap);
  }

  clear(): void {
    this.alive.fill(0);
    this.n = 0;
  }

  aliveCount(): number {
    let c = 0;
    for (let i = 0; i < this.n; i++) c += this.alive[i] ?? 0;
    return c;
  }

  /** Cria um monstro escalado pelo nível da área. Retorna o índice ou -1 se lotado. */
  spawn(kindId: string, tier: MonsterTier, level: number, x: number, y: number, pack: number, mods: readonly string[], event = EV_NONE, hpFloor = 0): number {
    let i = -1;
    for (let k = 0; k < this.n; k++) if (!this.alive[k]) { i = k; break; }
    if (i < 0) {
      if (this.n >= this.cap) return -1;
      i = this.n++;
    }
    const def = DATA.monsterById.get(kindId);
    if (!def) throw new Error(`Monstro desconhecido: ${kindId}`);
    const T = DATA.monsters.tiers[tier];
    let hpM = Math.max(def.hp, hpFloor) * T.hp * tierLateHp(tier, level);
    let dmgM = def.dmg * T.dmg;
    let spdM = 1;
    let atkM = 1;
    let dr = def.dr ?? 0;
    let extraType = -1;
    let extraDmg = 0;
    for (const mid of mods) {
      const m = DATA.monsters.rareMods.find((r) => r.id === mid);
      if (!m) continue;
      hpM *= m.hp ?? 1;
      dmgM *= m.dmg ?? 1;
      spdM *= m.speed ?? 1;
      atkM *= m.attackSpeed ?? 1;
      dr = Math.max(dr, m.dr ?? 0);
      if (m.extraType) { extraType = DMG_CODE[m.extraType]; extraDmg = m.extraDmg ?? 0; }
    }
    const hp = monsterHp(level) * hpM;
    const dmg = monsterDmg(level) * dmgM;
    this.id[i] = this.nextId++;
    this.alive[i] = 1;
    this.kind[i] = kindIndex(kindId);
    this.tier[i] = TIER_CODES.indexOf(tier);
    this.modBits[i] = mods.reduce((b, id) => {
      const k = DATA.monsters.rareMods.findIndex((r) => r.id === id);
      return k >= 0 && k < 8 ? b | (1 << k) : b; // afixo desconhecido não vira "veloz" por engano
    }, 0);
    this.aggro[i] = 0;
    this.hitAt[i] = -1;
    this.pack[i] = pack;
    this.event[i] = event;
    this.dmgType[i] = DMG_CODE[def.dmgType];
    this.extraType[i] = extraType;
    this.x[i] = x;
    this.y[i] = y;
    this.hp[i] = hp;
    this.maxHp[i] = hp;
    this.dmg[i] = dmg;
    this.extraDmg[i] = dmg * extraDmg;
    this.speed[i] = def.speed * spdM;
    this.range[i] = def.range;
    this.atkTime[i] = def.attackTime / atkM;
    this.atkCd[i] = 0.3 + (i % 5) * 0.15;
    this.windup[i] = -1;
    this.windupMax[i] = def.windup / atkM;
    this.projSpeed[i] = def.projectile ?? 0;
    this.dr[i] = dr;
    this.size[i] = def.size * T.scale;
    this.stun[i] = 0;
    this.chill[i] = 0;
    this.bleedDps[i] = 0;
    this.bleedT[i] = 0;
    this.bleedStacks[i] = 0;
    this.burnDps[i] = 0;
    this.burnT[i] = 0;
    this.chillStacks[i] = 0;
    this.shockStacks[i] = 0;
    this.shockT[i] = 0;
    this.freezeT[i] = 0;
    this.resFire[i] = def.res?.fire ?? 0;
    this.resCold[i] = def.res?.cold ?? 0;
    this.resLight[i] = def.res?.light ?? 0;
    this.vulnT[i] = 0;
    this.vulnAmt[i] = 0;
    this.weakT[i] = 0;
    this.weakAmt[i] = 0;
    this.flash[i] = 0;
    this.xp[i] = monsterXp(level) * def.xp * T.xp;
    this.level[i] = level;
    const ab = tier === 'boss' ? def.abilities ?? [] : movesFor(def, tier, level);
    this.ab0[i] = (ab[0]?.cooldown ?? 0) * (0.4 + (i % 3) * 0.2);
    this.ab1[i] = (ab[1]?.cooldown ?? 0) * 0.7;
    // NaN: o golpe ainda não começou a recarregar (o combate começa a contar na 1ª vez que olha).
    this.ab2[i] = ab[2] ? ab[2].cooldown * 0.5 : Number.NaN;
    this.ab3[i] = Number.NaN;
    this.rallyT[i] = 0;
    const rule = this.rule;
    if (rule?.haste) { this.speed[i] *= 1 + rule.haste.speed / 100; this.atkTime[i] /= 1 + rule.haste.speed / 100; }
    if (rule?.hitAdds && this.extraType[i] < 0) { this.extraType[i] = DMG_CODE[rule.hitAdds.type]; this.extraDmg[i] = dmg * rule.hitAdds.frac; }
    return i;
  }
}
