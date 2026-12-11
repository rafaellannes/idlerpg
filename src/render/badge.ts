import { GLYPH7_ADVANCE, GLYPH7_HEIGHT } from './font';
import { glyphScale } from './numbers';

/**
 * Selo do estouro em massa completo: o ícone da skill e o "×N" juntos, numa moldura do kit (`ui/celula-bolsa.png`, borda de
 * 10 px), preso acima da heroína. Medidas em pixels de tela (o selo é desenhado com escala 1/res), todas inteiras para o
 * pixel da arte não borrar.
 */
export const BADGE_BORDER = 10;
/** Quanto acima dos pés da heroína o selo apoia (o mesmo lugar do contador de abates em sequência). */
export const BADGE_LIFT = 40;
/** Duração do selo inteiro (ícone, número e moldura entram e saem juntos), em segundos. */
export const BADGE_LIFE = 1.2;

export interface BadgeLayout {
  /** Tamanho do pixel do algarismo (o mesmo do "×N" grande). */
  px: number;
  /** Escala da arte da moldura (1 nas telas grandes, 0,5 nas pequenas). */
  frame: number;
  inset: number; icon: number; gap: number;
  w: number; h: number;
  iconX: number; iconY: number; textX: number; textY: number;
}

export function badgeLayout(res: number, chars: number, hasIcon: boolean): BadgeLayout {
  const px = Math.max(1, Math.round(glyphScale(res, true) * res));
  const frame = px >= 3 ? 1 : 0.5;
  const inset = Math.round(7 * frame);
  const textH = GLYPH7_HEIGHT * px;
  const textW = chars * GLYPH7_ADVANCE * px;
  const icon = hasIcon ? Math.max(textH, 9 * px) : 0;
  const gap = hasIcon ? Math.max(2, Math.round(3 * frame)) : 0;
  const inner = Math.max(icon, textH);
  const h = inner + inset * 2;
  const w = inset + icon + gap + textW + inset;
  return {
    px, frame, inset, icon, gap, w, h,
    iconX: inset, iconY: inset + Math.floor((inner - icon) / 2),
    textX: inset + icon + gap, textY: inset + Math.floor((inner - textH) / 2),
  };
}
