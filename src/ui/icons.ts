/**
 * Ícones de item (por base), de habilidade (por id) e do menu de janelas (por aba). Os PNGs ficam em
 * src/assets/items, src/assets/skills e src/assets/menu, com o nome igual ao id; o Vite junta tudo aqui.
 * Sem ícone, a interface mostra a sigla.
 */
import cadeadoUrl from '../assets/ui/cadeado.png';
import gemaAlertaUrl from '../assets/ui/gema-alerta.png';
import gemaBomUrl from '../assets/ui/gema-bom.png';
import gemaInfoUrl from '../assets/ui/gema-info.png';
import setaMelhorUrl from '../assets/ui/seta-melhor.png';
import fecharUrl from '../assets/ui/fechar.png';
import tamanhos from '../assets/tamanhos.json';

/** Cadeado da peça travada (16 × 16 px, desenhado pela F8): bolsa, peças da Bancada e do Crisol, desmanche do Mercador e Travar/Destravar. */
export const LOCK_ICON: string = cadeadoUrl;
/** Gemas de estado (8 × 8 px, F8): passa (bom) ou falha (alerta), no degrau de cada Círculo dos Mapas. */
export const GEM_ICON = { bom: gemaBomUrl, alerta: gemaAlertaUrl } as const;
/**
 * Marcas da comparação (a mesma seta que cai na arena): melhor para a build (seta verde, só sem veto), parece melhor mas
 * piora a build (gema de alerta) e quase igual (gema de informação). Esqueleto aprovado: docs/esqueletos/comparar-itens.
 */
export const MARK_ICON = { better: setaMelhorUrl, warn: gemaAlertaUrl, info: gemaInfoUrl } as const;
/** O × de ferro (10 × 10 px) dos painéis que fecham. */
export const CLOSE_ICON: string = fecharUrl;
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

/**
 * Endereço de cada PNG de interface → caminho em src/assets (`materials/gold.png`), a chave de `tamanhos.json`
 * (gerado por scripts/art/tamanhos.mjs; tests/ui/tamanhos.test.ts confere com os PNGs).
 */
const UI_PNG = import.meta.glob<string>('../assets/{attrs,events,glyphs,insignias,items,materials,menu,skills,talents,ui}/*.png', { eager: true, query: '?url', import: 'default' });
const SIZES: Readonly<Record<string, readonly number[] | undefined>> = tamanhos;
const SIZE_BY_URL: ReadonlyMap<string, { width: number; height: number }> = new Map(Object.entries(UI_PNG).flatMap(([path, url]) => {
  const [width, height] = SIZES[path.slice('../assets/'.length)] ?? [];
  return width && height ? [[url, { width, height }] as const] : [];
}));

/**
 * Largura e altura nativas da imagem, para os atributos da <img>: a caixa existe antes de a imagem chegar (com a máquina
 * carregada um ícone chegava depois e empurrava o vizinho; falha do primeiro toque na bolsa, 2026-12-11). O CSS da vaga
 * deixa a altura vir do atributo (`width: auto` sem `height: auto`), e `max-height` ainda encolhe na proporção.
 */
export function dims(url: string | undefined): { width?: number; height?: number } {
  return (url ? SIZE_BY_URL.get(url) : undefined) ?? {};
}

export function matIcon(kind: string): string | undefined {
  return MAT_ICON[kind];
}

const events = import.meta.glob<string>('../assets/events/*.png', { eager: true, query: '?url', import: 'default' });
/** Ícone de cada evento de mapa na rota das salas (os mesmos desenhos da arena). */
const EVENT_ART: Readonly<Record<string, string>> = { coffer: 'bau-fechado', shrine: 'santuario', rupture: 'fenda', treasure: 'bau-fechado' };
const EVENT_ICON: Readonly<Record<string, string>> = byName(events);
export function eventIcon(id: string): string | undefined {
  // Mercador Errante: a moeda de ouro até ganhar desenho próprio (o mesmo da arena, que ainda não o desenha).
  if (id === 'merchant') return MAT_ICON.gold;
  // Emboscada: o glifo da Fúria até ganhar ícone próprio (lista de arte da F8, proposta de salas).
  if (id === 'ambush') return GLYPH_ICON.fury;
  // Elite marcado do objetivo pequeno: o glifo de alvo até ganhar ícone próprio.
  if (id === 'marked') return GLYPH_ICON.targets;
  // Sala de enxame: o glifo de área até ganhar ícone próprio (arte da F8).
  if (id === 'swarm') return GLYPH_ICON.targets;
  const art = EVENT_ART[id];
  return art ? EVENT_ICON[art] : undefined;
}

const talents = import.meta.glob<string>('../assets/talents/*.png', { eager: true, query: '?url', import: 'default' });
/** Ícone próprio de cada talento, pelo id do nó (antes todo nó de Sangue tinha a mesma gota). */
export const TALENT_ICON: Readonly<Record<string, string>> = byName(talents);
export function talentIcon(nodeId: string): string | undefined {
  return TALENT_ICON[nodeId];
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

const hud = import.meta.glob<string>('../assets/hud/*.png', { eager: true, query: '?url', import: 'default' });
/**
 * Ícones à mão na densidade do HUD (1×, F8): as moedas da barra (`moeda-<id da carteira>`, 16 px), a aba do Mercador
 * (`menu-merchant`, a lanterna dele) e o conteúdo das salas na rota (`sala-<id do evento>`, 20 px). As artes grandes
 * (41 a 96 px) ficavam reduzidas no CSS e borravam a pixel art.
 */
export const HUD_ICON: Readonly<Record<string, string>> = byName(hud);

/** Moeda da barra (ouro, Cinza, Lascas) no tamanho do HUD; sem a peça, o ícone do material. */
export function coinIcon(kind: string): string | undefined {
  return HUD_ICON[`moeda-${kind}`] ?? MAT_ICON[kind];
}

/** O que há na sala, na rota: o tesouro usa o baú do cofre. Sem a peça, o ícone do evento (o mesmo das outras telas). */
const ROUTE_ART: Readonly<Record<string, string>> = { treasure: 'coffer' };
export function routeIcon(id: string): string | undefined {
  return HUD_ICON[`sala-${ROUTE_ART[id] ?? id}`] ?? eventIcon(id);
}

export function menuIcon(tab: string): string | undefined {
  // Talentos ainda sem ícone de menu: o talento "Coração Selvagem", como nos esqueletos aprovados. O Mercador: a lanterna.
  return MENU_ICON[tab] ?? (tab === 'talents' ? TALENT_ICON.wild_heart : tab === 'merchant' ? HUD_ICON['menu-merchant'] : undefined);
}

const attrs = import.meta.glob<string>('../assets/attrs/*.png', { eager: true, query: '?url', import: 'default' });
/** Emblema de cada atributo na tela de Atributos (str, dex, int, vit), em escala inteira de 28 px para 56 px. */
export const ATTR_ICON: Readonly<Record<string, string>> = byName(attrs);
export function attrIcon(id: string): string | undefined {
  return ATTR_ICON[id];
}

const insignias = import.meta.glob<string>('../assets/insignias/*.png', { eager: true, query: '?url', import: 'default' });
/**
 * Medalhões das Insígnias (F8: a mesma peça para as 17, a família é o metal), `<id>-64.png` e `<id>-32.png`. Enquanto não
 * chegam, `insigniaArt` devolve undefined e o kit usa a arte provisória (`insigniaGlyph`).
 */
export const INSIGNIA_ART: Readonly<Record<string, string>> = byName(insignias);
export function insigniaArt(id: string, px: 32 | 64): string | undefined {
  return INSIGNIA_ART[`${id}-${px}`];
}

/** Glifo de cada Insígnia: a arte provisória, até chegarem os medalhões (só desenho, não diz regra). */
const INSIGNIA_GLYPH: Readonly<Record<string, string>> = {
  brutality: 'power', wide: 'area', bleed: 'blood', conv_light: 'light', conv_fire: 'fire', conv_cold: 'cold', chain: 'targets', haste: 'speed',
  quick_cd: 'time', execute: 'boss', stun: 'stun', vamp: 'blood', duration: 'time', spark: 'light', shatter: 'crit', embers: 'fire', fuse: 'power',
};
export function insigniaGlyph(id: string): string | undefined {
  return glyphIcon(INSIGNIA_GLYPH[id] ?? 'power');
}
