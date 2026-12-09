import { DATA } from './data';
import type { GameStateData, LedgerSummary } from './state';

export interface Cost { kind: string; amount: number }

/**
 * Interface da economia. Hoje roda local; na Fase 3 a mesma interface chama o servidor.
 * Regra: saldo nunca fica negativo; toda mudança vira evento no ledger.
 */
export interface EconomyService {
  balance(kind: string): number;
  canAfford(costs: readonly Cost[]): boolean;
  grant(kind: string, amount: number, reason: string): void;
  /** Atômico: ou paga tudo, ou nada. */
  spend(costs: readonly Cost[], reason: string): boolean;
}

const TICKS_PER_DAY = 864000;

export class LocalEconomy implements EconomyService {
  constructor(private readonly s: GameStateData) {}

  balance(kind: string): number {
    return this.s.wallet[kind] ?? 0;
  }

  canAfford(costs: readonly Cost[]): boolean {
    const need = new Map<string, number>();
    for (const c of costs) need.set(c.kind, (need.get(c.kind) ?? 0) + c.amount);
    for (const [k, n] of need) if (n > 0 && this.balance(k) < n) return false;
    return true;
  }

  grant(kind: string, amount: number, reason: string): void {
    if (!(amount > 0) || !Number.isFinite(amount)) return;
    const n = Math.round(amount);
    if (n <= 0) return;
    this.s.wallet[kind] = this.balance(kind) + n;
    this.log(kind, n, reason);
  }

  spend(costs: readonly Cost[], reason: string): boolean {
    if (!this.canAfford(costs)) return false;
    for (const c of costs) {
      const n = Math.round(c.amount);
      if (n <= 0) continue;
      this.s.wallet[c.kind] = this.balance(c.kind) - n;
      this.log(c.kind, -n, reason);
    }
    return true;
  }

  private log(k: string, d: number, r: string): void {
    const L = this.s.ledger;
    L.events.push({ t: this.s.tick, k, d, r });
    if (L.events.length > DATA.config.ledger.maxEvents) compactLedger(this.s);
  }
}

/** Compacta eventos antigos em resumos diários (por tipo), mantendo os recentes detalhados. */
export function compactLedger(s: GameStateData): void {
  const L = s.ledger;
  const cutoff = s.tick - DATA.config.ledger.keepRecentTicks;
  let old = L.events.filter((e) => e.t < cutoff);
  let keep = L.events.filter((e) => e.t >= cutoff);
  if (old.length === 0) {
    // Tudo é recente: compacta a metade mais antiga mesmo assim, para o save não crescer sem limite.
    const half = Math.floor(L.events.length / 2);
    old = L.events.slice(0, half);
    keep = L.events.slice(half);
  }
  const byKey = new Map<string, LedgerSummary>();
  for (const sm of L.summaries) byKey.set(`${sm.day}|${sm.k}`, sm);
  for (const e of old) {
    const day = Math.floor(e.t / TICKS_PER_DAY);
    const key = `${day}|${e.k}`;
    let sm = byKey.get(key);
    if (!sm) {
      sm = { day, k: e.k, gained: 0, spent: 0 };
      byKey.set(key, sm);
    }
    if (e.d >= 0) sm.gained += e.d;
    else sm.spent += -e.d;
  }
  L.summaries = [...byKey.values()].toSorted((a, b) => a.day - b.day || a.k.localeCompare(b.k));
  L.events = keep;
}

/** Totais ganhos/gastos de um tipo (resumos + eventos detalhados). Usado pela telemetria e pelo simulador. */
export function ledgerTotals(s: GameStateData, kind: string): { gained: number; spent: number } {
  let gained = 0;
  let spent = 0;
  for (const sm of s.ledger.summaries) if (sm.k === kind) { gained += sm.gained; spent += sm.spent; }
  for (const e of s.ledger.events) if (e.k === kind) { if (e.d >= 0) gained += e.d; else spent += -e.d; }
  return { gained, spent };
}
