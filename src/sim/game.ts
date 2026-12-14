import { DATA } from './data';
import { Rng, hash32 } from './rng';
import type { Checks, DmgType, InsigniaFamily, SlotId, StatKey, TradeId } from '../data/schemas';
import type { Command, CommandResult } from '../bridge/protocol';
import { MapRun, type DeathInfo, type KillInfo, type RunHooks } from './combat';
import type { HeroAilment } from './heroAilments';
import { circleRule, lateRule } from './circleRules';
import { LocalEconomy } from './economy';
import { applyCraft, checkCraft, craftCosts, type RecipeId } from './crafting';
import { EMPTY_SEL, checkCrucible, crucibleRng, rollCrucible, type CruciblePiece, type CrucibleResult, type CrucibleSel } from './crucible';
import { activeFilter, decideDrop, type FilterAction } from './filter';
import { ashValue, bestTierForIlvl, equipSlotsFor, generateItem, generateUnique, isFixedMod, resolveAffix, sellPrice, slotOf } from './items';
import { awakenLevel, recordUnique, rollBossUnique, rollGlobalUnique, globalUniqueChance, GAMBLE_PITY, gambleCandidates } from './uniques';
import { PITY_KEYS, rollKillLoot, rollRarity, tierRarityBonus, type LootCtx } from './loot';
import { bonusZoneAt, buildMapPlan, clampFervor, contentFor, type ContentInfo, type MapPlan, type MonsterTier } from './map';

/** Tipos do objetivo pequeno (proposta de salas, 3.4; `events.goals.kinds`). */
export type GoalKind = 'marked' | 'vault' | 'ambush';
import { rollEvents } from './events';
import { AmbushEvent } from './events/ambush';
import { CofferEvent } from './events/coffer';
import { MarkedEvent } from './events/marked';
import type { MapEvent } from './events/types';
import { MerchantEvent, type MerchantOffer } from './events/merchant';
import { currentAreaKey, gamblePrice, noteGamble, noteShopMap, rollGamble, shelfOffers, shopAreas, stockOf } from './shop';
import {
  AUTOMATIONS, activeStep, automationUnlocked, bump, choosePlayStyle, noteCommand, noteIdleMap, noteTaskMaps, onboardingTabs, playStyleAsk,
  refreshOnboarding, sessionReminder, skipOnboarding,
  type Automation, type OnboardingHost,
} from './onboarding';
import { PRESETS, planAttrSequence, spendAttrs, spendSkills, type BuildPreset } from './bot';
import { insigniaFits, insigniaRefusal, loadoutSkills, mainDps, skillRankCap, socketPlan } from './skills';
import { giftInsignia, shelfPick } from './insigniaPreview';
import { freeRank, grantFreeRanks, openSlots, pointsSpent } from './slots';
import { resolveTriggers } from './triggers';
import { treeWhatIf, type WhatIf } from './treeWhatIf';
import { ELE_TYPES, evalBuild, judge, zoneProfile, type BuildEval, type Gain, type ResCheck, type Veto, type ZoneProfile } from './compare';
import { classOf, computeEhp, computeStats, effectiveRes, skillDef, type Equipment, type HeroStats } from './stats';
import {
  EQUIP_SLOTS, type AttrKey, type Character, type EquipSlot, type GameStateData, type Item, type MapSample, type Rarity,
} from './state';

export const BASE_TABS = ['inventory', 'character', 'maps', 'settings'] as const;

const COMMAND_LOG_SIZE = 100;
/** Quantos itens a prévia do Filtro mostra (tamanho da tela, não balanceamento). */
export const RECENT_DROPS = 30;
/** Marca em `seenTips` de que o aviso de bolsa cheia já apareceu (aparece uma vez por conta). */
const BAG_FULL_TIP = 'invFull';
/** Comandos que só mudam estado de tela (não precisam disparar save). */
const RUNTIME_ONLY_COMMANDS = new Set<Command['type']>(['benchSelect', 'compareItem', 'crucibleSet', 'dismissDeath', 'shopView']);

export interface Toast { id: number; key: string; params?: Record<string, string | number>; kind: 'info' | 'good' | 'warn' | 'tip' }

export interface CheckResult { key: keyof Checks; need: number; have: number; ok: boolean }
/** O que falta para entrar num conteúdo: um check que não passa ou o nível (com a folga do avanço automático). */
export interface Need { key: keyof Checks | 'level'; need: number; have: number }

export interface DeathSummary {
  killer: string;
  tier: MonsterTier;
  dmgType: DmgType;
  amount: number;
  content: string;
  failed: CheckResult[];
  /** Cargas de poção na hora da morte e o máximo do herói (0 = morreu com o frasco vazio). */
  potions: number;
  potionsMax: number;
  /** O que fazer, em chaves de texto, decidido aqui (a tela só mostra). */
  tips: string[];
  /** Doença que deu o golpe final ou em que a heroína estava presa (congelada). */
  ailment?: HeroAilment;
}

/**
 * Conselho da morte pela poção: frasco vazio pede cinto de poção ou outra poção numa vaga do cinto; morrer com carga
 * sobrando foi um golpe grande. Morrer por doença (queimando, sangrando, congelada) sugere o Antídoto antes.
 */
export function deathTips(potions: number, ailment?: HeroAilment): string[] {
  const base = potions === 0 ? ['death.tip.belt', 'death.tip.potionType'] : ['death.tip.burst'];
  return ailment ? ['death.tip.antidote', ...base] : base;
}

export interface MapReport {
  content: string; ticks: number; kills: number; xp: number; gold: number; items: number;
  rewards: { key: string; amount: number }[];
  /** Melhor item guardado no mapa (destaque no resumo). */
  best: { id: string; baseId: string; rarity: Rarity; name: [number, number] | null; better: boolean; unique: string | null } | null;
}

export function xpToNext(level: number): number {
  const c = DATA.progression.xpCurve;
  return Math.round(c.base * Math.pow(level, c.levelExp) * Math.pow(c.growth, level - 1));
}

export function legendXpToNext(level: number): number {
  const c = DATA.progression.legendXp;
  return Math.round(c.base * Math.pow(c.growth, level));
}

/** Valor aproximado de um item para decidir o que sai quando o inventário enche (raridade, depois item level). */
/** Diferenças absolutas dos três números da Tela do Herói (DPS e vida arredondados como a ficha mostra, vida efetiva). */
export interface AbsDelta { dps: number; life: number; ehp: number }

/**
 * A peça da bolsa num espaço (docs/propostas/comparar-itens.md): o ganho pelo critério das Opções sobre a conta da build
 * (cada skill da barra contra a zona e o chefe, vida efetiva contra o dano da zona), os vetos da troca automática, o que
 * a troca ganha (para o veredito) e, em `abs`, a prévia dos três números da ficha.
 */
export interface SlotCompare {
  slot: EquipSlot; dps: number; ehp: number; gain: number; abs: AbsDelta; vetoes: Veto[]; gains: Gain[];
  before: BuildEval; after: BuildEval;
}

function absDelta(a: HeroStats, sa: { dps: number; ehp: number }, b: HeroStats, sb: { dps: number; ehp: number }): AbsDelta {
  return { dps: Math.round(sb.dps) - Math.round(sa.dps), life: Math.round(b.life) - Math.round(a.life), ehp: sb.ehp - sa.ehp };
}

/**
 * Peças que vender ou desmanchar em lote leva da bolsa até a raridade `rarityMax`: nunca as travadas, as temperadas nem os
 * Abrasados. A mesma regra no comando e na prévia do Mercador (quantas e quanta Cinza rendem).
 */
export function batchVictims(c: Character, rarityMax: number): Item[] {
  return c.inventory.filter((i) => !i.locked && i.rarity <= rarityMax && i.rarity !== 3 && i.temper === 0);
}

/** Por que uma peça marcada pede confirmação antes de ir no lote (a ordem é a da tela). */
export type BagRisk = 'exquisite' | 'unique' | 'better' | 'tempered';

/** Quantas peças travadas da faixa ficam na bolsa no lote (o Mercador diz isso ao lado do botão). */
export function batchLocked(c: Character, rarityMax: number): number {
  return c.inventory.filter((i) => i.locked && i.rarity <= rarityMax && i.rarity !== 3).length;
}

export function itemRank(it: Item): number {
  // Os modificadores fixos do Abrasado (`uq`) guardam tier 1 só por formato: não contam como afixo T1.
  return it.rarity * 1000 + it.ilvl * 5 + it.affixes.reduce((s, a) => s + (isFixedMod(a.id) ? 0 : 6 - a.tier), 0);
}

export function newGameState(seed: number): GameStateData {
  return {
    seed: seed >>> 0,
    tick: 0,
    mapCounter: 0,
    idCounter: 0,
    era: { id: 1, startTick: 0, burst: { record: 0, first20Tick: null } },
    wallet: { gold: 0 },
    chest: Array.from({ length: DATA.config.chestTabs }, () => []),
    characters: [],
    active: '',
    legend: { level: 0, xp: 0, points: 0 },
    campaignDone: false,
    freeResetUsed: false,
    filter: { preset: 'beginner', custom: structuredClone(DATA.filters.presets.balanced ?? { rules: [], fallback: 'sell' }) },
    // Automações começam desligadas e travadas: liberam depois de o jogador fazer à mão (src/sim/onboarding.ts).
    settings: { equipCriterion: 'balanced', ruptureChoice: 'enter', autoEquip: false, autoAllocate: false, autoForge: false, autoHeart: false,
      autoShop: false, shopList: { stock: true, insignias: true, shards: true, materials: true, shelf: true } },
    ledger: { events: [], summaries: [] },
    trash: [],
    pity: {},
    uniqueLog: {},
    seenTips: [],
    onboarding: { counters: {}, done: [], unlocked: [], skipped: false, idleMaps: 0, pending: {}, playStyle: null, playNotice: { shown: 0, never: false } },
    pendingLair: false,
    shop: { maps: 0, gen: 0, bought: {}, gambles: {}, shelfAt: -1 },
    wanderer: null,
  };
}

/** Orquestrador da simulação: estado persistente + mapa em andamento + comandos. Sem DOM, determinístico. */
export class Game {
  readonly s: GameStateData;
  readonly eco: LocalEconomy;
  run: MapRun | null = null;
  rev = 1;
  toasts: Toast[] = [];
  death: DeathSummary | null = null;
  /** Círculo do último aviso de regra (só nesta sessão). */
  private ruleCircle = 0;
  private lateNoticed = 0;
  lastReport: MapReport | null = null;
  benchItem: string | null = null;
  /** A peça da bolsa na comparação lado a lado (e o espaço escolhido; null: o que a comparação escolhe). Só da sessão. */
  comparing: { itemId: string; slot: EquipSlot | null } | null = null;
  /** Crisol: seleção da tela (só na sessão, como a peça da Bancada) e o resultado da última fusão. */
  crucibleSel: CrucibleSel = EMPTY_SEL;
  /** Peças marcadas na bolsa para vender ou desmontar de uma vez (só na sessão, como a seleção do Crisol). */
  bagMarked: string[] = [];
  crucibleLast: { itemId: string; before: Item; fate: CrucibleResult['fate']; delta: AbsDelta | null; n: number } | null = null;

  /** Os últimos itens que caíram (o mais novo primeiro), para a prévia do Filtro; só na sessão e da personagem em jogo. */
  recentDrops: { item: Item; better: boolean; tick: number }[] = [];
  /** Área cujo estoque o Mercador mostra (só da tela; null = a área atual). */
  shopArea: string | null = null;
  /** Laboratório de teste ligado (o worker liga no npm run dev e no modo de teste). */
  lab = false;
  /** O lembrete do modo de jogo está na tela nesta sessão (não vai para o save; a contagem de sessões vai). */
  playReminder = false;
  /** Pontos livres quando o mapa atual começou: só esses a distribuição automática pode gastar no fim dele. */
  private pointsAtMapStart = { skill: 0, talent: 0, attr: 0 };
  /** Última forja no item da bancada (só da sessão, não vai para o save): como era antes e o ganho. */
  /**
   * Última forja na bancada: o item antes, o ganho em fração (DPS e vida efetiva) e, com o item equipado, as diferenças
   * absolutas dos três números da Tela do Herói (Dano, Vida, Defesa), como `compare().abs`.
   */
  /** Última aposta do Mercador nesta sessão: a peça que saiu e um contador (a tela revela a peça a cada aposta nova). */
  gambleLast: { item: Item; n: number } | null = null;
  benchLast: { recipe: RecipeId; itemId: string; before: Item; dps: number | null; ehp: number | null; delta: AbsDelta | null; n: number } | null = null;
  /** Últimos comandos aplicados (tick + comando), para reproduzir bugs. Não vai para o save. */
  readonly commandLog: { tick: number; cmd: Command; ok: boolean }[] = [];
  /** Marcado quando algo importante mudou (equipar, craft, avanço de mapa...): o driver salva logo em seguida. */
  private saveHint = false;
  private toastId = 1;
  private lootRng: Rng | null = null;
  private dropped = new Set<string>();
  private mapItems = 0;
  private mapBest: { item: Item; better: boolean } | null = null;
  private statsCache: { key: number; stats: HeroStats } | null = null;

  /** Zonas da campanha abertas nesta versão (flags.content.zoneLimit; o simulador de balanceamento usa Infinity). */
  readonly zoneLimit: number;

  constructor(state: GameStateData, opts: { zoneLimit?: number } = {}) {
    this.s = state;
    this.eco = new LocalEconomy(state);
    this.zoneLimit = opts.zoneLimit ?? DATA.flags.content.zoneLimit;
  }

  /** A zona está dentro do conteúdo desta versão. */
  inLimit(zoneId: string): boolean {
    const idx = (DATA.zones.acts[0]?.zones ?? []).indexOf(zoneId);
    return idx >= 0 && idx < this.zoneLimit;
  }

  /** Os Círculos só existem nesta versão se a campanha inteira estiver aberta. */
  /**
   * Os Círculos existem em toda versão: abrem ao vencer a última zona da versão (pedido do usuário em 2026-12-10, para a
   * versão de 2 zonas não acabar em 15 min) e usam só as zonas da versão.
   */
  get circlesAvailable(): boolean {
    return DATA.zones.circles.length > 0 && this.circleZones().length > 0;
  }

  /** Zonas que os Círculos usam nesta versão (as da lista de Círculos que estão dentro do limite). */
  circleZones(): string[] {
    return DATA.zones.circleZones.filter((z) => this.inLimit(z));
  }

  /** A última zona da campanha nesta versão (vencê-la abre os Círculos). */
  private lastVersionZone(): string | undefined {
    const zones = DATA.zones.acts[0]?.zones ?? [];
    return zones[Math.min(zones.length, this.zoneLimit) - 1];
  }

  // ───────────────────────────── acesso ─────────────────────────────

  get char(): Character | null {
    return this.s.characters.find((c) => c.id === this.s.active) ?? null;
  }

  private needChar(): Character {
    const c = this.char;
    if (!c) throw new Error('Sem personagem ativo');
    return c;
  }

  touch(): void {
    this.rev++;
    this.statsCache = null;
  }

  private whatIfCache: { key: string; val: Record<string, WhatIf | null> } | null = null;

  /** "E se" de cada nó da árvore contra o conteúdo atual (guardado até o estado mudar: a tela pede a cada snapshot). */
  treeWhatIf(): Record<string, WhatIf | null> {
    const c = this.needChar();
    const at = this.currentContent();
    const key = `${this.rev}:${at.level}:${at.resPenalty}`;
    if (this.whatIfCache?.key === key) return this.whatIfCache.val;
    const val = treeWhatIf(c, { level: at.level, resPenalty: at.resPenalty });
    this.whatIfCache = { key, val };
    return val;
  }

  stats(): HeroStats {
    const c = this.needChar();
    if (this.statsCache && this.statsCache.key === this.rev) return this.statsCache.stats;
    const st = computeStats(c);
    this.statsCache = { key: this.rev, stats: st };
    return st;
  }

  currentContent(): ContentInfo {
    const c = this.needChar();
    if (this.s.pendingLair) return contentFor(DATA.zones.ruptureBoss.id, 0, this.s.tick, this.s.seed);
    // Save de antes do limite (ou de outra versão) parado além dele: volta para a última zona aberta.
    const beyond = c.mapChoice.circle > 0 ? !this.circlesAvailable || !this.circleZones().includes(c.mapChoice.zone) : !this.inLimit(c.mapChoice.zone);
    if (beyond) {
      const zones = DATA.zones.acts[0]?.zones ?? [];
      c.mapChoice = { zone: zones[Math.min(zones.length, this.zoneLimit) - 1] ?? 'z1', circle: 0 };
    }
    const content = contentFor(c.mapChoice.zone, c.mapChoice.circle, this.s.tick, this.s.seed, this.circleZones(), this.fervorOf(c, c.mapChoice.circle));
    return { ...content, late: this.isLate(c, content.circle) };
  }

  /** Mapas que faltam neste Círculo para a segunda regra entrar (0: já vale). */
  lateMapsLeft(c: Character, circle: number): number {
    return Math.max(0, DATA.circleRules.late.afterMaps - (c.progress.circleMaps[String(circle)] ?? 0));
  }

  private isLate(c: Character, circle: number): boolean {
    return circle > 0 && lateRule({ circle, lair: false }) !== null && this.lateMapsLeft(c, circle) === 0;
  }

  // ───────────────────────────── Fervor do mapa ─────────────────────────────

  /** Fervor escolhido para o Círculo `circle` (0 na campanha, no Covil e antes de os Círculos abrirem). */
  fervorOf(c: Character, circle: number): number {
    if (circle <= 0 || !c.progress.circles) return 0;
    return clampFervor(c.fervor.level[String(circle)] ?? 0);
  }

  /** O automático do Fervor age só no modo avançar, com os Círculos abertos e o automático do Fervor ligado. */
  private fervorAutoOn(c: Character): boolean {
    return c.fervor.auto && c.autoMode === 'advance' && c.progress.circles;
  }

  /**
   * O Fervor mais alto em que a build passa nos checks do Círculo (a mesma regra do avanço automático: nível e no
   * máximo `autoProgress.maxFailedChecks` checks falhando). 0 quando nem o Círculo sem Fervor passa.
   */
  fervorTarget(c: Character, circle: number): number {
    if (circle <= 0 || !c.progress.circles) return 0;
    const AP = DATA.config.autoProgress;
    const zone = this.circleZones()[0] ?? c.mapChoice.zone;
    let best = 0;
    for (let f = 1; f <= DATA.zones.fervor.max; f++) {
      const need = this.readiness(contentFor(zone, circle, this.s.tick, this.s.seed, this.circleZones(), f));
      if (need.levelShort || need.failed.length > AP.maxFailedChecks) break;
      best = f;
    }
    return best;
  }

  /** Até onde o automático sobe: `fervor.auto.below` pontos abaixo do limite dos checks (a opção segura). */
  fervorAutoCap(c: Character, circle: number): number {
    return Math.max(0, this.fervorTarget(c, circle) - DATA.zones.fervor.auto.below);
  }

  private setFervorLevel(c: Character, circle: number, level: number): void {
    const f = clampFervor(level);
    if (f === 0) delete c.fervor.level[String(circle)];
    else c.fervor.level[String(circle)] = f;
  }

  /**
   * Antes de cada mapa nos Círculos com o automático: o Fervor nunca fica acima do teto do automático (Círculo novo, item
   * trocado, Fervor guardado de antes, automático religado depois de uma escolha à mão).
   */
  private fervorClamp(c: Character): void {
    const n = c.mapChoice.circle;
    if (!this.fervorAutoOn(c) || n <= 0 || this.s.pendingLair) return;
    const cur = this.fervorOf(c, n);
    if (cur === 0) return;
    const target = this.fervorAutoCap(c, n);
    if (cur <= target) return;
    this.setFervorLevel(c, n, target);
    c.fervor.wait = DATA.zones.fervor.auto.after;
    this.toast('toast.fervorDown', 'info', { n, f: target });
  }

  /**
   * Fim de mapa: recorde de Fervor por Círculo e, no automático, sobe 1 ponto depois de `fervor.auto.after` mapas
   * limpos seguidos, até o teto do automático (`fervorAutoCap`).
   */
  private fervorOrders(c: Character, content: ContentInfo): void {
    if (content.lair || content.circle <= 0) return;
    const key = String(content.circle);
    if (content.fervor > (c.fervor.best[key] ?? 0)) c.fervor.best[key] = content.fervor;
    if (c.fervor.wait > 0) c.fervor.wait--;
    if (!this.fervorAutoOn(c) || c.fervor.wait > 0) return;
    const n = c.mapChoice.circle;
    if (n !== content.circle) return; // mudou de Círculo neste mapa: o novo começa a contar
    const cur = this.fervorOf(c, n);
    if (cur >= DATA.zones.fervor.max || this.fervorAutoCap(c, n) <= cur) return;
    this.setFervorLevel(c, n, cur + 1);
    c.fervor.wait = DATA.zones.fervor.auto.after;
    this.toast('toast.fervorUp', 'good', { n, f: cur + 1 });
  }

  /** No modo automático dentro dos Círculos, segue a zona com bônus de drop (gira a cada 30 min). */
  private followBonusZone(c: Character): void {
    if (c.autoMode !== 'advance' || c.mapChoice.circle <= 0 || this.s.pendingLair) return;
    const z = bonusZoneAt(this.s.tick, this.s.seed, this.circleZones());
    if (z !== c.mapChoice.zone) c.mapChoice = { zone: z, circle: c.mapChoice.circle };
  }

  toast(key: string, kind: Toast['kind'] = 'info', params?: Record<string, string | number>): void {
    this.toasts.push({ id: this.toastId++, key, kind, params });
    if (this.toasts.length > 20) this.toasts.shift();
  }

  private nextId(): string {
    this.s.idCounter++;
    return `i${this.s.idCounter}`;
  }

  // ───────────────────────────── loop ─────────────────────────────

  tick(): void {
    this.s.tick++;
    if (!this.char) return;
    if (!this.run) this.startMap();
    const run = this.run;
    run?.tick();
    // O herói chegou ao Mercador Errante: as ofertas passam para o Mercador por alguns mapas, e o jogo avisa uma vez onde
    // elas estão (tela do Mercador, tecla V) e por quanto tempo.
    if (run) {
      this.absorbMerchant(run);
      for (const e of run.events) {
        if (e instanceof MerchantEvent && e.takeMet()) this.toast('toast.merchant', 'info', { n: DATA.events.merchant.offerMaps, shortcut: 'merchant' });
        else if (e instanceof AmbushEvent && e.takeSealed()) this.toast('toast.ambush', 'warn');
      }
    }
  }

  startMap(): void {
    const c = this.needChar();
    // Mercador Errante: cada mapa novo conta um dos mapas das ofertas; sem mapas ou sem ofertas, ele vai embora.
    const w = this.s.wanderer;
    if (w) {
      w.mapsLeft--;
      if (w.mapsLeft <= 0 || w.offers.every((o) => o.bought)) this.s.wanderer = null;
    }
    this.followBonusZone(c);
    this.syncSlots(c); // a suprema abre ao chegar ao Salão: antes de montar o mapa, para já entrar na barra
    this.fervorClamp(c);
    this.s.mapCounter++;
    const content = this.currentContent();
    this.noticeRule(content);
    const seed = hash32(this.s.seed, this.s.mapCounter, 0x6d6170);
    const z = content.zone;
    const bossLater = content.circle === 0 && !content.lair && z.bossFromMap !== undefined && !c.progress.cleared.includes(z.id)
      && (c.progress.zoneMaps[z.id] ?? 0) < z.bossFromMap - 1;
    // Primeiros mapas da zona (gentleMaps): só comuns, para o herói novo não morrer antes do primeiro item.
    const gentle = content.circle === 0 && !content.lair && (c.progress.zoneMaps[z.id] ?? 0) < (z.gentleMaps ?? 0);
    const plan = buildMapPlan(content, seed, !bossLater, gentle);
    const tabs = this.unlockedTabs(c);
    const events = rollEvents(plan, () => this.s.settings.ruptureChoice, tabs.has('league'), tabs.has('bench'), this.s.era.id);
    this.mapGoal = this.rollGoal(c, plan, events);
    if (this.mapGoal) this.toast('toast.goal', 'info', { goal: this.mapGoal.kind });
    this.lootRng = new Rng(hash32(seed, 0x6c6f6f74));
    this.uRng = null;
    this.dropped.clear();
    this.mapItems = 0;
    this.mapBest = null;
    const skills = loadoutSkills(c);
    this.run = new MapRun(plan, this.stats(), skills, c.ai, this.hooks, events);
    this.setRunTriggers(c, skills);
    this.pointsAtMapStart = { skill: c.skillPoints, talent: c.talentPoints, attr: c.attrPoints };
    this.run.burstRecord = this.s.era.burst.record;
    this.run.first20 = this.s.era.burst.first20Tick !== null;
  }

  /**
   * Aviso da regra do Círculo (achado D1) quando o herói vai para outro Círculo. Não está no save: depois de carregar,
   * o 1º mapa avisa de novo. Ir ao Covil e voltar ao mesmo Círculo não repete o aviso.
   */
  private noticeRule(content: ContentInfo): void {
    if (content.circle <= 0 || content.lair) return;
    if (content.circle !== this.ruleCircle) {
      this.ruleCircle = content.circle;
      const rule = circleRule(content);
      if (rule) this.toast(`toast.rule.${rule.id}`, 'info');
    }
    // A segunda regra avisa à parte, na primeira vez que o mapa sai com ela.
    const add = content.late && content.circle !== this.lateNoticed ? lateRule(content) : null;
    if (add) {
      this.lateNoticed = content.circle;
      this.toast(`toast.rule.${add.id}`, 'info');
    }
  }

  /** Reaplica stats no mapa em andamento depois de equipar/alocar algo. */
  private refreshRun(): void {
    const c = this.char;
    if (!c || !this.run) return;
    this.touch();
    const skills = loadoutSkills(c);
    this.run.setStats(this.stats(), skills, c.ai);
    this.setRunTriggers(c, skills);
  }

  /** Gatilhos da build no mapa, com o teto de profundidade e a regra do coeficiente que os Votos mudam. */
  private setRunTriggers(c: Character, skills: ReturnType<typeof loadoutSkills>): void {
    if (!this.run) return;
    this.run.trig.setTriggers(resolveTriggers(c, skills));
    const v = this.run.stats.vow;
    this.run.trig.setRules(v.maxDepth, v.keepRootCoef);
  }

  /** Skills com encaixe novo: o próximo uso sai marcado no quadro (`fresh`). Só da sessão, não vai para o save. */
  private readonly freshSockets = new Set<string>();

  private readonly hooks: RunHooks = {
    onKill: (run, info) => this.onKill(run, info),
    onDeath: (run, info) => this.onDeath(run, info),
    onRestart: () => this.startMap(),
    onComplete: (run) => this.onComplete(run),
    grant: (kind, amount, reason) => {
      this.eco.grant(kind, amount, reason);
      this.touch();
    },
    dropFromEvent: (run, req) => this.dropFromEvent(run, req),
    ruptureChoice: () => this.s.settings.ruptureChoice,
    statsWith: (extra) => computeStats(this.needChar(), { extraMods: extra }),
    onCast: (skillId) => { this.skillUse[skillId] = (this.skillUse[skillId] ?? 0) + 1; },
    takeFresh: (skillId) => this.freshSockets.delete(skillId),
    onBurstRecord: (_run, n, first20) => {
      const b = this.s.era.burst;
      b.record = Math.max(b.record, n);
      if (first20 && b.first20Tick === null) b.first20Tick = this.s.tick;
      this.touch();
    },
  };

  /**
   * Objetivo pequeno do mapa em andamento (proposta de salas, 3.4): o tipo e o evento que diz se foi cumprido. Só existe
   * quando a heroína está presa (`goals.stuck`); não vai para o save (o mapa em andamento também não).
   */
  mapGoal: { kind: GoalKind; event: MapEvent } | null = null;

  /**
   * Sorteia o objetivo do mapa quando a heroína venceu `events.goals.afterMaps` mapas seguidos sem poder avançar, e
   * garante o evento dele (usa o do mapa quando já existe). Sem sala livre para o tipo sorteado, vira o elite marcado.
   */
  private rollGoal(c: Character, plan: MapPlan, events: MapEvent[]): { kind: GoalKind; event: MapEvent } | null {
    const G = DATA.events.goals;
    if (c.goals.stuck < G.afterMaps || plan.gentle || plan.content.lair) return null;
    const rng = new Rng(hash32(plan.seed, 0x676f616c));
    let kind: GoalKind = rng.weighted(G.kinds, (k) => k[1])[0];
    if (kind === 'ambush' && plan.content.level < DATA.events.special.ambush.minLevel) kind = 'marked';
    const taken = new Set(events.map((e) => e.room));
    let event: MapEvent | null = null;
    if (kind === 'vault') {
      event = events.find((e) => e.id === 'coffer') ?? null;
      if (!event) {
        const room = new CofferEvent(hash32(plan.seed, 0x676f6131), plan.rooms.length);
        // Sorteia a sala sem mexer no plano; só monta a câmara se a sala estiver livre.
        if (!taken.has(room.room) && !plan.rooms[room.room]?.boss) event = new CofferEvent(hash32(plan.seed, 0x676f6131), plan.rooms.length, plan);
      }
    } else if (kind === 'ambush') {
      event = events.find((e) => e.id === 'ambush') ?? AmbushEvent.create(hash32(plan.seed, 0x676f6132), plan, taken);
    }
    if (!event) {
      kind = 'marked';
      event = MarkedEvent.create(hash32(plan.seed, 0x676f6133), plan, taken);
    }
    if (!event) return null;
    if (!events.includes(event)) events.push(event);
    return { kind, event };
  }

  /** Fim do mapa com o objetivo cumprido: sorteia a recompensa (material, ponto na barra ou baú), com as chances dos dados. */
  private goalReward(c: Character, run: MapRun): void {
    const goal = this.mapGoal;
    if (!goal || !goal.event.goalDone?.()) return;
    const G = DATA.events.goals;
    const rng = new Rng(hash32(run.plan.seed, 0x72657764));
    const kind = rng.weighted(G.rewards, (r) => r[1])[0];
    if (kind === 'material') {
      const [mat, n] = rng.weighted(G.materials, (m) => m[2]);
      this.eco.grant(mat, n, 'goal');
      this.toast('toast.goalDone.material', 'good', { mat, n });
    } else if (kind === 'bar') {
      c.goals.bar++;
      if (c.goals.bar >= G.bar.need) {
        c.goals.bar = 0;
        this.eco.grant(G.bar.kind, G.bar.amount, 'goal');
        this.toast('toast.goalDone.barFull', 'good', { mat: G.bar.kind, n: G.bar.amount });
      } else this.toast('toast.goalDone.bar', 'good', { have: c.goals.bar, need: G.bar.need });
    } else {
      this.dropFromEvent(run, { x: run.hero.x, y: run.hero.y, items: G.chest.items, rarityBonus: G.chest.rarityBonus });
      this.toast('toast.goalDone.chest', 'good', { n: G.chest.items });
    }
    this.lastReport?.rewards.push({ key: `goal.reward.${kind}`, amount: 1 });
  }

  /**
   * Conta os mapas vencidos seguidos sem poder avançar: a área seguinte existe e a build não passa no que ela pede (a
   * mesma regra do avanço automático). Mudar de área, ou não ter área acima, zera.
   */
  private updateStuck(c: Character, content: ContentInfo): void {
    const moved = c.mapChoice.zone !== content.zone.id || c.mapChoice.circle !== content.circle;
    const next = moved || content.lair ? null : this.nextArea(c, content);
    // Sem área acima, ou a "próxima" é esta mesma (zona da campanha ainda não vencida): não está presa.
    const same = next !== null && next.zone === content.zone.id && next.circle === content.circle;
    if (!next || same) { if (!content.lair) c.goals.stuck = 0; return; }
    const need = this.readiness(contentFor(next.zone, next.circle, this.s.tick, this.s.seed));
    const ready = !need.levelShort && need.failed.length <= DATA.config.autoProgress.maxFailedChecks;
    c.goals.stuck = ready ? 0 : c.goals.stuck + 1;
  }

  /** Usos de cada skill nesta sessão (só medição: personas e testes; não vai para o save). */
  readonly skillUse: Record<string, number> = {};

  private lootCtx(run: MapRun): LootCtx {
    if (!this.lootRng) this.lootRng = new Rng(hash32(run.plan.seed, 0x6c6f6f74));
    return { rng: this.lootRng, content: run.plan.content, stats: run.stats, pity: this.s.pity };
  }

  private onKill(run: MapRun, info: KillInfo): void {
    const c = this.needChar();
    c.stats.kills++;
    const diff = Math.abs(c.level - info.level);
    const L = DATA.progression.levelDiff;
    const mult = diff <= L.freeRange ? 1 : Math.max(L.minMult, 1 - (diff - L.freeRange) * L.penaltyPerLevel);
    const xp = info.xp * mult * run.stats.xpMult * run.plan.content.xpMult;
    run.xpGained += xp;
    this.addXp(c, xp);
    const loot = rollKillLoot(this.lootCtx(run), info.tier, info.level, DATA.monsterById.get(info.kind)?.loot ?? 1);
    if (loot.gold > 0) {
      this.eco.grant('gold', loot.gold, 'drop');
      run.goldGained += loot.gold;
    }
    for (const m of loot.materials) {
      this.eco.grant(m.kind, m.amount, 'drop');
      this.markDropped(m.kind);
      run.pushFx({ t: 'drop', x: info.x, y: info.y, r: -1, label: m.kind, better: false });
    }
    const uChance = globalUniqueChance(run.plan.content, run.stats.itemFind, tierRarityBonus(info.tier));
    for (const d of loot.items) {
      // Qualquer item que cai pode virar Abrasado (fluxo de sorteio próprio: sem Abrasado, o loot sai igual ao de antes).
      const uid = rollGlobalUnique(this.uniqueRng(run), uChance, d.ilvl, this.s.uniqueLog);
      const item = uid
        ? generateUnique({ id: this.nextId(), uniqueId: uid, seed: d.seed, level: d.ilvl, src: run.plan.content.key, tick: this.s.tick, era: this.s.era.id })
        : generateItem({ id: this.nextId(), seed: d.seed, ilvl: d.ilvl, rarity: d.rarity, src: run.plan.content.key, tick: this.s.tick, era: this.s.era.id });
      this.receiveItem(run, item, info.x, info.y);
    }
    this.firstItemDrop(c, run, info.x, info.y);
    if (info.boss) {
      this.onBossKilled(c, info.kind);
      const drop = rollBossUnique(this.s, run.plan.content, info.kind, c.preset, this.uniqueRng(run));
      if (drop) {
        const item = generateUnique({
          id: this.nextId(), uniqueId: drop.id, seed: this.uniqueRng(run).u32(), level: run.plan.content.level, src: run.plan.content.key,
          tick: this.s.tick, era: this.s.era.id, first: drop.first,
        });
        this.receiveItem(run, item, info.x, info.y);
      }
    }
    this.awakenKill(c);
    this.touch();
  }

  /** Sorteio dos Abrasados no mapa: fluxo próprio, para não mexer no sorteio do loot (os golden ficam iguais). */
  private uniqueRng(run: MapRun): Rng {
    if (!this.uRng) this.uRng = new Rng(hash32(run.plan.seed, 0x756e6971));
    return this.uRng;
  }
  private uRng: Rng | null = null;

  /**
   * Despertar: cada abate soma 1 em todo Abrasado equipado (chefe conta 1, como qualquer abate). Ao subir de nível,
   * aviso no canto e os gatilhos do mapa passam a usar os números novos.
   */
  private awakenKill(c: Character): void {
    let up = false;
    for (const slot of EQUIP_SLOTS) {
      const it = c.equipment[slot];
      if (!it?.unique) continue;
      const before = awakenLevel(it.unique.kills);
      it.unique.kills++;
      const e = this.s.uniqueLog[it.unique.id];
      if (e) e.maxKills = Math.max(e.maxKills, it.unique.kills);
      const after = awakenLevel(it.unique.kills);
      if (after > before) {
        up = true;
        this.toast('toast.awaken', 'good', { unique: it.unique.id, level: after });
      }
    }
    if (up) this.refreshRun();
  }

  private markDropped(kind: string): void {
    if (kind === 'ascension' || kind === 'reforge') this.dropped.add(kind);
  }

  private dropFromEvent(run: MapRun, req: { x: number; y: number; items: number; rarityBonus: number; baseId?: string; gold?: number }): void {
    const ctx = this.lootCtx(run);
    for (let i = 0; i < req.items; i++) {
      const rarity = rollRarity(ctx, req.rarityBonus);
      const item = generateItem({
        id: this.nextId(), seed: ctx.rng.u32(), ilvl: run.level, rarity: req.baseId ? (Math.max(1, rarity) as Rarity) : rarity,
        baseId: req.baseId, src: `${run.plan.content.key}:event`, tick: this.s.tick, era: this.s.era.id,
      });
      this.receiveItem(run, item, req.x, req.y);
    }
    if (req.gold) {
      const S = DATA.monsters.scaling;
      const g = Math.round(S.goldBase * Math.pow(S.goldGrowth, run.level - 1) * req.gold);
      this.eco.grant('gold', g, 'event');
      run.goldGained += g;
    }
    this.touch();
  }

  /** Item caiu: passa pelo filtro (guardar / vender / desmanchar). Inventário cheio → vende (recuperável na lixeira). */
  receiveItem(run: MapRun | null, item: Item, x: number, y: number): FilterAction {
    const c = this.needChar();
    const better = this.isBetter(item);
    // a prévia do Filtro: os últimos itens que caíram, como chegaram (cópia: o item guardado pode ser forjado depois)
    this.recentDrops.unshift({ item: structuredClone(item), better, tick: this.s.tick });
    if (this.recentDrops.length > RECENT_DROPS) this.recentDrops.length = RECENT_DROPS;
    if (item.rarity === 3) return this.receiveUnique(run, c, item, x, y);
    if (item.rarity === 2) this.dropped.add('exquisite');
    let { action } = decideDrop(activeFilter(this.s), item, better);
    if (action === 'keep' && c.inventory.length >= DATA.config.inventorySize) {
      // Inventário cheio: abre espaço vendendo o pior item destravado, se o novo valer mais. Tudo vai para a lixeira.
      // Uma melhoria não se perde por a bolsa estar toda temperada: nesse caso sai a pior temperada (vai para a Lixeira).
      const worst = this.worstInventoryItem(c, better);
      if (worst && (better || itemRank(item) > itemRank(worst))) {
        this.removeFromInventory(c, worst.id);
        this.destroyItem(worst, 'sell');
      } else {
        action = 'sell';
      }
      // Avisa só na primeira vez (auditoria de diversão, D4: era 1 aviso por minuto); depois a bolsa mostra a conta.
      c.bagSold++;
      if (!this.s.seenTips.includes(BAG_FULL_TIP)) {
        this.s.seenTips.push(BAG_FULL_TIP);
        this.toast('toast.invFull', 'tip');
      }
    } else if (action === 'keep') {
      c.bagSold = 0;
    }
    if (action === 'keep') {
      c.inventory.push(item);
      this.mapItems++;
      if (!this.mapBest || itemRank(item) + (better ? 500 : 0) > itemRank(this.mapBest.item) + (this.mapBest.better ? 500 : 0)) {
        this.mapBest = { item, better };
      }
      run?.pushFx({ t: 'drop', x, y, r: item.rarity, label: item.baseId, better });
    } else {
      this.destroyItem(item, action);
    }
    return action;
  }

  /**
   * Abrasado que caiu (especificação 2.3): sempre guardado, nenhuma regra do filtro o vende ou desmancha. Com a bolsa
   * cheia vai para o baú; com o baú cheio, a bolsa aceita acima do limite (nunca vai para a lixeira, que apaga).
   */
  private receiveUnique(run: MapRun | null, c: Character, item: Item, x: number, y: number): FilterAction {
    recordUnique(this.s, item);
    if (c.inventory.length < DATA.config.inventorySize) c.inventory.push(item);
    else {
      const tab = this.s.chest.find((t) => t.length < DATA.config.chestTabSize);
      if (tab) tab.push(item);
      else c.inventory.push(item);
    }
    if (run) {
      this.mapItems++;
      this.mapBest = { item, better: this.isBetter(item) };
      run.pushFx({ t: 'drop', x, y, r: 3, label: item.baseId, better: this.mapBest.better });
    }
    this.toast('toast.unique', 'good', { unique: item.unique?.id ?? '' });
    return 'keep';
  }

  /**
   * A peça de menor classe que pode sair sozinha para abrir espaço: sem trava, sem Têmpera, não Abrasada e que não seja
   * uma melhoria esperando para ser equipada. `orTempered`: sem nenhuma dessas, aceita uma temperada.
   */
  private worstInventoryItem(c: Character, orTempered: boolean): Item | null {
    for (const tempered of orTempered ? [false, true] : [false]) {
      const found = c.inventory
        .filter((it) => !it.locked && it.rarity !== 3 && it.temper > 0 === tempered)
        .toSorted((a, b) => itemRank(a) - itemRank(b))
        .find((it) => !this.waitsToEquip(c, it));
      if (found) return found;
    }
    return null;
  }

  /**
   * Melhoria que o "Equipar melhorias" ainda vai vestir. Melhor que um Abrasado vestido não conta: o jogo nunca o troca
   * sozinho, e proteger essas peças entupia a bolsa (medido no `balance`: 36 de 60).
   */
  private waitsToEquip(c: Character, it: Item): boolean {
    const cmp = this.compare(it);
    return this.betterCmp(cmp) && c.equipment[cmp.slot]?.rarity !== 3;
  }

  /** Vaga para uma compra automática: com a bolsa cheia, vende a peça que sairia para um drop melhor. */
  private makeRoom(c: Character): boolean {
    if (c.inventory.length < DATA.config.inventorySize) return true;
    const worst = this.worstInventoryItem(c, true);
    if (!worst) return false;
    this.removeFromInventory(c, worst.id);
    this.destroyItem(worst, 'sell');
    c.bagSold++;
    return true;
  }

  private destroyItem(item: Item, action: 'sell' | 'disenchant'): { kind: string; amount: number } {
    return this.destroyBatch([item], action);
  }

  /**
   * Vende ou desmancha as peças (já fora da bolsa) de uma vez: o total entra na carteira e o lote vira uma linha só na
   * Lixeira (Desfazer devolve todas). Um lote grande não empurra as linhas antigas para fora (decisão do usuário).
   */
  private destroyBatch(items: Item[], action: 'sell' | 'disenchant'): { kind: string; amount: number } {
    const got = { kind: action === 'sell' ? 'gold' : 'ash', amount: items.reduce((n, it) => n + (action === 'sell' ? sellPrice(it) : ashValue(it)), 0) };
    if (items.length === 0) return got;
    this.eco.grant(got.kind, got.amount, action === 'sell' ? 'sell' : 'disenchant');
    this.s.trash.unshift({ items, action, got, tick: this.s.tick });
    if (this.s.trash.length > DATA.config.trashSize) this.s.trash.length = DATA.config.trashSize;
    if (this.benchItem !== null && items.some((it) => it.id === this.benchItem)) this.benchItem = null;
    return got;
  }

  /** As marcadas que ainda estão na bolsa e destravadas, na ordem da bolsa. */
  markedItems(c: Character): Item[] {
    const marked = new Set(this.bagMarked);
    return c.inventory.filter((i) => marked.has(i.id) && !i.locked);
  }

  /** O que faz a peça pedir confirmação antes de ir num lote (vazio: vai sem perguntar). */
  bagRisk(it: Item): BagRisk[] {
    const why: BagRisk[] = [];
    if (it.rarity === 2) why.push('exquisite');
    if (it.rarity === 3) why.push('unique');
    if (this.isBetter(it)) why.push('better');
    if (it.temper > 0) why.push('tempered');
    return why;
  }

  addXp(c: Character, amount: number): void {
    const max = DATA.config.maxLevel;
    if (c.level >= max) {
      this.s.legend.xp += amount;
      while (this.s.legend.xp >= legendXpToNext(this.s.legend.level)) {
        this.s.legend.xp -= legendXpToNext(this.s.legend.level);
        this.s.legend.level++;
        this.s.legend.points++;
        this.toast('toast.legend', 'good', { level: this.s.legend.level });
      }
      return;
    }
    c.xp += amount;
    let leveled = false;
    const hadPoints = c.skillPoints > 0 || c.talentPoints > 0 || c.attrPoints > 0;
    while (c.level < max && c.xp >= xpToNext(c.level)) {
      c.xp -= xpToNext(c.level);
      c.level++;
      c.attrPoints += DATA.config.attrPointsPerLevel;
      c.skillPoints += DATA.config.skillPointsPerLevel;
      c.talentPoints += DATA.config.talentPointsPerLevel;
      leveled = true;
    }
    if (c.level >= max) c.xp = 0;
    if (leveled) {
      this.saveHint = true;
      this.toast('toast.levelUp', 'good', { level: c.level });
      this.run?.pushFx({ t: 'level', level: c.level });
      this.syncSlots(c);
      // A distribuição automática espera o jogador: o ponto novo fica até o fim do próximo mapa (decisão do usuário).
      if (this.autoOn('autoAllocate') && !hadPoints) this.toast('toast.pointsWait', 'info');
      refreshOnboarding(this.onbHost(), c);
      this.refreshRun();
      if (this.run) this.run.hero.hp = this.run.stats.life;
    }
  }

  private onBossKilled(c: Character, kind: string): void {
    if (!c.progress.bosses.includes(kind)) {
      c.progress.bosses.push(kind);
      c.talentPoints += 1; // Renome (ponto de Talento, F11)
      this.toast('toast.renown', 'good', { boss: kind });
    }
  }

  /**
   * Ordens de forja (automação conquistada): no fim do mapa, Têmpera e Afinar (pior afixo) em cada equipado, sem nunca
   * gastar a parte guardada do ouro (`config.autoForge.keepGold`). Avisa uma vez por mapa o que fez.
   */
  private forgeOrders(c: Character): void {
    if (!this.autoOn('autoForge')) return;
    let tempers = 0;
    let refines = 0;
    let kindles = 0;
    let gold = 0;
    const tryCraft = (recipe: RecipeId, it: Item, affixId?: string): boolean => {
      const chk = checkCraft(recipe, it, this.eco, affixId);
      const cost = chk.costs.find((x) => x.kind === 'gold')?.amount ?? 0;
      if (!chk.ok || cost > this.eco.balance('gold') * (1 - DATA.config.autoForge.keepGold)) return false;
      if (!applyCraft(recipe, it, this.eco, affixId).ok) return false;
      gold += cost;
      return true;
    };
    for (const slot of EQUIP_SLOTS) {
      const it = c.equipment[slot];
      if (!it) continue;
      if (tryCraft('temper', it)) tempers++;
      const worst = it.affixes.filter((a) => checkCraft('refine', it, this.eco, a.id).ok).toSorted((a, b) => b.tier - a.tier)[0];
      if (worst && tryCraft('refine', it, worst.id)) refines++;
    }
    // Avivar o Calor (gasto de ouro que cresce com a renda): um por mapa, no equipado que só não afina por falta de Calor.
    const cold = this.kindleTarget(c, this.eco.balance('gold') * (1 - DATA.config.autoForge.keepGold));
    if (cold && tryCraft('kindle', cold)) kindles++;
    const surplus = this.surplusReforge(c);
    gold += surplus.gold;
    const reforges = surplus.reforges;
    if (tempers + refines + kindles + reforges > 0) this.toast('toast.forgeOrders', 'info', { tempers, refines, kindles, reforges, gold });
  }

  /** Ouro que a forja automática nunca gasta na Reforja: `reserveTempers` × a próxima Têmpera mais cara dos equipados. */
  surplusReserve(c: Character): number {
    let worst = 0;
    for (const slot of EQUIP_SLOTS) {
      const it = c.equipment[slot];
      if (!it || it.temper >= DATA.items.temper.max) continue;
      worst = Math.max(worst, craftCosts('temper', it).find((x) => x.kind === 'gold')?.amount ?? 0);
    }
    return worst * DATA.config.autoForge.surplus.reserveTempers;
  }

  /**
   * Ouro sem destino (decisão da coordenação, 2026-12-11): reforja a peça sobrando na bolsa (não travada, Encantada ou
   * Primorosa, do nível de item do equipado ou acima) até ela ter mais stats que o preset quer do que o equipado pior do
   * espaço; a troca fica com o "Equipar melhorias". Nunca mexe no equipado e nunca gasta abaixo de `surplusReserve`.
   */
  surplusReforge(c: Character): { reforges: number; gold: number } {
    const wants = new Set(this.presetOf(c)?.wants ?? []);
    const out = { reforges: 0, gold: 0 };
    if (wants.size === 0) return out;
    const wanted = (it: Item): number => it.affixes.filter((a) => wants.has(resolveAffix(a, it).stat)).length;
    const worn = (it: Item): Item[] => equipSlotsFor(slotOf(it)).map((s) => c.equipment[s]).filter((x): x is Item => x !== undefined);
    const bar = (it: Item): number => {
      const w = worn(it);
      return w.length < equipSlotsFor(slotOf(it)).length ? -1 : Math.min(...w.map(wanted));
    };
    const target = c.inventory
      .filter((it) => !it.locked && (it.rarity === 1 || it.rarity === 2) && it.ilvl >= Math.max(0, ...worn(it).map((w) => w.ilvl)) && wanted(it) <= bar(it))
      .toSorted((a, b) => b.ilvl - a.ilvl || a.reforgeCount - b.reforgeCount)[0];
    if (!target) return out;
    const reserve = this.surplusReserve(c);
    const hammer = DATA.economy.vendor.find((v) => v.id === 'reforge')?.price ?? Infinity;
    while (out.reforges < DATA.config.autoForge.surplus.maxPerMap && wanted(target) <= bar(target)) {
      const needHammer = this.eco.balance('reforge') <= 0;
      const craftGold = craftCosts('reforge', target).find((x) => x.kind === 'gold')?.amount ?? 0;
      const total = craftGold + (needHammer ? hammer : 0);
      if (this.eco.balance('gold') - total < reserve) break;
      if (needHammer && !this.buy('reforge').ok) break;
      if (!applyCraft('reforge', target, this.eco).ok) break;
      out.reforges++;
      out.gold += total;
    }
    return out;
  }

  /**
   * Equipado que mais vale avivar agora (o de Avivar mais barato entre os que cabem em `budget`): tem afixo abaixo do
   * teto do nível do item e o Calor não dá nem para o Afinar mais leve. Item com tudo no teto não é avivado.
   */
  kindleTarget(c: Character, budget: number): Item | null {
    let best: { it: Item; cost: number } | null = null;
    for (const slot of EQUIP_SLOTS) {
      const it = c.equipment[slot];
      if (!it || it.rarity === 0 || it.rarity === 3 || it.heat >= DATA.economy.recipes.refine.heat[0]) continue;
      const cap = bestTierForIlvl(it.ilvl);
      if (!it.affixes.some((a) => a.tier > cap)) continue;
      const cost = craftCosts('kindle', it).find((x) => x.kind === 'gold')?.amount ?? Infinity;
      if (cost <= budget && (!best || cost < best.cost)) best = { it, cost };
    }
    return best?.it ?? null;
  }

  /**
   * Distribuição automática no fim do mapa: gasta só os pontos que já esperavam quando o mapa começou (o jogador teve
   * um mapa inteiro para usar). Os que chegaram durante o mapa esperam o próximo.
   */
  private allocateWaitedPoints(c: Character): void {
    if (!this.autoOn('autoAllocate')) return;
    const at = this.pointsAtMapStart;
    const waited = { skill: Math.min(c.skillPoints, at.skill), talent: Math.min(c.talentPoints, at.talent), attr: Math.min(c.attrPoints, at.attr) };
    if (waited.skill + waited.talent + waited.attr === 0) return;
    const fresh = { skill: c.skillPoints - waited.skill, talent: c.talentPoints - waited.talent, attr: c.attrPoints - waited.attr };
    c.skillPoints = waited.skill;
    c.talentPoints = waited.talent;
    c.attrPoints = waited.attr;
    this.suggestAllocation();
    c.skillPoints += fresh.skill;
    c.talentPoints += fresh.talent;
    c.attrPoints += fresh.attr;
    this.pointsAtMapStart = { skill: 0, talent: 0, attr: 0 };
  }

  /** Preset de build do personagem (o escolhido, ou o primeiro da classe). */
  private presetOf(c: Character): BuildPreset | undefined {
    return PRESETS.find((x) => x.id === c.preset) ?? PRESETS.find((x) => x.classId === c.classId);
  }

  /** "Sugestão": gasta pontos livres seguindo o preset de build do personagem (`only: 'attrs'`: só os de atributo). */
  suggestAllocation(only?: 'attrs'): void {
    const c = this.char;
    if (!c) return;
    const p = this.presetOf(c);
    if (!p) return;
    spendAttrs(this, p);
    if (only !== 'attrs') spendSkills(this, p);
  }

  /** Quantos pontos livres a sugestão põe em cada atributo (a mesma conta que ela aplica). */
  attrPlan(): Record<AttrKey, number> {
    const c = this.needChar();
    const out: Record<AttrKey, number> = { str: 0, dex: 0, int: 0, vit: 0 };
    const p = this.presetOf(c);
    if (!p || c.attrPoints <= 0) return out;
    for (const k of planAttrSequence(c.attrs, classOf(c).startAttrs, c.attrPoints, p)) out[k] += 1;
    return out;
  }

  /**
   * Os três números da ficha (DPS e vida arredondados, vida efetiva) se a heroína tivesse estes pontos a mais: a prévia
   * de +1 ponto e a da sugestão na tela de Atributos. Diferenças absolutas.
   */
  previewAttrs(add: Partial<Record<AttrKey, number>>): { dps: number; life: number; ehp: number } {
    return this.previewChar((c) => {
      const attrs = { ...c.attrs };
      for (const [k, v] of Object.entries(add) as [AttrKey, number][]) attrs[k] += v;
      return { ...c, attrs };
    });
  }

  /**
   * Os três números da ficha (DPS e vida arredondados, vida efetiva) num personagem hipotético: diferenças absolutas
   * contra o de agora. Serve às prévias das telas (+1 ponto de atributo, +1 rank de skill, trocar a skill da vaga).
   */
  previewChar(mutate: (c: Character) => Character): { dps: number; life: number; ehp: number } {
    const c = this.needChar();
    const next = mutate(c);
    const before = this.stats();
    const after = computeStats(next);
    const content = this.currentContent();
    const scoreOf = (who: Character, st: HeroStats) => ({
      dps: mainDps(st, loadoutSkills(who)[0] ?? null), ehp: computeEhp(st, content.level, content.resPenalty).total,
    });
    const a = scoreOf(c, before);
    const b = scoreOf(next, after);
    return { dps: Math.round(b.dps) - Math.round(a.dps), life: Math.round(after.life) - Math.round(before.life), ehp: b.ehp - a.ehp };
  }

  private onDeath(run: MapRun, info: DeathInfo): void {
    const c = this.needChar();
    c.stats.deaths++;
    this.death = {
      killer: info.killer, tier: info.tier, dmgType: info.dmgType, amount: info.amount, content: run.plan.content.key,
      failed: this.evaluateChecks(run.plan.content).filter((x) => !x.ok),
      potions: run.hero.potions, potionsMax: run.stats.potionCharges, tips: deathTips(run.hero.potions, info.ailment),
      ...(info.ailment ? { ailment: info.ailment } : {}),
    };
    this.pushSample(c, run, true);
    noteIdleMap(this.onbHost()); // morrer também conta como mapa sem comando
    this.allocateWaitedPoints(c); // morrer também fecha o mapa: o herói não fica fraco esperando pontos parados
    this.toast('toast.death', 'warn', { killer: info.killer });
    c.streak = 0;
    c.fails++;
    c.fervor.wait = Math.max(c.fervor.wait, DATA.zones.fervor.auto.after); // morrer adia a próxima subida do Fervor
    if (c.fails >= DATA.config.autoProgress.fallbackAfter) this.stepBack(c, run.plan.content);
    this.touch();
  }

  /** Recuo automático depois de N mortes seguidas (o herói nunca fica preso morrendo). */
  private stepBack(c: Character, content: ContentInfo): void {
    c.fails = 0;
    c.streak = 0;
    delete c.awaitChecks;
    if (content.lair) {
      this.s.pendingLair = false;
      c.lairWait = DATA.events.rupture.autoLair.retryMaps; // o Covil automático espera mais antes de tentar de novo
      this.toast('toast.lairFailed', 'warn');
      return;
    }
    if (c.autoMode !== 'advance') return;
    // Com Fervor no Círculo, o recuo desce 1 ponto do Fervor antes de descer de Círculo.
    const fervor = this.fervorOf(c, content.circle);
    if (content.circle > 0 && fervor > 0) {
      this.setFervorLevel(c, content.circle, fervor - 1);
      c.fervor.wait = DATA.zones.fervor.auto.afterFall;
      this.toast('toast.fervorFall', 'warn', { n: content.circle, f: fervor - 1 });
      return;
    }
    if (content.circle > 1) c.mapChoice = { zone: c.mapChoice.zone, circle: content.circle - 1 };
    else if (content.circle === 1) c.mapChoice = { zone: 'z4', circle: 0 };
    else {
      const zones = DATA.zones.acts[0]?.zones ?? [];
      const idx = zones.indexOf(content.zone.id);
      if (idx <= 0) return;
      c.mapChoice = { zone: zones[idx - 1] ?? 'z1', circle: 0 };
    }
    this.toast('toast.fallback', 'warn');
  }

  /** A área para onde o avanço automático iria depois de `content` (null no topo desta versão). */
  nextArea(c: Character, content: ContentInfo): { zone: string; circle: number } | null {
    if (content.lair) return null;
    if (content.circle === 0) {
      const z = this.nextCampaignZone(c);
      // Sobe uma zona por vez: depois de recuar por mortes, a zona já vencida logo acima vem antes da próxima da
      // campanha (antes o herói ficava para sempre abaixo se a próxima da campanha era forte demais).
      const actZones = DATA.zones.acts[0]?.zones ?? [];
      const up = actZones[actZones.indexOf(content.zone.id) + 1];
      const climb = up !== undefined && up !== z && c.progress.cleared.includes(up) && this.zoneUnlocked(c, up) ? up : null;
      if (z) return { zone: climb ?? z, circle: 0 };
      if (c.progress.circles && this.circlesAvailable) {
        const zones = this.circleZones();
        const zone = zones.includes(content.zone.id) ? content.zone.id : zones[0] ?? 'z1';
        return { zone, circle: 1 };
      }
      return null;
    }
    const nc = DATA.zones.circles.find((x) => x.n === content.circle + 1);
    return nc ? { zone: content.zone.id, circle: nc.n } : null;
  }

  /** Avanço automático: zona nova logo após o 1º clear; conteúdo já visto depois de N mapas seguidos sem morrer. */
  private tryAdvance(c: Character, content: ContentInfo, firstClear: boolean): void {
    if (c.autoMode !== 'advance' || content.lair) return;
    const AP = DATA.config.autoProgress;
    const waiting = content.circle === 0 && c.awaitChecks === content.zone.id;
    const ready = firstClear || waiting || c.streak >= AP.advanceAfter;
    if (!ready) return;
    const next = this.nextArea(c, content);
    if (!next) return;
    const nextContent = contentFor(next.zone, next.circle, this.s.tick, this.s.seed);
    // Primeira vitória também respeita nível e checks (antes passava direto e o herói morria na zona seguinte).
    const need = this.readiness(nextContent);
    const weak = need.levelShort || need.failed.length > AP.maxFailedChecks;
    if (weak) {
      if (firstClear) {
        c.awaitChecks = content.zone.id;
        this.toast('toast.holdChecks', 'info', { zone: next.zone });
      }
      return;
    }
    delete c.awaitChecks;
    c.mapChoice = next;
    c.streak = 0;
    // Antes de entrar no conteúdo mais difícil, a distribuição automática usa os pontos parados (esperar aqui deixava
    // o herói fraco justo na área nova: 4 mortes em 8 sementes na 1ª hora, contra 2).
    if (this.autoOn('autoAllocate')) {
      this.suggestAllocation();
      this.pointsAtMapStart = { skill: 0, talent: 0, attr: 0 };
    }
    this.toast('toast.advance', 'good');
  }

  /**
   * Covil da Ruptura no fim do mapa (auditoria de diversão, D3). A forja do Coração (automação conquistada) mantém um
   * Coração pronto; no modo avançar, o herói entra no Covil quando passa nos checks dele, com aviso, e depois espera
   * alguns mapas (mais depois de perder: `events.rupture.autoLair`).
   */
  private lairOrders(c: Character, content: ContentInfo): void {
    const R = DATA.events.rupture;
    if (content.lair) c.lairWait = R.autoLair.everyMaps;
    else if (c.lairWait > 0) c.lairWait--;
    if (!this.unlockedTabs(c).has('league')) return;
    if (this.autoOn('autoHeart') && this.eco.balance('heart') === 0 && this.forgeHeart().ok) this.toast('toast.autoHeart', 'info');
    if (c.autoMode !== 'advance' || this.s.pendingLair || c.lairWait > 0 || this.eco.balance('heart') <= 0) return;
    const need = this.readiness(contentFor(DATA.zones.ruptureBoss.id, 0, this.s.tick, this.s.seed));
    if (need.levelShort || need.failed.length > 0) return;
    if (!this.eco.spend([{ kind: 'heart', amount: 1 }], 'autoLair')) return;
    this.s.pendingLair = true;
    this.toast('toast.autoLair', 'good');
  }

  /** Lascas → Coração (custo em events.rupture.heartCost). */
  private forgeHeart(): CommandResult {
    const cost = DATA.events.rupture.heartCost;
    if (!this.eco.spend([{ kind: 'shard', amount: cost }], 'forgeHeart')) return { ok: false, err: 'err.cost' };
    this.eco.grant('heart', 1, 'forgeHeart');
    return { ok: true };
  }

  private onComplete(run: MapRun): void {
    const c = this.needChar();
    const content = run.plan.content;
    c.stats.maps++;
    noteShopMap(this.s); // o estoque do Mercador renova por mapas jogados, nunca pelo relógio
    this.merchantOrders(c, run); // antes do resumo do mapa, que conta o que o Mercador Errante vendeu
    this.emptySlotDrop(c, run); // também antes do resumo: a peça garantida entra como drop do mapa
    this.pushSample(c, run, false);
    this.lastReport = {
      content: content.key, ticks: run.ticks, kills: run.kills, xp: Math.round(run.xpGained), gold: run.goldGained,
      items: this.mapItems, rewards: run.events.flatMap((e) => e.rewards()),
      best: this.mapBest ? {
        id: this.mapBest.item.id, baseId: this.mapBest.item.baseId, rarity: this.mapBest.item.rarity,
        name: this.mapBest.item.name, better: this.mapBest.better, unique: this.mapBest.item.unique?.id ?? null,
      } : null,
    };
    this.goalReward(c, run);
    this.mapGoal = null;
    for (const k of PITY_KEYS) this.s.pity[k] = this.dropped.has(k) ? 0 : (this.s.pity[k] ?? 0) + 1;
    c.fails = 0;
    c.streak++;
    let firstClear = false;
    if (content.circle === 0 && !content.lair) c.progress.zoneMaps[content.zone.id] = (c.progress.zoneMaps[content.zone.id] ?? 0) + 1;
    if (content.circle > 0 && !content.lair) c.progress.circleMaps[String(content.circle)] = (c.progress.circleMaps[String(content.circle)] ?? 0) + 1;
    const mapGift = content.circle === 0 && !content.lair ? content.zone.mapInsignia : undefined;
    if (mapGift && c.progress.zoneMaps[content.zone.id] === mapGift.map) this.giftFamily(mapGift.family, content.zone.id, 'toast.gotInsigniaMap');
    const hadBoss = run.plan.rooms.some((r) => r.boss);
    if (content.lair) {
      this.s.pendingLair = false;
    } else if (content.circle === 0 && hadBoss && !c.progress.cleared.includes(content.zone.id)) {
      firstClear = true;
      if (content.zone.firstClearInsignia) this.grantInsignia('firstClear', content.zone.id);
      if (content.zone.firstClearFamily) this.giftFamily(content.zone.firstClearFamily, content.zone.id, 'toast.gotInsigniaGift');
      c.progress.cleared.push(content.zone.id);
      // A última zona desta versão também abre os Círculos (a zona 5, que os abre no jogo inteiro, pode estar fora).
      const unlocks = content.zone.id === this.lastVersionZone() && !content.zone.unlocks.includes('circles')
        ? [...content.zone.unlocks, 'circles'] : content.zone.unlocks;
      for (const tab of unlocks) {
        if (tab === 'circles') {
          c.progress.circles = true;
          this.s.campaignDone = true;
        }
        this.toast('toast.unlock', 'good', { tab });
        if (!this.s.seenTips.includes(tab)) this.toast(`tip.${tab}`, 'tip');
      }
    }
    // Vaga de skill que abre por zona vencida ou por mapa concluído (o buff no Pátio, a suprema no Salão).
    this.syncSlots(c);
    // Jogador parado há N mapas: liga as automações que faltam antes de usá-las logo abaixo. Tarefa parada: idem, uma a uma.
    noteIdleMap(this.onbHost());
    noteTaskMaps(this.onbHost());
    // A lista de compras vem antes de equipar (o item comprado já entra) e da forja (a Cinza das trocas já serve).
    this.shopOrders(c);
    // Equipa e distribui antes de decidir o avanço: o item e os pontos podem ser o que faltava para os checks.
    if (this.autoOn('autoEquip')) this.equipUpgrades();
    this.allocateWaitedPoints(c);
    this.forgeOrders(c);
    this.tryAdvance(c, content, firstClear);
    this.updateStuck(c, content);
    this.fervorOrders(c, content);
    this.lairOrders(c, content);
    refreshOnboarding(this.onbHost(), c);
    this.run = null;
    this.saveHint = true;
    this.touch();
  }

  /**
   * Peça garantida para espaço vazio (zona com `emptySlotDrop`, o Pátio; teste do usuário, 1b): no fim do mapa, se um espaço
   * do equipamento está vazio e nenhuma peça da bolsa cabe nele, cai uma peça para um desses espaços, no nível do mapa e na
   * raridade dos dados (sem passar do teto da zona). Ao vencer o Pátio a heroína tinha 4 a 7 dos 10 espaços preenchidos.
   */
  private emptySlotDrop(c: Character, run: MapRun): void {
    const content = run.plan.content;
    const rarity = content.zone.emptySlotDrop;
    if (rarity === undefined || content.circle !== 0 || content.lair) return;
    const want = this.emptyItemSlots(c);
    for (const it of c.inventory) {
      const i = want.indexOf(slotOf(it));
      if (i >= 0) want.splice(i, 1);
    }
    if (want.length === 0) return;
    this.giveSlotItem(run, want, rarity, 'slot', run.hero.x, run.hero.y);
  }

  /** O 1º item do herói novo (zona com `firstItem`): cai no abate marcado, onde o monstro morreu. Uma vez só. */
  private firstItemDrop(c: Character, run: MapRun, x: number, y: number): void {
    const content = run.plan.content;
    const first = content.zone.firstItem;
    if (!first || content.circle !== 0 || content.lair || c.stats.kills !== first.atKill) return;
    // Só os espaços da lista: um anel Comum quase não vale nada e o filtro o desmancharia sem a peça aparecer no chão.
    const want = this.emptyItemSlots(c).filter((s) => first.slots.includes(s));
    if (want.length > 0) this.giveSlotItem(run, want, first.rarity, 'first', x, y);
  }

  private emptyItemSlots(c: Character): SlotId[] {
    return EQUIP_SLOTS.filter((s) => !c.equipment[s]).map((s) => (s === 'ring1' || s === 'ring2' ? 'ring' : s));
  }

  /** Peça garantida para um dos espaços pedidos, com sorteio próprio (não mexe no sorteio do loot). */
  private giveSlotItem(run: MapRun, want: SlotId[], rarity: number, tag: 'first' | 'slot', x: number, y: number): void {
    const content = run.plan.content;
    const rng = new Rng(hash32(run.plan.seed, tag === 'slot' ? 0x736c6f74 : 0x66697273));
    const item = generateItem({
      id: this.nextId(), seed: rng.u32(), ilvl: run.level, rarity: Math.min(rarity, content.rarityMax) as Rarity, slot: rng.pick(want),
      src: `${content.key}:${tag}`, tick: this.s.tick, era: this.s.era.id,
    });
    this.receiveItem(run, item, x, y);
  }

  private pushSample(c: Character, run: MapRun, died: boolean): void {
    const sample: MapSample = { ticks: run.ticks, kills: run.kills, xp: Math.round(run.xpGained), gold: run.goldGained, died };
    c.recentMaps.push(sample);
    if (c.recentMaps.length > DATA.config.telemetryMapWindow) c.recentMaps.shift();
  }

  nextCampaignZone(c: Character): string | null {
    const zones = DATA.zones.acts[0]?.zones ?? [];
    for (const z of zones) if (!c.progress.cleared.includes(z)) return this.zoneUnlocked(c, z) ? z : null;
    return null;
  }

  zoneUnlocked(c: Character, zoneId: string): boolean {
    const zones = DATA.zones.acts[0]?.zones ?? [];
    const idx = zones.indexOf(zoneId);
    if (idx < 0 || idx >= this.zoneLimit) return false;
    if (idx === 0 || c.progress.circles) return true;
    const prev = zones[idx - 1];
    return prev !== undefined && c.progress.cleared.includes(prev);
  }

  unlockedTabs(c: Character): Set<string> {
    const tabs = new Set<string>([...BASE_TABS, ...onboardingTabs(this.s)]);
    if (c.progress.circles) {
      for (const z of DATA.zones.zones) for (const u of z.unlocks) tabs.add(u);
    } else {
      for (const zid of c.progress.cleared) for (const u of DATA.zoneById.get(zid)?.unlocks ?? []) tabs.add(u);
    }
    return tabs;
  }

  /**
   * Prontidão para um conteúdo, pela mesma regra do avanço automático: nível abaixo do conteúdo menos a folga trava, e
   * os checks que não passam. O objetivo mostra isso como "o que falta".
   */
  readiness(content: ContentInfo): { levelShort: boolean; failed: CheckResult[]; missing: Need[] } {
    const c = this.needChar();
    const minLevel = content.level - DATA.config.autoProgress.levelSlack;
    const levelShort = c.level < minLevel;
    const failed = this.evaluateChecks(content).filter((r) => !r.ok);
    const missing: Need[] = [
      ...(levelShort ? [{ key: 'level' as const, need: minLevel, have: c.level }] : []),
      ...failed.map(({ key, need, have }) => ({ key, need, have })),
    ];
    return { levelShort, failed, missing };
  }

  evaluateChecks(content: ContentInfo, stats: HeroStats = this.stats()): CheckResult[] {
    const out: CheckResult[] = [];
    const ch = content.checks;
    const dps = mainDps(stats, loadoutSkills(this.needChar())[0] ?? null);
    if (ch.life !== undefined) out.push({ key: 'life', need: ch.life, have: stats.life, ok: stats.life >= ch.life });
    if (ch.dps !== undefined) {
      // Vida de sobra compensa parte do DPS: quem aguenta mais pode matar mais devagar (até o piso da configuração).
      const spare = ch.life !== undefined && stats.life > 0 ? Math.min(1, Math.max(DATA.config.autoProgress.dpsFloor, ch.life / stats.life)) : 1;
      const need = Math.round(ch.dps * spare);
      out.push({ key: 'dps', need, have: Math.round(dps), ok: dps >= need });
    }
    const resKeys = [['resFire', 'fire'], ['resCold', 'cold'], ['resLight', 'light']] as const;
    for (const [k, t] of resKeys) {
      const need = ch[k];
      if (need === undefined) continue;
      const have = effectiveRes(stats, t, content.resPenalty);
      out.push({ key: k, need, have, ok: have >= need });
    }
    return out;
  }

  // ───────────────────────── comparação e equipar ─────────────────────────

  /**
   * DPS da skill principal e vida efetiva. `equipment`: o equipamento hipotético das comparações; os "+rank" de skill
   * dos itens dependem dele (antes a comparação usava os ranks do equipamento atual e subestimava peça com "+skills").
   */
  private score(stats: HeroStats, equipment?: Equipment): { dps: number; ehp: number } {
    const content = this.currentContent();
    const c = this.needChar();
    return {
      dps: mainDps(stats, loadoutSkills(equipment ? { ...c, equipment } : c)[0] ?? null),
      ehp: computeEhp(stats, content.level, content.resPenalty).total,
    };
  }

  private criterionGain(d: number, e: number): number {
    switch (this.s.settings.equipCriterion) {
      case 'dps': return d;
      case 'ehp': return e;
      case 'balanced': return Math.sqrt(Math.max(0, (1 + d) * (1 + e))) - 1;
    }
  }

  /** A conta da comparação para o conteúdo atual: a zona, a build vestida e as áreas cujos checks a troca não pode furar. */
  private cmpCtx: { key: string; content: ContentInfo; profile: ZoneProfile; base: BuildEval; areas: ['here' | 'next', ContentInfo][] } | null = null;

  private compareCtx(): NonNullable<Game['cmpCtx']> {
    const c = this.needChar();
    const content = this.currentContent();
    const key = `${this.rev}|${content.key}`;
    if (this.cmpCtx?.key === key) return this.cmpCtx;
    const profile = zoneProfile(content);
    const next = this.nextArea(c, content);
    const areas: ['here' | 'next', ContentInfo][] = [['here', content]];
    if (next && !(next.zone === content.zone.id && next.circle === content.circle)) areas.push(['next', contentFor(next.zone, next.circle, this.s.tick, this.s.seed)]);
    this.cmpCtx = { key, content, profile, base: evalBuild(c, c.equipment, content, profile), areas };
    return this.cmpCtx;
  }

  /** A build vestida na conta da comparação (testes e a tela de comparar). */
  buildEval(): BuildEval {
    return this.compareCtx().base;
  }

  /** Os checks de resistência da área atual e da próxima, com a resistência antes e depois. */
  private resChecks(areas: ['here' | 'next', ContentInfo][], before: HeroStats, after: HeroStats): ResCheck[] {
    const out: ResCheck[] = [];
    for (const [area, content] of areas) {
      for (const type of ELE_TYPES) {
        const need = content.checks[type === 'fire' ? 'resFire' : type === 'cold' ? 'resCold' : 'resLight'];
        if (need === undefined) continue;
        out.push({ type, need, area, before: effectiveRes(before, type, content.resPenalty), after: effectiveRes(after, type, content.resPenalty) });
      }
    }
    return out;
  }

  /** A peça em cada espaço em que cabe (os dois anéis), com o ganho, os vetos e a prévia dos três números. */
  compareSlots(item: Item): SlotCompare[] {
    const c = this.needChar();
    const ctx = this.compareCtx();
    const baseStats = this.stats();
    const baseScore = this.score(baseStats);
    return equipSlotsFor(slotOf(item)).map((slot) => {
      const eq: Equipment = { ...c.equipment, [slot]: item };
      const after = evalBuild(c, eq, ctx.content, ctx.profile);
      const j = judge(ctx.base, after, this.resChecks(ctx.areas, ctx.base.stats, after.stats));
      // O cadeado na peça vestida vale também para a troca automática (pedido do usuário, 2026-12-14).
      const vetoes: Veto[] = c.equipment[slot]?.locked ? [{ key: 'locked' }, ...j.vetoes] : j.vetoes;
      return {
        slot, dps: j.dps, ehp: j.ehp, gain: this.criterionGain(j.dps, j.ehp), vetoes, gains: j.gains, before: ctx.base, after,
        abs: absDelta(baseStats, baseScore, after.stats, this.score(after.stats, eq)),
      };
    });
  }

  /**
   * A peça no espaço em que ela fica: o de maior ganho entre os sem veto; se todos têm veto, o de maior ganho. `dps` e
   * `ehp` em fração (a conta da build), `abs` com as diferenças do que a ficha mostra, para a prévia dos três números.
   */
  compare(item: Item): SlotCompare {
    return this.bestSlot(this.compareSlots(item));
  }

  /** O espaço que vale para a peça: o de mais ganho sem veto; se todos vetam, o de mais ganho. */
  bestSlot(all: SlotCompare[]): SlotCompare {
    const pick = (list: SlotCompare[]) => list.reduce<SlotCompare | null>((b, s) => (!b || s.gain > b.gain ? s : b), null);
    const best = pick(all.filter((s) => s.vetoes.length === 0)) ?? pick(all);
    if (!best) throw new Error('Item sem slot');
    return best;
  }

  /** "Melhor" de verdade: ganha pelo critério e nada veta (a seta verde, a dica e as compras automáticas). */
  betterCmp(cmp: SlotCompare): boolean {
    return cmp.gain > DATA.config.compare.betterMin && cmp.vetoes.length === 0;
  }

  /**
   * Os três números da Tela do Herói (Dano, Vida, Defesa) com `item` no lugar da peça do espaço `slot`, em diferença
   * absoluta do que a ficha mostra agora (a prévia da Têmpera na Bancada: a mesma peça um nível acima).
   */
  swapDelta(slot: EquipSlot, item: Item): AbsDelta {
    const c = this.needChar();
    const baseStats = this.stats();
    const eq: Equipment = { ...c.equipment, [slot]: item };
    const st = computeStats(c, { equipment: eq });
    return absDelta(baseStats, this.score(baseStats), st, this.score(st, eq));
  }

  /** Automação ligada E já conquistada (a opção salva sozinha não basta: src/sim/onboarding.ts). */
  autoOn(key: Automation): boolean {
    return this.s.settings[key] && automationUnlocked(this.s, key);
  }

  /** Conta a ação à mão do jogador quando ela deu certo. */
  private counted(r: CommandResult, counter: Parameters<typeof bump>[1]): CommandResult {
    if (r.ok) bump(this.s, counter);
    return r;
  }

  /** Ponte para as regras da primeira hora. */
  onbHost(): OnboardingHost {
    return {
      s: this.s,
      hasUpgradeInBag: (c) => c.inventory.some((it) => this.isBetter(it)),
      hasFittingInsignia: (c) => this.hasFittingInsignia(c),
      balance: (kind) => this.eco.balance(kind),
      taskPending: (key) => this.taskPending(key),
      toast: (key, kind, params) => this.toast(key, kind, params),
    };
  }

  /** A automação tem trabalho pendente agora (regra da tarefa parada, src/sim/onboarding.ts). */
  private taskPending(key: Automation): boolean {
    const c = this.char;
    if (!c) return false;
    const tabs = this.unlockedTabs(c);
    // A tarefa só conta quando a janela dela já abriu (Ruptura para o Coração, Bancada para o Mercador).
    if (key === 'autoHeart') return tabs.has('league') && this.eco.balance('heart') === 0 && this.eco.balance('shard') >= DATA.events.rupture.heartCost;
    if (key === 'autoShop') return tabs.has('bench') && this.shopWork(c, false) > 0;
    return false;
  }

  /** Passo da primeira hora a mostrar agora (ou null). */
  /** Começo de sessão (o worker chama ao abrir o save): decide se o lembrete do modo aparece. */
  startSession(): void {
    if (this.char && sessionReminder(this.s)) this.playReminder = true;
  }

  onboardingStep(): ReturnType<typeof activeStep> {
    const c = this.char;
    return c ? activeStep(this.onbHost(), c) : null;
  }

  /** Há Insígnia guardada que cabe num encaixe livre de skill equipada? */
  hasFittingInsignia(c: Character): boolean {
    return c.loadout.some((sid) => {
      if (!sid) return false;
      const pair = c.insignias[sid] ?? [null, null];
      if (pair[0] && pair[1]) return false;
      const def = skillDef(sid);
      return DATA.insignias.insignias.some((ins) => this.eco.balance(`ins:${ins.id}`) > 0 && insigniaFits(ins, def));
    });
  }

  isBetter(item: Item): boolean {
    return this.betterCmp(this.compare(item));
  }

  private findItem(id: string): { item: Item; where: 'inv' | 'equip' | 'chest'; slot?: EquipSlot; tab?: number } | null {
    const c = this.needChar();
    const inv = c.inventory.find((i) => i.id === id);
    if (inv) return { item: inv, where: 'inv' };
    for (const slot of EQUIP_SLOTS) if (c.equipment[slot]?.id === id) return { item: c.equipment[slot] as Item, where: 'equip', slot };
    for (let t = 0; t < this.s.chest.length; t++) {
      const it = this.s.chest[t]?.find((i) => i.id === id);
      if (it) return { item: it, where: 'chest', tab: t };
    }
    return null;
  }

  private removeFromInventory(c: Character, id: string): void {
    c.inventory = c.inventory.filter((i) => i.id !== id);
  }

  equip(itemId: string, slot?: EquipSlot): CommandResult {
    const c = this.needChar();
    const item = c.inventory.find((i) => i.id === itemId);
    if (!item) return { ok: false, err: 'err.noItem' };
    const slots = equipSlotsFor(slotOf(item));
    const target = slot && slots.includes(slot) ? slot : slot ? null : this.compare(item).slot;
    if (!target) return { ok: false, err: 'err.wrongSlot' };
    const old = c.equipment[target];
    this.removeFromInventory(c, itemId);
    c.equipment[target] = item;
    if (old) c.inventory.push(old);
    this.refreshRun();
    return { ok: true };
  }

  unequip(slot: EquipSlot): CommandResult {
    const c = this.needChar();
    const it = c.equipment[slot];
    if (!it) return { ok: false, err: 'err.noItem' };
    if (c.inventory.length >= DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
    delete c.equipment[slot];
    c.inventory.push(it);
    this.refreshRun();
    return { ok: true };
  }

  /**
   * O que "Equipar melhorias" faria agora, sem mexer em nada: os passos em ordem (cada um equipa uma peça num espaço,
   * pelo critério escolhido) e o ganho de cada passo sobre o equipamento até ali. Duas voltas: trocar uma peça pode
   * tornar outra melhor (anéis). A peça que sai volta para a bolsa e pode servir noutro espaço. Um passo com veto (a
   * build perde, contra o equipamento até ali ou contra o do começo) não entra: a soma dos passos nunca fura um limite.
   */
  upgradeSteps(): { slot: EquipSlot; itemId: string; dps: number; ehp: number }[] {
    const c = this.needChar();
    const ctx = this.compareCtx();
    const betterMin = DATA.config.compare.betterMin;
    const eq: Equipment = { ...c.equipment };
    const pool = new Map(c.inventory.map((it) => [it.id, it]));
    const steps: { slot: EquipSlot; itemId: string; dps: number; ehp: number }[] = [];
    for (let pass = 0; pass < 2; pass++) {
      for (const slot of EQUIP_SLOTS) {
        // Nunca troca um Abrasado sozinha: não tira o equipado e não equipa o novo (fica como sugestão na dica).
        // A peça travada também fica (o cadeado vale para a troca automática).
        if (eq[slot]?.rarity === 3 || eq[slot]?.locked) continue;
        const base = evalBuild(c, eq, ctx.content, ctx.profile);
        let best: { it: Item; gain: number; dps: number; ehp: number } | null = null;
        for (const it of pool.values()) {
          if (it.rarity === 3 || !equipSlotsFor(slotOf(it)).includes(slot)) continue;
          const withIt: Equipment = { ...eq, [slot]: it };
          const after = evalBuild(c, withIt, ctx.content, ctx.profile);
          const j = judge(base, after, this.resChecks(ctx.areas, base.stats, after.stats));
          if (j.vetoes.length > 0) continue;
          const gain = this.criterionGain(j.dps, j.ehp);
          if (gain <= betterMin || (best && gain <= best.gain)) continue;
          if (judge(ctx.base, after, this.resChecks(ctx.areas, ctx.base.stats, after.stats)).vetoes.length > 0) continue;
          best = { it, gain, dps: j.dps, ehp: j.ehp };
        }
        if (!best) continue;
        const old = eq[slot];
        eq[slot] = best.it;
        pool.delete(best.it.id);
        if (old) pool.set(old.id, old);
        steps.push({ slot, itemId: best.it.id, dps: best.dps, ehp: best.ehp });
      }
    }
    return steps;
  }

  /** O plano por espaço (o último passo de cada espaço vence): é o que o botão mostra e conta. */
  upgradePlan(): { slot: EquipSlot; itemId: string; dps: number; ehp: number }[] {
    const bySlot = new Map<EquipSlot, { slot: EquipSlot; itemId: string; dps: number; ehp: number }>();
    for (const s of this.upgradeSteps()) bySlot.set(s.slot, s);
    return [...bySlot.values()];
  }

  /** "Equipar melhorias": aplica os passos do plano. Retorna quantos espaços mudaram. */
  equipUpgrades(): number {
    const steps = this.upgradeSteps();
    for (const s of steps) this.equip(s.itemId, s.slot);
    const changed = new Set(steps.map((s) => s.slot)).size;
    if (changed > 0) this.touch();
    return changed;
  }

  // ───────────────────────────── comandos ─────────────────────────────

  apply(cmd: Command): CommandResult {
    const r = this.applyInner(cmd);
    this.commandLog.push({ tick: this.s.tick, cmd, ok: r.ok });
    if (this.commandLog.length > COMMAND_LOG_SIZE) this.commandLog.shift();
    if (r.ok) {
      if (!RUNTIME_ONLY_COMMANDS.has(cmd.type)) noteCommand(this.s);
      this.touch();
      if (this.char) refreshOnboarding(this.onbHost(), this.char);
      if (!RUNTIME_ONLY_COMMANDS.has(cmd.type)) this.saveHint = true;
    } else if (r.err && !r.needsConfirm) this.toast(r.err, 'warn');
    return r;
  }

  /** Lê e limpa o pedido de save (usado pelo driver no worker). */
  takeSaveHint(): boolean {
    const h = this.saveHint;
    this.saveHint = false;
    return h;
  }

  private applyInner(cmd: Command): CommandResult {
    switch (cmd.type) {
      case 'createChar': return this.createChar(cmd.name, cmd.skipCampaign);
      case 'selectChar': {
        if (!this.s.characters.some((c) => c.id === cmd.id)) return { ok: false, err: 'err.noChar' };
        this.s.active = cmd.id;
        this.run = null;
        this.death = null;
        this.recentDrops = [];
        return { ok: true };
      }
      case 'deleteChar': {
        const idx = this.s.characters.findIndex((c) => c.id === cmd.id);
        if (idx < 0) return { ok: false, err: 'err.noChar' };
        this.s.characters.splice(idx, 1);
        if (this.s.active === cmd.id) {
          this.s.active = this.s.characters[0]?.id ?? '';
          this.run = null;
          this.recentDrops = [];
        }
        return { ok: true };
      }
      case 'setSettings': {
        for (const key of AUTOMATIONS) {
          if (cmd.settings[key] && !automationUnlocked(this.s, key)) return { ok: false, err: 'err.automationLocked' };
        }
        Object.assign(this.s.settings, cmd.settings);
        return { ok: true };
      }
      case 'skipOnboarding': {
        skipOnboarding(this.s);
        return { ok: true };
      }
      case 'playStyle': {
        const asked = playStyleAsk(this.s, this.char !== null);
        if (!choosePlayStyle(this.s, cmd.mode)) return { ok: false, err: 'err.unknown' };
        const c = this.char;
        // "Sozinha" é a decisão do jogador: a heroína veste e distribui já, sem esperar o fim do mapa (o aviso diz "Pronto")
        if (c && cmd.mode === 'auto') { this.equipUpgrades(); this.suggestAllocation(); }
        if (asked && cmd.mode === 'auto') this.toast('tip.modeAuto', 'tip');
        if (c) refreshOnboarding(this.onbHost(), c);
        return { ok: true };
      }
      case 'playStyleNotice': {
        this.s.onboarding.playNotice.never = cmd.never;
        if (cmd.dismiss || cmd.never) this.playReminder = false;
        return { ok: true };
      }
      case 'setFilter': {
        if (cmd.preset !== 'custom' && !DATA.filters.presets[cmd.preset]) return { ok: false, err: 'err.badFilter' };
        this.s.filter.preset = cmd.preset;
        if (cmd.custom) this.s.filter.custom = cmd.custom;
        bump(this.s, 'filter');
        return { ok: true };
      }
      case 'undoTrash': return this.undoTrash(cmd.index);
      case 'markTip': {
        if (!this.s.seenTips.includes(cmd.id)) this.s.seenTips.push(cmd.id);
        return { ok: true };
      }
      case 'buy': return this.buy(cmd.id);
      case 'trade': return this.counted(this.trade(cmd.id, cmd.times, cmd.from, cmd.to), cmd.id === 'shardHeart' ? 'heart' : 'trade');
      case 'forgeHeart': return this.counted(this.forgeHeart(), 'heart');
      default:
        break;
    }
    const c = this.char;
    if (!c) return { ok: false, err: 'err.noChar' };
    switch (cmd.type) {
      case 'equip': return this.counted(this.equip(cmd.itemId, cmd.slot), 'equip');
      case 'unequip': return this.unequip(cmd.slot);
      case 'equipUpgrades': {
        const n = this.equipUpgrades();
        this.toast(n > 0 ? 'toast.upgraded' : 'toast.noUpgrades', n > 0 ? 'good' : 'info', { n });
        if (n > 0) bump(this.s, 'equip');
        return { ok: true };
      }
      case 'sell':
      case 'disenchant': {
        const it = c.inventory.find((i) => i.id === cmd.itemId);
        if (!it) return { ok: false, err: 'err.noItem' };
        if (it.locked) return { ok: false, err: 'err.locked' };
        if (cmd.type === 'disenchant' && it.temper > 0 && !cmd.confirm) return { ok: false, err: 'confirm.disenchantTempered', needsConfirm: true };
        // Abrasado: só à mão e com confirmação (destrói algo difícil de achar de novo).
        if (it.rarity === 3 && !cmd.confirm) return { ok: false, err: 'confirm.destroyUnique', needsConfirm: true };
        this.removeFromInventory(c, it.id);
        this.destroyItem(it, cmd.type);
        if (this.benchItem === it.id) this.benchItem = null;
        return { ok: true };
      }
      case 'disenchantAll':
      case 'sellAll': {
        const action = cmd.type === 'sellAll' ? 'sell' : 'disenchant';
        const victims = batchVictims(c, cmd.rarityMax);
        for (const it of victims) this.removeFromInventory(c, it.id);
        this.destroyBatch(victims, action);
        this.toast('toast.batch', 'info', { n: victims.length });
        return { ok: true };
      }
      case 'bagMark': {
        const keep = new Set(cmd.itemIds ?? this.bagMarked);
        const add = cmd.rule === 'common' ? batchVictims(c, 0) : cmd.rule === 'worse' ? batchVictims(c, 2).filter((i) => !this.isBetter(i)) : [];
        for (const it of add) keep.add(it.id);
        if (cmd.toggle !== undefined) { if (keep.has(cmd.toggle)) keep.delete(cmd.toggle); else keep.add(cmd.toggle); }
        this.bagMarked = c.inventory.filter((i) => keep.has(i.id) && !i.locked).map((i) => i.id);
        return { ok: true };
      }
      case 'bagBatch': {
        const marked = this.markedItems(c);
        if (marked.length === 0) return { ok: false, err: 'err.bagNoneMarked' };
        const safe = marked.filter((it) => this.bagRisk(it).length === 0);
        if (safe.length < marked.length && cmd.only !== 'safe' && !cmd.confirm) return { ok: false, err: 'confirm.bagBatch', needsConfirm: true };
        const lot = cmd.only === 'safe' ? safe : marked;
        if (lot.length === 0) return { ok: false, err: 'err.bagNoneSafe' };
        for (const it of lot) this.removeFromInventory(c, it.id);
        this.destroyBatch(lot, cmd.action);
        const gone = new Set(lot.map((i) => i.id));
        this.bagMarked = this.bagMarked.filter((id) => !gone.has(id));
        return { ok: true };
      }
      case 'lock': {
        const f = this.findItem(cmd.itemId);
        if (!f) return { ok: false, err: 'err.noItem' };
        f.item.locked = cmd.locked;
        return { ok: true };
      }
      case 'toChest': {
        const tab = this.s.chest[cmd.tab];
        if (!tab) return { ok: false, err: 'err.badTab' };
        if (tab.length >= DATA.config.chestTabSize) return { ok: false, err: 'err.chestFull' };
        const it = c.inventory.find((i) => i.id === cmd.itemId);
        if (!it) return { ok: false, err: 'err.noItem' };
        this.removeFromInventory(c, it.id);
        tab.push(it);
        return { ok: true };
      }
      case 'fromChest': {
        if (c.inventory.length >= DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
        for (const tab of this.s.chest) {
          const idx = tab.findIndex((i) => i.id === cmd.itemId);
          if (idx >= 0) {
            const [it] = tab.splice(idx, 1);
            if (it) c.inventory.push(it);
            return { ok: true };
          }
        }
        return { ok: false, err: 'err.noItem' };
      }
      case 'craft': return this.counted(this.craft(cmd.recipe, cmd.itemId, cmd.confirm ?? false, cmd.affixId), 'craft');
      case 'setClamp': {
        const f = this.findItem(cmd.itemId);
        if (!f) return { ok: false, err: 'err.noItem' };
        if (cmd.affixId !== null && f.item.rarity === 3) return { ok: false, err: 'craft.err.unique' };
        if (cmd.affixId !== null && !f.item.affixes.some((a) => a.id === cmd.affixId)) return { ok: false, err: 'err.unknown' };
        f.item.clamp = cmd.affixId;
        return { ok: true };
      }
      case 'lab': return this.labCommand(c, cmd.what);
      case 'shopBuy': return this.counted(this.shopBuy(c, cmd.area, cmd.index), 'trade');
      case 'merchantBuy': return this.counted(this.merchantBuy(c, cmd.index), 'trade');
      case 'gamble': return this.counted(this.gamble(c, cmd.area, cmd.slot), 'trade');
      case 'buyShelf': return this.counted(this.buyShelf(c, cmd.index), 'trade');
      case 'shopView': {
        this.shopArea = cmd.area;
        return { ok: true };
      }
      case 'crucibleSet': {
        this.crucibleSel = { baseId: cmd.baseId, donorIds: [...new Set(cmd.donorIds)].slice(0, 2), keep: cmd.keep.slice(0, 5) };
        return { ok: true };
      }
      case 'recombine': return this.counted(this.recombine(c, { baseId: cmd.baseId, donorIds: cmd.donorIds, keep: cmd.keep }, cmd.confirm ?? false), 'craft');
      case 'compareItem': {
        const it = cmd.itemId === null ? undefined : this.needChar().inventory.find((i) => i.id === cmd.itemId);
        // a peça que já saiu da bolsa (o filtro vendeu, a troca automática vestiu) só fecha a comparação: sem aviso, porque
        // o pedido vem de passar o mouse, não de uma ação do jogador
        if (!it) { this.comparing = null; return { ok: true }; }
        const slot = cmd.slot && equipSlotsFor(slotOf(it)).includes(cmd.slot) ? cmd.slot : null;
        this.comparing = { itemId: it.id, slot };
        return { ok: true };
      }
      case 'benchSelect': {
        if (this.benchItem !== cmd.itemId) this.benchLast = null;
        this.benchItem = cmd.itemId;
        return { ok: true };
      }
      case 'allocAttr': {
        const n = Math.min(cmd.n, c.attrPoints);
        if (n <= 0) return { ok: false, err: 'err.noPoints' };
        c.attrs[cmd.attr as AttrKey] += n;
        c.attrPoints -= n;
        bump(this.s, 'attr');
        this.refreshRun();
        return { ok: true };
      }
      case 'resetAttrs': return this.resetAttrs(c);
      case 'allocNode': return this.counted(this.allocNode(c, cmd.nodeId), 'skill');
      case 'resetTree': return this.resetTree(c, cmd.part ?? 'all');
      case 'refundSkill': return this.refundSkill(c, cmd.skillId);
      case 'refundTalent': return this.refundTalent(c, cmd.nodeId);
      case 'setLoadout': return this.setLoadout(c, cmd.slot, cmd.skillId);
      case 'chooseBranch': {
        // Escolha de marco: grátis e a qualquer hora (pode até planejar antes de chegar ao rank).
        const def = DATA.classes.classes.find((k) => k.id === c.classId)?.skills.find((sk) => sk.id === cmd.skillId);
        const step = def?.ranks.find((r) => r.at === cmd.at);
        if (!step?.options?.some((o) => o.id === cmd.optionId)) return { ok: false, err: 'err.unknown' };
        c.branches[cmd.skillId] = { ...c.branches[cmd.skillId], [String(cmd.at)]: cmd.optionId };
        this.refreshRun();
        return { ok: true };
      }
      case 'setInsignia': return cmd.insigniaId ? this.counted(this.setInsignia(c, cmd.skillId, cmd.index, cmd.insigniaId, cmd.confirm), 'socket')
        : this.setInsignia(c, cmd.skillId, cmd.index, null);
      case 'setAi': {
        c.ai = cmd.ai;
        this.refreshRun();
        return { ok: true };
      }
      case 'selectMap': return this.selectMap(c, cmd.zone, cmd.circle);
      case 'setAutoMode': {
        c.autoMode = cmd.mode;
        return { ok: true };
      }
      case 'setFervor': {
        // Escolha à mão: vale para o próximo mapa naquele Círculo e desliga o automático do Fervor.
        if (!this.circlesAvailable) return { ok: false, err: 'err.soon' };
        if (!c.progress.circles) return { ok: false, err: 'err.circlesLocked' };
        if (!DATA.zones.circles.some((x) => x.n === cmd.circle)) return { ok: false, err: 'err.badZone' };
        if (cmd.level > DATA.zones.fervor.max) return { ok: false, err: 'err.badFervor' };
        this.setFervorLevel(c, cmd.circle, cmd.level);
        c.fervor.auto = false;
        c.fervor.wait = 0;
        return { ok: true };
      }
      case 'setFervorAuto': {
        c.fervor.auto = cmd.on;
        c.fervor.wait = 0;
        return { ok: true };
      }
      case 'enterLair': {
        if (this.s.pendingLair) return { ok: false, err: 'err.lairPending' };
        if (!this.eco.spend([{ kind: 'heart', amount: 1 }], 'enterLair')) return { ok: false, err: 'err.cost' };
        this.s.pendingLair = true;
        this.run = null;
        return { ok: true };
      }
      case 'dismissDeath': {
        this.death = null;
        return { ok: true };
      }
      case 'setPreset': {
        const preset = PRESETS.find((p) => p.id === cmd.presetId && p.classId === c.classId);
        if (!preset) return { ok: false, err: 'err.unknown' };
        c.preset = cmd.presetId;
        // A barra do preset entra agora, nas vagas abertas (depois a distribuição automática só preenche vaga vazia).
        preset.loadout.forEach((sid, slot) => { if ((c.tree[sid] ?? 0) > 0) c.loadout[slot] = sid; });
        this.refreshRun();
        return { ok: true };
      }
      case 'suggest': {
        if (cmd.only === 'attrs') {
          if (c.attrPoints <= 0) return { ok: false, err: 'err.noPoints' };
          bump(this.s, 'attr');
          this.suggestAllocation('attrs');
          return { ok: true };
        }
        if (c.attrPoints <= 0 && c.skillPoints <= 0 && c.talentPoints <= 0) return { ok: false, err: 'err.noPoints' };
        if (c.attrPoints > 0) bump(this.s, 'attr');
        if (c.skillPoints > 0 || c.talentPoints > 0) bump(this.s, 'skill');
        this.suggestAllocation();
        return { ok: true };
      }
      default:
        return { ok: false, err: 'err.unknown' };
    }
  }

  createChar(name: string, skipCampaign: boolean): CommandResult {
    if (this.s.characters.length >= DATA.config.maxCharacters) return { ok: false, err: 'err.maxChars' };
    if (skipCampaign && !this.s.campaignDone) return { ok: false, err: 'err.noSkip' };
    const cls = DATA.classes.classes[0];
    if (!cls) return { ok: false, err: 'err.unknown' };
    const id = `c${hash32(this.s.seed, this.s.tick, this.s.characters.length, this.s.idCounter).toString(36)}`;
    const ch: Character = {
      id,
      name: name.trim().slice(0, 24) || 'Exilado',
      classId: cls.id,
      level: 1,
      xp: 0,
      attrs: { ...cls.startAttrs },
      attrPoints: 0,
      skillPoints: 0,
      talentPoints: 0,
      tree: {},
      loadout: [...cls.startLoadout],
      slotsOpen: [],
      insignias: {},
      branches: {},
      ai: { order: [3, 1, 2, 0], potionAt: 0.45, mode: 'aggressive', potions: [] },
      equipment: {},
      inventory: [],
      progress: { cleared: [], bosses: [], circles: skipCampaign, zoneMaps: {}, circleMaps: {} },
      mapChoice: { zone: 'z1', circle: 0 },
      autoMode: 'advance',
      preset: PRESETS.find((p) => p.classId === cls.id)?.id ?? '',
      streak: 0,
      fails: 0,
      bagSold: 0,
      lairWait: 0,
      fervor: { auto: true, level: {}, best: {}, wait: 0 },
      goals: { stuck: 0, bar: 0 },
      stats: { kills: 0, deaths: 0, maps: 0, createdTick: this.s.tick },
      recentMaps: [],
    };
    ch.equipment.weapon = generateItem({
      id: this.nextId(), seed: hash32(this.s.seed, this.s.idCounter, 0x73776f72), ilvl: 1, rarity: 0, baseId: 'short_sword',
      src: 'start', tick: this.s.tick, era: this.s.era.id,
    });
    // A vaga principal (e todas, para quem pula a campanha) já abre aqui, sem aviso.
    openSlots(ch, PRESETS.find((p) => p.id === ch.preset)?.loadout ?? null);
    this.s.characters.push(ch);
    this.s.active = id;
    this.run = null;
    this.death = null;
    this.recentDrops = [];
    // a conta ainda não escolheu o modo: a pergunta "Como você quer jogar?" faz as vezes da boas-vindas; já escolheu: o
    // herói novo herda o modo e o lembrete diz qual é (sem contar sessão); "Já conheço ARPG": a boas-vindas de sempre
    if (this.s.onboarding.skipped) this.toast('tip.start', 'tip');
    else if (this.s.onboarding.playStyle !== null && !this.s.onboarding.playNotice.never) this.playReminder = true;
    return { ok: true };
  }

  private undoTrash(index: number): CommandResult {
    const c = this.needChar();
    const e = this.s.trash[index];
    if (!e) return { ok: false, err: 'err.noItem' };
    // um lote volta inteiro ou não volta (sem lugar para todas as peças, nenhuma volta)
    if (c.inventory.length + e.items.length > DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
    // Devolve o que o jogador recebeu; se já gastou, não dá para desfazer (saldo nunca negativo).
    if (!this.eco.spend([{ kind: e.got.kind, amount: e.got.amount }], 'undo')) return { ok: false, err: 'err.undoCost' };
    this.s.trash.splice(index, 1);
    c.inventory.push(...e.items);
    return { ok: true };
  }

  /**
   * Insígnia de presente (1ª vitória no Salão). Com `onboarding.json → insigniaGift`: a Insígnia de cadeia, encaixada
   * sozinha na vaga vazia da skill principal (a primeira fonte de cadeia de quem não mexe; o jogador tira e troca depois).
   * Sem vaga vazia, ou sem o campo, fica guardada como antes, com o aviso de encaixar.
   */
  private grantInsignia(source: string, zone: string): void {
    const c = this.needChar();
    const gift = DATA.onboarding.insigniaGift;
    let id: string;
    if (gift) id = gift.insignia;
    else {
      const rng = new Rng(hash32(this.s.seed, this.s.tick, this.s.idCounter++, 0x696e73));
      id = giftInsignia(c, computeStats(c), rng.next());
    }
    this.eco.grant(`ins:${id}`, 1, source);
    const main = c.loadout[0];
    const ins = DATA.insigniaById.get(id);
    if (gift && main && ins && insigniaFits(ins, skillDef(main))) {
      const idx = (c.insignias[main] ?? [null, null]).indexOf(null);
      if (idx >= 0 && this.setInsignia(c, main, idx, id).ok) {
        this.toast('toast.gotChainGift', 'good', { id, zone, skill: main });
        return;
      }
    }
    this.toast('toast.gotInsigniaGift', 'good', { id, zone });
  }

  /** A primeira Insígnia de uma família: uma que ajude a skill principal; fica na sacola, quem encaixa é o jogador. */
  private giftFamily(family: InsigniaFamily, zone: string, toast: string): void {
    const c = this.needChar();
    const rng = new Rng(hash32(this.s.seed, this.s.tick, this.s.idCounter++, 0x696e73));
    const id = giftInsignia(c, computeStats(c), rng.next(), family);
    this.eco.grant(`ins:${id}`, 1, 'gift');
    this.toast(toast, 'good', { id, zone });
  }

  /** Leva uma oferta da prateleira de Insígnias: uma por mapa, pelo preço de economy.json. */
  private buyShelf(c: Character, index: number): CommandResult {
    const r = this.takeShelf(c, index);
    if (r.ok) this.toast('toast.gotInsignia', 'good', { id: shelfOffers(this.s, c)[index] });
    return r;
  }

  /** A compra da prateleira sem aviso (a lista de compras avisa do jeito dela). */
  private takeShelf(c: Character, index: number): CommandResult {
    const id = shelfOffers(this.s, c)[index];
    if (id === undefined) return { ok: false, err: 'err.unknown' };
    if (this.s.shop.shelfAt === c.stats.maps) return { ok: false, err: 'err.soldOut' };
    if (!this.eco.spend([{ kind: 'gold', amount: DATA.economy.insigniaShelf.price }], 'shelf')) return { ok: false, err: 'err.cost' };
    this.s.shop.shelfAt = c.stats.maps;
    this.eco.grant(`ins:${id}`, 1, 'shelf');
    return { ok: true };
  }

  /** Materiais do balcão do Mercador a preço fixo. A Insígnia aleatória saiu: as Insígnias vêm da prateleira (`buyShelf`). */
  private buy(id: 'polish' | 'reforge' | 'ascension'): CommandResult {
    const v = DATA.economy.vendor.find((x) => x.id === id);
    if (!v) return { ok: false, err: 'err.unknown' };
    if (!this.eco.spend([{ kind: 'gold', amount: v.price }], `vendor:${id}`)) return { ok: false, err: 'err.cost' };
    this.eco.grant(id, 1, 'vendor');
    return { ok: true };
  }

  /** Trocas do Mercador com taxa fixa e sem sorteio (economy.json → trades e insigniaTrade). Atômicas: tudo ou nada. */
  trade(id: TradeId, times: number, from?: string, to?: string): CommandResult {
    if (id === 'shardHeart') {
      const cost = DATA.events.rupture.heartCost;
      if (!this.eco.spend([{ kind: 'shard', amount: cost * times }], 'trade:shardHeart')) return { ok: false, err: 'err.cost' };
      this.eco.grant('heart', times, 'trade:shardHeart');
      return { ok: true };
    }
    if (id === 'insignia') {
      if (!from || !to || !DATA.insigniaById.has(from) || !DATA.insigniaById.has(to)) return { ok: false, err: 'err.unknown' };
      if (from === to) return { ok: false, err: 'err.sameInsignia' };
      const give = DATA.economy.insigniaTrade.give;
      if (!this.eco.spend([{ kind: `ins:${from}`, amount: give * times }], 'trade:insignia')) return { ok: false, err: 'err.cost' };
      this.eco.grant(`ins:${to}`, times, 'trade:insignia');
      return { ok: true };
    }
    const tr = DATA.economy.trades.find((x) => x.id === id);
    if (!tr) return { ok: false, err: 'err.unknown' };
    if (!this.eco.spend([{ kind: tr.from, amount: tr.give * times }], `trade:${id}`)) return { ok: false, err: 'err.cost' };
    this.eco.grant(tr.to, tr.get * times, `trade:${id}`);
    return { ok: true };
  }

  /**
   * Lista de compras (automação conquistada, adendo da auditoria de diversão, seção 2): no fim do mapa, pelas regras
   * ligadas em settings.shopList, troca Insígnias repetidas por uma que cabe numa skill equipada, transforma Lascas e
   * materiais acima da reserva em Cinza Arcana e compra do estoque da área as melhorias que cabem no ouro, sem nunca
   * gastar a parte guardada (economy.json → shopList). Avisa só compras e trocas de Insígnia, não as conversões de rotina.
   */
  shopOrders(c: Character): void {
    if (!this.autoOn('autoShop')) return;
    this.shopWork(c, true);
  }

  /** O que a lista de compras faria agora; com `apply`, faz. Devolve quantas ações (para a regra da tarefa parada). */
  private shopWork(c: Character, apply: boolean): number {
    const L = DATA.economy.shopList;
    const rules = this.s.settings.shopList;
    let actions = 0;
    if (rules.insignias) {
      const give = DATA.economy.insigniaTrade.give;
      let traded = 0;
      // Repete até nenhuma passar do limite: a que recebe numa troca pode passar e precisa ser trocada também. Cada troca
      // tira (give − 1) Insígnias do total, então termina.
      let again = true;
      while (again) {
        again = false;
        for (const ins of DATA.insignias.insignias) {
          while (this.eco.balance(`ins:${ins.id}`) >= L.insigniaKeep + give) {
            const to = this.wantedInsignia(c, ins.id);
            if (!apply) return 1;
            if (!to || !this.trade('insignia', 1, ins.id, to).ok) break;
            traded++;
            again = true;
          }
        }
      }
      if (traded > 0) this.toast('toast.shopList.insignias', 'info', { n: traded });
      actions += traded;
    }
    // Lascas: guarda a reserva (o Coração sai dela); o resto vira Cinza. Materiais: guarda alguns de cada.
    const convert = (id: 'shardAsh' | 'ascensionAsh' | 'reforgeAsh' | 'polishAsh', keep: number, roundUp: boolean): number => {
      const tr = DATA.economy.trades.find((x) => x.id === id);
      const extra = tr ? this.eco.balance(tr.from) - keep : 0;
      if (!tr || extra <= 0) return 0;
      const times = Math.min(roundUp ? Math.ceil(extra / tr.give) : Math.floor(extra / tr.give), Math.floor(this.eco.balance(tr.from) / tr.give));
      if (times <= 0 || (roundUp && extra < tr.give)) return 0;
      return !apply || this.trade(id, times).ok ? 1 : 0;
    };
    if (rules.shards) actions += convert('shardAsh', L.shardReserve, true);
    if (rules.materials) {
      actions += convert('ascensionAsh', L.materialKeep.ascension, false);
      actions += convert('reforgeAsh', L.materialKeep.reforge, false);
      actions += convert('polishAsh', L.materialKeep.polish, false);
    }
    // Uma só verba para o estoque e a prateleira: juntos nunca gastam a fração keepGold do ouro.
    let budget = Math.floor(this.eco.balance('gold') * (1 - L.keepGold));
    if (rules.stock) {
      const area = shopAreas(this, c).find((a) => a.key === currentAreaKey(c));
      let bought = 0;
      let spent = 0;
      const slots = new Set<EquipSlot>();
      for (const e of area ? stockOf(this.s, area) : []) {
        if (e.bought || e.price > budget) continue;
        const cmp = this.compare(e.item);
        if (!this.betterCmp(cmp) || slots.has(cmp.slot)) continue;
        if (!apply) return actions + 1;
        if (!area || !this.makeRoom(c) || !this.shopBuy(c, area.key, e.index).ok) continue;
        slots.add(cmp.slot);
        budget -= e.price;
        spent += e.price;
        bought++;
      }
      if (bought > 0) this.toast('toast.shopList.bought', 'good', { n: bought, gold: spent });
      actions += bought;
    }
    // Prateleira de Insígnias: no máximo uma por rodada (a mesma trava da compra à mão), dentro da parte do ouro que a
    // lista pode gastar, só a que a prévia diz que melhora uma skill da barra; já sai encaixada.
    if (rules.shelf && this.s.shop.shelfAt !== c.stats.maps) {
      const price = DATA.economy.insigniaShelf.price;
      const pick = price <= budget
        ? shelfPick(c, computeStats(c), shelfOffers(this.s, c), (id) => this.eco.balance(`ins:${id}`)) : null;
      if (pick) {
        if (!apply) return actions + 1;
        if (this.takeShelf(c, pick.offer).ok && this.setInsignia(c, pick.skillId, pick.index, pick.id, true).ok) {
          this.toast('toast.shopList.shelf', 'good', { id: pick.id, skill: pick.skillId, gold: price });
          actions++;
        }
      }
    }
    return actions;
  }

  /**
   * Aposta (só à mão; a lista de compras nunca aposta): item do espaço escolhido, do nível da área, com a raridade
   * sorteada pela mesma tabela que a tela mostra (`gambleChances`). O sorteio é determinístico pela semente, pela
   * renovação do estoque, pela área e por quantas apostas a área já teve. Depois de `gamble.exquisite.guaranteeAt` − 1
   * apostas seguidas sem Primoroso onde ele pode sair, a próxima é garantida (`noteGamble`, contador no `pity`).
   */
  private gamble(c: Character, key: string, slot: SlotId): CommandResult {
    const area = shopAreas(this, c).find((a) => a.key === key);
    if (!area) return { ok: false, err: 'err.unknown' };
    const done = this.s.shop.gambles[key] ?? 0;
    if (done >= DATA.economy.gamble.perArea) return { ok: false, err: 'err.gambleLimit' };
    if (c.inventory.length >= DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
    if (!this.eco.spend([{ kind: 'gold', amount: gamblePrice(area) }], `gamble:${key}`)) return { ok: false, err: 'err.cost' };
    const { rarity, seed, unique } = rollGamble(this.s, area, done, slot);
    // Proteção contra azar: a do Primoroso (F1) e a do Abrasado (especificação 3.11), cada uma no seu contador do `pity`,
    // sobem só em aposta que podia dar aquela raridade e zeram quando ela sai (um Abrasado também zera a do Primoroso).
    noteGamble(this.s, area, rarity);
    if (gambleCandidates(this.s, slot, area.level).length > 0) this.s.pity[GAMBLE_PITY] = unique ? 0 : (this.s.pity[GAMBLE_PITY] ?? 0) + 1;
    this.s.shop.gambles[key] = done + 1;
    if (unique) {
      const item = generateUnique({ id: this.nextId(), uniqueId: unique, seed, level: area.level, src: `gamble:${key}`, tick: this.s.tick, era: this.s.era.id });
      this.receiveUnique(null, c, item, 0, 0);
      this.gambleLast = { item, n: (this.gambleLast?.n ?? 0) + 1 };
      return { ok: true };
    }
    const item = generateItem({ id: this.nextId(), seed, ilvl: area.level, rarity, slot, src: `gamble:${key}`, tick: this.s.tick, era: this.s.era.id });
    c.inventory.push(item);
    this.gambleLast = { item, n: (this.gambleLast?.n ?? 0) + 1 };
    this.toast('toast.gamble', rarity >= 2 ? 'good' : 'info', { rarity, base: item.baseId });
    return { ok: true };
  }

  /**
   * Ofertas do Mercador Errante à venda agora e por quantos mapas ainda ficam: as do estado (o herói já chegou a ele num
   * mapa recente) ou, no instante entre o herói chegar e o próximo tick, as do Errante do mapa em andamento.
   */
  wanderer(): { offers: MerchantOffer[]; mapsLeft: number } | null {
    if (this.s.wanderer) return this.s.wanderer;
    const m = this.run?.events.find((e): e is MerchantEvent => e instanceof MerchantEvent && e.met && !e.absorbed);
    return m ? { offers: m.offers, mapsLeft: DATA.events.merchant.offerMaps } : null;
  }

  /**
   * O herói chegou ao Errante: as ofertas (os mesmos objetos, então o resumo do mapa conta as compras) passam para o
   * estado do jogo e ficam por `offerMaps` mapas. Um Errante novo toma o lugar do anterior.
   */
  private absorbMerchant(run: MapRun): void {
    for (const e of run.events) {
      if (!(e instanceof MerchantEvent) || !e.met || e.absorbed) continue;
      e.absorbed = true;
      this.s.wanderer = { offers: e.offers, mapsLeft: DATA.events.merchant.offerMaps };
    }
  }

  /** Compra a oferta `index` do Mercador Errante: o item mostrado (mesma semente) ou o saco de Cinza, pelo preço à vista. */
  private merchantBuy(c: Character, index: number): CommandResult {
    const offer = this.wanderer()?.offers.find((o) => o.index === index);
    if (!offer) return { ok: false, err: 'err.unknown' };
    if (offer.bought) return { ok: false, err: 'err.soldOut' };
    if (offer.item && c.inventory.length >= DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
    if (!this.eco.spend([{ kind: 'gold', amount: offer.price }], 'merchant')) return { ok: false, err: 'err.cost' };
    if (offer.item) {
      const it = offer.item;
      c.inventory.push(generateItem({ id: this.nextId(), seed: it.seed, ilvl: it.ilvl, rarity: it.rarity, src: 'merchant', tick: this.s.tick, era: this.s.era.id }));
    } else {
      this.eco.grant('ash', offer.amount, 'merchant');
    }
    offer.bought = true;
    return { ok: true };
  }

  /**
   * Lista de compras no Mercador Errante (fim do mapa, regra "estoque"): leva as ofertas de item que são melhoria e o
   * saco de Cinza quando a Cinza está abaixo do que a lista quer, dentro da parte do ouro que pode gastar.
   */
  private merchantOrders(c: Character, run: MapRun): void {
    this.absorbMerchant(run);
    if (!this.autoOn('autoShop') || !this.s.settings.shopList.stock) return;
    const w = this.s.wanderer;
    if (!w) return;
    const L = DATA.economy.shopList;
    let budget = Math.floor(this.eco.balance('gold') * (1 - L.keepGold));
    let bought = 0;
    for (const o of w.offers) {
      if (o.bought || o.price > budget) continue;
      const want = o.item ? this.isBetter(o.item) : this.eco.balance('ash') < L.ashWant;
      if (!want || (o.item && !this.makeRoom(c)) || !this.merchantBuy(c, o.index).ok) continue;
      budget -= o.price;
      bought++;
    }
    if (bought > 0) this.toast('toast.shopList.merchant', 'good', { n: bought });
  }

  /** Insígnia que a lista pede na troca: a que cabe numa skill equipada e o jogador tem menos (senão, a que tem menos). */
  private wantedInsignia(c: Character, except: string): string | null {
    const skills = c.loadout.filter((x): x is string => !!x).map((sid) => skillDef(sid));
    const others = DATA.insignias.insignias.filter((x) => x.id !== except);
    const fitting = others.filter((x) => skills.some((sk) => insigniaFits(x, sk)));
    const pool = fitting.length > 0 ? fitting : others;
    let best: string | null = null;
    for (const x of pool) if (best === null || this.eco.balance(`ins:${x.id}`) < this.eco.balance(`ins:${best}`)) best = x.id;
    return best;
  }

  /** Compra o item `index` do estoque da área: o mesmo item que a tela mostra (mesma semente), pelo preço do nível. */
  private shopBuy(c: Character, key: string, index: number): CommandResult {
    const area = shopAreas(this, c).find((a) => a.key === key);
    const entry = area ? stockOf(this.s, area).find((e) => e.index === index) : undefined;
    if (!area || !entry) return { ok: false, err: 'err.unknown' };
    if (entry.bought) return { ok: false, err: 'err.soldOut' };
    if (c.inventory.length >= DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
    if (!this.eco.spend([{ kind: 'gold', amount: entry.price }], `shop:${key}`)) return { ok: false, err: 'err.cost' };
    c.inventory.push(generateItem({
      id: this.nextId(), seed: entry.item.seed, ilvl: entry.item.ilvl, rarity: entry.item.rarity, src: `shop:${key}`, tick: this.s.tick, era: this.s.era.id,
    }));
    (this.s.shop.bought[key] ??= []).push(index);
    return { ok: true };
  }

  /** Laboratório de teste: pula a espera para testar árvore, ranks e bancada (pedido do usuário em 2026-12-09). */
  private labCommand(c: Character, what: 'levels' | 'materials' | 'item'): CommandResult {
    if (!this.lab) return { ok: false, err: 'err.labOff' };
    const L = DATA.config.lab;
    if (what === 'levels') {
      // Pelo caminho normal da XP: pontos, aviso, distribuição automática e vida cheia, como subir jogando.
      for (let i = 0; i < L.levels && c.level < DATA.config.maxLevel; i++) this.addXp(c, Math.max(1, xpToNext(c.level) - c.xp));
    } else if (what === 'materials') {
      for (const [kind, amount] of Object.entries(L.materials)) this.eco.grant(kind, amount, 'lab');
    } else {
      if (c.inventory.length >= DATA.config.inventorySize) return { ok: false, err: 'err.invFull' };
      c.inventory.push(generateItem({
        id: this.nextId(), seed: hash32(this.s.seed, this.s.tick, c.inventory.length + 0x1ab), ilvl: c.level, rarity: 2,
        src: 'lab', tick: this.s.tick, era: this.s.era.id,
      }));
    }
    this.touch();
    return { ok: true };
  }

  /** Peças que podem entrar no Crisol: a bolsa e o equipado (o baú fica de fora, como na Bancada). */
  cruciblePieces(c: Character): Map<string, CruciblePiece> {
    const out = new Map<string, CruciblePiece>();
    for (const it of c.inventory) out.set(it.id, { item: it, equipped: false });
    for (const sl of EQUIP_SLOTS) {
      const it = c.equipment[sl];
      if (it) out.set(it.id, { item: it, equipped: true });
    }
    return out;
  }

  /**
   * Crisol: funde a base com as doadoras. Os marcados vêm com a chance da tabela; o resto é sorteado de novo; as doadoras
   * somem (a equipada deixa o espaço vazio); cobra a Cinza de cada peça. Pede confirmação se uma doadora é Primorosa ou
   * está equipada.
   */
  private recombine(c: Character, sel: CrucibleSel, confirm: boolean): CommandResult {
    const pieces = this.cruciblePieces(c);
    const chk = checkCrucible(sel, pieces);
    if (!chk.ok || !chk.base) return { ok: false, err: chk.reason ?? 'err.unknown' };
    if (!this.eco.canAfford(chk.costs)) return { ok: false, err: 'craft.err.cost' };
    if (chk.needsConfirm && !confirm) return { ok: false, err: 'confirm.crucible', needsConfirm: true };
    const base = chk.base;
    const baseEquipped = pieces.get(base.id)?.equipped === true;
    const anyEquipped = baseEquipped || chk.donors.some((d) => pieces.get(d.id)?.equipped === true);
    const statsBefore = baseEquipped ? computeStats(c) : null;
    const scoreBefore = statsBefore ? this.score(statsBefore) : null;
    if (!this.eco.spend(chk.costs, 'craft:crucible')) return { ok: false, err: 'craft.err.cost' };
    const before = structuredClone(base);
    const r = rollCrucible(base, chk.donors, chk.kept, crucibleRng(base, chk.donors));
    base.affixes = r.affixes;
    base.actions += 1;
    if (base.clamp && !base.affixes.some((a) => a.id === base.clamp)) base.clamp = null;
    for (const d of chk.donors) {
      this.removeFromInventory(c, d.id);
      for (const sl of EQUIP_SLOTS) if (c.equipment[sl]?.id === d.id) delete c.equipment[sl];
      if (this.benchItem === d.id) this.benchItem = null;
    }
    if (anyEquipped) this.refreshRun();
    const statsAfter = baseEquipped ? computeStats(c) : null;
    const scoreAfter = statsAfter ? this.score(statsAfter) : null;
    this.crucibleLast = {
      itemId: base.id, before, fate: r.fate,
      delta: statsBefore && scoreBefore && statsAfter && scoreAfter ? absDelta(statsBefore, scoreBefore, statsAfter, scoreAfter) : null,
      n: (this.crucibleLast?.n ?? 0) + 1,
    };
    this.crucibleSel = { baseId: base.id, donorIds: [], keep: [] };
    this.touch();
    return { ok: true };
  }

  private craft(recipe: RecipeId, itemId: string, confirm: boolean, affixId?: string): CommandResult {
    const f = this.findItem(itemId);
    if (!f) return { ok: false, err: 'err.noItem' };
    const chk = checkCraft(recipe, f.item, this.eco, affixId);
    if (!chk.ok) return { ok: false, err: chk.reason };
    if (chk.needsConfirm && !confirm) return { ok: false, err: 'confirm.reforgeTempered', needsConfirm: true };
    const c = this.needChar();
    const before = structuredClone(f.item);
    const equipped = f.where === 'equip';
    const statsBefore = equipped ? computeStats(c) : null;
    const scoreBefore = statsBefore ? this.score(statsBefore) : null;
    const r = applyCraft(recipe, f.item, this.eco, affixId);
    if (!r.ok) return { ok: false, err: r.reason };
    if (equipped) this.refreshRun();
    const statsAfter = equipped ? computeStats(c) : null;
    const scoreAfter = statsAfter ? this.score(statsAfter) : null;
    const gain = (a: number, b: number) => (a > 0 ? b / a - 1 : 0);
    this.benchLast = {
      recipe, itemId: f.item.id, before,
      dps: scoreBefore && scoreAfter ? gain(scoreBefore.dps, scoreAfter.dps) : null,
      ehp: scoreBefore && scoreAfter ? gain(scoreBefore.ehp, scoreAfter.ehp) : null,
      delta: statsBefore && scoreBefore && statsAfter && scoreAfter ? absDelta(statsBefore, scoreBefore, statsAfter, scoreAfter) : null,
      n: (this.benchLast?.n ?? 0) + 1,
    };
    return { ok: true };
  }

  resetCost(c: Character): number {
    const R = DATA.progression.resetCost;
    return Math.round(R.perLevel * c.level * (c.level > R.cheapUntil ? R.expensiveMult : 1));
  }

  private payReset(c: Character): boolean {
    if (!this.s.freeResetUsed) {
      this.s.freeResetUsed = true;
      return true;
    }
    return this.eco.spend([{ kind: 'gold', amount: this.resetCost(c) }], 'reset');
  }

  private resetAttrs(c: Character): CommandResult {
    const cls = classOf(c);
    const spent = (c.attrs.str - cls.startAttrs.str) + (c.attrs.dex - cls.startAttrs.dex) + (c.attrs.int - cls.startAttrs.int) + (c.attrs.vit - cls.startAttrs.vit);
    if (spent <= 0) return { ok: false, err: 'err.nothingToReset' };
    if (!this.payReset(c)) return { ok: false, err: 'err.cost' };
    c.attrs = { ...cls.startAttrs };
    c.attrPoints += spent;
    this.refreshRun();
    return { ok: true };
  }

  treeSpent(c: Character): number {
    return pointsSpent(c);
  }

  /**
   * Abre as vagas de skill cuja condição já vale (classes.json → slotUnlock), com o rank 1 grátis das skills dela e a
   * do preset na barra, e avisa. Chamado ao subir de nível e no fim do mapa.
   */
  syncSlots(c: Character): void {
    const preset = PRESETS.find((p) => p.id === c.preset)?.loadout ?? null;
    const opened = openSlots(c, preset);
    if (opened.length === 0) return;
    for (const kind of opened) this.toast(`toast.slotOpen.${kind}`, 'good');
    this.refreshRun();
  }

  /** Dá para devolver 1 rank desta skill agora? (a janela de Skills mostra o botão "−"). */
  canRefundSkill(c: Character, id: string): boolean {
    return this.refundCheck(c, id) === null;
  }

  /** Por que não dá para devolver 1 rank (null = dá). Os ranks de skill não abrem nós (os anéis contam só Talento). */
  private refundCheck(c: Character, id: string): string | null {
    const cls = classOf(c);
    if (!cls.skills.some((s) => s.id === id)) return 'err.unknown';
    if ((c.tree[id] ?? 0) <= freeRank(c, id)) return 'err.nothingToRefund';
    return null;
  }

  /** Respec de uma skill: devolve 1 rank e 1 ponto, sem custo, até o rank grátis da vaga (pedido do usuário). */
  /**
   * Por que não dá para devolver 1 ponto do talento (null = dá). Sem custo, como a skill (pedido do usuário: experimentar
   * sem medo), desde que a árvore continue válida: todo nó comprado do ramo segue com os pontos do anel dele e nenhum
   * requisito (`req` com o rank pedido, `reqAny` sem outra opção comprada) fica sem o que pede.
   */
  talentRefundCheck(c: Character, id: string): string | null {
    return this.talentRefundWhy(c, id)?.err ?? null;
  }

  /**
   * O mesmo que `talentRefundCheck`, com o texto pronto para a tela (o "−" bloqueado diz quem depende do ponto):
   * `tree.refund.req` (o nó `node` pede `n` pontos aqui), `tree.refund.reqAny` (o nó `node` precisa deste ou de outro da
   * lista) ou `tree.refund.ring` (o anel `ring` do ramo `branch` fecharia para o nó `node`, que pede `need` pontos).
   */
  talentRefundWhy(c: Character, id: string): { err: string; key: string; params: Record<string, string | number> } | null {
    const cls = classOf(c);
    const node = cls.nodes.find((n) => n.id === id);
    if (!node) return { err: 'err.unknown', key: 'err.unknown', params: {} };
    const rank = c.tree[id] ?? 0;
    if (rank <= 0) return { err: 'err.nothingToRefund', key: 'err.nothingToRefund', params: {} };
    // Como na compra: o anel do nó conta os pontos do ramo fora dele (a compra do 1º ponto exigiu isso).
    const after = this.branchSpent(c, node.branch) - 1;
    for (const n of cls.nodes) {
      const r = n.id === id ? rank - 1 : c.tree[n.id] ?? 0;
      if (r <= 0 || n.branch !== node.branch) continue;
      const need = DATA.classes.treeTiers[n.tier] ?? 0;
      if (after - r < need) return { err: 'err.refundBreaksTier', key: 'tree.refund.ring', params: { node: n.id, ring: n.tier, need, branch: n.branch } };
    }
    for (const n of cls.nodes) {
      if (n.id === id || (c.tree[n.id] ?? 0) <= 0) continue;
      const q = n.req?.[id] ?? 0;
      if (q > rank - 1) return { err: 'err.refundBreaksReq', key: 'tree.refund.req', params: { node: n.id, n: q } };
      if (n.reqAny?.includes(id) && rank - 1 <= 0 && !n.reqAny.some((o) => o !== id && (c.tree[o] ?? 0) > 0)) {
        return { err: 'err.refundBreaksReq', key: 'tree.refund.reqAny', params: { node: n.id } };
      }
    }
    return null;
  }

  private refundTalent(c: Character, id: string): CommandResult {
    const err = this.talentRefundCheck(c, id);
    if (err) return { ok: false, err };
    c.tree[id] = (c.tree[id] ?? 0) - 1;
    if (c.tree[id] === 0) delete c.tree[id];
    c.talentPoints++;
    this.refreshRun();
    return { ok: true };
  }

  private refundSkill(c: Character, id: string): CommandResult {
    const err = this.refundCheck(c, id);
    if (err) return { ok: false, err };
    c.tree[id] = (c.tree[id] ?? 0) - 1;
    c.skillPoints++;
    this.refreshRun();
    return { ok: true };
  }

  /**
   * Redistribuir da árvore. `talents`: só os pontos de Talento (os Votos saem junto; ranks e Insígnias ficam), a tela de
   * Talentos. `skills`: só os ranks (as skills das vagas abertas ficam no rank 1 grátis e as Insígnias voltam para a
   * sacola), a tela de Skills. `all`: os dois. O preço é o mesmo Redistribuir (1 grátis por Era, depois ouro).
   */
  private resetTree(c: Character, part: 'talents' | 'skills' | 'all'): CommandResult {
    const talents = part === 'skills' ? 0 : this.talentSpent(c);
    const skills = part === 'talents' ? 0 : this.treeSpent(c) - this.talentSpent(c);
    if (talents + skills <= 0) return { ok: false, err: 'err.nothingToReset' };
    if (!this.payReset(c)) return { ok: false, err: 'err.cost' };
    const nodes = new Set(classOf(c).nodes.map((n) => n.id));
    if (part !== 'talents') {
      // Insígnias voltam para a bolsa.
      for (const [, pair] of Object.entries(c.insignias)) for (const id of pair) if (id) this.eco.grant(`ins:${id}`, 1, 'resetTree');
      c.insignias = {};
    }
    // As skills das vagas abertas ficam no rank 1 (é grátis) e a barra continua como estava.
    for (const id of Object.keys(c.tree)) {
      if (nodes.has(id) ? part !== 'skills' : part !== 'talents') delete c.tree[id];
    }
    grantFreeRanks(c);
    c.skillPoints += skills;
    c.talentPoints += talents;
    this.refreshRun();
    return { ok: true };
  }

  /** Pontos de Talento gastos (todos os nós da árvore; os ranks de skill ficam fora). */
  talentSpent(c: Character): number {
    return classOf(c).nodes.reduce((n, nd) => n + (c.tree[nd.id] ?? 0), 0);
  }

  /** Pontos gastos nos nós de um ramo (o anel do nó conta só estes). */
  branchSpent(c: Character, branch: string): number {
    return classOf(c).nodes.reduce((n, nd) => n + (nd.branch === branch ? c.tree[nd.id] ?? 0 : 0), 0);
  }

  /**
   * Dá para comprar 1 ponto agora, sem contar se há ponto livre (a tela mostra o motivo; `allocNode` confere o ponto)?
   * Skill: vaga aberta e teto de rank. Nó: anel pelos pontos no próprio ramo, `req` (todos) e `reqAny` (basta um).
   */
  nodeAvailability(c: Character, id: string): { ok: boolean; err?: string } {
    const cls = classOf(c);
    const skill = cls.skills.find((s) => s.id === id);
    const node = cls.nodes.find((n) => n.id === id);
    if (!skill && !node) return { ok: false, err: 'err.unknown' };
    const max = skill ? skillRankCap(c) : node?.max ?? 0;
    const rank = c.tree[id] ?? 0;
    if (skill && !c.slotsOpen.includes(skill.kind)) return { ok: false, err: 'err.slotLocked' };
    if (node && this.branchSpent(c, node.branch) < (DATA.classes.treeTiers[node.tier] ?? 0)) return { ok: false, err: 'err.tierLocked' };
    if (rank >= max) return { ok: false, err: skill ? 'err.rankCap' : 'err.maxRank' };
    for (const [rid, need] of Object.entries(node?.req ?? {})) if ((c.tree[rid] ?? 0) < need) return { ok: false, err: 'err.needReq' };
    if (node?.reqAny && !node.reqAny.some((rid) => (c.tree[rid] ?? 0) > 0)) return { ok: false, err: 'err.needReq' };
    return { ok: true };
  }

  /** Pontos livres do tipo certo para o nó ou a skill (Talento para nó, skill para rank). */
  pointsFor(c: Character, id: string): number {
    return classOf(c).nodes.some((n) => n.id === id) ? c.talentPoints : c.skillPoints;
  }

  private allocNode(c: Character, id: string): CommandResult {
    if (this.pointsFor(c, id) <= 0) return { ok: false, err: 'err.noPoints' };
    const av = this.nodeAvailability(c, id);
    if (!av.ok) return { ok: false, err: av.err };
    c.tree[id] = (c.tree[id] ?? 0) + 1;
    const node = classOf(c).nodes.some((n) => n.id === id);
    if (node) c.talentPoints--;
    else c.skillPoints--;
    // Primeira skill de um tipo: equipa automaticamente no slot vazio.
    const skill = classOf(c).skills.find((s) => s.id === id);
    if (skill) {
      const slot = classOf(c).slotKinds.indexOf(skill.kind);
      if (slot >= 0 && !c.loadout[slot]) c.loadout[slot] = id;
    }
    this.refreshRun();
    return { ok: true };
  }

  private setLoadout(c: Character, slot: number, skillId: string | null): CommandResult {
    const cls = classOf(c);
    if (skillId === null) {
      if (slot === 0) return { ok: false, err: 'err.needMain' };
      c.loadout[slot] = null;
      this.refreshRun();
      return { ok: true };
    }
    const sk = cls.skills.find((s) => s.id === skillId);
    if (!sk) return { ok: false, err: 'err.unknown' };
    if (cls.slotKinds[slot] !== sk.kind) return { ok: false, err: 'err.wrongSlot' };
    if ((c.tree[skillId] ?? 0) <= 0) return { ok: false, err: 'err.skillLocked' };
    c.loadout[slot] = skillId;
    this.refreshRun();
    return { ok: true };
  }

  /** Encaixa ou tira uma Insígnia. Um segundo elemento na skill só entra com `confirm`, no lugar do primeiro. */
  private setInsignia(c: Character, skillId: string, index: number, insId: string | null, confirm = false): CommandResult {
    const def = skillDef(skillId);
    const pair: [string | null, string | null] = c.insignias[skillId] ?? [null, null];
    let at = index as 0 | 1;
    if (insId) {
      const ins = DATA.insigniaById.get(insId);
      if (!ins) return { ok: false, err: 'err.unknown' };
      const reason = insigniaRefusal(ins, def);
      if (reason) return { ok: false, err: reason };
      if (this.eco.balance(`ins:${insId}`) < 1) return { ok: false, err: 'err.noInsignia' };
      const plan = socketPlan(pair, at, insId);
      if (plan.swaps === insId) return { ok: false, err: 'err.elementTwice' };
      if (plan.swaps && !confirm) {
        return { ok: false, err: 'confirm.swapElement', errParams: { from: `ins.${plan.swaps}`, to: `ins.${insId}` }, needsConfirm: true };
      }
      at = plan.index as 0 | 1;
      if (!this.eco.spend([{ kind: `ins:${insId}`, amount: 1 }], 'socketInsignia')) return { ok: false, err: 'err.noInsignia' };
    }
    const old = pair[at];
    if (old) this.eco.grant(`ins:${old}`, 1, 'unsocketInsignia');
    pair[at] = insId;
    c.insignias[skillId] = pair;
    if (insId) this.freshSockets.add(skillId);
    this.refreshRun();
    return { ok: true };
  }

  private selectMap(c: Character, zone: string, circle: number): CommandResult {
    if (circle > 0) {
      if (!this.circlesAvailable) return { ok: false, err: 'err.soon' };
      if (!c.progress.circles) return { ok: false, err: 'err.circlesLocked' };
      if (!this.circleZones().includes(zone)) return { ok: false, err: 'err.badZone' };
      if (!DATA.zones.circles.some((x) => x.n === circle)) return { ok: false, err: 'err.badZone' };
    } else if (!this.inLimit(zone) && DATA.zoneById.has(zone)) return { ok: false, err: 'err.soon' };
    else if (!this.zoneUnlocked(c, zone)) return { ok: false, err: 'err.zoneLocked' };
    c.mapChoice = { zone, circle };
    c.streak = 0;
    c.fails = 0;
    delete c.awaitChecks; // o jogador escolheu o mapa: a espera automática acaba
    if (!this.s.pendingLair) this.run = null;
    return { ok: true };
  }

  /** Ganho de stats ao alocar um nó (prévia antes de confirmar pontos). */
  previewNode(id: string): { dps: number; ehp: number } | null {
    const c = this.needChar();
    if (!this.nodeAvailability(c, id).ok) return null;
    const copy: Character = { ...c, tree: { ...c.tree, [id]: (c.tree[id] ?? 0) + 1 } };
    const base = this.score(this.stats());
    const content = this.currentContent();
    const st = computeStats(copy);
    const dps = mainDps(st, loadoutSkills(copy)[0] ?? null);
    const ehp = computeEhp(st, content.level, content.resPenalty).total;
    return { dps: base.dps > 0 ? dps / base.dps - 1 : 0, ehp: base.ehp > 0 ? ehp / base.ehp - 1 : 0 };
  }

  /** Para testes: aplica stats extras temporários. */
  statsWithExtra(extra: Partial<Record<StatKey, number>>): HeroStats {
    return computeStats(this.needChar(), { extraMods: extra });
  }

  slotFor(item: Item): SlotId {
    return slotOf(item);
  }
}
