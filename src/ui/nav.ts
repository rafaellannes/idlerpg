import { signal } from '@preact/signals';

/** Ordem do trilho da Tela do Herói, a dos esqueletos aprovados (docs/auditoria/2026-12-10-ui/prototipo-*). A Ruptura mora nos Mapas. */
export const TAB_ORDER = ['inventory', 'character', 'skills', 'talents', 'bench', 'merchant', 'maps', 'filter', 'settings'] as const;
export type TabId = (typeof TAB_ORDER)[number];

/**
 * Atalhos: I equipamento, C atributos, T skills, N talentos, M mapas (+ F filtro, B bancada, V Mercador, O opções). A
 * Ruptura mora nos Mapas (esqueleto aprovado), então R também abre os Mapas.
 */
export const SHORTCUTS: Record<string, TabId> = { i: 'inventory', c: 'character', t: 'skills', n: 'talents', m: 'maps', f: 'filter', b: 'bench', v: 'merchant', r: 'maps', o: 'settings' };

/** Tecla de cada janela (o inverso de SHORTCUTS; com duas teclas, a primeira), para mostrar no menu. */
export const KEY_OF: Record<TabId, string> = Object.fromEntries(Object.entries(SHORTCUTS).toReversed().map(([k, v]) => [v, k.toUpperCase()])) as Record<TabId, string>;

/** Janela aberta sobre o mundo (no máximo uma, presa à direita). null = só o HUD. */
export const openWindow = signal<TabId | null>(null);

/** Abre uma janela (ex.: "levar à Bancada" a partir do inventário). */
export function selectTab(tab: TabId): void {
  openWindow.value = tab;
}

/** Menu e atalho: a mesma tecla abre e fecha. */
export function toggleWindow(tab: TabId): void {
  openWindow.value = openWindow.value === tab ? null : tab;
}

export function closeWindow(): void {
  openWindow.value = null;
}
