/** Tela de toque (celular, tablet): sem clique direito nem tecla; os textos de ajuda mudam. */
export function isTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/** Chave de texto com variante para toque (`<chave>.touch`), quando existir. */
export function touchKey(key: string, hasTouchVariant: boolean): string {
  return hasTouchVariant && isTouch() ? `${key}.touch` : key;
}
