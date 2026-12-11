/**
 * Sistema de gatilhos (docs/especificacao-unicos-gatilhos.md, parte 1): quais gatilhos valem para a build
 * (`resolveTriggers`, puro) e a fila por tick que decide quais disparam (`TriggerRuntime`). A regra é da simulação, com
 * sorteio próprio; o efeito em si (geometria e dano) é do `MapRun`, que recebe o disparo e emite os eventos dos acertos.
 */
import { DATA } from './data';
import { Rng } from './rng';
import { activeSteps, classOf, skillDef } from './stats';
import { awakened, equippedUniques } from './uniques';
import type { Character } from './state';
import type { ResolvedSkill } from './skills';
import type { TriggerDef, TriggerOn } from '../data/schemas';

/** Gatilho ativo para a build: a fonte, a definição e a recarga em ticks. */
export interface ResolvedTrigger {
  /** Fonte, para ordenar e medir: `ins:<id>@<skill>`, `node:<id>`, `skill:<skill>@<rank>`, `u:<Abrasado>`. */
  key: string;
  def: TriggerDef;
  icdTicks: number;
  /** Insígnia: só vale nos eventos cuja raiz é esta skill. */
  scopeSkill: string | null;
}

/**
 * Gatilhos que valem agora: Insígnias encaixadas nas skills da barra, talentos comprados, marcos alcançados e os
 * Abrasados equipados, com os números do nível do despertar.
 */
export function resolveTriggers(c: Character, skills: readonly (ResolvedSkill | null)[]): ResolvedTrigger[] {
  const out: ResolvedTrigger[] = [];
  const tick = DATA.config.tickRate;
  const add = (key: string, def: TriggerDef, scopeSkill: string | null): void => {
    out.push({ key, def, icdTicks: Math.round(def.icd * tick), scopeSkill });
  };
  for (const s of skills) {
    if (!s) continue;
    const sid = s.def.id;
    for (const iid of s.insignias) for (const def of DATA.insigniaById.get(iid)?.triggers ?? []) add(`ins:${iid}@${sid}`, def, sid);
    const rank = c.tree[sid] ?? 0;
    const def = skillDef(sid);
    let k = 0;
    for (const step of activeSteps(def, rank, c.branches[sid] ?? {})) {
      for (const t of step.triggers ?? []) add(`skill:${sid}@${k}`, t, null);
      k++;
    }
  }
  for (const node of classOf(c).nodes) {
    if ((c.tree[node.id] ?? 0) <= 0) continue;
    for (const def of node.triggers ?? []) add(`node:${node.id}`, def, null);
  }
  for (const u of equippedUniques(c.equipment)) for (const def of awakened(u.id, u.level).triggers) add(`u:${u.id}`, def, null);
  return out.toSorted((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.def.id < b.def.id ? -1 : 1));
}

// ───────────────────────────── fila por tick ─────────────────────────────

/** Máscara de doenças do alvo (condição `when.victim`). */
export const AIL_BIT = { bleed: 1, burn: 2, chill: 4, frozen: 8, shock: 16 } as const;

/** Evento que pode disparar gatilhos. */
export interface TrigEvent {
  on: TriggerOn;
  x: number; y: number;
  /** Monstro alvo (índice) ou -1. */
  target: number;
  /** Tier do alvo ou de quem morreu (0 comum … 3 chefe), -1 sem alvo. */
  tier: number;
  /** Doenças do alvo (ou de quem morreu) na hora do evento (`AIL_BIT`). */
  ail: number;
  /** Quem morreu (só no abate): vida máxima, para `victimLife`. */
  victimMaxHp: number;
  /** Pacote do acerto antes da mitigação (`dmg.from = 'hit'`). */
  pk: { phys: number; fire: number; cold: number; light: number } | null;
  depth: number;
  coef: number;
  chain: number;
  /** Skill que começou a cadeia (null = nenhuma). */
  rootSkill: string | null;
}

/** Contexto do disparo que o `MapRun` recebe para aplicar o efeito. */
export interface TrigFire {
  trigger: ResolvedTrigger;
  ev: TrigEvent;
  /** Profundidade e coeficiente dos acertos do efeito. */
  depth: number;
  coef: number;
  /** `true` na 1ª vez que o monstro é atingido por este gatilho nesta cadeia (regra "uma vez por cadeia"). */
  firstHit: (monster: number) => boolean;
}

export interface TrigStats {
  roots: number; links: number; maxDepth: number; long: number; deferred: number; dropped: number;
  procs: Record<string, number>;
}

/** O lado do `MapRun` que a fila precisa: condições e o efeito. */
export interface TrigHost {
  hasBuff(id: string): boolean;
  fire(f: TrigFire): void;
  /** Cadeia terminou com `links` elos encadeados (≥ 1). */
  chainEnd?(chain: number, links: number, x: number, y: number): void;
}

/** Fila FIFO por tick, com profundidade, limite por tick, recarga por fonte e "uma vez por cadeia". */
export class TriggerRuntime {
  private triggers: ResolvedTrigger[] = [];
  private ons = new Set<TriggerOn>();
  private readonly queue: TrigEvent[] = [];
  private head = 0;
  private readonly readyAt = new Map<string, number>();
  private readonly chains = new Map<number, { pending: number; depth: number; x: number; y: number; hit: Set<string> }>();
  private nextChain = 1;
  private tickN = 0;
  readonly stats: TrigStats = { roots: 0, links: 0, maxDepth: 0, long: 0, deferred: 0, dropped: 0, procs: {} };
  /** Eventos processados no último tick (medição e teste do limite por tick). */
  lastProcessed = 0;
  readonly rng: Rng;

  constructor(seed: number, private readonly host: TrigHost) {
    this.rng = new Rng(seed);
  }

  /** Teto de profundidade da build (o Voto Ruína em Cadeia sobe) e se a chance deixa de cair pelo caminho. */
  private maxDepth = DATA.triggers.rules.maxDepth;
  private keepRootCoef = false;

  setRules(maxDepth: number, keepRootCoef: boolean): void {
    this.maxDepth = maxDepth;
    this.keepRootCoef = keepRootCoef;
  }

  setTriggers(list: ResolvedTrigger[]): void {
    this.triggers = list;
    this.ons = new Set(list.map((t) => t.def.on));
  }
  /** Algum gatilho ativo escuta este evento (o `MapRun` nem monta o evento quando ninguém escuta). */
  listens(on: TriggerOn): boolean { return this.ons.has(on); }
  get active(): boolean { return this.triggers.length > 0; }
  get pending(): number { return this.queue.length - this.head; }
  /** Ticks processados (a recarga conta neles). */
  get tick(): number { return this.tickN; }

  /** Começa uma cadeia nova (evento direto ou abate por doença) e devolve o id dela. */
  newChain(): number { return this.nextChain++; }

  /** Põe o evento no fim da fila. Coeficiente 0, sem gatilhos ou fila cheia: não entra (o descarte é contado). */
  emit(ev: TrigEvent): void {
    if (!this.active || ev.coef <= 0) return;
    if (this.pending >= DATA.triggers.rules.maxQueue) { this.stats.dropped++; return; }
    let c = this.chains.get(ev.chain);
    if (!c) {
      c = { pending: 0, depth: 0, x: ev.x, y: ev.y, hit: new Set() };
      this.chains.set(ev.chain, c);
      if (ev.depth === 0) this.stats.roots++;
    }
    c.pending++;
    this.queue.push(ev);
  }

  /** Processa até `maxPerTick` eventos (os criados no caminho entram no fim e podem sair no mesmo tick). */
  process(): void {
    this.tickN++;
    const R = DATA.triggers.rules;
    let n = 0;
    while (this.head < this.queue.length && n < R.maxPerTick) {
      const ev = this.queue[this.head++]!;
      n++;
      this.handle(ev);
      const c = this.chains.get(ev.chain);
      if (c && --c.pending <= 0) {
        this.chains.delete(ev.chain);
        if (c.depth >= 3) this.stats.long++;
        if (c.depth >= 1) this.host.chainEnd?.(ev.chain, c.depth, c.x, c.y);
      }
    }
    this.lastProcessed = n;
    this.stats.deferred += this.queue.length - this.head;
    if (this.head === this.queue.length) { this.queue.length = 0; this.head = 0; }
    else if (this.head > 512) { this.queue.splice(0, this.head); this.head = 0; }
  }

  private handle(ev: TrigEvent): void {
    if (ev.depth + 1 > this.maxDepth) return;
    for (const t of this.triggers) {
      const d = t.def;
      if (d.on !== ev.on || !this.matches(t, ev)) continue;
      if ((this.readyAt.get(t.key + d.id) ?? 0) > this.tickN) continue;
      const p = d.fixedChance ? d.chance : d.chance * ev.coef;
      if (p <= 0 || (p < 1 && !(this.rng.next() < p))) continue;
      if (t.icdTicks > 0) this.readyAt.set(t.key + d.id, this.tickN + t.icdTicks);
      this.stats.links++;
      this.stats.procs[t.key] = (this.stats.procs[t.key] ?? 0) + 1;
      const depth = ev.depth + 1;
      this.stats.maxDepth = Math.max(this.stats.maxDepth, depth);
      const c = this.chains.get(ev.chain);
      if (c) c.depth = Math.max(c.depth, depth);
      const hit = c?.hit;
      this.host.fire({
        trigger: t, ev, depth, coef: this.keepRootCoef && d.procCoef > 0 ? ev.coef : ev.coef * d.procCoef,
        firstHit: (m) => {
          if (!hit) return true;
          const k = `${d.id}:${m}`;
          if (hit.has(k)) return false;
          hit.add(k);
          return true;
        },
      });
    }
  }

  private matches(t: ResolvedTrigger, ev: TrigEvent): boolean {
    if (t.scopeSkill && ev.rootSkill !== t.scopeSkill) return false;
    const w = t.def.when;
    if (!w) return true;
    if (w.direct && ev.depth !== 0) return false;
    if (w.minTier && ev.tier < TIER_INDEX[w.minTier]) return false;
    if (w.skill && ev.rootSkill !== w.skill) return false;
    if (w.skillTags) {
      const tags = ev.rootSkill ? DATA.skillById.get(ev.rootSkill)?.tags ?? [] : [];
      if (!w.skillTags.some((tg) => tags.includes(tg))) return false;
    }
    if (w.victim && !w.victim.some((a) => (ev.ail & AIL_BIT[a]) !== 0)) return false;
    if (w.heroBuff && !this.host.hasBuff(w.heroBuff)) return false;
    return true;
  }

  /** Coeficiente de um golpe direto da heroína (`triggers.json → skillCoef`, padrão 1). */
  static skillCoef(id: string | null): number {
    if (!id) return 1;
    return DATA.triggers.skillCoef[id] ?? 1;
  }
}

const TIER_INDEX = { normal: 0, elite: 1, rare: 2, boss: 3 } as const;
