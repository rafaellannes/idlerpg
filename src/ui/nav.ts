import { signal } from '@preact/signals';

export const TAB_ORDER = ['inventory', 'character', 'skills', 'filter', 'bench', 'maps', 'league', 'settings'] as const;
export type TabId = (typeof TAB_ORDER)[number];

/** Atalhos do design: I inventário, C personagem, T árvore, M mapas (+ F filtro, B bancada, R Ruptura, O opções). */
export const SHORTCUTS: Record<string, TabId> = { i: 'inventory', c: 'character', t: 'skills', m: 'maps', f: 'filter', b: 'bench', r: 'league', o: 'settings' };

export const activeTab = signal<TabId>('inventory');

export function selectTab(tab: TabId): void {
  activeTab.value = tab;
}
