/**
 * Ícones de item (por base) e de habilidade (por id). Os PNGs ficam em src/assets/items e src/assets/skills,
 * com o nome igual ao id; o Vite junta tudo aqui. Sem ícone, a interface mostra a sigla.
 */
const items = import.meta.glob<string>('../assets/items/*.png', { eager: true, query: '?url', import: 'default' });
const skills = import.meta.glob<string>('../assets/skills/*.png', { eager: true, query: '?url', import: 'default' });

function byName(mods: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(mods).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]));
}

export const ITEM_ICON: Readonly<Record<string, string>> = byName(items);
export const SKILL_ICON: Readonly<Record<string, string>> = byName(skills);

export function itemIcon(baseId: string): string | undefined {
  return ITEM_ICON[baseId];
}

export function skillIcon(id: string): string | undefined {
  return SKILL_ICON[id];
}
