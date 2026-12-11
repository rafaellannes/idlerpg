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
/** Fração mínima da largura da sala que a câmera mostra no celular em pé (abaixo disso perde-se a leitura da luta). */
export const PAN_MIN_VIEW = 0.55;

/**
 * `mode` 'pan' (celular em pé): escala pela altura, a sala fica mais larga que a tela e a câmera segue a heroína
 * (`panOffset`); limitada para mostrar ao menos 55% da sala. 'contain' (padrão): a sala inteira cabe.
 */
export function fitViewport(hostW: number, hostH: number, roomW: number, roomH: number, crispStep = 1, mode: 'contain' | 'pan' = 'contain'): Viewport {
  const w = Math.max(1, hostW);
  const h = Math.max(1, hostH);
  const fit = mode === 'pan'
    ? Math.max(1, Math.min(Math.floor(h / roomH), Math.floor(w / (roomW * PAN_MIN_VIEW))))
    : Math.max(1, Math.floor(Math.min(w / roomW, h / roomH)));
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

/**
 * Deslocamento horizontal da sala (pixels lógicos) com a câmera centrada na heroína, sem mostrar fora da sala.
 * Se a sala cabe inteira, fica centrada.
 */
export function panOffset(heroX: number, viewW: number, roomW: number): number {
  if (viewW >= roomW) return Math.round((viewW - roomW) / 2);
  return Math.min(0, Math.max(viewW - roomW, Math.round(viewW / 2 - heroX)));
}

/** Distância mínima (pixels lógicos) entre a heroína e a borda da tela quando a câmera enquadra o chefe junto. */
export const PAN_KEEP = 28;

/**
 * Para onde a câmera do celular em pé olha: na heroína, ou, com o chefe na sala, no meio dos dois, sem deixar a heroína a
 * menos de `keep` da borda. Se os dois não cabem, ela fica à vista e o chefe entra quando ela se aproxima. O resultado
 * vai para `panOffset`, que prende a câmera à sala.
 */
export function panFocus(heroX: number, bossX: number | null, viewW: number, keep = PAN_KEEP): number {
  if (bossX === null) return heroX;
  const reach = Math.max(0, viewW / 2 - keep);
  return Math.min(heroX + reach, Math.max(heroX - reach, (heroX + bossX) / 2));
}

/** Retângulo da sala em pixels da janela (para a vinheta do CSS escurecer só o que fica fora dela). */
export function roomRect(v: Viewport, roomW: number, roomH: number): { x: number; y: number; w: number; h: number } {
  return { x: v.offsetX * v.scale, y: v.offsetY * v.scale, w: roomW * v.scale, h: roomH * v.scale };
}
