import { keyAction } from './hotkeys';
import { closeTopLayer } from './kit';
import { closeWindow, toggleWindow, type TabId } from './nav';
import { prefs } from './prefs';

/**
 * Teclado do jogo (desktop), registrado pelo App no `window`: Esc fecha a janela de cima (a do kit, senão a tela); os atalhos abrem as telas que
 * `canOpen` deixa. Fica fora do App para ser testado sem a arena.
 */
export function onGameKey(e: KeyboardEvent, canOpen: (tab: TabId) => boolean): void {
  // Esc fecha só a janela de cima: primeiro uma janela do kit (Modal), depois a tela (mesmo digitando num campo)
  if (e.key === 'Escape' && closeTopLayer()) { e.preventDefault(); return; }
  const a = keyAction({ key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, tag: (e.target as HTMLElement | null)?.tagName ?? '' }, prefs.peek().singleKey);
  if (!a) return;
  if ('close' in a) { closeWindow(); return; }
  if (canOpen(a.open)) toggleWindow(a.open);
}
