import type { MapRun } from '../combat';

/** Estado visível de um evento de mapa (para o render e a UI). */
export interface EventView {
  id: string;
  state: string;
  x: number;
  y: number;
  r: number;
  t: number;
  /** Contagem do evento (sala de enxame: crias mortas), para a UI mostrar "Crias n/of" sem contar nada. */
  n?: number;
  /** Total da contagem (enxame: o teto de crias do mapa; com o Conjurador morto, as que de fato surgiram). */
  of?: number;
}

/**
 * Interface comum dos eventos de mapa (mecânicas de liga e eventos curtos).
 * Cada evento é um módulo isolado, atrás de feature flag, sempre dentro do mapa.
 */
export interface MapEvent {
  readonly id: string;
  readonly room: number;
  onMapStart(run: MapRun): void;
  onRoomStart(run: MapRun, room: number): void;
  onTick(run: MapRun): void;
  onKill(run: MapRun, monster: number): void;
  onMapEnd(run: MapRun): void;
  /** A sala não termina enquanto o evento bloquear. */
  blocking(run: MapRun): boolean;
  /** Ponto para onde o herói anda quando a sala está limpa (para ativar o evento). */
  attractPoint(run: MapRun): { x: number; y: number } | null;
  view(run: MapRun): EventView | null;
  /** Resumo do que o evento rendeu neste mapa (chave i18n + quantidade). */
  rewards(): { key: string; amount: number }[];
  /** Só nos eventos que servem de objetivo pequeno (proposta de salas, 3.4): o objetivo foi cumprido neste mapa. */
  goalDone?(): boolean;
}
