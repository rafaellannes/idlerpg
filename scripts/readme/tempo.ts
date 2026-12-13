/**
 * Horário dos quadros gravados (sem Playwright, para os testes).
 *
 * O screencast do Chromium entrega os quadros em rajadas: cerca de seis quadros com horários a 1–3 ms um do outro e
 * depois um vão de ~120 ms. Os quadros de uma rajada são momentos diferentes do jogo (a diferença entre eles é do
 * tamanho da diferença entre rajadas), só o horário veio amontoado. Escolher pelo horário cru guardava um quadro por
 * rajada: 8 a 12 por segundo de um jogo que roda a 60.
 */

/** Vão que separa uma rajada da seguinte, em ms. */
export const BURST_GAP = 40;

/**
 * Espalha os quadros de cada rajada por igual, do começo dela ao começo da rajada seguinte. O primeiro quadro de cada
 * rajada fica com o horário dele; a última rajada usa o passo médio das anteriores. A ordem é a de chegada.
 */
export function retime<T extends { t: number }>(shots: readonly T[], gap = BURST_GAP): T[] {
  if (shots.length < 2) return shots.map((s) => ({ ...s }));
  const starts = [0];
  for (let i = 1; i < shots.length; i++) if (shots[i]!.t - shots[i - 1]!.t > gap) starts.push(i);
  const out = shots.map((s) => ({ ...s }));
  const firstT = shots[0]!.t;
  const lastStart = starts.at(-1)!;
  // passo médio das rajadas que têm uma seguinte (com uma rajada só, o passo cru médio)
  const step = lastStart > 0 ? (shots[lastStart]!.t - firstT) / lastStart : Math.max(0, (shots.at(-1)!.t - firstT) / (shots.length - 1));
  for (let k = 0; k < starts.length; k++) {
    const a = starts[k]!;
    const b = starts[k + 1] ?? shots.length;
    const t0 = shots[a]!.t;
    const each = k + 1 < starts.length ? (shots[b]!.t - t0) / (b - a) : step;
    for (let i = a; i < b; i++) out[i]!.t = t0 + (i - a) * each;
  }
  return out;
}

/**
 * Os quadros mais perto de uma grade de `fps` por segundo, de `from` ms depois do primeiro até `len` ms, com o tempo de
 * tela de cada um (até o seguinte). Um quadro nunca entra duas vezes.
 */
export function pick<T extends { t: number }>(shots: readonly T[], fps: number, from: number, len: number): { shot: T; ms: number }[] {
  if (shots.length === 0) return [];
  const step = 1000 / fps;
  const t0 = shots[0]!.t + from;
  const inside = shots.filter((s) => s.t >= t0 && s.t <= t0 + len);
  const chosen: T[] = [];
  let j = 0;
  for (let k = 0; inside.length && t0 + k * step <= inside.at(-1)!.t + step / 2;) {
    const g = t0 + k * step;
    // o quadro mais perto deste ponto da grade (a lista está em ordem de horário)
    while (j + 1 < inside.length && Math.abs(inside[j + 1]!.t - g) <= Math.abs(inside[j]!.t - g)) j++;
    const s = inside[j]!;
    if (Math.abs(s.t - g) <= step / 2 && chosen.at(-1) !== s) chosen.push(s);
    // um vão sem quadros pula os pontos da grade que ficariam vazios
    const after = inside[j + 1];
    k = after ? Math.max(k + 1, Math.ceil((after.t - step / 2 - t0) / step)) : k + 1;
  }
  return chosen.map((s, i) => ({ shot: s, ms: i + 1 < chosen.length ? chosen[i + 1]!.t - s.t : step }));
}
