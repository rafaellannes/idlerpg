import type { PNG } from 'pngjs';

export interface MapaPx {
  mapa: string[];
  cores: Record<string, string>;
  aro?: string;
  saida?: string;
  saidas?: { arquivo: string; escala: number }[];
}
/** O mapa com 1 px de `letra` em volta de todo pixel pintado (vizinhança de 4); a tela cresce 1 px de cada lado. */
export function comAro(mapa: string[], letra: string): string[];
/** O PNG da peça com cada pixel do mapa em `escala`×`escala` pixels. */
export function pintar(cfg: MapaPx, escala?: number): PNG;
