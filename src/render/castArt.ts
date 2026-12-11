/**
 * Medidas das texturas do FLUX que substituíram os anéis e discos desenhados por código nos casts (lote26-casts).
 * As contas de tamanho da arena foram escritas para as texturas de 64 px por código, que iam até a borda: o aro da onda
 * e o miolo do clarão ocupavam a imagem inteira. No desenho, o efeito ocupa só uma fração do lado (há faíscas e
 * margem em volta), então a escala "de 64" é corrigida por `castArtScale` para o efeito ter o mesmo tamanho na sala.
 * Sem PixiJS: testável (tests/render/castArt.test.ts confere as frações contra os PNGs).
 */

/** Fração do lado da textura que o efeito ocupa (diâmetro do aro da onda, do miolo do clarão etc.). */
export const CAST_ART_SPAN = {
  onda: 0.73,
  clarao: 0.6,
  grito: 0.7,
  libertar: 0.68,
  aura: 0.72,
} as const;
export type CastArt = keyof typeof CAST_ART_SPAN;

/** Lado das texturas por código que as contas da arena supõem. */
export const CODE_TEX = 64;

/** Fator que leva a escala calculada para a textura de 64 px à escala da textura desenhada de largura `width`. */
export function castArtScale(width: number, span: number): number {
  return CODE_TEX / (width * span);
}

/**
 * Posição de cada uma das `n` estrelas do atordoado girando em elipse acima da cabeça (`t` em segundos): x e y em
 * pixels lógicos relativos ao centro da elipse, e `front` diz se a estrela passa na frente (metade de baixo da elipse).
 */
export function stunOrbit(t: number, n: number, rx: number, ry: number): { x: number; y: number; front: boolean }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = t * 4 + (i * Math.PI * 2) / n;
    return { x: Math.round(Math.cos(a) * rx), y: Math.round(Math.sin(a) * ry), front: Math.sin(a) >= 0 };
  });
}
