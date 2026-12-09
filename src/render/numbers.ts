/**
 * Números de dano (sem PixiJS, testável). O teste jogando achou os números grandes demais (algarismo 3×5 ampliado
 * 5× = 35 px), cinzas (contorno no tom da própria cor) e amontoados. Agora:
 * - fonte 5×7 com contorno escuro (font.ts), cada pixel da fonte em número inteiro de pixels da tela;
 * - cor por elemento, crítico dourado-claro maior e com "!", dano recebido em vermelho;
 * - golpes seguidos no mesmo alvo e do mesmo tipo somam num número só.
 */

export type NumberKind = 'phys' | 'fire' | 'cold' | 'light' | 'crit' | 'taken' | 'heal' | 'info';

/** Escala (pixels lógicos por pixel da fonte) para um pixel da fonte cair em N pixels inteiros da tela. */
export function glyphScale(res: number, big: boolean): number {
  const base = Math.max(1, Math.round(res * 0.6));
  const px = big ? base + 1 : base;
  return px / res;
}

export interface NumberStyle { color: string; big: boolean; suffix: string; kind: NumberKind }

const ELEMENT: Record<'phys' | 'fire' | 'cold' | 'light', string> = {
  phys: '#fff4e0', fire: '#ff9a4a', cold: '#8ae4ff', light: '#fff07a',
};

/** Cor e tamanho do número de um golpe (`who`: 'm' monstro atingido, 'h' heroína atingida). */
export function numberStyle(dt: 'phys' | 'fire' | 'cold' | 'light', crit: boolean, who: 'm' | 'h'): NumberStyle {
  if (who === 'h') return { color: '#ff5a4a', big: false, suffix: '', kind: 'taken' };
  // O crítico só soma com crítico (somado com golpe comum virava um número enorme).
  if (crit) return { color: '#ffd84a', big: true, suffix: '!', kind: 'crit' };
  return { color: ELEMENT[dt], big: false, suffix: '', kind: dt };
}

export interface RecentNumber { x: number; y: number; t: number; kind: NumberKind }

/** Janela e raio da soma: golpes no mesmo alvo dentro de 0,3 s viram um número só. */
export const MERGE_WINDOW = 0.3;
export const MERGE_RADIUS = 8;

/** Índice do número recente que deve receber a soma, ou -1. */
export function findMerge(recent: readonly RecentNumber[], x: number, y: number, t: number, kind: NumberKind): number {
  for (let i = recent.length - 1; i >= 0; i--) {
    const r = recent[i]!;
    if (r.kind !== kind || t - r.t > MERGE_WINDOW) continue;
    if (Math.abs(r.x - x) <= MERGE_RADIUS && Math.abs(r.y - y) <= MERGE_RADIUS) return i;
  }
  return -1;
}

/** No máximo tantos números na tela; acima disso, só críticos e dano recebido aparecem (o Redemoinho atinge muitos). */
export const MAX_NUMBERS = 12;
