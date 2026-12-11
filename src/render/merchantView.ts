/**
 * Mercador Errante na arena (arte do lote B da F8, `src/assets/sprites/mercador`): só olha para o sul. Fica parado em
 * laço (a lanterna balança); quando a heroína chega, cumprimenta uma vez erguendo a lanterna e volta ao parado.
 */

/** Quadros por segundo de cada clipe: o parado devagar (respira), o aceno no ritmo de um gesto. */
export const MERCHANT_FPS = { idle: 6, greet: 10 } as const;

export type MerchantClip = keyof typeof MERCHANT_FPS;

/**
 * Clipe e quadro do Mercador no tempo `t` (s). `greetAt`: quando a heroína chegou (null se ainda não chegou ou se a
 * chegada não foi vista, como ao carregar o jogo no meio do encontro). O aceno toca uma vez; antes e depois, o parado.
 */
export function merchantFrame(t: number, greetAt: number | null, idleN: number, greetN: number): { clip: MerchantClip; i: number } {
  if (greetAt !== null && greetN > 0) {
    const g = Math.floor((t - greetAt) * MERCHANT_FPS.greet);
    if (g >= 0 && g < greetN) return { clip: 'greet', i: g };
  }
  const n = Math.max(1, idleN);
  const i = Math.floor(Math.max(0, t) * MERCHANT_FPS.idle) % n;
  return { clip: 'idle', i };
}
