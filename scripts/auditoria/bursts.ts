/**
 * Abates em massa para o parecer de diversão (`diversao.ts`): maior número de mortes numa janela de 1 s e quantas
 * janelas (sem sobrepor) tiveram 5+ e 10+. `ticks`: o tick de cada morte, em ordem; `rate`: ticks por segundo.
 *
 * Cada limite tem o seu bloqueio de 1 s. Antes os dois dividiam um só: a janela era contada como 5+ no 5º abate e o
 * 10º, no mesmo segundo, caía no bloqueio, então 10 mortes juntas quase nunca contavam como 10+ (medido até a F4
 * parte C, 2026-12-10).
 */
export function bursts(ticks: readonly number[], rate: number): { maxBurst: number; bursts5: number; bursts10: number } {
  let maxBurst = 0;
  let bursts5 = 0;
  let bursts10 = 0;
  let j = 0;
  let last5 = -Infinity;
  let last10 = -Infinity;
  for (let i = 0; i < ticks.length; i++) {
    const t = ticks[i]!;
    while (t - ticks[j]! >= rate) j++;
    const n = i - j + 1;
    maxBurst = Math.max(maxBurst, n);
    if (n >= 5 && t - last5 >= rate) { bursts5++; last5 = t; }
    if (n >= 10 && t - last10 >= rate) { bursts10++; last10 = t; }
  }
  return { maxBurst, bursts5, bursts10 };
}
