/**
 * Cor de ambiente da sala (sem PixiJS, testável): cada bioma tem a sua, e o Fervor do mapa a puxa para brasa. Só o chão,
 * as paredes e os adereços recebem a cor; heroína, monstros, números e feixes ficam de fora.
 */

/** Mistura duas cores 0xRRGGBB (`t` de 0 a 1). */
export function mixColor(a: number, b: number, t: number): number {
  const mix = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return mix(16) | mix(8) | mix(0);
}

/**
 * Força (0 a 1) da brasa das bordas num ponto da sala (`w` × `h`): cheia na linha das paredes, some para dentro em
 * `reach` (o centro, onde a heroína luta, fica na cor do bioma) e para fora em `margin` (sem borda dura no entorno).
 */
export function edgeAlpha(x: number, y: number, w: number, h: number, margin: number, reach: number): number {
  const inside = Math.min(x, y, w - x, h - y);
  const t = inside < 0 ? Math.max(0, 1 + inside / margin) : Math.max(0, 1 - inside / reach);
  return t * t * (3 - 2 * t);
}

/** Aproxima `value` de `target` em ~`seconds` (95% do caminho), igual em qualquer taxa de quadros. */
export function approach(value: number, target: number, dt: number, seconds: number): number {
  const next = value + (target - value) * (1 - Math.exp((-3 * dt) / seconds));
  return Math.abs(target - next) < 0.002 ? target : next;
}
