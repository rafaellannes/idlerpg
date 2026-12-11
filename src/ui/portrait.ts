import heroiData from '../assets/sprites/heroi.json';
import heroiUrl from '../assets/sprites/heroi.png';

interface AtlasFrame { frame: { x: number; y: number; w: number; h: number }; spriteSourceSize: { x: number; y: number } }
export interface Rect { x: number; y: number; w: number; h: number }

/**
 * Posição no atlas de um recorte feito na tela original do quadro (antes do corte do vazio).
 * O atlas guarda o quadro sem o vazio; `spriteSourceSize` diz onde ele estava na tela.
 */
export function atlasCrop(f: AtlasFrame, crop: Rect): Rect {
  return { x: f.frame.x + crop.x - f.spriteSourceSize.x, y: f.frame.y + crop.y - f.spriteSourceSize.y, w: crop.w, h: crop.h };
}

/**
 * Cabeça e ombros da heroína parada de frente, na tela de montagem do atlas (320 px, pé em 160/292). 39 px em 2× enchem
 * os 78 px da janela da moldura em escala inteira (eram 40 px em 1,95×, que borrava).
 */
export const PORTRAIT_CROP: Rect = { x: 128, y: 200, w: 39, h: 39 };

/** CSS do retrato: o PNG do atlas como fundo, deslocado e ampliado por inteiro (sem borrar o pixel). */
export function portraitStyle(scale: number): Record<string, string> {
  const frames = heroiData.frames as Record<string, AtlasFrame>;
  const f = frames['parada/south/000'];
  if (!f) return {};
  const r = atlasCrop(f, PORTRAIT_CROP);
  const { w, h } = heroiData.meta.size;
  return {
    width: `${r.w * scale}px`, height: `${r.h * scale}px`,
    backgroundImage: `url(${heroiUrl})`,
    backgroundPosition: `${-r.x * scale}px ${-r.y * scale}px`,
    backgroundSize: `${w * scale}px ${h * scale}px`,
    imageRendering: 'pixelated',
  };
}
