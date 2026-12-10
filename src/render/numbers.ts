/**
 * Números de dano (sem PixiJS, testável). O teste jogando achou os números grandes demais (algarismo 3×5 ampliado
 * 5× = 35 px), cinzas (contorno no tom da própria cor) e amontoados. Agora:
 * - fonte 5×7 com contorno escuro (font.ts), cada pixel da fonte em número inteiro de pixels da tela;
 * - cor por elemento, crítico dourado-claro maior e com "!", dano recebido em vermelho;
 * - golpes seguidos no mesmo alvo e do mesmo tipo somam num número só.
 */

export type NumberKind = 'phys' | 'fire' | 'cold' | 'light' | 'crit' | 'taken' | 'heal' | 'info' | 'chain';

/**
 * Escala (pixels lógicos por pixel da fonte) para um pixel da fonte cair em N pixels inteiros da tela. No mínimo 2 px
 * de tela por pixel da fonte quando a resolução deixa (com 1 px, o número de 5×7 sumia no chão numa janela pequena).
 */
export function glyphScale(res: number, big: boolean): number {
  const base = Math.max(Math.min(2, Math.floor(res)), Math.round(res * 0.6), 1);
  const px = big ? base + 1 : base;
  return px / res;
}

export interface NumberStyle { color: string; big: boolean; suffix: string; kind: NumberKind }

const ELEMENT: Record<'phys' | 'fire' | 'cold' | 'light', string> = {
  phys: '#fff4e0', fire: '#ff9a4a', cold: '#8ae4ff', light: '#fff07a',
};

/** Contorno escuro de todo número (render/font.ts glyph7): a cor de cada número precisa contrastar com ele. */
export const NUMBER_OUTLINE = '#140a08';
/** Cores dos textos que não são golpe: cura, esquiva/bloqueio e subida de nível. */
export const INFO_COLORS = { heal: '#7cf08a', info: '#dcd6f0', level: '#ffd84a' } as const;

/**
 * Golpe em cadeia (um gatilho disparado por outro, frente de combate): o número esquenta a cada elo — amarelo, laranja,
 * vermelho — e para no 3º (skill game-feel; o vermelho escuro #b8361a da proposta ficava sem contraste com o contorno,
 * por isso o vermelho aqui é mais claro).
 */
const CHAIN = ['#ffc04a', '#ff8a2a', '#ff5a3a'] as const;
export function chainColor(depth: number): string | null {
  if (!(depth >= 1)) return null;
  return CHAIN[Math.min(CHAIN.length, Math.floor(depth)) - 1] ?? null;
}

/**
 * Cor e tamanho do número de um golpe (`who`: 'm' monstro atingido, 'h' heroína atingida; `depth`: elo da cadeia que
 * causou o golpe, 0 = golpe direto).
 */
export function numberStyle(dt: 'phys' | 'fire' | 'cold' | 'light', crit: boolean, who: 'm' | 'h', depth = 0): NumberStyle {
  if (who === 'h') return { color: '#ff5a4a', big: false, suffix: '', kind: 'taken' };
  // O crítico só soma com crítico (somado com golpe comum virava um número enorme).
  if (crit) return { color: '#ffd84a', big: true, suffix: '!', kind: 'crit' };
  const chain = chainColor(depth);
  if (chain) return { color: chain, big: false, suffix: '', kind: 'chain' };
  return { color: ELEMENT[dt], big: false, suffix: '', kind: dt };
}

/** Contraste WCAG entre duas cores #rrggbb (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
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
/** "BLQ" e "ESQ" contam no limite e somem quando já há tantos números vivos (auditoria P3.1: empilhavam na heroína). */
export const INFO_MAX = 6;
/** Teto duro: nem crítico passa disso (200 monstros com o Redemoinho no rank 10 viravam sopa de números). */
export const HARD_MAX = 16;

/** Alfa de um número de golpe enquanto passa por cima do corpo da heroína (ela continua achável no pico). */
export const NUMBER_OVER_HERO_ALPHA = 0.4;

/**
 * O número (pivô embaixo, no meio do texto) está por cima do corpo da heroína? `dx`, `dy` = posição do número menos a
 * dos pés dela, em pixels lógicos; o corpo ocupa ~24 px de altura e ~12 de largura acima dos pés.
 */
export function numberOverHero(dx: number, dy: number): boolean {
  return Math.abs(dx) < 12 && dy > -28 && dy < 8;
}

/**
 * Pode aparecer mais um número com `live` números vivos? Dano recebido e cura sempre aparecem (somam no mesmo lugar,
 * então são poucos); texto de esquiva/bloqueio só até INFO_MAX; golpe comum até MAX_NUMBERS; crítico até HARD_MAX.
 */
export function numberAllowed(kind: NumberKind, big: boolean, live: number): boolean {
  if (kind === 'taken' || kind === 'heal') return true;
  if (kind === 'info') return live < INFO_MAX;
  return live < (big ? HARD_MAX : MAX_NUMBERS);
}
