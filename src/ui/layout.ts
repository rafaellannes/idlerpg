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

/**
 * Pixel art do HUD em escala inteira (pedido da coordenação, achado da F8: em 1440×900 o HUD encolhia para 0,84 e borrava
 * barra, globos e molduras). A escala vale em pixels da tela: cada pixel da arte vira um número inteiro de pixels do
 * monitor (`k × devicePixelRatio` inteiro), como a sala da arena. O que sobra ou falta de espaço se acomoda no arranjo,
 * nunca encolhendo a arte.
 */
/** Menor caixa (px CSS) em que o HUD cabe em 1×, com a crônica e o menu acima dos globos (arranjo estreito). */
export const HUD_MIN_W = 1280;
export const HUD_MIN_H = 720;
/** Largura do desenho (px) a partir da qual a crônica e o menu cabem ao lado da barra com os globos (1012 px). */
export const HUD_WIDE_W = 1832;
/** Menor escala que ainda dá para ler e tocar. Sem escala de pixel inteiro desse tamanho para cima, fica a que cabe. */
export const HUD_MIN_SCALE = 0.5;

/**
 * A maior escala até `fit` com pixel inteiro na tela (q / dpr, q inteiro). Se ela ficar abaixo de HUD_MIN_SCALE (celular
 * com densidade 3 em pé: 1/3 deixaria a barra com 229 px), fica `fit`, a única escala fracionária que sobra.
 */
export function crispScale(fit: number, dpr: number): number {
  const q = Math.floor(fit * dpr + 1e-6);
  const k = q / dpr;
  return q >= 1 && k >= HUD_MIN_SCALE - 1e-9 ? k : fit;
}

/**
 * Escala que cabe na paisagem: 1 de 1280×720 até a caixa de 1920×1080; acima, cresce com ela (2 em 4K); abaixo de
 * 1280×720 (tablet deitado, celular deitado), encolhe até HUD_MIN_SCALE.
 */
export function hudFit(w: number, h: number): number {
  const b = hudBox(w, h);
  const small = Math.min(b.width / HUD_MIN_W, b.height / HUD_MIN_H);
  if (small < 1) return Math.max(HUD_MIN_SCALE, small);
  return Math.max(1, Math.min(b.width / HUD_W, b.height / HUD_H));
}

/** Escala dos grupos do HUD na paisagem: a maior com pixel inteiro na tela que cabe. */
export function hudScale(w: number, h: number, dpr = 1): number {
  return crispScale(hudFit(w, h), dpr);
}

/** A crônica e o menu cabem ao lado da barra com os globos? Senão sobem para cima deles (arranjo estreito). */
export function hudWide(boxW: number, k: number): boolean {
  return boxW / k >= HUD_WIDE_W;
}

/** Celular em pé: a barra de skills (688 px de arte) na largura da tela, até 1 (no tablet em pé ela cabe inteira). */
export function portraitFit(w: number): number {
  return Math.max(HUD_MIN_SCALE, Math.min(1, (w - 16) / 688));
}

/** Escala da barra e do topo no celular em pé: a maior com pixel inteiro na tela que cabe (0,5 no celular de densidade 2). */
export function portraitScale(w: number, dpr = 1): number {
  return crispScale(portraitFit(w), dpr);
}

/** Arranjo do HUD para a janela: em pé ou não, a caixa, a escala e se a crônica e o menu cabem ao lado da barra. */
export interface HudLayout { portrait: boolean; box: { width: number; height: number }; k: number; wide: boolean }
export function hudLayout(w: number, h: number, dpr: number): HudLayout {
  const portrait = isPortrait(w, h);
  const box = portrait ? { width: w, height: h } : hudBox(w, h);
  const k = portrait ? portraitScale(w, dpr) : hudScale(w, h, dpr);
  return { portrait, box, k, wide: portrait || hudWide(box.width, k) };
}
