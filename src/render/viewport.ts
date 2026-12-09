/**
 * Enquadramento da arena na janela: a sala (roomW×roomH pixels lógicos) fica inteira e centrada, em escala
 * inteira (pixel nítido), e o canvas cobre a janela toda; a sobra em volta recebe o fundo da masmorra em vez de
 * ficar preta. Sem PixiJS, testável.
 */
export interface Viewport {
  /** Pixels de tela por pixel lógico (inteiro ≥ 1). */
  scale: number;
  /** Tamanho do canvas em pixels lógicos (cobre a janela). */
  logicalW: number;
  logicalH: number;
  /** Onde a sala começa dentro do canvas, em pixels lógicos. */
  offsetX: number;
  offsetY: number;
}

/**
 * `crispStep`: com arte em alta definição, a escala que põe cada pixel da arte em pixel inteiro de tela (4 com
 * kit de 64 px e devicePixelRatio 1). Usa o maior múltiplo dela que caiba, se não encolher a sala para menos de
 * 80% do tamanho possível; senão fica a escala maior (a arena suaviza a arte nesse caso).
 */
export function fitViewport(hostW: number, hostH: number, roomW: number, roomH: number, crispStep = 1): Viewport {
  const w = Math.max(1, hostW);
  const h = Math.max(1, hostH);
  const fit = Math.max(1, Math.floor(Math.min(w / roomW, h / roomH)));
  const crisp = crispStep > 1 && Number.isInteger(crispStep) ? Math.floor(fit / crispStep) * crispStep : fit;
  const scale = crisp >= 1 && crisp >= fit * 0.8 ? crisp : fit;
  const logicalW = w / scale;
  const logicalH = h / scale;
  return {
    scale, logicalW, logicalH,
    offsetX: Math.max(0, Math.round((logicalW - roomW) / 2)),
    offsetY: Math.max(0, Math.round((logicalH - roomH) / 2)),
  };
}

/** Retângulo da sala em pixels da janela (para a vinheta do CSS escurecer só o que fica fora dela). */
export function roomRect(v: Viewport, roomW: number, roomH: number): { x: number; y: number; w: number; h: number } {
  return { x: v.offsetX * v.scale, y: v.offsetY * v.scale, w: roomW * v.scale, h: roomH * v.scale };
}
