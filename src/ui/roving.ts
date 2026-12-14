/**
 * Teclado de um grupo de escolha (abas, rádios), no padrão ARIA: as setas andam e dão a volta, Home e End vão às pontas.
 * Devolve o índice do próximo item, ou null para outra tecla. Quem chama escolhe esse item e põe o foco nele; o grupo tem
 * uma parada de Tab só, no item escolhido (tabIndex 0 nele, -1 nos outros).
 */
export function rovingIndex(key: string, i: number, n: number): number | null {
  if (n <= 0) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (i + 1) % n;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (i - 1 + n) % n;
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  return null;
}

/** Põe o foco no item `i` do mesmo grupo de `el` (os irmãos no DOM, na ordem em que aparecem). */
export function focusSibling(el: Element, i: number): void {
  (el.parentElement?.children[i] as HTMLElement | undefined)?.focus();
}
