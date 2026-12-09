/**
 * Caixa do HUD centrada na janela: 16:9 em telas largas (o HUD não se espalha pelas pontas) e até 4:3 em telas
 * altas (as janelas ganham altura e o HUD emoldura a sala sem cobri-la, sem ir até as bordas). Mais a escala dos
 * grupos do HUD, desenhados para 1920×1080.
 */
export const HUD_W = 1920;
export const HUD_H = 1080;

export function hudBox(w: number, h: number): { width: number; height: number } {
  const width = Math.min(w, (h * 16) / 9);
  return { width, height: Math.min(h, (width * 3) / 4) };
}

/** Escala dos grupos do HUD: um pouco maior que a proporção pura em telas menores, para o texto continuar legível. */
export function hudScale(w: number, h: number): number {
  const box = hudBox(w, h);
  const k = Math.min(box.width / HUD_W, box.height / HUD_H);
  return Math.max(0.55, Math.min(1, k * 1.12));
}
