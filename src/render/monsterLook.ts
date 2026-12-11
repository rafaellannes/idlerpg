/**
 * Como o corpo de um monstro aparece (sem PixiJS, testável): escala de elite e raro, onde fica a barra de vida, a tinta
 * e o piso de brilho no escuro.
 */

/** Piso de brilho (multiplicador da luz da sala): a arte em alta definição é escura e virava silhueta abaixo disso. */
export const HD_SHADE_FLOOR = 0.76;
/** Piso dos monstros desenhados por código (cores mais claras). */
export const SPRITE_SHADE_FLOOR = 0.62;

/** Toque de cor no corpo de elite (azul leve; quem distingue o elite é a aura e o tamanho) e raro (dourado). */
const TIER_TINT: Record<number, number> = { 1: 0xdce6ff, 2: 0xffe2a0 };
/** Violeta do Conjurador enquanto ele usa o desenho do espectro. */
const CONJURER_TINT = 0xe2bcff;

/** Elite e raro ficam 1,2–1,35x maiores (a escala vem do sim); chefes já vêm no tamanho da arte. */
export function tierScale(tier: number, size: number): number {
  return tier === 3 ? 1 : Math.max(1, Math.min(1.35, size));
}

/** `y` da barra de vida (pixels lógicos, 0 = pés) para um corpo de altura `h` antes da escala do tipo. */
export function barTop(h: number, tier: number, size: number): number {
  return -Math.ceil(h * tierScale(tier, size)) - 3;
}

/** `borrowed`: o tipo é desenhado com a arte de outro (precisa da cor para se distinguir dele). */
export function monsterTint(kind: string, tier: number, borrowed: boolean): number {
  if (kind === 'conjurer') return borrowed ? CONJURER_TINT : 0xffffff;
  return TIER_TINT[tier] ?? 0xffffff;
}
