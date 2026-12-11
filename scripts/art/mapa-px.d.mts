import type { PNG } from 'pngjs';

export interface MapaPx {
  mapa: string[];
  cores: Record<string, string>;
  aro?: string;
  saida?: string;
  saidas?: { arquivo: string; escala: number }[];
  /** O mesmo mapa com algumas cores trocadas (estados de um botão, gemas de cada tipo). */
  variantes?: { arquivo: string; cores: Record<string, string>; escala?: number }[];
  /** Nove-fatias: as fatias de cima, direita, baixo e esquerda, em pixels do mapa (como no border-image-slice). */
  fatia?: [number, number, number, number];
}
/** O mapa com 1 px de `letra` em volta de todo pixel pintado (vizinhança de 4); a tela cresce 1 px de cada lado. */
export function comAro(mapa: string[], letra: string): string[];
/** O PNG da peça com cada pixel do mapa em `escala`×`escala` pixels. */
export function pintar(cfg: MapaPx, escala?: number): PNG;
