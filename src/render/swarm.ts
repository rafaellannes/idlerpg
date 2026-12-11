/**
 * Sala de enxame (F6) e escala dos estouros: regras de aparência, sem estado. A simulação manda `conjure` (o Elite
 * Conjurador começou a conjurar), `brood` (crias surgiram), `event` swarm active/done e as mortes com `kind`; a arena só
 * desenha.
 *
 * Escala pedida pelo usuário: comum < Insígnia < cadeia < Voto. O estouro do gatilho cedo da árvore (Corpos que
 * Estouram, 20% ao matar) é "comum" e fica sempre menor que o menor fim de cadeia, com qualquer área.
 */
import type { BurstCall, BurstTier } from './burst';

/** Tiles do estouro de fim de cadeia: 2,6 no 3º elo, +0,5 por elo até o 8º. */
export function chainEndDiameter(n: number): number {
  return 2.6 + Math.max(0, Math.min(5, n - 3)) * 0.5;
}

/** Tiles do estouro de cadáver: 75% do genérico, com teto de 85% do menor fim de cadeia (a área da build não passa). */
export function corpseBurstDiameter(r: number, grow: number): number {
  return Math.min(Math.max(0.6, r) * 2 * grow * 0.75, chainEndDiameter(3) * 0.85);
}

/** Crias mortas no mesmo quadro para o estouro ser pelo menos médio / completo (a sala é o pilar "a build explode a tela"). */
export const SWARM_MEDIUM = 6;
export const SWARM_FULL = 12;

const ORDER: readonly BurstTier[] = ['none', 'light', 'medium', 'full'];

/** O estouro do quadro com as crias do enxame: sobe até médio ou completo pelas crias mortas; nunca desce. */
export function swarmCall(call: BurstCall, broodDeaths: number): BurstCall {
  const want: BurstTier = broodDeaths >= SWARM_FULL ? 'full' : broodDeaths >= SWARM_MEDIUM ? 'medium' : 'none';
  return ORDER.indexOf(want) > ORDER.indexOf(call.tier) ? { ...call, tier: want } : call;
}

/** Com o estouro em massa à vista, as mortes comuns do quadro não soltam o estouro pequeno (um grande, não trinta). */
export function quietCommonDeaths(tier: BurstTier): boolean {
  return tier === 'medium' || tier === 'full';
}

/** `n` runas no círculo de raio `r` (tiles), a partir do ângulo `phase`. */
export function runePoints(n: number, r: number, phase: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  });
}

/**
 * Quanto o corpo já sumiu (0–1), `t` segundos depois da morte, com o clipe de morte de `end` segundos. Normal: toca a
 * morte, fica 0,6 s e some em 0,6 s. Rápido (comum morta num estouro médio ou completo): pisca e some até 0,6 s, para a
 * pilha de crias não cobrir a heroína depois do estouro.
 */
export function corpseFade(t: number, end: number, fast: boolean): number {
  const k = fast ? (t - 0.3) / 0.3 : (t - end - 0.6) / 0.6;
  return Math.max(0, Math.min(1, k));
}
