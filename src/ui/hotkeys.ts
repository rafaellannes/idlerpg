import { KEY_OF, SHORTCUTS, type TabId } from './nav';

/** O que importa de um keydown (para testar sem DOM). `tag`: tagName de quem tem o foco. */
export interface KeyInfo { key: string; shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean; tag: string }

export type KeyAction = { open: TabId } | { close: true } | null;

/**
 * Tecla → ação. Esc fecha sempre. Com os atalhos de uma tecla ligados, a letra sozinha abre a tela; desligados
 * (Opções, achado A3 / WCAG 2.1.4), só com Shift, para a entrada por voz não abrir telas sem querer.
 * Campo de texto, Ctrl, Alt e Cmd ficam com quem digita e com o navegador.
 */
export function keyAction(e: KeyInfo, singleKey: boolean): KeyAction {
  if (e.tag === 'INPUT' || e.tag === 'SELECT' || e.tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'Escape') return { close: true };
  if (!singleKey && !e.shiftKey) return null;
  const tab = SHORTCUTS[e.key.toLowerCase()];
  return tab ? { open: tab } : null;
}

/** A tecla que vale agora, para mostrar no menu e nas dicas ("I" ou "Shift+I"). */
export function shortcutLabel(tab: TabId, singleKey: boolean): string {
  return singleKey ? KEY_OF[tab] : `Shift+${KEY_OF[tab]}`;
}
