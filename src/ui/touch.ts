/** Tela de toque (celular, tablet): sem clique direito nem tecla; os textos de ajuda mudam. */
export function isTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/** Chave de texto com variante para toque (`<chave>.touch`), quando existir. */
export function touchKey(key: string, hasTouchVariant: boolean): string {
  return hasTouchVariant && isTouch() ? `${key}.touch` : key;
}

/**
 * Prévia por passar o mouse só com um ponteiro que passa por cima e fora do modo em pé. No toque (e em pé), o "mouse"
 * de compatibilidade do toque ligava a prévia, mexia no layout e o item saía de baixo do dedo (achado R1 da
 * reauditoria de 2026-12-10): ali a prévia é a própria seleção.
 */
export function canHover(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('retrato')) return false;
  return !(typeof matchMedia === 'function' && matchMedia('(hover: none)').matches);
}
