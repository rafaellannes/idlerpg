/**
 * Ícones de item (por base), de habilidade (por id) e do menu de janelas (por aba). Os PNGs ficam em
 * src/assets/items, src/assets/skills e src/assets/menu, com o nome igual ao id; o Vite junta tudo aqui.
 * Sem ícone, a interface mostra a sigla.
 */
const items = import.meta.glob<string>('../assets/items/*.png', { eager: true, query: '?url', import: 'default' });
const skills = import.meta.glob<string>('../assets/skills/*.png', { eager: true, query: '?url', import: 'default' });
const menu = import.meta.glob<string>('../assets/menu/*.png', { eager: true, query: '?url', import: 'default' });
const glyphs = import.meta.glob<string>('../assets/glyphs/*.png', { eager: true, query: '?url', import: 'default' });

function byName(mods: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(mods).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]));
}

export const ITEM_ICON: Readonly<Record<string, string>> = byName(items);
export const SKILL_ICON: Readonly<Record<string, string>> = byName(skills);
export const MENU_ICON: Readonly<Record<string, string>> = byName(menu);
/** Glifos de efeito dos marcos de skill e das Insígnias (fogo, gelo, raio, sangue, alvos, crítico...). */
export const GLYPH_ICON: Readonly<Record<string, string>> = byName(glyphs);
const materials = import.meta.glob<string>('../assets/materials/*.png', { eager: true, query: '?url', import: 'default' });
/** Ícone do material (ouro, Cinza, Pedra de Ascensão, Martelo, Óleo, Lascas, Coração), pelo id da carteira. */
export const MAT_ICON: Readonly<Record<string, string>> = byName(materials);
export function matIcon(kind: string): string | undefined {
  return MAT_ICON[kind];
}

export function glyphIcon(id: string): string | undefined {
  return GLYPH_ICON[id];
}

export function itemIcon(baseId: string): string | undefined {
  return ITEM_ICON[baseId];
}

export function skillIcon(id: string): string | undefined {
  return SKILL_ICON[id];
}

export function menuIcon(tab: string): string | undefined {
  return MENU_ICON[tab];
}
