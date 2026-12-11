import { DATA } from './data';
import { Rng, hash32 } from './rng';
import type { DmgType, PotionCondition, PotionTypeDef, StatKey } from '../data/schemas';
import { pushOutOf, steerAround, type MapPlan, type MonsterTier, type PackPlan, type RoomPlan } from './map';
import { EV_NONE, KIND_IDS, MonsterPool, TIER_CODES, dmgTypeOf, kindDef, movesFor } from './monsters';
import {
  ailmentChances, attackTime, critFactor, hitDamage, packetTotal, type DmgPacket, type HitContext, type ResolvedSkill,
} from './skills';
import { armorReduction, effectiveRes, type HeroStats } from './stats';
import type { AbilityDef, CircleRuleDef, MoveDef } from '../data/schemas';
import { circleRule } from './circleRules';
import { APPLIED, applyAilments, mitigate, slowMult, takenMult, tickAilments } from './ailments';
import { AIL_BIT, TriggerRuntime, type TrigEvent, type TrigFire, type TrigHost } from './triggers';
import type { AiConfig } from './state';
import type { MapEvent } from './events/types';
import { HERO_AILMENTS, ailBuff, ailmentCondition, heroAilmentsFrom, type HeroAilment } from './heroAilments';

const DT = 1 / DATA.config.tickRate;
/** Empacada: andou menos que esta fração do passo por STUCK_TICKS passos seguidos; aí contorna por STEER_TICKS passos. */
const STUCK_FRACTION = 0.2;
const STUCK_TICKS = 3;
const STEER_TICKS = 20;

export type FrameFx =
  /** `d`: profundidade do gatilho que causou (número juntado por monstro no tick; sem `d`, golpe direto). */
  /**
   * No golpe direto de uma skill com Insígnias: `ins` (ids), `exec` (levou o bônus do Carrasco) e `extra` (alvo que só a
   * Corrente alcançou).
   */
  | { t: 'hit'; x: number; y: number; v: number; crit: boolean; dt: DmgType; who: 'm' | 'h'; d?: number; ins?: string[]; exec?: boolean; extra?: boolean }
  | { t: 'miss'; x: number; y: number; kind: 'evade' | 'block' }
  /** `ins`: Insígnias que a skill carrega; `fresh`: primeiro uso depois de um encaixe. */
  | { t: 'cast'; skill: string; x: number; y: number; a: number; r: number; len: number; w: number; el?: DmgType; big?: boolean; rk?: number; ins?: string[]; fresh?: boolean }
  /**
   * `by`: quem matou, para o estouro creditar a fonte: `skill:<skill>` (acerto direto ou gatilho de marco da skill),
   * `ins:<Insígnia>`, `u:<Abrasado>`, `node:<talento>`, ou `thorns`, `reflect`, `dot` (doença), `ground` (fenda).
   */
  | { t: 'die'; x: number; y: number; kind: string; tier: number; by?: string }
  /** Recorde de estouro da Era (mortes em 1 s) passou: `n` é o novo recorde; `first20`, o 1º estouro de 20+ da Era. */
  | { t: 'record'; n: number; first20: boolean; x: number; y: number }
  | { t: 'drop'; x: number; y: number; r: number; label: string; better: boolean }
  | { t: 'heal'; x: number; y: number; v: number }
  | { t: 'slam'; x: number; y: number; r: number; dt: DmgType }
  | { t: 'spawn'; x: number; y: number; kind: string }
  | { t: 'event'; id: string; state: string; x: number; y: number }
  /** Sala de enxame: o Elite Conjurador começou a conjurar (`wind` s até as crias surgirem), para o aviso visual. */
  | { t: 'conjure'; x: number; y: number; wind: number }
  /** Sala de enxame: `n` crias surgiram em volta de (x, y). */
  | { t: 'brood'; x: number; y: number; n: number }
  | { t: 'level'; level: number }
  | { t: 'pickup'; x: number; y: number }
  /** Golpe corpo a corpo de monstro (a arena desenha garra ou corte na direção da heroína). */
  | { t: 'matk'; x: number; y: number; a: number; kind: string }
  /** Efeito de gatilho sem arte própria: tipo, raio, profundidade e elemento; `pts` no arco (pares x, y). */
  /** `src`: id do gatilho (`node_hemorrhage`…) para a arena dar efeito próprio; `e: 'bank'` = abate guardado pela Pira,
   *  `e: 'pyre'` = brasa da Pira detonada pela suprema. */
  | { t: 'trig'; e: string; x: number; y: number; r: number; d: number; el: DmgType; pts?: number[]; src?: string }
  /** Cadeia de gatilhos que terminou com `n` elos (a partir de 3). */
  | { t: 'chain'; x: number; y: number; n: number }
  /** Gole de poção, com o tipo (a Cura também manda o `heal` com o número). */
  | { t: 'potion'; x: number; y: number; kind: string };

type CastFx = Extract<FrameFx, { t: 'cast' }>;

/** Poção numa vaga do cinto, durante o mapa: cargas, máximo e recarga própria. `when` vem do gatilho escolhido. */
export interface Flask {
  slot: number;
  type: string;
  when: PotionCondition;
  at: number;
  charges: number;
  max: number;
  cd: number;
}

/** Buff que a poção do cinto deixa na heroína enquanto age (o HUD mostra pelo id; texto em `buff.potion_<id>`). */
export function flaskBuff(type: string): string {
  return `potion_${type}`;
}

/**
 * Fonte da morte a partir da chave do gatilho (`ins:<id>@<skill>`, `skill:<skill>@<rank>`, `node:<id>`, `u:<id>`): o tipo e o
 * id, sem a skill nem o rank.
 */
export function killSource(key: string): string {
  const [kind = '', rest = ''] = key.split(':');
  return `${kind}:${rest.split('@')[0] ?? ''}`;
}

/** Buffs das poções que tiram e protegem das doenças (`cure` em `potions.json`). */
const CURE_BUFFS = new Set(DATA.potions.types.filter((p) => p.cure).map((p) => flaskBuff(p.id)));

/** Faixa de rank para o efeito crescer: 0 até o 4, 1 do 5 ao 9, 2 do 10 em diante. */
export function rankTier(rank: number): number {
  return rank >= 10 ? 2 : rank >= 5 ? 1 : 0;
}

export interface KillInfo {
  kind: string;
  tier: MonsterTier;
  level: number;
  x: number;
  y: number;
  xp: number;
  event: number;
  boss: boolean;
}

/** `ailment`: a doença que deu o golpe final (queimadura, sangramento) ou em que a heroína estava presa (congelada). */
export interface DeathInfo { killer: string; tier: MonsterTier; dmgType: DmgType; amount: number; ailment?: HeroAilment }

export interface RunHooks {
  onKill(run: MapRun, info: KillInfo): void;
  onDeath(run: MapRun, info: DeathInfo): void;
  onRestart(run: MapRun): void;
  onComplete(run: MapRun): void;
  grant(kind: string, amount: number, reason: string): void;
  dropFromEvent(run: MapRun, req: { x: number; y: number; items: number; rarityBonus: number; baseId?: string; gold?: number }): void;
  ruptureChoice(): 'enter' | 'ignore';
  statsWith(extra: Partial<Record<StatKey, number>>): HeroStats;
  /** A heroína usou uma skill (medição: quantas skills diferentes aparecem na primeira hora). */
  onCast(skillId: string): void;
  /** A skill teve um encaixe desde o último uso? Responde uma vez só por encaixe. */
  takeFresh?(skillId: string): boolean;
  /** O recorde de estouro da Era subiu (`first20`: foi o 1º estouro de 20+ da Era). */
  onBurstRecord?(run: MapRun, n: number, first20: boolean): void;
}

interface Buff {
  id: string; mods: Partial<Record<StatKey, number>>; t: number; max: number;
  /** Febre: números sem acúmulo e acúmulos atuais (cada abate soma um). */
  base?: Partial<Record<StatKey, number>>; stacks?: number;
}
/** Projétil da heroína; `look` diz a arte (0 lâmina espectral, 1 redemoinho do Tornado, 2 corte voador) e `el` o elemento. */
interface HeroProj {
  x: number; y: number; vx: number; vy: number; dist: number; max: number; slot: number; hits: Set<number>; pierce: number; returning: boolean; back: boolean; pk: DmgPacket; look: number; el: DmgType;
  /** Estilhaço de gatilho: os acertos levam a cadeia (`slot` = -1). */
  org?: TrigOrigin;
}
/** Brasas de gatilho no chão: a cada segundo, um acerto com a cadeia em quem está no círculo. */
interface Embers { x: number; y: number; r: number; t: number; next: number; pk: DmgPacket; org: TrigOrigin }
/** Invocação de gatilho (Lâmina Errante): voa até o monstro mais perto, acerta a cada `hitEvery` e some no fim. */
interface Summon { x: number; y: number; kind: number; t: number; max: number; cd: number; trig: string; org: TrigOrigin; def: (typeof DATA.triggers.summons)[number] }
interface MonProj { x: number; y: number; vx: number; vy: number; ttl: number; dmg: number; type: DmgType; src: number; kind: string; tier: MonsterTier }
interface Telegraph {
  x: number; y: number; r: number; t: number; max: number; dmg: number; type: DmgType; kind: string; tier: MonsterTier; fromHero: boolean;
  /** Investida e salto: o monstro (índice) vai até o centro do aviso quando ele dispara. */
  mover?: number;
  /** Golpe de poça: ao disparar, deixa fogo no chão com este raio, duração (s) e dano por segundo. */
  pool?: { r: number; t: number; dps: number };
}
/** Perigo no chão que fere a heroína (poça de fogo de chefe): um golpe a cada `HAZARD_PULSE` s enquanto ela está dentro. */
export interface Hazard { x: number; y: number; r: number; t: number; dps: number; type: DmgType; kind: string; tier: MonsterTier; next: number }
const HAZARD_PULSE = 0.5;
interface Ground { x: number; y: number; x2: number; y2: number; w: number; dps: number; t: number }

export type RunPhase = 'fight' | 'toExit' | 'transition' | 'done' | 'dead';

export interface HeroRt {
  x: number; y: number; face: number;
  hp: number; mana: number; fury: number;
  potions: number; potionCd: number; killCounter: number;
  /** Poções das vagas do cinto (só as configuradas e abertas pelo cinto). */
  flasks: Flask[];
  /** Embalo: acúmulos, abates desde o último e segundos parada fora de combate. */
  momentum: number; momentumKills: number; momentumIdle: number;
  /** Escudo de poção (efeito `ward`): dano que ainda absorve, e o buff que o mantém. */
  ward: number;
  wardBuff: string | null;
  castT: number; castMax: number; castSkill: string | null;
  cds: number[];
  buffs: Buff[];
  attackCount: number;
  /** Marcos das skills: s sem cair abaixo de 1 de vida; golpes fortalecidos que faltam e quanto; relógio da onda da aura. */
  undyingT: number;
  empowerHits: number;
  empowerMore: number;
  pulseT: number;
  target: number;
  channel: { slot: number; pulses: number; t: number } | null;
  /** Revide armado: s que faltam (o próximo golpe recebido é revidado) e s até poder armar de novo. */
  riposteT: number;
  riposteCdT: number;
  /** Salto em andamento: de onde, para onde, tempo no ar e saltos que ainda faltam (marco do rank 10). */
  leap: { fx: number; fy: number; tx: number; ty: number; t: number; max: number; slot: number; chain: number } | null;
  hurtT: number;
  moving: boolean;
  lastHit: DeathInfo | null;
  /** Fogo e sangue na heroína: dano por segundo e quem causou (vale enquanto o buff `ail_<id>` dura). */
  ailDots: Partial<Record<'ignite' | 'bleed', { dps: number; kind: string; tier: MonsterTier }>>;
  /** Dano das doenças juntado para o número na tela (um a cada segundo). */
  ailNum: number;
  ailNumT: number;
}

/** De onde veio um acerto de efeito de gatilho: a cadeia, a profundidade e o coeficiente que ele leva adiante. */
interface TrigOrigin {
  depth: number; coef: number; chain: number; rootSkill: string | null;
  addAilment: Partial<Record<'bleed' | 'ignite' | 'shock' | 'chill' | 'freeze', number>> | undefined;
  /** Fonte do gatilho, para creditar a morte (`killSource`). */
  by: string;
}

export class MapRun implements TrigHost {
  readonly plan: MapPlan;
  readonly rng: Rng;
  readonly mon = new MonsterPool(256);
  readonly hero: HeroRt;
  readonly events: MapEvent[];
  phase: RunPhase = 'fight';
  roomIndex = 0;
  /** Passos seguidos em que a heroína quase não saiu do lugar, e passos que ainda faltam contornando (moveHero). */
  private stuckTicks = 0;
  private steerTicks = 0;
  /** Inimigos que entraram na sala atual (os do plano e os que surgiram depois): a trilha mostra quantos faltam. */
  roomSpawned = 0;
  /** Ondas já chamadas na sala atual e o tamanho da última (para saber quando chamar a próxima). */
  waveIndex = 0;
  waveSize = 1;
  roomVersion = 0;
  phaseT = 0;
  ticks = 0;
  bossTicks = 0;
  kills = 0;
  /** Tempo para matar por tier (normal, elite, raro, chefe), do primeiro dano à morte, em ticks. Só medição. */
  readonly ttk = { sum: [0, 0, 0, 0], n: [0, 0, 0, 0] };
  xpGained = 0;
  goldGained = 0;
  fx: FrameFx[] = [];
  /** O golpe em curso é num alvo extra da Corrente (marca o número no quadro). */
  private chainHit = false;
  proj: HeroProj[] = [];
  mproj: MonProj[] = [];
  telegraphs: Telegraph[] = [];
  hazards: Hazard[] = [];
  /** Recorde de estouro da Era (mortes em 1 s) e se o 1º estouro de 20+ já aconteceu: o jogo põe os do save no começo do mapa. */
  burstRecord = 0;
  first20 = false;
  /** Mortes do último segundo (fila com cabeça: tick e lugar), a soma dos lugares (para o centro) e o recorde a avisar no fim do tick. */
  private burstQ: number[] = [];
  private burstQx: number[] = [];
  private burstQy: number[] = [];
  private burstHead = 0;
  private burstSx = 0;
  private burstSy = 0;
  private recordFx: { n: number; x: number; y: number; first20: boolean } | null = null;
  /** Regra do Círculo (`circleRules.json`); `null` na campanha e no Covil. */
  rule: CircleRuleDef | null = null;
  ground: Ground[] = [];
  embers: Embers[] = [];
  /**
   * Pira Adormecida (Voto): brasas guardadas pelos abates do mapa (posição na sala), até o teto do Voto. A suprema
   * detona todas. Ficam de uma sala para a outra (o mapa usa as mesmas coordenadas) e somem no fim do mapa.
   */
  bank: { x: number; y: number }[] = [];
  summons: Summon[] = [];
  stats: HeroStats;
  private baseStats: HeroStats;
  private packCounter = 0;
  /** Degraus de vida já pagos por chefe (id do monstro → quantos), para a carga de poção durante a luta. */
  private bossPaid = new Map<number, number>();
  /** Gatilhos (docs/especificacao-unicos-gatilhos.md): fila por tick com sorteio próprio. Sem gatilho ativo, nada muda. */
  readonly trig: TriggerRuntime;
  /** Acerto de efeito em andamento (o `hitMonster` lê daqui a cadeia, a profundidade e o coeficiente). */
  private origin: TrigOrigin | null = null;
  /** Números dos acertos de efeito, juntados por monstro dentro do tick. */
  private trigNumbers = new Map<number, { v: number; crit: boolean; dt: DmgType; d: number; x: number; y: number }>();

  constructor(
    plan: MapPlan,
    stats: HeroStats,
    public skills: (ResolvedSkill | null)[],
    public ai: AiConfig,
    private readonly hooks: RunHooks,
    events: MapEvent[],
  ) {
    this.plan = plan;
    this.rng = new Rng(hash32(plan.seed, 0x636f6d62));
    this.trig = new TriggerRuntime(hash32(plan.seed, 0x74726967), this);
    this.baseStats = stats;
    this.stats = stats;
    this.events = events;
    this.rule = circleRule(plan.content);
    this.mon.rule = this.rule;
    this.hero = {
      x: 1.5, y: 6, face: 0, hp: stats.life, mana: stats.mana, fury: 0,
      potions: stats.potionCharges, potionCd: 0, killCounter: 0,
      flasks: buildFlasks(stats, ai, []), ward: 0, wardBuff: null, momentum: 0, momentumKills: 0, momentumIdle: 0,
      castT: 0, castMax: 0, castSkill: null, cds: [0, 0, 0, 0], buffs: [], attackCount: 0, undyingT: 0, empowerHits: 0, empowerMore: 0, pulseT: 0, target: -1,
      channel: null, riposteT: 0, riposteCdT: 0, leap: null, hurtT: 0, moving: false, lastHit: null,
      ailDots: {}, ailNum: 0, ailNumT: 0,
    };
    for (const e of this.events) e.onMapStart(this);
    this.enterRoom(0);
  }

  get room(): RoomPlan {
    const r = this.plan.rooms[this.roomIndex];
    if (!r) throw new Error('Sala inválida');
    return r;
  }

  get level(): number { return this.plan.content.level; }

  /** Atualiza stats (equipamento mudou no meio do mapa) mantendo a fração de vida. */
  setStats(stats: HeroStats, skills: (ResolvedSkill | null)[], ai: AiConfig): void {
    const lifeFrac = this.hero.hp / Math.max(1, this.stats.life);
    this.baseStats = stats;
    this.skills = skills;
    this.ai = ai;
    this.recomputeStats();
    this.hero.hp = Math.min(this.stats.life, lifeFrac * this.stats.life);
    this.hero.mana = Math.min(this.hero.mana, this.stats.mana);
    this.hero.flasks = buildFlasks(stats, ai, this.hero.flasks);
  }

  private recomputeStats(): void {
    if (this.hero.buffs.length === 0 && this.hero.momentum === 0) { this.stats = this.baseStats; return; }
    const extra: Partial<Record<StatKey, number>> = {};
    for (const b of this.hero.buffs) for (const [k, v] of Object.entries(b.mods)) {
      const key = k as StatKey;
      extra[key] = (extra[key] ?? 0) + (v ?? 0);
    }
    for (const [k, v] of Object.entries(DATA.config.momentum.mods)) {
      const key = k as StatKey;
      extra[key] = (extra[key] ?? 0) + (v ?? 0) * this.hero.momentum;
    }
    this.stats = this.hooks.statsWith(extra);
  }

  addBuff(id: string, mods: Partial<Record<StatKey, number>>, seconds: number): void {
    const existing = this.hero.buffs.find((b) => b.id === id);
    if (existing) { existing.t = seconds; existing.max = seconds; return; }
    this.hero.buffs.push({ id, mods, t: seconds, max: seconds });
    this.recomputeStats();
  }

  hasBuff(id: string): boolean { return this.hero.buffs.some((b) => b.id === id); }

  /** Protegida das doenças: a poção com `cure` (Antídoto) está valendo. */
  private ailImmune(): boolean {
    return this.hero.buffs.some((b) => CURE_BUFFS.has(b.id));
  }

  /** Doenças do golpe (regra em `heroAilments.ts`): cada uma vira o buff `ail_<id>`; fogo e sangue guardam o maior dano por segundo. */
  private afflictHero(dmg: number, type: DmgType, kind: string, tier: MonsterTier): void {
    if (dmg <= 0 || this.ailImmune()) return;
    const h = this.hero;
    for (const a of heroAilmentsFrom({ type, tier, dmg, life: this.stats.life, level: this.plan.content.level }, () => this.rng.next())) {
      if (a.id === 'ignite' || a.id === 'bleed') {
        const cur = this.hasBuff(ailBuff(a.id)) ? h.ailDots[a.id] : undefined;
        h.ailDots[a.id] = cur && cur.dps >= a.dps ? cur : { dps: a.dps, kind, tier };
      }
      this.addBuff(ailBuff(a.id), a.mods, a.seconds);
    }
  }

  /** Queimadura e sangramento tiram vida por segundo; o número sai junto, um por segundo. */
  private tickHeroAilments(): void {
    const h = this.hero;
    if (h.hp <= 0) return;
    for (const id of ['ignite', 'bleed'] as const) {
      const dot = h.ailDots[id];
      if (!dot) continue;
      if (!this.hasBuff(ailBuff(id))) { delete h.ailDots[id]; continue; }
      const d = dot.dps * DT;
      h.hp -= d;
      h.ailNum += d;
      if (h.undyingT > 0 && h.hp < 1) h.hp = 1;
      if (h.hp <= 0) h.lastHit = { killer: dot.kind, tier: dot.tier, dmgType: id === 'ignite' ? 'fire' : 'phys', amount: Math.round(dot.dps), ailment: id };
    }
    h.ailNumT += DT;
    if (h.ailNumT >= 1 || (h.hp <= 0 && h.ailNum > 0)) {
      if (h.ailNum >= 0.5) this.pushFx({ t: 'hit', x: h.x, y: h.y, v: Math.round(h.ailNum), crit: false, dt: h.ailDots.ignite ? 'fire' : 'phys', who: 'h' });
      h.ailNum = 0;
      h.ailNumT = 0;
    }
  }

  /** Antídoto: tira todas as doenças (a proteção vem do buff da própria poção). */
  private cureHero(): void {
    const h = this.hero;
    const ids = new Set(HERO_AILMENTS.map(ailBuff));
    if (!h.buffs.some((b) => ids.has(b.id))) return;
    h.buffs = h.buffs.filter((b) => !ids.has(b.id));
    h.ailDots = {};
    this.recomputeStats();
  }

  grantFromEvent(kind: string, amount: number, reason: string): void {
    this.hooks.grant(kind, amount, reason);
  }

  dropFromEvent(req: { x: number; y: number; items: number; rarityBonus: number; baseId?: string; gold?: number }): void {
    this.hooks.dropFromEvent(this, req);
  }

  /** Uso de skill no quadro, com o rank, as Insígnias que ela carrega e a marca de encaixe novo. */
  private pushCast(s: ResolvedSkill, f: Omit<CastFx, 't' | 'rk' | 'skill' | 'ins' | 'fresh'> & { skill?: string }): void {
    const fx: CastFx = { t: 'cast', rk: rankTier(s.rank), skill: s.def.id, ...f };
    if (s.insignias.length) fx.ins = s.insignias;
    if (this.hooks.takeFresh?.(s.def.id)) fx.fresh = true;
    this.pushFx(fx);
  }

  pushFx(f: FrameFx): void {
    if (this.fx.length < DATA.config.frameEventCap) this.fx.push(f);
  }

  private enterRoom(i: number): void {
    this.roomIndex = i;
    this.roomVersion++;
    this.mon.clear();
    this.proj = [];
    this.mproj = [];
    this.telegraphs = [];
    this.hazards = [];
    this.ground = [];
    this.embers = [];
    this.summons = [];
    this.hero.x = 1.5;
    this.hero.y = 6;
    this.hero.target = -1;
    this.hero.channel = null;
    this.hero.leap = null;
    this.hero.riposteT = 0;
    this.phase = 'fight';
    for (const p of this.room.packs) {
      const pack = this.packCounter++;
      for (let k = 0; k < p.count; k++) {
        const ang = (k / Math.max(1, p.count)) * Math.PI * 2;
        const rad = p.count > 1 ? 0.8 : 0;
        const tier: MonsterTier = p.tier === 'rare' && k > 0 ? 'normal' : p.tier;
        const x = clamp(p.x + Math.cos(ang) * rad, 1.5, 18.5);
        const y = clamp(p.y + Math.sin(ang) * rad, 2.6, 10.4);
        this.mon.spawn(p.kind, tier, this.level, x, y, pack, tier === 'rare' ? p.mods : [], EV_NONE, p.hpFloor ?? 0);
      }
    }
    this.roomSpawned = this.mon.aliveCount();
    this.waveIndex = 0;
    this.waveSize = Math.max(1, this.roomSpawned);
    for (const e of this.events) e.onRoomStart(this, i);
  }

  spawnMonster(kind: string, tier: MonsterTier, x: number, y: number, event: number, aggro = true): number {
    const i = this.mon.spawn(kind, tier, this.level, clamp(x, 1.5, 18.5), clamp(y, 2.6, 10.4), this.packCounter++, [], event);
    if (i >= 0) {
      this.roomSpawned++;
      this.mon.aggro[i] = aggro ? 1 : 0;
      this.pushFx({ t: 'spawn', x: this.mon.x[i], y: this.mon.y[i], kind });
    }
    return i;
  }

  heroDist(i: number): number {
    return Math.hypot(this.mon.x[i] - this.hero.x, this.mon.y[i] - this.hero.y);
  }

  // ───────────────────────────────── tick ─────────────────────────────────

  tick(): void {
    this.ticks++;
    switch (this.phase) {
      case 'dead':
        if (--this.phaseT <= 0) this.hooks.onRestart(this);
        return;
      case 'transition':
        if (--this.phaseT <= 0) this.enterRoom(this.roomIndex + 1);
        return;
      case 'done':
        if (--this.phaseT <= 0) {
          for (const e of this.events) e.onMapEnd(this);
          this.hooks.onComplete(this);
        }
        return;
      default:
        break;
    }
    if (this.room.boss) this.bossTicks++;
    this.tickHeroUpkeep();
    for (const e of this.events) e.onTick(this);
    if (this.hasBuff(ailBuff('freeze'))) this.hero.moving = false; // congelada: não anda nem ataca
    else if (this.phase === 'fight') this.tickHeroAi();
    else if (this.phase === 'toExit') this.tickToExit();
    this.tickMonsters();
    this.tickProjectiles();
    if (this.embers.length > 0) this.tickEmbers();
    if (this.summons.length > 0) this.tickSummons();
    this.tickTelegraphs();
    this.tickHazards();
    this.tickGround();
    this.tickDots();
    this.tickBossCharges();
    if (this.trig.active) {
      this.trig.process();
      this.flushTrigNumbers();
    }
    this.flushRecord();
    if (this.hero.hp <= 0) {
      this.die();
      return;
    }
    if (this.phase === 'fight') { this.stepWaves(); this.checkRoomClear(); }
  }

  private tickHeroUpkeep(): void {
    const h = this.hero;
    const s = this.stats;
    for (let i = 0; i < 4; i++) h.cds[i] = Math.max(0, (h.cds[i] ?? 0) - DT);
    h.potionCd = Math.max(0, h.potionCd - DT);
    h.undyingT = Math.max(0, h.undyingT - DT);
    h.riposteT = Math.max(0, h.riposteT - DT);
    h.riposteCdT = Math.max(0, h.riposteCdT - DT);
    this.tickAuraPulse();
    h.hurtT = Math.max(0, h.hurtT - DT);
    let changed = false;
    for (const b of h.buffs) b.t -= DT;
    if (h.buffs.some((b) => b.t <= 0)) {
      const gone = h.buffs.filter((b) => b.t <= 0);
      // O fim do buff acontece com os stats dele ainda valendo (a explosão da Marca sai com a força do modo).
      for (const b of gone) this.onBuffEnd(b.id);
      h.buffs = h.buffs.filter((b) => b.t > 0);
      changed = true;
    }
    if (changed) this.recomputeStats();
    h.hp = Math.min(s.life, h.hp + s.lifeRegen * DT);
    this.tickHeroAilments();
    h.mana = Math.min(s.mana, h.mana + s.manaRegen * DT);
    if (!this.inCombat(6)) h.fury = Math.max(0, h.fury - s.furyDecay * DT);
    h.fury = Math.min(s.furyMax, h.fury);
    const P = DATA.config.potion;
    if (h.hp > 0 && h.hp / s.life < this.ai.potionAt && h.potions > 0 && h.potionCd <= 0) {
      const heal = s.life * s.potionHeal;
      h.hp = Math.min(s.life, h.hp + heal);
      h.potions--;
      h.potionCd = P.cooldown;
      this.pushFx({ t: 'heal', x: h.x, y: h.y, v: Math.round(heal) });
      this.pushFx({ t: 'potion', x: h.x, y: h.y, kind: 'heal' });
    }
    if (h.ward > 0 && (!h.wardBuff || !this.hasBuff(h.wardBuff))) { h.ward = 0; h.wardBuff = null; }
    this.tickMomentum();
    for (const f of h.flasks) {
      f.cd = Math.max(0, f.cd - DT);
      if (h.hp <= 0 || f.charges <= 0 || f.cd > 0 || this.hasBuff(flaskBuff(f.type)) || !this.flaskTriggered(f)) continue;
      this.drink(f);
    }
  }

  /** Embalo: parada fora de combate perde 1 acúmulo a cada `decayEvery` s; em combate (até na luta de chefe), não. */
  private tickMomentum(): void {
    const h = this.hero;
    if (h.momentum <= 0) return;
    if (this.inCombat(6)) { h.momentumIdle = 0; return; }
    h.momentumIdle += DT;
    if (h.momentumIdle + 1e-9 >= DATA.config.momentum.decayEvery) {
      h.momentumIdle = 0;
      h.momentum--;
      this.recomputeStats();
    }
  }

  /** A condição do gatilho da vaga vale agora (as condições que o código conhece: `POTION_CONDITIONS`). */
  private flaskTriggered(f: Flask): boolean {
    const h = this.hero;
    const s = this.stats;
    switch (f.when) {
      case 'lifeBelow': return h.hp / s.life < f.at;
      case 'bossInRoom': return this.bossAlive();
      case 'furyFull': return s.furyMax > 0 && h.fury >= s.furyMax;
      case 'ailing': return HERO_AILMENTS.some((a) => this.hasBuff(ailBuff(a)));
      case 'burning':
      case 'chilled':
      case 'bleeding': return HERO_AILMENTS.some((a) => ailmentCondition(a) === f.when && this.hasBuff(ailBuff(a)));
    }
  }

  private bossAlive(): boolean {
    const m = this.mon;
    for (let i = 0; i < m.n; i++) if (m.alive[i] && m.tier[i] === 3) return true;
    return false;
  }

  /** Bebe a poção da vaga: aplica cada efeito que o tipo tem (`potions.json`) e avisa a arena com o tipo. */
  private drink(f: Flask): void {
    const def = DATA.potionTypeById.get(f.type);
    if (!def) return;
    const h = this.hero;
    const s = this.stats;
    f.charges--;
    f.cd = def.cooldown;
    const buff = flaskBuff(def.id);
    const mods: Partial<Record<StatKey, number>> = { ...def.mods };
    if (def.lifeOverTime) {
      const total = s.life * def.lifeOverTime * (1 + s.mods.potionHealInc / 100);
      mods.lifeRegen = (mods.lifeRegen ?? 0) + total / def.duration;
    }
    if (def.furyFill !== undefined) h.fury = Math.max(h.fury, s.furyMax * def.furyFill);
    if (def.ward) { h.ward = s.life * def.ward; h.wardBuff = buff; }
    if (def.cure) this.cureHero();
    this.addBuff(buff, mods, def.duration);
    this.pushFx({ t: 'potion', x: h.x, y: h.y, kind: def.id });
  }

  inCombat(radius: number): boolean {
    const m = this.mon;
    for (let i = 0; i < m.n; i++) if (m.alive[i] && m.aggro[i] && this.heroDist(i) < radius) return true;
    return false;
  }

  private countNear(x: number, y: number, r: number): number {
    const m = this.mon;
    let c = 0;
    for (let i = 0; i < m.n; i++) if (m.alive[i] && Math.hypot(m.x[i] - x, m.y[i] - y) <= r + m.size[i] * 0.3) c++;
    return c;
  }

  private bossNear(r: number): boolean {
    const m = this.mon;
    for (let i = 0; i < m.n; i++) if (m.alive[i] && m.tier[i] >= 2 && this.heroDist(i) <= r) return true;
    return false;
  }

  private pickTarget(): number {
    const m = this.mon;
    const cur = this.hero.target;
    if (cur >= 0 && m.alive[cur]) return cur;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      const d = this.heroDist(i) - (m.aggro[i] ? 1.5 : 0);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  private tickHeroAi(): void {
    const h = this.hero;
    h.moving = false;
    if (h.leap) { this.tickLeap(); return; }
    if (h.channel) { this.tickChannel(); return; }
    if (h.castT > 0) { h.castT -= DT; return; }
    h.castSkill = null;

    // Golpe marcado (depois do tempo de reação) ou poça no chão: sai pelo caminho mais curto.
    if (this.escapeDanger()) return;

    // Modo cauteloso: recua quando a vida está baixa e não há poção.
    if (this.ai.mode === 'cautious' && h.hp / this.stats.life < this.ai.potionAt && (h.potions === 0 || h.potionCd > 0)) {
      const t = this.pickTarget();
      if (t >= 0 && this.heroDist(t) < 3) {
        this.moveHero(h.x - (this.mon.x[t] - h.x), h.y - (this.mon.y[t] - h.y));
        return;
      }
    }

    const target = this.pickTarget();
    h.target = target;
    if (target < 0) return;
    const tx = this.mon.x[target];
    const ty = this.mon.y[target];
    const dist = this.heroDist(target);
    const tr = this.mon.size[target] * 0.35;

    for (const slot of this.ai.order) {
      const s = this.skills[slot];
      if (!s || s.def.shape === 'aura') continue;
      if ((h.cds[slot] ?? 0) > 0 || h.mana < s.mana || h.fury < s.furyMin) continue;
      if (!this.skillWanted(s, dist, tr)) continue;
      const inRange = this.skillInRange(s, dist, tr);
      if (!inRange) continue;
      this.cast(slot, s, target);
      return;
    }
    // Nenhuma skill pronta no alcance: aproxima-se do alvo.
    const main = this.skills[0];
    const reach = (main?.range ?? 1.4) + tr;
    if (dist > reach * 0.9) this.moveHero(tx, ty);
  }

  /**
   * Fuga dos avisos e das poças. Com um perigo só, sai em linha reta (como sempre foi). Se esse ponto cair em outro
   * aviso (anel, linha, chuva), procura o ponto livre mais perto em volta dela.
   */
  private escapeDanger(): boolean {
    const h = this.hero;
    const react = DATA.config.aiReactTime;
    const zones: { x: number; y: number; r: number }[] = [];
    for (const t of this.telegraphs) if (!t.fromHero && t.max - t.t >= react) zones.push(t);
    for (const z of this.hazards) zones.push(z);
    if (zones.length === 0) return false;
    const inside = (x: number, y: number): boolean => zones.some((z) => Math.hypot(x - z.x, y - z.y) < z.r + 0.3);
    const danger = zones.find((z) => Math.hypot(h.x - z.x, h.y - z.y) < z.r + 0.3);
    if (!danger) return false;
    const d = Math.hypot(h.x - danger.x, h.y - danger.y) || 0.01;
    const ax = d > 0.05 ? (h.x - danger.x) / d : 1;
    const ay = d > 0.05 ? (h.y - danger.y) / d : 0;
    const sx = danger.x + ax * (danger.r + 0.8);
    const sy = danger.y + ay * (danger.r + 0.8);
    if (zones.length === 1 || !inside(clamp(sx, 1.5, 18.5), clamp(sy, 2.6, 10.4))) { this.moveHero(sx, sy); return true; }
    for (const step of [0.8, 1.4, 2.1, 3, 4.2]) {
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = clamp(h.x + Math.cos(a) * step, 1.5, 18.5);
        const y = clamp(h.y + Math.sin(a) * step, 2.6, 10.4);
        if (inside(x, y)) continue;
        const dd = Math.hypot(x - h.x, y - h.y);
        if (dd < bestD) { bestD = dd; best = { x, y }; }
      }
      if (best) { this.moveHero(best.x, best.y); return true; }
    }
    this.moveHero(sx, sy);
    return true;
  }

  private skillWanted(s: ResolvedSkill, dist: number, tr: number): boolean {
    switch (s.def.kind) {
      case 'main': return true;
      // A Febre custa vida: só com a vida acima do piso dela.
      case 'buff': return this.inCombat(6) && !this.hasBuff(s.def.id) && this.hero.hp / this.stats.life >= s.minLifeFrac;
      case 'area': {
        if (s.def.shape === 'leap') return this.leapPoint(s) !== null;
        const r = s.def.shape === 'wave' ? s.length * 0.6 : s.radius * this.stats.areaMult;
        return this.countNear(this.hero.x, this.hero.y, Math.max(r, 1.5)) >= s.minEnemies || this.bossNear(Math.max(r, 1.6) + tr);
      }
      case 'ultimate':
        if (s.def.shape === 'buff' && this.hasBuff(s.def.id)) return false;
        return this.bossNear(4) || this.countNear(this.hero.x, this.hero.y, 4) >= DATA.config.ultimatePack || (dist < 3 && this.mon.tier[this.hero.target] >= 1);
    }
  }

  private skillInRange(s: ResolvedSkill, dist: number, tr: number): boolean {
    switch (s.def.shape) {
      case 'melee':
      case 'slam': return dist <= s.range + tr;
      case 'nova': return dist <= s.radius * this.stats.areaMult + tr;
      case 'wave': return dist <= s.length * 0.8 + tr;
      case 'projectile': return dist <= s.range * 0.8;
      case 'leap': return true;
      case 'buff': return true;
      case 'aura': return false;
    }
  }

  private isUltimate(skillId: string | null): boolean {
    return skillId !== null && DATA.skillById.get(skillId)?.kind === 'ultimate';
  }

  /**
   * Pira Adormecida: a suprema detona todas as brasas guardadas juntas. Cada uma explode no lugar do abate com `eff` do
   * golpe da skill principal, `morePer` mais por brasa guardada. Os acertos são da suprema (o que morrer não vira brasa e
   * dispara os gatilhos de abate).
   */
  private detonateBank(ult: ResolvedSkill): void {
    const v = this.stats.vow.bank;
    if (!v || this.bank.length === 0) return;
    const main = this.skills[0];
    const base = main ? this.hitPk(main, {}) : { phys: 1, fire: 0, cold: 0, light: 0 };
    const pk = scalePk(base, v.eff * (1 + v.morePer * this.bank.length));
    const r = v.radius * this.stats.areaMult;
    const el = mainTypeOf(pk);
    const m = this.mon;
    const org: TrigOrigin = { depth: 0, coef: 1, chain: this.trig.newChain(), rootSkill: ult.def.id, addAilment: undefined, by: 'node:vow_banked_ember' };
    for (const b of this.bank) {
      this.pushFx({ t: 'trig', e: 'pyre', x: b.x, y: b.y, r, d: 0, el });
      for (let k = 0; k < m.n; k++) {
        if (!m.alive[k] || Math.hypot(m.x[k] - b.x, m.y[k] - b.y) > r + m.size[k] * 0.3) continue;
        this.origin = org;
        this.hitMonster(k, pk, null, true);
        this.origin = null;
      }
    }
    this.bank = [];
  }

  /** Usa a skill do slot no alvo (a IA chama; os testes também). */
  cast(slot: number, s: ResolvedSkill, target: number): void {
    const h = this.hero;
    if (s.def.kind === 'ultimate') this.detonateBank(s);
    const st = this.stats;
    const tx = this.mon.x[target];
    const ty = this.mon.y[target];
    h.face = Math.atan2(ty - h.y, tx - h.x);
    h.mana -= s.mana;
    h.cds[slot] = s.cooldown * (1 - st.cdr / 100);
    const at = attackTime(st, s);
    h.castT = at;
    h.castMax = at;
    h.castSkill = s.def.id;
    this.hooks.onCast(s.def.id);
    let furyConsumed = 0;
    if (s.furyCost > 0) {
      furyConsumed = Math.min(h.fury, s.furyCost);
      h.fury -= furyConsumed;
    }
    h.fury = Math.min(st.furyMax, h.fury + s.furyGain);
    const furyHigh = h.fury >= 50;
    const area = st.areaMult;
    const el = s.convert?.to;
    // Grito de Batalha: os próximos golpes de ataque saem fortalecidos.
    let extraMore = 0;
    if (h.empowerHits > 0 && s.def.tags.includes('attack')) { extraMore += h.empowerMore; h.empowerHits--; }
    if (s.frenzy > 0) this.addBuff('frenzy', { attackSpeedInc: s.frenzyAs }, s.frenzy);
    if (s.undying > 0) h.undyingT = s.undying;
    switch (s.def.shape) {
      case 'melee': {
        h.attackCount++;
        const combo = s.comboEvery > 0 && h.attackCount % s.comboEvery === 0;
        const hitList = this.nearestTargets(target, s.range + 0.6, s.targets);
        const pk = this.hitPk(s, { furyConsumed, furyHigh, extraMore: extraMore + (combo ? s.comboMore : 0) });
        // Os últimos da lista são os que só a Corrente alcançou.
        hitList.forEach((i, k) => {
          this.chainHit = k >= s.targets - s.addedTargets;
          this.hitMonster(i, pk, s, true);
          this.chainHit = false;
        });
        // Revide: acertar arma a defesa; o próximo golpe recebido em `riposteWindow` s é revidado.
        if (s.riposteWindow > 0 && h.riposteCdT <= 0) h.riposteT = s.riposteWindow;
        if (s.splash > 0) {
          const r = s.splash * area;
          for (let i = 0; i < this.mon.n; i++) {
            if (!this.mon.alive[i] || hitList.includes(i)) continue;
            if (Math.hypot(this.mon.x[i] - tx, this.mon.y[i] - ty) <= r) this.hitMonster(i, scalePk(pk, 0.6), s, true);
          }
        }
        if (s.fissure > 0) this.ground.push({ x: tx - 0.7, y: ty, x2: tx + 0.7, y2: ty, w: 1.1, dps: packetTotal(pk) * s.fissure, t: 3 + s.fissureDur });
        this.pushCast(s, { x: h.x, y: h.y, a: h.face, r: s.range, len: 0, w: s.splash * area, el, big: combo });
        if (s.projectileEvery > 0 && h.attackCount % s.projectileEvery === 0) {
          this.fireProjectiles(slot, s, h.face, 1, scalePk(pk, 0.8));
        }
        break;
      }
      case 'nova': {
        h.channel = { slot, pulses: s.pulses, t: 0 };
        h.castT = 0;
        this.pushCast(s, { x: h.x, y: h.y, a: h.face, r: s.radius * area, len: s.pulses * s.pulseInterval, w: 0, el });
        if (s.pull) this.pullMonsters(s.radius * area * 1.6);
        if (s.tornado > 0) this.releaseTornadoes(slot, s, this.hitPk(s, { furyHigh, extraMore }));
        break;
      }
      case 'wave': {
        const pk = this.hitPk(s, { furyConsumed, furyHigh, extraMore });
        const spreadA = [0, -0.45, 0.45].slice(0, s.waves);
        for (const da of spreadA) {
          const a = h.face + da;
          const len = s.length;
          const w = s.width * area;
          for (let i = 0; i < this.mon.n; i++) {
            if (!this.mon.alive[i]) continue;
            if (inLine(h.x, h.y, a, len, w + this.mon.size[i] * 0.3, this.mon.x[i], this.mon.y[i])) this.hitMonster(i, pk, s, true);
          }
          if (s.fissure > 0) {
            this.ground.push({ x: h.x, y: h.y, x2: h.x + Math.cos(a) * len, y2: h.y + Math.sin(a) * len, w, dps: packetTotal(pk) * s.fissure, t: 3 + s.fissureDur });
          }
          this.pushCast(s, { x: h.x, y: h.y, a, r: 0, len, w, el });
        }
        break;
      }
      case 'slam': {
        const pk = this.hitPk(s, { furyConsumed, furyHigh, extraMore });
        const r = s.radius * area;
        this.slamAt(tx, ty, r, pk, s);
        for (let k = 0; k < s.aftershocks; k++) {
          this.telegraphs.push({ x: tx, y: ty, r: r + 1 + k * 0.6, t: 0.5 * (k + 1), max: 0.5 * (k + 1), dmg: packetTotal(pk) * 0.5, type: 'phys', kind: 'hero', tier: 'normal', fromHero: true });
        }
        this.pushCast(s, { x: tx, y: ty, a: h.face, r, len: 0, w: 0, el });
        break;
      }
      case 'projectile': {
        const pk = this.hitPk(s, { furyConsumed, furyHigh, extraMore });
        this.fireProjectiles(slot, s, h.face, s.projectiles, pk);
        this.pushCast(s, { x: h.x, y: h.y, a: h.face, r: 0, len: s.range, w: s.spread, el });
        break;
      }
      case 'leap': {
        const p = this.leapPoint(s) ?? { x: tx, y: ty };
        h.castT = 0;
        h.castSkill = null;
        this.startLeap(slot, s, p.x, p.y, s.leapChain);
        break;
      }
      case 'buff': {
        const mods: Partial<Record<StatKey, number>> = {};
        for (const [k, v] of Object.entries(s.def.mods ?? {})) if (v) mods[k as StatKey] = v[0] + v[1] * (s.rank - 1);
        for (const [k, v] of Object.entries(s.modAdds)) mods[k as StatKey] = (mods[k as StatKey] ?? 0) + (v ?? 0);
        // Febre com o Pacto (marco do rank 4): paga parte da vida atual.
        if (s.lifeCost > 0) h.hp = Math.max(1, h.hp - h.hp * s.lifeCost);
        this.addBuff(s.def.id, mods, s.duration);
        if (s.stackMax > 0) {
          const b = h.buffs.find((x) => x.id === s.def.id);
          if (b) { b.base = { ...mods }; b.stacks = 0; b.mods = { ...mods }; this.recomputeStats(); }
        }
        if (s.furyGrant > 0) h.fury = Math.min(this.stats.furyMax, h.fury + s.furyGrant);
        if (s.furyFull) h.fury = this.stats.furyMax;
        if (s.empowerHits > 0) { h.empowerHits = s.empowerHits; h.empowerMore = s.empowerMore; }
        if (s.awakenStun > 0) {
          for (let i = 0; i < this.mon.n; i++) {
            if (!this.mon.alive[i] || this.heroDist(i) > 3 * this.stats.areaMult) continue;
            this.mon.stun[i] = Math.max(this.mon.stun[i], this.mon.tier[i] === 3 ? s.awakenStun * 0.3 : s.awakenStun);
          }
        }
        this.cryEffects(s);
        this.pushCast(s, { x: h.x, y: h.y, a: h.face, r: 2.5, len: 0, w: 0 });
        break;
      }
      case 'aura':
        break;
    }
  }

  private tickChannel(): void {
    const h = this.hero;
    const ch = h.channel;
    if (!ch) return;
    const s = this.skills[ch.slot];
    if (!s) { h.channel = null; return; }
    h.castSkill = s.def.id;
    ch.t -= DT;
    if (ch.t <= 0) {
      const r = s.radius * this.stats.areaMult;
      const pk = this.hitPk(s, { furyHigh: h.fury >= 50 });
      for (let i = 0; i < this.mon.n; i++) {
        if (this.mon.alive[i] && this.heroDist(i) <= r + this.mon.size[i] * 0.3) this.hitMonster(i, pk, s, true);
      }
      ch.pulses--;
      ch.t = s.pulseInterval;
      if (ch.pulses <= 0) { h.channel = null; h.castSkill = null; }
    }
  }

  /** Dano de um acerto da skill com o momento atual (Marca Desperta ativa converte parte em fogo ou raio). */
  private hitPk(s: ResolvedSkill, ctx: HitContext = {}): DmgPacket {
    return hitDamage(this.stats, s, { ...ctx, convert: this.modeSkill()?.modeConvert ?? null });
  }

  /** A skill de transformação ativa agora (Marca Desperta), se houver. */
  private modeSkill(): ResolvedSkill | null {
    for (const s of this.skills) if (s && s.modeConvert && this.hasBuff(s.def.id)) return s;
    return null;
  }

  /** Para os testes: o golpe principal agora (com o modo, se ativo). */
  mainHitForTest(): DmgPacket {
    const main = this.skills[0];
    return main ? this.hitPk(main, {}) : { phys: 0, fire: 0, cold: 0, light: 0 };
  }

  /**
   * Para onde o Salto iria agora: só quando nada está perto (o salto fecha distância, não foge da luta) e há um grupo,
   * ou um elite/raro/chefe, entre `leapMin` e o alcance. Vale o ponto com mais inimigos em volta (empate: o mais perto).
   */
  private leapPoint(s: ResolvedSkill): { x: number; y: number } | null {
    const m = this.mon;
    const r = s.radius * this.stats.areaMult;
    let nearest = Infinity;
    for (let i = 0; i < m.n; i++) if (m.alive[i]) nearest = Math.min(nearest, this.heroDist(i));
    if (nearest < s.leapMin) return null;
    let best = -1;
    let bestN = 0;
    let bestD = Infinity;
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      const d = this.heroDist(i);
      if (d < s.leapMin || d > s.range) continue;
      const n = this.countNear(m.x[i], m.y[i], r);
      if (n < s.minEnemies && m.tier[i] < 1) continue;
      if (n > bestN || (n === bestN && d < bestD)) { best = i; bestN = n; bestD = d; }
    }
    if (best < 0) return null;
    // Cai um pouco antes do alvo (não dentro dele), dentro da sala e fora dos pilares.
    const dx = m.x[best] - this.hero.x;
    const dy = m.y[best] - this.hero.y;
    const d = Math.max(0.01, Math.hypot(dx, dy));
    const p = { x: clamp(m.x[best] - (dx / d) * 0.6, 1.3, 18.7), y: clamp(m.y[best] - (dy / d) * 0.6, 2.4, 10.6) };
    this.pushOutOfObstacles(p, DATA.config.heroRadius);
    return p;
  }

  private startLeap(slot: number, s: ResolvedSkill, x: number, y: number, chain: number): void {
    const h = this.hero;
    h.face = Math.atan2(y - h.y, x - h.x);
    h.leap = { fx: h.x, fy: h.y, tx: x, ty: y, t: 0, max: s.leapTime, slot, chain };
    this.pushCast(s, { skill: 'leap', x: h.x, y: h.y, a: h.face, r: s.radius * this.stats.areaMult, len: Math.hypot(x - h.x, y - h.y), w: 0, el: s.convert?.to });
  }

  /** Salto no ar: a heroína anda em linha até o ponto e, ao cair, acerta todos em volta. */
  private tickLeap(): void {
    const h = this.hero;
    const L = h.leap;
    if (!L) return;
    const s = this.skills[L.slot];
    L.t += DT;
    const k = Math.min(1, L.t / L.max);
    h.x = L.fx + (L.tx - L.fx) * k;
    h.y = L.fy + (L.ty - L.fy) * k;
    h.moving = false;
    if (k < 1) return;
    h.leap = null;
    if (!s) return;
    const r = s.radius * this.stats.areaMult;
    const pk = this.hitPk(s, { furyHigh: h.fury >= 50 });
    let hits = 0;
    for (let i = 0; i < this.mon.n; i++) {
      if (!this.mon.alive[i] || Math.hypot(this.mon.x[i] - h.x, this.mon.y[i] - h.y) > r + this.mon.size[i] * 0.3) continue;
      this.hitMonster(i, pk, s, true);
      hits++;
    }
    if (s.furyPerHit > 0) h.fury = Math.min(this.stats.furyMax, h.fury + s.furyPerHit * hits);
    if (s.fissure > 0) this.ground.push({ x: h.x - r * 0.7, y: h.y, x2: h.x + r * 0.7, y2: h.y, w: r * 0.5, dps: packetTotal(pk) * s.fissure, t: 3 + s.fissureDur });
    this.pushCast(s, { skill: 'leap_land', x: h.x, y: h.y, a: h.face, r, len: 0, w: s.fissure > 0 ? r : 0, el: s.convert?.to });
    if (L.chain > 0) {
      const next = this.leapPoint(s);
      if (next) this.startLeap(L.slot, s, next.x, next.y, L.chain - 1);
    }
  }

  /** Revide: fere quem bateu (ou o mais perto), ou todos em volta com o marco do rank 5. */
  private riposte(src: number): void {
    const h = this.hero;
    const s = this.skills.find((x) => x && x.riposteWindow > 0) ?? null;
    h.riposteT = 0;
    if (!s) return;
    h.riposteCdT = s.riposteCd;
    const m = this.mon;
    const reach = 2.5;
    let target = src >= 0 && m.alive[src] && this.heroDist(src) < reach ? src : -1;
    if (target < 0) {
      let bd = reach;
      for (let i = 0; i < m.n; i++) if (m.alive[i] && this.heroDist(i) < bd) { bd = this.heroDist(i); target = i; }
    }
    const aoe = s.ripAoe * this.stats.areaMult;
    const list: number[] = [];
    if (aoe > 0) { for (let i = 0; i < m.n; i++) if (m.alive[i] && this.heroDist(i) <= aoe + m.size[i] * 0.3) list.push(i); }
    else if (target >= 0) list.push(target);
    if (list.length === 0) return;
    const pk = scalePk(this.hitPk(s, { furyHigh: h.fury >= 50 }), s.riposteEff);
    const a = target >= 0 ? Math.atan2(m.y[target] - h.y, m.x[target] - h.x) : h.face;
    for (const i of list) {
      this.hitMonster(i, pk, s, true);
      if (s.ripStun > 0 && m.alive[i] && m.tier[i] < 3) m.stun[i] = Math.max(m.stun[i], s.ripStun);
    }
    this.hooks.onCast('riposte_counter');
    this.pushCast(s, { skill: 'riposte_counter', x: h.x, y: h.y, a, r: aoe > 0 ? aoe : s.range, len: 0, w: aoe, el: s.convert?.to });
  }

  /** Fim de um buff de skill: a Febre do rank 10 cura por acúmulo; a Marca explode em volta. */
  private onBuffEnd(id: string): void {
    const s = this.skills.find((x) => x?.def.id === id);
    if (!s) return;
    const h = this.hero;
    const b = h.buffs.find((x) => x.id === id);
    if (s.healPerStack > 0 && b?.stacks && h.hp > 0) {
      const heal = this.stats.life * s.healPerStack * b.stacks;
      h.hp = Math.min(this.stats.life, h.hp + heal);
      this.pushFx({ t: 'heal', x: h.x, y: h.y, v: Math.round(heal) });
    }
    if (s.endEff > 0 && this.phase === 'fight') {
      const main = this.skills[0];
      if (!main) return;
      const pk = scalePk(hitDamage(this.stats, main, { convert: s.modeConvert }), s.endEff);
      const r = s.endRadius * this.stats.areaMult;
      this.slamAt(h.x, h.y, r, pk, null);
      this.pushCast(s, { skill: 'awaken_end', x: h.x, y: h.y, a: h.face, r, len: 0, w: 0, el: s.modeConvert?.to });
    }
  }

  private nearestTargets(primary: number, range: number, n: number): number[] {
    const list = [primary];
    if (n <= 1) return list;
    const cand: { i: number; d: number }[] = [];
    for (let i = 0; i < this.mon.n; i++) {
      if (i === primary || !this.mon.alive[i]) continue;
      const d = this.heroDist(i);
      if (d <= range) cand.push({ i, d });
    }
    cand.sort((a, b) => a.d - b.d);
    for (const c of cand.slice(0, n - 1)) list.push(c.i);
    return list;
  }

  private pullMonsters(r: number): void {
    for (let i = 0; i < this.mon.n; i++) {
      if (!this.mon.alive[i] || this.mon.tier[i] === 3) continue;
      const d = this.heroDist(i);
      if (d > 0.9 && d < r) {
        const k = (d - 0.9) / d;
        this.mon.x[i] -= (this.mon.x[i] - this.hero.x) * k * 0.7;
        this.mon.y[i] -= (this.mon.y[i] - this.hero.y) * k * 0.7;
      }
    }
  }

  private slamAt(x: number, y: number, r: number, pk: DmgPacket, s: ResolvedSkill | null): void {
    for (let i = 0; i < this.mon.n; i++) {
      if (!this.mon.alive[i]) continue;
      if (Math.hypot(this.mon.x[i] - x, this.mon.y[i] - y) <= r + this.mon.size[i] * 0.3) {
        this.hitMonster(i, pk, s, true);
        if (s && s.stunAll > 0 && this.mon.alive[i]) this.mon.stun[i] = Math.max(this.mon.stun[i], this.mon.tier[i] === 3 ? s.stunAll * 0.3 : s.stunAll);
      }
    }
  }

  /** Tornado: redemoinhos que saem andando em direções espalhadas e atravessam todos. */
  private releaseTornadoes(slot: number, s: ResolvedSkill, pk: DmgPacket): void {
    const base = this.rng.next() * Math.PI * 2;
    for (let k = 0; k < s.tornado; k++) {
      const a = base + (k * Math.PI * 2) / s.tornado;
      this.proj.push({
        x: this.hero.x, y: this.hero.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, dist: 0, max: 6,
        slot, hits: new Set(), pierce: 99, returning: false, back: false, pk: scalePk(pk, 0.7), look: 1, el: s.convert?.to ?? 'phys',
      });
    }
  }

  /** Efeitos do grito nos monstros em volta: sangrar, choque ou intimidar (causam menos dano enquanto o buff dura). */
  private cryEffects(s: ResolvedSkill): void {
    if (!s.cryBleed && !s.cryShock && s.cryWeak <= 0) return;
    const main = this.skills[0];
    const pk = main ? hitDamage(this.stats, main, {}) : { phys: 1, fire: 0, cold: 0, light: 0 };
    const none = { bleed: 0, ignite: 0, shock: 0, freeze: 0 };
    for (let i = 0; i < this.mon.n; i++) {
      if (!this.mon.alive[i] || this.heroDist(i) > 3.5) continue;
      if (s.cryBleed) applyAilments(this.mon, i, { phys: pk.phys + pk.fire + pk.cold + pk.light, fire: 0, cold: 0, light: 0 }, { ...none, bleed: 1, bleedStacks: this.stats.bleedMaxStacks }, () => 0);
      if (s.cryShock) applyAilments(this.mon, i, { phys: 0, fire: 0, cold: 0, light: 1 }, { ...none, shock: 1 }, () => 0);
      if (s.cryWeak > 0) { this.mon.weakT[i] = s.duration; this.mon.weakAmt[i] = s.cryWeak; }
    }
  }

  /** Aura com onda (Explosão de Ferro): a cada N s, dano em volta da heroína. */
  private tickAuraPulse(): void {
    const aura = this.skills.find((sk) => sk && sk.pulseEvery > 0);
    if (!aura || this.phase !== 'fight') return;
    const h = this.hero;
    h.pulseT -= DT;
    if (h.pulseT > 0) return;
    h.pulseT = aura.pulseEvery;
    const main = this.skills[0];
    if (!main || !this.inCombat(3)) return;
    const pk = scalePk(hitDamage(this.stats, main, {}), aura.pulseEff);
    const r = 2.4 * this.stats.areaMult;
    this.slamAt(h.x, h.y, r, pk, null);
    this.pushFx({ t: 'slam', x: h.x, y: h.y, r, dt: 'phys' });
  }

  private fireProjectiles(slot: number, s: ResolvedSkill, angle: number, count: number, pk: DmgPacket): void {
    const spread = (s.spread * Math.PI) / 180;
    for (let k = 0; k < count; k++) {
      const a = count === 1 ? angle : angle - spread / 2 + (spread * k) / (count - 1);
      this.proj.push({
        x: this.hero.x, y: this.hero.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, dist: 0, max: s.range,
        slot, hits: new Set(), pierce: Math.max(1, s.pierce || 1), returning: s.returning, back: false, pk,
        look: s.def.shape === 'projectile' ? 0 : 2, el: s.convert?.to ?? 'phys',
      });
    }
  }

  /**
   * Aplica um acerto do herói no monstro i. `src` nomeia golpes derivados para o coeficiente dos gatilhos (espinhos e
   * reflexo têm 0); um acerto de efeito de gatilho vem com `this.origin`.
   */
  hitMonster(i: number, pk: DmgPacket, s: ResolvedSkill | null, canCrit: boolean, src?: string): void {
    const m = this.mon;
    if (!m.alive[i]) return;
    const st = this.stats;
    const org = this.origin;
    const crit = canCrit && this.rng.chance(Math.min(DATA.progression.caps.crit, st.critChance * (1 + (s?.critMore ?? 0))) / 100);
    const low = m.hp[i] / m.maxHp[i] < (s?.executeMoreBelow ?? 0);
    // Armadura só no físico, resistência por elemento; depois crítico, execução, choque e variação (regra 3).
    const dealt = mitigate(pk, m.dr[i], { fire: m.resFire[i] - st.pen.fire, cold: m.resCold[i] - st.pen.cold, light: m.resLight[i] - st.pen.light });
    const ailing = m.bleedT[i] > 0 || m.burnT[i] > 0 || m.chillStacks[i] > 0 || m.shockStacks[i] > 0 || m.freezeT[i] > 0;
    const k = (crit ? st.critMulti / 100 : 1) * (low && s?.executeMore ? 1 + s.executeMore : 1) * takenMult(m, i) * (0.85 + this.rng.next() * 0.3)
      * (m.tier[i] === 3 ? st.bossDamageMult * (1 + (s?.bossMore ?? 0)) : 1) * (ailing ? st.ailingDamageMult : 1) * this.wardMult(i);
    for (const t of ['phys', 'fire', 'cold', 'light'] as const) dealt[t] *= k;
    let dmg = packetTotal(dealt);
    if (dmg < 0.1) dmg = 0.1;
    m.hp[i] -= dmg;
    m.flash[i] = 0.12;
    if (!m.aggro[i]) this.aggroPack(m.pack[i]);
    const mainType: DmgType = pk.phys >= Math.max(pk.fire, pk.cold, pk.light) ? 'phys' : pk.fire >= Math.max(pk.cold, pk.light) ? 'fire' : pk.cold >= pk.light ? 'cold' : 'light';
    if (org) this.addTrigNumber(i, dmg, crit, mainType, org.depth);
    else {
      const fx: FrameFx = { t: 'hit', x: m.x[i], y: m.y[i], v: Math.round(dmg), crit, dt: mainType, who: 'm' };
      if (s?.insignias.length) {
        fx.ins = s.insignias;
        if (low && s.executeMore) fx.exec = true;
        if (this.chainHit) fx.extra = true;
      }
      this.pushFx(fx);
    }
    // Acerto de efeito: roubo de vida, Fúria e chance de doença vêm multiplicados pelo coeficiente.
    const k2 = org ? org.coef : 1;
    const leech = st.noLeech ? 0 : (st.leech + (s?.leech ?? 0)) / 100 * k2;
    if (leech > 0) this.hero.hp = Math.min(st.life, this.hero.hp + dmg * leech);
    this.hero.fury = Math.min(st.furyMax, this.hero.fury + st.furyOnHit * k2);
    const chances = ailmentChances(st, s);
    const mode = s ? this.modeSkill() : null;
    if (mode) { chances.ignite += mode.modeIgnite; chances.shock += mode.modeShock; }
    if (org) {
      chances.bleed = chances.bleed * k2 + (org.addAilment?.bleed ?? 0);
      chances.ignite = chances.ignite * k2 + (org.addAilment?.ignite ?? 0);
      chances.shock = chances.shock * k2 + (org.addAilment?.shock ?? 0);
      chances.freeze = chances.freeze * k2 + (org.addAilment?.freeze ?? 0);
    }
    const applied = applyAilments(m, i, dealt, chances, () => this.rng.next());
    if (s && s.vuln > 0 && m.alive[i]) { m.vulnT[i] = s.vulnDur; m.vulnAmt[i] = Math.max(m.vulnAmt[i], s.vuln); }
    if (s) {
      if (s.stunChance > 0 && this.rng.chance(s.stunChance) && m.tier[i] < 3) m.stun[i] = Math.max(m.stun[i], s.stunDuration);
      if (s.executeBelow > 0 && m.tier[i] < 3 && m.hp[i] / m.maxHp[i] < s.executeBelow) m.hp[i] = 0;
    }
    let ctx: { depth: number; coef: number; chain: number; rootSkill: string | null } | undefined;
    if (this.trig.active) {
      ctx = org ? { depth: org.depth, coef: org.coef, chain: org.chain, rootSkill: org.rootSkill }
        : { depth: 0, coef: TriggerRuntime.skillCoef(src ?? s?.def.id ?? null), chain: this.trig.newChain(), rootSkill: s?.def.id ?? null };
      if (ctx.coef > 0) {
        this.emitEvent('hit', i, ctx.depth, ctx.coef, ctx.chain, ctx.rootSkill, pk);
        if (crit) this.emitEvent('crit', i, ctx.depth, ctx.coef, ctx.chain, ctx.rootSkill, pk);
        if (applied & APPLIED.ignite) this.emitEvent('ignite', i, ctx.depth, ctx.coef, ctx.chain, ctx.rootSkill, pk);
        if (applied & APPLIED.shock) this.emitEvent('shock', i, ctx.depth, ctx.coef, ctx.chain, ctx.rootSkill, pk);
        if (applied & APPLIED.freeze) this.emitEvent('freeze', i, ctx.depth, ctx.coef, ctx.chain, ctx.rootSkill, pk);
      }
    }
    if (m.hp[i] <= 0) this.kill(i, ctx, org ? org.by : src ?? (s ? `skill:${s.def.id}` : undefined));
  }

  // ─────────────────────────────── gatilhos ───────────────────────────────

  /** Doenças do monstro agora, na máscara das condições (`AIL_BIT`). */
  private ailMask(i: number): number {
    const m = this.mon;
    return (m.bleedT[i] > 0 ? AIL_BIT.bleed : 0) | (m.burnT[i] > 0 ? AIL_BIT.burn : 0) | (m.chillStacks[i] > 0 ? AIL_BIT.chill : 0)
      | (m.freezeT[i] > 0 ? AIL_BIT.frozen : 0) | (m.shockStacks[i] > 0 ? AIL_BIT.shock : 0);
  }

  /** Emite um evento com os dados do alvo (ou de quem bateu, no bloqueio). */
  private emitEvent(on: TrigEvent['on'], i: number, depth: number, coef: number, chain: number, rootSkill: string | null, pk: DmgPacket | null): void {
    if (!this.trig.listens(on)) return;
    const m = this.mon;
    const ok = i >= 0 && i < m.n;
    this.trig.emit({
      on, x: ok ? m.x[i]! : this.hero.x, y: ok ? m.y[i]! : this.hero.y, target: i, tier: ok ? m.tier[i]! : -1,
      ail: ok ? this.ailMask(i) : 0, victimMaxHp: on === 'kill' && ok ? m.maxHp[i]! : 0, pk, depth, coef, chain, rootSkill,
    });
  }

  private addTrigNumber(i: number, v: number, crit: boolean, dt: DmgType, d: number): void {
    const cur = this.trigNumbers.get(i);
    if (!cur) { this.trigNumbers.set(i, { v, crit, dt, d, x: this.mon.x[i]!, y: this.mon.y[i]! }); return; }
    if (v > cur.v) cur.dt = dt;
    cur.v += v;
    cur.crit ||= crit;
    cur.d = Math.max(cur.d, d);
  }

  /** Um número por monstro com a soma dos acertos de efeito do tick, o crítico e a maior profundidade. */
  private flushTrigNumbers(): void {
    for (const n of this.trigNumbers.values()) this.pushFx({ t: 'hit', x: n.x, y: n.y, v: Math.round(n.v), crit: n.crit, dt: n.dt, who: 'm', d: n.d });
    this.trigNumbers.clear();
  }

  /** `TrigHost`: o efeito do gatilho que disparou (geometria e dano; os acertos emitem os eventos da cadeia). */
  fire(f: TrigFire): void {
    const d = f.trigger.def;
    const ev = f.ev;
    const h = this.hero;
    if (d.effect === 'grant') {
      const g = d.grant;
      if (g.potion) this.grantCharges(g.potion);
      if (g.fury) h.fury = Math.min(this.stats.furyMax, h.fury + g.fury);
      if (g.heal && h.hp > 0) {
        const v = this.stats.life * g.heal;
        h.hp = Math.min(this.stats.life, h.hp + v);
        this.pushFx({ t: 'heal', x: h.x, y: h.y, v: Math.round(v) });
      }
      this.pushFx({ t: 'trig', e: 'grant', x: h.x, y: h.y, r: 0, d: 0, el: 'phys', src: d.id });
      return;
    }
    const org: TrigOrigin = { depth: f.depth, coef: f.coef, chain: ev.chain, rootSkill: ev.rootSkill, addAilment: d.addAilment, by: killSource(f.trigger.key) };
    if (d.effect === 'summon') {
      const sdef = DATA.triggers.summons.find((x) => x.id === d.summon);
      const mine = this.summons.filter((x) => x.trig === d.id).length;
      if (!sdef || mine >= d.max || this.summons.length >= DATA.triggers.rules.maxSummons) return;
      const dur = d.duration;
      this.summons.push({ x: ev.x, y: ev.y, kind: DATA.triggers.summons.indexOf(sdef), t: dur, max: dur, cd: 0, trig: d.id, org, def: sdef });
      this.pushFx({ t: 'trig', e: 'summon', x: ev.x, y: ev.y, r: 0, d: f.depth, el: 'phys', src: d.id });
      return;
    }
    const pk = this.trigPacket(d.dmg, ev);
    const el = mainTypeOf(pk);
    if (d.effect === 'shards') {
      // Leque radial a partir do ponto; cada estilhaço atravessa `pierce` monstros e leva a cadeia.
      const sp = d.speed;
      for (let k = 0; k < d.count; k++) {
        const a = (k / d.count) * Math.PI * 2;
        this.proj.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dist: 0, max: d.range, slot: -1, hits: new Set(ev.target >= 0 ? [this.mon.id[ev.target]!] : []),
          pierce: d.pierce + 1, returning: false, back: false, pk, look: 2, el, org });
      }
      this.pushFx({ t: 'trig', e: 'shards', x: ev.x, y: ev.y, r: d.range, d: f.depth, el, src: d.id });
      return;
    }
    if (d.effect === 'embers') {
      const r = d.radius * this.stats.areaMult;
      this.embers.push({ x: ev.x, y: ev.y, r, t: d.duration, next: 1, pk, org });
      this.pushFx({ t: 'trig', e: 'embers', x: ev.x, y: ev.y, r, d: f.depth, el, src: d.id });
      return;
    }
    const targets: number[] = [];
    const m = this.mon;
    if (d.effect === 'arc') {
      const pts = [ev.x, ev.y];
      let x = ev.x;
      let y = ev.y;
      for (let j = 0; j < d.jumps; j++) {
        let best = -1;
        let bestD = d.range;
        for (let k = 0; k < m.n; k++) {
          if (!m.alive[k] || targets.includes(k) || k === ev.target) continue;
          const dist = Math.hypot(m.x[k] - x, m.y[k] - y);
          if (dist <= bestD) { bestD = dist; best = k; }
        }
        if (best < 0 || !f.firstHit(best)) break;
        targets.push(best);
        x = m.x[best]!; y = m.y[best]!;
        pts.push(x, y);
      }
      this.pushFx({ t: 'trig', e: 'arc', x: ev.x, y: ev.y, r: d.range, d: f.depth, el, pts, src: d.id });
    } else {
      const r = d.radius * this.stats.areaMult;
      for (let k = 0; k < m.n; k++) {
        if (!m.alive[k]) continue;
        if (Math.hypot(m.x[k] - ev.x, m.y[k] - ev.y) > r + m.size[k] * 0.3) continue;
        if (f.firstHit(k)) targets.push(k);
      }
      if (targets.length > 0) {
        if (d.fx) this.pushFx({ t: 'cast', skill: d.fx, x: ev.x, y: ev.y, a: 0, r, len: 0, w: 0 });
        else this.pushFx({ t: 'trig', e: d.effect, x: ev.x, y: ev.y, r, d: f.depth, el, src: d.id });
      }
    }
    for (const k of targets) {
      if (!m.alive[k]) continue;
      if (d.dmg.apply === 'ailmentOnly') {
        // Só a doença do pacote (o estouro da Febre): chances do efeito × coeficiente, sem dano e sem o sorteio do combate.
        const ch = { bleed: d.addAilment?.bleed ?? 0, ignite: d.addAilment?.ignite ?? 0, shock: d.addAilment?.shock ?? 0, freeze: d.addAilment?.freeze ?? 0, bleedStacks: this.stats.bleedMaxStacks };
        applyAilments(m, k, pk, ch, () => this.trig.rng.next());
        continue;
      }
      this.origin = org;
      this.hitMonster(k, pk, null, d.dmg.canCrit && d.dmg.from !== 'victimLife');
      this.origin = null;
      if (d.effect === 'shockwave' && m.alive[k] && d.stun > 0) m.stun[k] = Math.max(m.stun[k], m.tier[k] === 3 ? d.stun * 0.3 : d.stun);
    }
  }

  /** Pacote do efeito: a origem (principal, o acerto ou a vida de quem morreu) × `eff`, convertido se pedir. */
  private trigPacket(dmg: { from: 'main' | 'hit' | 'victimLife'; eff: number; type?: DmgType | undefined }, ev: TrigEvent): DmgPacket {
    const main = this.skills[0];
    let pk: DmgPacket = dmg.from === 'main' ? (main ? this.hitPk(main, {}) : { phys: 1, fire: 0, cold: 0, light: 0 })
      : dmg.from === 'hit' ? (ev.pk ?? { phys: 0, fire: 0, cold: 0, light: 0 })
        : { phys: ev.victimMaxHp, fire: 0, cold: 0, light: 0 };
    // Dano de gatilho (aumentado próprio, `triggerDamageInc`) e o "mais" por elo do Voto Ruína em Cadeia.
    const v = this.stats.vow;
    pk = scalePk(pk, dmg.eff * (1 + this.stats.mods.triggerDamageInc / 100) * Math.pow(1 + v.perLinkMore, ev.depth));
    if (dmg.type) {
      const tot = packetTotal(pk);
      pk = { phys: 0, fire: 0, cold: 0, light: 0, [dmg.type]: tot };
    }
    return pk;
  }

  /** Brasas: a cada segundo, um acerto (dano por segundo × 1 s) em quem está no círculo. */
  private tickEmbers(): void {
    const keep: Embers[] = [];
    const m = this.mon;
    for (const e of this.embers) {
      e.t -= DT;
      e.next -= DT;
      if (e.next <= 1e-9) {
        e.next += 1;
        for (let k = 0; k < m.n; k++) {
          if (!m.alive[k] || Math.hypot(m.x[k] - e.x, m.y[k] - e.y) > e.r + m.size[k] * 0.3) continue;
          this.origin = e.org;
          this.hitMonster(k, e.pk, null, false);
          this.origin = null;
        }
      }
      if (e.t > 1e-9) keep.push(e);
    }
    this.embers = keep;
  }

  /** Invocações: vão ao monstro vivo mais perto no alcance, acertam a cada `hitEvery` e, ao sumir, emitem a morte do lacaio. */
  private tickSummons(): void {
    const keep: Summon[] = [];
    const m = this.mon;
    for (const sm of this.summons) {
      sm.t -= DT;
      sm.cd = Math.max(0, sm.cd - DT);
      if (sm.t <= 1e-9) {
        if (this.trig.listens('minionDeath')) {
          this.trig.emit({ on: 'minionDeath', x: sm.x, y: sm.y, target: -1, tier: -1, ail: 0, victimMaxHp: 0, pk: null, depth: sm.org.depth, coef: sm.org.coef, chain: sm.org.chain, rootSkill: sm.org.rootSkill });
        }
        continue;
      }
      let best = -1;
      let bestD = sm.def.range;
      for (let k = 0; k < m.n; k++) {
        if (!m.alive[k]) continue;
        const dd = Math.hypot(m.x[k] - sm.x, m.y[k] - sm.y);
        if (dd <= bestD) { bestD = dd; best = k; }
      }
      if (best >= 0) {
        const step = Math.min(bestD, sm.def.speed * DT);
        if (bestD > 0.01) { sm.x += ((m.x[best] - sm.x) / bestD) * step; sm.y += ((m.y[best] - sm.y) / bestD) * step; }
        if (bestD <= 0.8 && sm.cd <= 0) {
          sm.cd = sm.def.hitEvery;
          this.origin = sm.org;
          this.hitMonster(best, this.trigPacket(sm.def.dmg, { on: 'hit', x: sm.x, y: sm.y, target: best, tier: 0, ail: 0, victimMaxHp: 0, pk: null, depth: sm.org.depth, coef: sm.org.coef, chain: sm.org.chain, rootSkill: sm.org.rootSkill }), null, true);
          this.origin = null;
        }
      }
      keep.push(sm);
    }
    this.summons = keep;
  }

  /** `TrigHost`: cadeia que terminou; a partir de 3 elos, o contador aparece na arena. */
  chainEnd(_chain: number, links: number, x: number, y: number): void {
    if (links >= 3) this.pushFx({ t: 'chain', x, y, n: links });
  }

  /**
   * Conta a morte na janela de 1 s (a mesma do `diversao.ts`); passou do recorde da Era, guarda para avisar no fim do tick,
   * no centro das mortes da janela (a última pode cair na borda do grupo).
   */
  private countBurst(x: number, y: number): void {
    this.burstQ.push(this.ticks);
    this.burstQx.push(x);
    this.burstQy.push(y);
    this.burstSx += x;
    this.burstSy += y;
    while (this.burstHead < this.burstQ.length && this.burstQ[this.burstHead]! <= this.ticks - DATA.config.tickRate) {
      this.burstSx -= this.burstQx[this.burstHead]!;
      this.burstSy -= this.burstQy[this.burstHead]!;
      this.burstHead++;
    }
    if (this.burstHead > 512) {
      this.burstQ = this.burstQ.slice(this.burstHead);
      this.burstQx = this.burstQx.slice(this.burstHead);
      this.burstQy = this.burstQy.slice(this.burstHead);
      this.burstHead = 0;
    }
    const n = this.burstQ.length - this.burstHead;
    if (n <= this.burstRecord) return;
    this.burstRecord = n;
    const first = n >= 20 && !this.first20;
    if (first) this.first20 = true;
    this.recordFx = { n, x: this.burstSx / n, y: this.burstSy / n, first20: first || (this.recordFx?.first20 ?? false) };
  }

  /** Um aviso de recorde por tick (com o maior número do tick), e o jogo guarda no save. */
  private flushRecord(): void {
    const r = this.recordFx;
    if (!r) return;
    this.recordFx = null;
    this.pushFx({ t: 'record', n: r.n, first20: r.first20, x: r.x, y: r.y });
    this.hooks.onBurstRecord?.(this, r.n, r.first20);
  }

  private aggroPack(pack: number): void {
    const m = this.mon;
    for (let k = 0; k < m.n; k++) if (m.alive[k] && m.pack[k] === pack) m.aggro[k] = 1;
  }

  /**
   * Mata o monstro i. `ctx` é a cadeia do golpe que matou (para o evento "ao matar"); sem ele, uma cadeia nova. `by`: quem
   * matou (vai no efeito `die`).
   */
  kill(i: number, ctx?: { depth: number; coef: number; chain: number; rootSkill: string | null }, by?: string): void {
    const m = this.mon;
    if (!m.alive[i]) return;
    const bank = this.stats.vow.bank;
    if (bank && !this.isUltimate(ctx?.rootSkill ?? null)) {
      // Pira Adormecida: fora da suprema o abate vira brasa guardada, e nada que dispara no abate funciona.
      if (this.bank.length < bank.max) {
        this.bank.push({ x: m.x[i]!, y: m.y[i]! });
        this.pushFx({ t: 'trig', e: 'bank', x: m.x[i]!, y: m.y[i]!, r: 0.4, d: 0, el: 'fire' });
      }
    } else if (this.trig.active) {
      const c = ctx ?? { depth: 0, coef: 1, chain: this.trig.newChain(), rootSkill: null };
      if (c.coef > 0) this.emitEvent('kill', i, c.depth, c.coef, c.chain, c.rootSkill, null);
    }
    m.alive[i] = 0;
    m.hp[i] = 0;
    this.kills++;
    if (m.event[i] === 0) { // enxame de evento (Ruptura) fica fora da medida
      const tierIdx = m.tier[i]!;
      this.ttk.sum[tierIdx] = (this.ttk.sum[tierIdx] ?? 0) + (m.hitAt[i]! < 0 ? 1 : this.ticks - m.hitAt[i]! + 1);
      this.ttk.n[tierIdx] = (this.ttk.n[tierIdx] ?? 0) + 1;
    }
    const kind = KIND_IDS[m.kind[i]] ?? 'skeleton';
    const tier = TIER_CODES[m.tier[i]] ?? 'normal';
    this.pushFx(by ? { t: 'die', x: m.x[i], y: m.y[i], kind, tier: m.tier[i], by } : { t: 'die', x: m.x[i], y: m.y[i], kind, tier: m.tier[i] });
    this.countBurst(m.x[i], m.y[i]);
    if (this.rule && tier !== 'boss') this.ruleOnDeath(i, kind, tier);
    const h = this.hero;
    if (this.stats.lifeOnKill > 0 && h.hp > 0) h.hp = Math.min(this.stats.life, h.hp + this.stats.lifeOnKill);
    h.killCounter++;
    h.momentumIdle = 0;
    if (++h.momentumKills >= DATA.config.momentum.killsPerStack) {
      h.momentumKills = 0;
      if (h.momentum < DATA.config.momentum.max) { h.momentum++; this.recomputeStats(); }
    }
    const P = DATA.config.potion;
    let charges = P.chargesOnKill[tier];
    if (h.killCounter >= P.killsPerCharge) {
      h.killCounter = 0;
      charges++;
    }
    this.grantCharges(charges);
    this.feverOnKill();
    for (const e of this.events) e.onKill(this, i);
    this.hooks.onKill(this, { kind, tier, level: m.level[i], x: m.x[i], y: m.y[i], xp: m.xp[i], event: m.event[i], boss: tier === 'boss' });
  }

  /**
   * Febre de Sangue ativa: o abate estica a duração (até o teto) e dá Fúria (marco). O estouro em sangue do rank 5 é o
   * gatilho `skill_fever_burst` (só faz sangrar, então não encadeia abate na hora).
   */
  private feverOnKill(): void {
    const s = this.skills.find((x) => x && x.killExtend > 0 && this.hasBuff(x.def.id));
    if (!s) return;
    const h = this.hero;
    const b = h.buffs.find((x) => x.id === s.def.id);
    if (b) {
      b.t = Math.min(b.t + s.killExtend, s.duration * s.extendCap);
      b.max = Math.max(b.max, b.t);
      // Cada abate soma um acúmulo (velocidade e dano), até o teto.
      if (b.base && (b.stacks ?? 0) < s.stackMax) {
        b.stacks = (b.stacks ?? 0) + 1;
        const mods: Partial<Record<StatKey, number>> = { ...b.base };
        for (const [k, v] of Object.entries(s.stackMods)) mods[k as StatKey] = (mods[k as StatKey] ?? 0) + (v ?? 0) * b.stacks;
        b.mods = mods;
        this.recomputeStats();
      }
    }
    if (s.furyOnKill > 0) h.fury = Math.min(this.stats.furyMax, h.fury + s.furyOnKill);
    // O estouro do rank 5 virou o gatilho `skill_fever_burst` (classes.json, marco 5 da Febre).
  }

  /** Cargas para a Cura e para as poções do cinto, até o máximo de cada uma. */
  private grantCharges(n: number): void {
    if (n <= 0) return;
    const h = this.hero;
    h.potions = Math.min(this.stats.potionCharges, h.potions + n);
    for (const f of h.flasks) f.charges = Math.min(f.max, f.charges + n);
  }

  /** Chefe vivo que passou de um degrau de vida (`config.json → potion.bossSteps`) devolve carga, uma vez por degrau. */
  private tickBossCharges(): void {
    const S = DATA.config.potion.bossSteps;
    if (S.charges <= 0 || S.at.length === 0) return;
    const m = this.mon;
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i] || m.tier[i] !== 3) continue;
      const frac = m.hp[i] / m.maxHp[i];
      let due = 0;
      for (const at of S.at) if (frac <= at) due++;
      const paid = this.bossPaid.get(m.id[i]) ?? 0;
      if (due <= paid) continue;
      this.bossPaid.set(m.id[i], due);
      this.grantCharges((due - paid) * S.charges);
    }
  }

  /** Remove um monstro sem recompensa (ex.: Ruptura fechando). */
  vanish(i: number): void {
    if (!this.mon.alive[i]) return;
    this.mon.alive[i] = 0;
    this.pushFx({ t: 'die', x: this.mon.x[i], y: this.mon.y[i], kind: KIND_IDS[this.mon.kind[i]] ?? '', tier: -1 });
  }

  moveHero(tx: number, ty: number): void {
    const h = this.hero;
    // Empacada (o empurrão do obstáculo e o limite da sala desfazem o passo): contorna por um tempo (map.ts,
    // steerAround). Fora disso anda reto e desliza no obstáculo, como sempre: o desvio o tempo todo a fazia ir e
    // voltar entre dois pilares juntos.
    const w = this.steerTicks > 0 ? steerAround(h, { x: tx, y: ty }, this.room.obstacles, DATA.config.heroRadius) : { x: tx, y: ty };
    const dx = w.x - h.x;
    const dy = w.y - h.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return;
    const step = Math.min(d, this.stats.moveSpeed * DT);
    const x0 = h.x;
    const y0 = h.y;
    h.x += (dx / d) * step;
    h.y += (dy / d) * step;
    h.face = Math.atan2(dy, dx);
    h.moving = true;
    this.pushOutOfObstacles(h, DATA.config.heroRadius);
    h.x = clamp(h.x, 1.3, 18.7);
    h.y = clamp(h.y, 2.4, 10.6);
    if (this.steerTicks > 0) this.steerTicks--;
    if (Math.hypot(h.x - x0, h.y - y0) >= step * STUCK_FRACTION) this.stuckTicks = 0;
    else if (++this.stuckTicks >= STUCK_TICKS) { this.stuckTicks = 0; this.steerTicks = STEER_TICKS; }
  }

  private pushOutOfObstacles(p: { x: number; y: number }, radius: number): void {
    pushOutOf(p, this.room.obstacles, radius);
  }

  // ─────────────────────────────── monstros ───────────────────────────────

  private tickMonsters(): void {
    const m = this.mon;
    const h = this.hero;
    const aggroR = DATA.config.aggroRadius;
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      if (m.hitAt[i] < 0 && m.hp[i] < m.maxHp[i]) m.hitAt[i] = this.ticks;
      m.flash[i] = Math.max(0, m.flash[i] - DT);
      if (m.rallyT[i] > 0) m.rallyT[i] = Math.max(0, m.rallyT[i] - DT);
      if (m.stun[i] > 0) { m.stun[i] -= DT; m.windup[i] = -1; continue; }
      if (m.freezeT[i] > 0) { m.windup[i] = -1; continue; }
      const dist = this.heroDist(i);
      if (!m.aggro[i]) {
        if (dist < aggroR) this.aggroPack(m.pack[i]);
        else continue;
      }
      if (this.phase === 'dead') continue;
      // Vingança (regra do Círculo): o bônus de velocidade vale para andar, preparar e recarregar o golpe.
      const slow = slowMult(m, i) * (m.rallyT[i] > 0 ? 1 + (this.rule?.rally?.speed ?? 0) / 100 : 1);
      this.tickAbilities(i, dist);
      if (m.windup[i] >= 0) {
        m.windup[i] -= DT * slow;
        if (m.windup[i] <= 0) {
          m.windup[i] = -1;
          m.atkCd[i] = m.atkTime[i];
          this.monsterAttack(i, dist);
        }
        continue;
      }
      m.atkCd[i] -= DT * slow;
      const reach = m.range[i] + DATA.config.heroRadius + m.size[i] * 0.25;
      if (dist > reach) {
        const sp = m.speed[i] * slow * DT;
        const dx = h.x - m.x[i];
        const dy = h.y - m.y[i];
        m.x[i] += (dx / dist) * sp;
        m.y[i] += (dy / dist) * sp;
      } else if (m.atkCd[i] <= 0) {
        m.windup[i] = m.windupMax[i];
      }
    }
    // Separação simples entre monstros (O(n²), n pequeno por sala).
    const r = DATA.config.monsterRadius;
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      for (let j = i + 1; j < m.n; j++) {
        if (!m.alive[j]) continue;
        const dx = m.x[j] - m.x[i];
        const dy = m.y[j] - m.y[i];
        const min = r * (m.size[i] + m.size[j]) * 0.6;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const ux = dx / d;
          const uy = dy / d;
          m.x[i] -= ux * push; m.y[i] -= uy * push;
          m.x[j] += ux * push; m.y[j] += uy * push;
        }
      }
      const p = { x: m.x[i], y: m.y[i] };
      this.pushOutOfObstacles(p, r * m.size[i] * 0.5);
      m.x[i] = clamp(p.x, 1.3, 18.7);
      m.y[i] = clamp(p.y, 2.4, 10.6);
    }
  }

  /** Golpes especiais de comum, elite e raro (liberados pela dificuldade; docs/analise-sistemas.md). */
  private tickAbilities(i: number, dist: number): void {
    if (this.mon.tier[i] === 3) { this.tickBossAbilities(i); return; }
    const m = this.mon;
    const tier = TIER_CODES[m.tier[i]] ?? 'normal';
    const moves = movesFor(kindDef(m.kind[i]), tier, m.level[i]);
    for (let k = 0; k < moves.length && k < 2; k++) {
      const mv = moves[k]!;
      const arr = k === 0 ? m.ab0 : m.ab1;
      arr[i] -= DT;
      if (arr[i] > 0 || dist > 7) continue;
      arr[i] = mv.cooldown * (tier === 'rare' ? 0.75 : 1);
      this.useMove(i, mv);
    }
  }

  /** Executa um golpe especial do monstro i (com aviso no chão antes, menos a rajada). */
  useMove(i: number, mv: MoveDef): void {
    const m = this.mon;
    const def = kindDef(m.kind[i]);
    const tier = TIER_CODES[m.tier[i]] ?? 'normal';
    const type = mv.dmgType ?? def.dmgType;
    const dmg = m.dmg[i] * mv.mult;
    switch (mv.type) {
      case 'charge':
      case 'leap': {
        const delay = mv.delay ?? 0.7;
        this.telegraphs.push({ x: this.hero.x, y: this.hero.y, r: mv.radius ?? 0.9, t: delay, max: delay, dmg, type, kind: def.id, tier, fromHero: false, mover: i });
        m.windup[i] = -1;
        break;
      }
      case 'nova': {
        const delay = mv.delay ?? 0.8;
        this.telegraphs.push({ x: m.x[i], y: m.y[i], r: mv.radius ?? 1.8, t: delay, max: delay, dmg, type, kind: def.id, tier, fromHero: false });
        break;
      }
      case 'volley': {
        const n = mv.count ?? 3;
        const spread = ((mv.spread ?? 30) * Math.PI) / 180;
        const base = Math.atan2(this.hero.y - m.y[i], this.hero.x - m.x[i]);
        const sp = m.projSpeed[i] > 0 ? m.projSpeed[i] : 6;
        const d = Math.hypot(this.hero.x - m.x[i], this.hero.y - m.y[i]);
        for (let k = 0; k < n; k++) {
          const a = n === 1 ? base : base - spread / 2 + (spread * k) / (n - 1);
          this.mproj.push({ x: m.x[i], y: m.y[i], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ttl: (d + 2.5) / sp, dmg, type, src: i, kind: def.id, tier });
        }
        break;
      }
    }
  }

  private tickBossAbilities(i: number): void {
    const m = this.mon;
    const abs = this.bossAbilities(i);
    const cds = [m.ab0, m.ab1, m.ab2, m.ab3];
    for (let k = 0; k < abs.length && k < cds.length; k++) {
      const ab = abs[k];
      const arr = cds[k];
      if (!ab || !arr) continue;
      if (Number.isNaN(arr[i])) arr[i] = ab.cooldown * 0.6; // golpe que ainda não tinha começado a recarregar
      arr[i] -= DT;
      if (arr[i] > 0) continue;
      arr[i] = ab.cooldown;
      this.useBossAbility(i, ab);
    }
  }

  /** Golpes do chefe: os dele (`monsters.json`) e, num Círculo, o golpe a mais que a regra dá (`circleRules.json`). */
  bossAbilities(i: number): AbilityDef[] {
    const own = kindDef(this.mon.kind[i]).abilities ?? [];
    const extra = this.rule?.bossAbility;
    return extra ? [...own, extra] : own;
  }

  /** Guarda (regra do Círculo): um elite ou raro vivo perto tira parte do dano dos vizinhos (não dele mesmo). */
  private wardMult(i: number): number {
    const w = this.rule?.ward;
    if (!w) return 1;
    const m = this.mon;
    for (let k = 0; k < m.n; k++) {
      if (k === i || !m.alive[k] || (m.tier[k] !== 1 && m.tier[k] !== 2)) continue;
      if (Math.hypot(m.x[k] - m.x[i], m.y[k] - m.y[i]) <= w.radius) return 1 - w.reduce;
    }
    return 1;
  }

  /** Poças de fogo da regra no chão e avisadas (as de golpe de chefe não contam no teto). */
  private deathPools(): number {
    let n = 0;
    for (const t of this.telegraphs) if (t.pool && t.tier !== 'boss') n++;
    for (const z of this.hazards) if (z.tier !== 'boss') n++;
    return n;
  }

  /** Regra do Círculo quando um monstro morre: vingança nos vizinhos, explosão ou poça de fogo onde ele caiu. */
  private ruleOnDeath(i: number, kind: string, tier: MonsterTier): void {
    const r = this.rule;
    const m = this.mon;
    // As crias do Conjurador não estouram nem deixam poça: morrem aos montes no mesmo instante.
    if (!r || kind === DATA.events.special.swarm.brood) return;
    const x = m.x[i];
    const y = m.y[i];
    if (r.rally) {
      for (let k = 0; k < m.n; k++) {
        if (!m.alive[k] || Math.hypot(m.x[k] - x, m.y[k] - y) > r.rally.radius) continue;
        m.rallyT[k] = r.rally.seconds;
      }
    }
    if (r.deathBurst && this.rng.next() < r.deathBurst.chance) {
      const b = r.deathBurst;
      this.telegraphs.push({ x, y, r: b.radius, t: b.delay, max: b.delay, dmg: m.dmg[i] * b.mult, type: b.type ?? dmgTypeOf(m.dmgType[i]), kind, tier, fromHero: false });
    }
    // Sorteia sempre (a sequência do RNG não depende do teto); passa do teto de poças, não deixa outra.
    if (r.deathPool && this.rng.next() < r.deathPool.chance && this.deathPools() < DATA.circleRules.maxPools) {
      const p = r.deathPool;
      this.telegraphs.push({ x, y, r: p.radius, t: p.delay, max: p.delay, dmg: 0, type: 'fire', kind, tier, fromHero: false, pool: { r: p.radius, t: p.seconds, dps: m.dmg[i] * p.mult } });
    }
  }

  /** Golpe de chefe (`monsters.json → bosses[].abilities`): avisos no chão em forma de pancada, linha, anel, chuva ou poça. */
  useBossAbility(i: number, ab: AbilityDef): void {
    const m = this.mon;
    const def = kindDef(m.kind[i]);
    const h = this.hero;
    const type = ab.dmgType ?? (ab.type === 'pools' ? 'fire' : 'phys');
    const dmg = m.dmg[i] * (ab.mult ?? 2.5);
    const n = Math.max(1, ab.count ?? 1);
    const delay = ab.delay ?? 1.2;
    const stagger = ab.stagger ?? 0;
    const r = ab.radius ?? 1;
    const dist = ab.dist ?? 1;
    const warn = (x: number, y: number, k: number, pool?: Telegraph['pool']): void => {
      const t = delay + stagger * k;
      this.telegraphs.push({ x: clamp(x, 1.5, 18.5), y: clamp(y, 2.6, 10.4), r, t, max: t, dmg, type, kind: def.id, tier: 'boss', fromHero: false, ...(pool ? { pool } : {}) });
    };
    switch (ab.type) {
      case 'slam': {
        this.telegraphs.push({ x: h.x, y: h.y, r: ab.radius ?? 2.4, t: delay, max: delay, dmg, type: ab.dmgType ?? 'phys', kind: def.id, tier: 'boss', fromHero: false });
        break;
      }
      case 'summon': {
        if (!ab.kind) break;
        const count = ab.count ?? 2;
        for (let s = 0; s < count; s++) {
          const a = (s / count) * Math.PI * 2;
          this.spawnMonster(ab.kind, 'normal', m.x[i] + Math.cos(a) * 1.5, m.y[i] + Math.sin(a) * 1.5, EV_NONE);
        }
        break;
      }
      case 'line': {
        const a = Math.atan2(h.y - m.y[i], h.x - m.x[i]);
        for (let k = 0; k < n; k++) warn(m.x[i] + Math.cos(a) * dist * (k + 1), m.y[i] + Math.sin(a) * dist * (k + 1), k);
        break;
      }
      case 'ring': {
        const a0 = Math.atan2(h.y - m.y[i], h.x - m.x[i]);
        for (let k = 0; k < n; k++) {
          const a = a0 + (k / n) * Math.PI * 2;
          warn(m.x[i] + Math.cos(a) * dist, m.y[i] + Math.sin(a) * dist, 0);
        }
        break;
      }
      case 'rain':
      case 'pools': {
        const pool = ab.type === 'pools' ? { r, t: ab.duration ?? 3, dps: dmg } : undefined;
        for (let k = 0; k < n; k++) {
          // O primeiro cai onde ela está; os outros, sorteados até `dist` dela (raiz: espalha por igual no círculo).
          const a = this.rng.next() * Math.PI * 2;
          const d = k === 0 && ab.type === 'pools' ? 0 : Math.sqrt(this.rng.next()) * dist;
          warn(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, k, pool);
        }
        break;
      }
    }
  }

  private monsterAttack(i: number, dist: number): void {
    const m = this.mon;
    const kind = KIND_IDS[m.kind[i]] ?? '';
    const tier = TIER_CODES[m.tier[i]] ?? 'normal';
    const type = dmgTypeOf(m.dmgType[i]);
    if (m.projSpeed[i] > 0) {
      const dx = this.hero.x - m.x[i];
      const dy = this.hero.y - m.y[i];
      const d = Math.max(0.01, Math.hypot(dx, dy));
      const sp = m.projSpeed[i];
      this.mproj.push({ x: m.x[i], y: m.y[i], vx: (dx / d) * sp, vy: (dy / d) * sp, ttl: (d + 1.5) / sp, dmg: m.dmg[i], type, src: i, kind, tier });
      return;
    }
    if (dist <= m.range[i] + DATA.config.heroRadius + m.size[i] * 0.25 + 0.6) {
      this.pushFx({ t: 'matk', x: m.x[i], y: m.y[i], a: Math.atan2(this.hero.y - m.y[i], this.hero.x - m.x[i]), kind });
      this.heroHit(m.dmg[i], type, kind, tier, false, i);
      if (m.extraType[i] >= 0) this.heroHit(m.extraDmg[i], dmgTypeOf(m.extraType[i]), kind, tier, false, -1);
    }
  }

  /** Dano no herói: esquiva → bloqueio → armadura/resistência. `marked` = golpe marcado de boss (não esquiva). */
  heroHit(raw: number, type: DmgType, kind: string, tier: MonsterTier, marked: boolean, src: number): void {
    const h = this.hero;
    const st = this.stats;
    if (h.hp <= 0) return;
    if (h.leap) return; // no ar do Salto, nada acerta
    if (!marked && this.rng.chance(st.evade / 100)) { this.pushFx({ t: 'miss', x: h.x, y: h.y, kind: 'evade' }); return; }
    if (!marked && this.rng.chance(st.block / 100)) {
      this.pushFx({ t: 'miss', x: h.x, y: h.y, kind: 'block' });
      if (this.trig.active) this.emitEvent('block', src, 0, 1, this.trig.newChain(), null, null);
      if (h.riposteT > 0 || this.skills.some((sk) => sk?.blockRiposte)) this.riposte(src);
      return;
    }
    const rip = h.riposteT > 0 ? this.skills.find((sk) => sk && sk.riposteWindow > 0) : undefined;
    let dmg = raw * (src >= 0 && this.mon.weakT[src] > 0 ? 1 - this.mon.weakAmt[src] : 1) * (rip ? 1 - rip.riposteGuard : 1);
    if (type === 'phys') dmg *= 1 - armorReduction(st.armor, this.level);
    else dmg *= 1 - effectiveRes(st, type, this.plan.content.resPenalty) / 100;
    dmg = Math.max(0, dmg * (1 - st.damageTakenRed));
    this.afflictHero(dmg, type, kind, tier);
    if (h.ward > 0 && dmg > 0) {
      const absorbed = Math.min(h.ward, dmg);
      h.ward -= absorbed;
      dmg -= absorbed;
      if (h.ward <= 0) {
        h.ward = 0;
        h.buffs = h.buffs.filter((b) => b.id !== h.wardBuff);
        h.wardBuff = null;
        this.recomputeStats();
      }
    }
    h.hp -= dmg;
    if (h.undyingT > 0 && h.hp < 1) h.hp = 1;
    if (src >= 0 && this.mon.alive[src] && this.heroDist(src) < 2.5 && this.skills.some((sk) => sk?.chillAttackers)) applyAilments(this.mon, src, { phys: 0, fire: 0, cold: 1, light: 0 }, { bleed: 0, ignite: 0, shock: 0, freeze: 0 }, () => 1);
    if (st.thorns > 0 && src >= 0 && this.mon.alive[src] && this.heroDist(src) < 2.5) this.hitMonster(src, { phys: st.thorns, fire: 0, cold: 0, light: 0 }, null, false, 'thorns');
    h.hurtT = 0.2;
    h.lastHit = { killer: kind, tier, dmgType: type, amount: Math.round(dmg) };
    this.pushFx({ t: 'hit', x: h.x, y: h.y, v: Math.round(dmg), crit: false, dt: type, who: 'h' });
    if (st.reflect > 0 && type === 'phys' && src >= 0 && this.mon.alive[src]) {
      this.hitMonster(src, { phys: raw * st.reflect, fire: 0, cold: 0, light: 0 }, null, false, 'reflect');
    }
    if (rip && h.hp > 0) this.riposte(src);
  }

  private tickProjectiles(): void {
    const m = this.mon;
    const keep: HeroProj[] = [];
    for (const p of this.proj) {
      const step = Math.hypot(p.vx, p.vy) * DT;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      p.dist += step;
      let dead = false;
      for (let i = 0; i < m.n; i++) {
        if (!m.alive[i] || p.hits.has(m.id[i])) continue;
        if (Math.hypot(m.x[i] - p.x, m.y[i] - p.y) <= 0.45 + m.size[i] * 0.3) {
          p.hits.add(m.id[i]);
          if (p.org) { this.origin = p.org; this.hitMonster(i, p.pk, null, true); this.origin = null; }
          else this.hitMonster(i, p.pk, this.skills[p.slot] ?? null, true);
          if (--p.pierce <= 0 && !p.returning) { dead = true; break; }
        }
      }
      if (p.dist >= p.max || p.x < 0.5 || p.x > 19.5 || p.y < 1.5 || p.y > 11.5) {
        if (p.returning && !p.back) {
          p.back = true;
          p.vx = -p.vx; p.vy = -p.vy; p.dist = 0; p.hits.clear();
        } else dead = true;
      }
      if (!dead) keep.push(p);
    }
    this.proj = keep;

    const h = this.hero;
    const mk: MonProj[] = [];
    for (const p of this.mproj) {
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      p.ttl -= DT;
      if (Math.hypot(h.x - p.x, h.y - p.y) <= DATA.config.heroRadius + 0.25) {
        this.heroHit(p.dmg, p.type, p.kind, p.tier, false, -1);
        continue;
      }
      if (p.ttl > 0) mk.push(p);
    }
    this.mproj = mk;
  }

  /** Para os testes: passa um passo dos avisos no chão. */
  tickTelegraphsForTest(): void { this.tickTelegraphs(); }

  private tickTelegraphs(): void {
    const keep: Telegraph[] = [];
    for (const t of this.telegraphs) {
      t.t -= DT;
      if (t.t > 0) { keep.push(t); continue; }
      this.pushFx({ t: 'slam', x: t.x, y: t.y, r: t.r, dt: t.type });
      if (t.mover !== undefined && this.mon.alive[t.mover]) { this.mon.x[t.mover] = clamp(t.x, 1.5, 18.5); this.mon.y[t.mover] = clamp(t.y, 2.6, 10.4); }
      if (t.fromHero) {
        this.slamAt(t.x, t.y, t.r, { phys: t.dmg, fire: 0, cold: 0, light: 0 }, null);
      } else if (t.dmg > 0 && Math.hypot(this.hero.x - t.x, this.hero.y - t.y) <= t.r) {
        this.heroHit(t.dmg, t.type, t.kind, t.tier, true, -1);
      }
      if (t.pool) this.hazards.push({ x: t.x, y: t.y, r: t.pool.r, t: t.pool.t, dps: t.pool.dps, type: t.type, kind: t.kind, tier: t.tier, next: 0 });
    }
    this.telegraphs = keep;
  }

  /** Poças de fogo: um golpe a cada meio segundo em quem está dentro (sem esquiva nem bloqueio); somem no fim. */
  private tickHazards(): void {
    if (this.hazards.length === 0) return;
    const h = this.hero;
    const keep: Hazard[] = [];
    for (const z of this.hazards) {
      z.t -= DT;
      z.next -= DT;
      if (z.next <= 1e-9) {
        z.next += HAZARD_PULSE;
        if (Math.hypot(h.x - z.x, h.y - z.y) <= z.r) this.heroHit(z.dps * HAZARD_PULSE, z.type, z.kind, z.tier, true, -1);
      }
      if (z.t > 1e-9) keep.push(z);
    }
    this.hazards = keep;
  }

  tickHazardsForTest(): void { this.tickHazards(); }

  /** Para os testes: troca a regra do mapa (vale para os monstros que nascerem depois). */
  setRuleForTest(r: CircleRuleDef | null): void { this.rule = r; this.mon.rule = r; }

  private tickGround(): void {
    if (this.ground.length === 0) return;
    const keep: Ground[] = [];
    for (const g of this.ground) {
      g.t -= DT;
      const a = Math.atan2(g.y2 - g.y, g.x2 - g.x);
      const len = Math.hypot(g.x2 - g.x, g.y2 - g.y);
      for (let i = 0; i < this.mon.n; i++) {
        if (!this.mon.alive[i]) continue;
        if (inLine(g.x, g.y, a, len, g.w, this.mon.x[i], this.mon.y[i])) {
          this.mon.hp[i] -= g.dps * DT;
          if (this.mon.hp[i] <= 0) this.kill(i, this.trig.active ? { depth: 0, coef: TriggerRuntime.skillCoef('ground'), chain: this.trig.newChain(), rootSkill: null } : undefined, 'ground');
        }
      }
      if (g.t > 0) keep.push(g);
    }
    this.ground = keep;
  }

  private tickDots(): void {
    const m = this.mon;
    for (let i = 0; i < m.n; i++) {
      if (!m.alive[i]) continue;
      const dot = tickAilments(m, i, DT);
      if (dot <= 0) continue;
      m.hp[i] -= dot;
      // Abate por doença começa uma cadeia nova, mais fraca (regra 12 da especificação).
      if (m.hp[i] <= 0) this.kill(i, this.trig.active ? { depth: 0, coef: DATA.triggers.rules.dotKillCoef, chain: this.trig.newChain(), rootSkill: null } : undefined, 'dot');
    }
  }

  // ──────────────────────────── fluxo da sala ────────────────────────────

  /** Onda atual da sala (1 = os que já estavam) e quantas há. */
  get wave(): { n: number; of: number } {
    return { n: this.waveIndex + 1, of: 1 + this.room.waves.length };
  }

  /** Para os testes: troca as ondas da sala atual. */
  loadWavesForTest(waves: PackPlan[][]): void {
    this.room.waves = waves;
    this.waveIndex = 0;
    this.waveSize = Math.max(1, this.mon.aliveCount());
  }

  /**
   * Ondas de reforço: quando a onda atual está quase toda morta (sobra até 25% dela), a próxima entra pelas portas,
   * já em alerta. A sala só termina depois da última (checkRoomClear).
   */
  stepWaves(): void {
    const waves = this.room.waves;
    if (this.waveIndex >= waves.length) return;
    if (this.mon.aliveCount() > Math.floor(this.waveSize * 0.25)) return;
    const next = waves[this.waveIndex]!;
    this.waveIndex++;
    let size = 0;
    for (const p of next) {
      for (let k = 0; k < p.count; k++) {
        const y = p.y + (k % 3) * 0.6 - 0.6;
        const x = p.x + (p.x < 10 ? 1 : -1) * Math.floor(k / 3) * 0.7;
        if (this.spawnMonster(p.kind, p.tier, x, y, EV_NONE) >= 0) size++;
      }
      this.pushFx({ t: 'event', id: 'wave', state: String(this.waveIndex + 1), x: p.x, y: p.y });
    }
    this.waveSize = Math.max(1, size);
  }

  private checkRoomClear(): void {
    if (this.mon.aliveCount() > 0 || this.waveIndex < this.room.waves.length) return;
    if (this.hero.leap) return; // a sala só acaba com a heroína no chão
    if (this.events.some((e) => e.room === this.roomIndex && e.blocking(this))) {
      const p = this.events.map((e) => (e.room === this.roomIndex ? e.attractPoint(this) : null)).find((x) => x !== null);
      if (p) this.moveHero(p.x, p.y);
      return;
    }
    // Mapa termina na sala do chefe ou, nos mapas sem chefe (Pátio antes do 3º mapa), na última sala.
    if (this.room.boss || this.roomIndex === this.plan.rooms.length - 1) {
      this.phase = 'done';
      this.phaseT = DATA.config.mapEndTicks;
      return;
    }
    this.phase = 'toExit';
  }

  private tickToExit(): void {
    // A sala acabou com a heroína no ar: ela termina o salto antes de andar até a porta (senão andaria flutuando).
    if (this.hero.leap) { this.tickLeap(); return; }
    this.hero.castSkill = null;
    if (this.mon.aliveCount() > 0) { this.phase = 'fight'; return; }
    this.moveHero(18.6, 6);
    if (this.hero.x >= 18.4) {
      this.phase = 'transition';
      this.phaseT = DATA.config.roomTransitionTicks;
      this.pushFx({ t: 'pickup', x: this.hero.x, y: this.hero.y });
    }
  }

  private die(): void {
    this.phase = 'dead';
    this.phaseT = DATA.config.deathRestartTicks;
    this.hero.hp = 0;
    this.hero.channel = null;
    this.hero.leap = null;
    const info = this.hero.lastHit ?? { killer: 'unknown', tier: 'normal', dmgType: 'phys', amount: 0 };
    if (!info.ailment && this.hasBuff(ailBuff('freeze'))) info.ailment = 'freeze';
    this.hooks.onDeath(this, info);
  }

  /** Para testes e simulador: barra de progresso do mapa (0..1). */
  progress(): number {
    const n = this.plan.rooms.length;
    return Math.min(1, (this.roomIndex + (this.phase === 'done' ? 1 : 0)) / n);
  }

  /** Tempo da skill principal para o HUD. */
  /** Segundos de recarga que faltam em cada vaga. */
  cooldownSeconds(): number[] {
    return this.hero.cds.map((c, i) => (this.skills[i] ? Math.max(0, Math.round(c * 10) / 10) : 0));
  }

  /** Por que a skill da vaga não pode ser usada agora: recarga, mana, Fúria, ou null (pronta; aura e vaga vazia também). */
  blockReasons(): ('cd' | 'mana' | 'fury' | null)[] {
    const h = this.hero;
    return this.skills.map((s, i) => {
      if (!s || s.def.shape === 'aura') return null;
      if ((h.cds[i] ?? 0) > 0) return 'cd';
      if (h.mana < s.mana) return 'mana';
      if (h.fury < s.furyMin) return 'fury';
      return null;
    });
  }

  cooldownFractions(): number[] {
    return this.hero.cds.map((c, i) => {
      const s = this.skills[i];
      if (!s || s.cooldown <= 0) return 0;
      return Math.min(1, c / (s.cooldown * (1 - this.stats.cdr / 100)));
    });
  }

  critFactor(): number { return critFactor(this.stats); }
}

/**
 * Poções das vagas do cinto para o mapa: só as vagas que o cinto abre e que têm poção. Máximo = cargas do tipo + cargas
 * extras de item (o mesmo afixo da Cura). Ao reconfigurar no meio do mapa, a vaga que manteve o tipo guarda cargas e
 * recarga; uma poção nova entra cheia.
 */
export function buildFlasks(stats: HeroStats, ai: AiConfig, prev: Flask[]): Flask[] {
  const out: Flask[] = [];
  const extra = Math.round(stats.mods.potionCharges);
  for (let i = 0; i < Math.min(stats.potionSlots, ai.potions.length); i++) {
    const cfg = ai.potions[i];
    const def: PotionTypeDef | undefined = cfg?.type ? DATA.potionTypeById.get(cfg.type) : undefined;
    const when = cfg ? DATA.potionTriggerById.get(cfg.trigger)?.when : undefined;
    if (!cfg || !def || !when) continue;
    const max = Math.max(1, def.charges + extra);
    const old = prev.find((f) => f.slot === i && f.type === def.id);
    out.push({ slot: i, type: def.id, when, at: cfg.at, max, charges: old ? Math.min(max, old.charges) : max, cd: old?.cd ?? 0 });
  }
  return out;
}

function mainTypeOf(pk: DmgPacket): DmgType {
  return pk.phys >= Math.max(pk.fire, pk.cold, pk.light) ? 'phys' : pk.fire >= Math.max(pk.cold, pk.light) ? 'fire' : pk.cold >= pk.light ? 'cold' : 'light';
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function scalePk(pk: DmgPacket, k: number): DmgPacket {
  return { phys: pk.phys * k, fire: pk.fire * k, cold: pk.cold * k, light: pk.light * k };
}

/** Ponto (px,py) dentro do retângulo que sai de (x,y) no ângulo a, comprimento len, meia-largura w. */
export function inLine(x: number, y: number, a: number, len: number, w: number, px: number, py: number): boolean {
  const dx = px - x;
  const dy = py - y;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const along = dx * ca + dy * sa;
  const perp = Math.abs(-dx * sa + dy * ca);
  return along >= -0.3 && along <= len && perp <= w;
}
