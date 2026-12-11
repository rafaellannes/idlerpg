import { signal } from '@preact/signals';
import type { FrameSnapshot } from '../bridge/snapshots';

/**
 * Crônica: o registro do que importa na sessão (drops Encantados e Primorosos, chefes, níveis, eventos de mapa).
 * Só memória da interface, montada a partir dos efeitos de cada frame; não é estado de jogo.
 */
export type ChronTone = 'primoroso' | 'encantado' | 'boss' | 'event' | 'plain';

export interface ChronEntry {
  id: number;
  /** Segundos do mapa quando aconteceu (para o carimbo de tempo). */
  at: number;
  key: string;
  params: Record<string, string | number>;
  tone: ChronTone;
}

export const CHRONICLE_CAP = 6;

/** Entradas novas de um frame, na ordem em que aconteceram. Drops Comuns e materiais ficam de fora (ruído). */
export function entriesFromFrame(f: Pick<FrameSnapshot, 'fx' | 'map'>): Omit<ChronEntry, 'id'>[] {
  const at = f.map.seconds;
  const out: Omit<ChronEntry, 'id'>[] = [];
  for (const e of f.fx) {
    if (e.t === 'drop' && e.r >= 1) {
      out.push({ at, key: 'chron.drop', params: { base: e.label, rarity: e.r }, tone: e.r >= 2 ? 'primoroso' : 'encantado' });
    } else if (e.t === 'die' && e.tier === 3) {
      out.push({ at, key: 'chron.boss', params: { kind: e.kind }, tone: 'boss' });
    } else if (e.t === 'level') {
      out.push({ at, key: 'chron.level', params: { level: e.level }, tone: 'plain' });
    } else if (e.t === 'event' && e.id === 'shrine') {
      // o Santuário só emite efeito ao ser ativado; o estado é o tipo (fury, haste, bulwark)
      out.push({ at, key: 'chron.event.shrine', params: { kind: e.state }, tone: 'event' });
    } else if (e.t === 'event' && e.id === 'merchant' && e.state === 'met') {
      out.push({ at, key: 'chron.event.merchant', params: {}, tone: 'event' });
    } else if (e.t === 'event' && (e.state === 'open' || e.state === 'done')) {
      // o fim do evento: abriu (Cofre, Ruptura, baú da Emboscada, Tesouro) ou foi vencido (Enxame)
      out.push({ at, key: `chron.event.${e.id}`, params: {}, tone: 'event' });
    }
  }
  return out;
}

/** Junta as novas no topo (mais recente primeiro) e guarda só as últimas `cap`. */
export function appendChronicle(list: readonly ChronEntry[], add: readonly Omit<ChronEntry, 'id'>[], nextId: number, cap = CHRONICLE_CAP): ChronEntry[] {
  if (add.length === 0) return [...list];
  const fresh = add.map((e, i) => ({ ...e, id: nextId + i })).toReversed();
  return [...fresh, ...list].slice(0, cap);
}

export const chronicle = signal<ChronEntry[]>([]);
let seq = 1;

/** Chamado a cada frame pela interface. */
export function feedChronicle(f: Pick<FrameSnapshot, 'fx' | 'map'>): void {
  const add = entriesFromFrame(f);
  if (add.length === 0) return;
  chronicle.value = appendChronicle(chronicle.value, add, seq);
  seq += add.length;
}

/** Uma entrada que não vem de frame (os avisos: a Crônica é o histórico deles). */
export function pushChronicle(e: Omit<ChronEntry, 'id'>): void {
  chronicle.value = appendChronicle(chronicle.value, [e], seq);
  seq += 1;
}

/** Últimos drops de item (qualquer raridade), em ícones no topo da Crônica. */
export interface RecentDrop { id: number; base: string; rarity: number }
export const recentDrops = signal<RecentDrop[]>([]);
let dropSeq = 1;

export function dropsFromFrame(f: Pick<FrameSnapshot, 'fx'>): Omit<RecentDrop, 'id'>[] {
  return f.fx.flatMap((e) => (e.t === 'drop' && e.r >= 0 ? [{ base: e.label, rarity: e.r }] : []));
}

export function feedDrops(f: Pick<FrameSnapshot, 'fx'>, cap = 4): void {
  const add = dropsFromFrame(f);
  if (add.length === 0) return;
  const fresh = add.map((d) => ({ ...d, id: dropSeq++ })).toReversed();
  recentDrops.value = [...fresh, ...recentDrops.value].slice(0, cap);
}
