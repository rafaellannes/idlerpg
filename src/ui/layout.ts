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

/**
 * Celular em pé: tela estreita e alta. O HUD troca de arranjo (arena no topo com câmera, controles embaixo, menu como
 * barra de navegação). A janela alta do desktop continua no arranjo de paisagem.
 */
export function isPortrait(w: number, h: number): boolean {
  return w <= 900 && w / h < 0.8;
}

/** Escala do HUD no celular em pé: pela largura, entre 0,5 e 0,8 (fonte e botões pequenos são a queixa nº 1 no celular). */
export function portraitScale(w: number): number {
  return Math.max(0.5, Math.min(0.8, w / 700));
}

/** Escala dos grupos do HUD: um pouco maior que a proporção pura em telas menores, para o texto continuar legível. */
export function hudScale(w: number, h: number): number {
  const box = hudBox(w, h);
  const k = Math.min(box.width / HUD_W, box.height / HUD_H);
  return Math.max(0.55, Math.min(1, k * 1.12));
}
