/**
 * Alfa em degraus do disco e do anel de choque. Eram pontilhados: ampliados sobre a arte HD, viravam um xadrez.
 */

/** `d` é a distância ao centro (1 na borda): cheio até 55% do raio, três faixas até a borda. */
export function discAlpha(d: number): number {
  return d > 1 ? 0 : d > 0.85 ? 0.15 : d > 0.7 ? 0.4 : d > 0.55 ? 0.7 : 1;
}

/** `d` é a distância em texels da borda para dentro (negativa fora): aro cheio de 3 texels e três faixas. */
export function shockAlpha(d: number): number {
  return d < 0 || d >= 14 ? 0 : d >= 10 ? 0.14 : d >= 6 ? 0.34 : d >= 3 ? 0.58 : 1;
}
