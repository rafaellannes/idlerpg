/**
 * Estouro em massa (pilar do usuário: "é satisfatório a build explodindo a tela assim, é uma meta do nosso game"; estudo
 * em docs/estudo-survivors.md, seção 5c). Sem PixiJS, testável.
 *
 * O tamanho do estouro é o número de mortes que chegam no mesmo frame da simulação. Com limiar fixo, depois de 3 h o
 * estouro vira rotina (20 a 37 estouros de 10+ por mapa); por isso o tratamento é relativo à própria build: o completo
 * (onda, som grave, pausa, "×N" grande) só para os maiores ~5% recentes ou um novo recorde; o médio para os maiores ~30%;
 * o resto, leve. O primeiro estouro de 20+ e cada novo recorde ganham destaque próprio.
 */

export type BurstTier = 'none' | 'light' | 'medium' | 'full';

export interface BurstCall {
  tier: BurstTier;
  /** Passou do maior estouro recente (só conta depois de haver histórico). */
  record: boolean;
  /** Primeiro estouro de FIRST_BIG+ (nesta sessão da arena; a Era inteira pede o recorde guardado no worker). */
  firstBig: boolean;
}

/** Menos que isso no mesmo frame é morte comum, não estouro. */
export const BURST_MIN = 5;
/** Sem histórico (começo do jogo), o completo começa aqui: no 1º mapa o maior estouro fica em ~7. */
export const BURST_FULL_START = 8;
/** Tamanho do "primeiro grande estouro" (estudo: o primeiro "a tela explodiu" chega aos 30–60 min com 13–20). */
export const FIRST_BIG = 20;
/** Quantos estouros recentes entram na conta (uns 3 a 10 mapas, conforme a horda). */
export const BURST_WINDOW = 150;
/** Fração dos maiores que levam o completo e o médio. */
export const FULL_SHARE = 0.05;
export const MEDIUM_SHARE = 0.3;
/** Histórico mínimo para o limiar relativo valer (antes disso, o absoluto). */
const MIN_HISTORY = 20;
/**
 * Segundos entre dois completos (o recorde e o primeiro grande passam sempre): numa horda que morre a cada tick, o completo
 * saía 14 vezes em 10 s no banco "pico"; raro também no tempo.
 */
export const FULL_COOLDOWN = 1.5;

export class BurstTracker {
  private readonly sizes: number[] = [];
  private bigSeen = false;
  private lastFull = -Infinity;

  /** Classifica um estouro de `n` mortes no instante `now` (segundos) e o guarda no histórico. */
  call(n: number, now = Infinity): BurstCall {
    if (n < BURST_MIN) return { tier: 'none', record: false, firstBig: false };
    const enough = this.sizes.length >= MIN_HISTORY;
    const best = this.sizes.length ? Math.max(...this.sizes) : 0;
    const record = enough && n > best;
    const firstBig = !this.bigSeen && n >= FIRST_BIG;
    if (n >= FIRST_BIG) this.bigSeen = true;
    let tier: BurstTier;
    if (!enough) tier = n >= BURST_FULL_START ? 'full' : 'light';
    else if (record || n >= Math.max(BURST_FULL_START, quantile(this.sizes, 1 - FULL_SHARE))) tier = 'full';
    else if (n >= quantile(this.sizes, 1 - MEDIUM_SHARE)) tier = 'medium';
    else tier = 'light';
    if (tier === 'full' && !record && !firstBig && now - this.lastFull < FULL_COOLDOWN) tier = 'medium';
    if (firstBig) tier = 'full';
    if (tier === 'full') this.lastFull = now;
    this.sizes.push(n);
    if (this.sizes.length > BURST_WINDOW) this.sizes.shift();
    return { tier, record, firstBig };
  }

  /** Maior estouro guardado (0 sem histórico). */
  get best(): number {
    return this.sizes.length ? Math.max(...this.sizes) : 0;
  }
}

/** Quantil q (0–1) dos tamanhos, por ordenação (o histórico é pequeno). */
function quantile(xs: readonly number[], q: number): number {
  const s = xs.toSorted((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * s.length)))] ?? 0;
}
