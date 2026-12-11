import type { DmgType } from '../data/schemas';

/**
 * Cor do aviso no chão por tipo de golpe (paleta de `docs/design.md`, saturada para ler em qualquer piso). O frio antigo era
 * azul-claro (0x7ad8ff) e sumia no gelo do Salão; o físico era quase branco. `hero`: as áreas da própria heroína.
 */
export const WARN_COLOR: Record<DmgType | 'hero', number> = {
  phys: 0xff5a3a,
  fire: 0xf07a24,
  cold: 0x8ab8ff,
  light: 0xffd84a,
  hero: 0xffc04a,
};

/** Quase preto da paleta: o contorno e a sombra que separam o aviso de um piso claro. */
const DARK = 0x07040b;

/** Uma camada do aviso: cor, opacidade e tamanho em fração do raio do golpe. */
export interface WarnLayer { tint: number; alpha: number; scale: number }

/**
 * As camadas do aviso, de baixo para cima: sombra (escurece o piso dentro da área), contorno escuro, borda forte na cor do
 * golpe, área que enche do centro até a borda conforme o golpe chega, e as runas (enfeite). A borda e o contorno juntos
 * leem em piso escuro e claro (teste com tons medidos nas capturas).
 */
export interface WarnStyle { shade: WarnLayer; outline: WarnLayer; rim: WarnLayer; fill: WarnLayer; runes: WarnLayer }

/**
 * Estilo de um aviso. `frac`: quanto do tempo do aviso já passou (0 a 1); `reduce`: "Reduzir tremidas e flashes" (sem
 * pulsar); `time`: relógio da arena em segundos (só para o pulso perto do golpe).
 */
export function warnStyle(type: DmgType, fromHero: boolean, frac: number, reduce: boolean, time: number): WarnStyle {
  const k = Math.min(1, Math.max(0, frac));
  if (fromHero) {
    const c = WARN_COLOR.hero;
    return {
      shade: { tint: DARK, alpha: 0, scale: 1 },
      outline: { tint: DARK, alpha: 0.4, scale: 1.08 },
      rim: { tint: c, alpha: 0.6, scale: 1 },
      fill: { tint: c, alpha: 0.1 + 0.15 * k, scale: 0.15 + 0.85 * k },
      runes: { tint: c, alpha: 0.35, scale: 1 },
    };
  }
  const c = WARN_COLOR[type];
  // Perto do golpe (últimos 30%), a borda pisca; com "Reduzir tremidas e flashes", fica firme.
  const pulse = !reduce && k > 0.7 ? 0.5 + 0.5 * Math.sin(time * 28) : 1;
  return {
    shade: { tint: DARK, alpha: 0.35, scale: 1 },
    outline: { tint: DARK, alpha: 0.8, scale: 1.08 },
    rim: { tint: c, alpha: 0.7 + 0.25 * pulse, scale: 1 },
    fill: { tint: c, alpha: 0.18 + 0.3 * k, scale: 0.15 + 0.85 * k },
    runes: { tint: c, alpha: 0.45, scale: 1 },
  };
}

/**
 * Poça que fica no chão e machuca enquanto a heroína está dentro (poça de fogo de chefe e de regra de Círculo): área cheia,
 * contorno escuro e borda na cor do golpe, como o aviso no ponto do impacto, mas firme (não está "chegando"). O fogo
 * tremula de leve; com "Reduzir tremidas e flashes", fica parado.
 */
export function hazardStyle(type: DmgType, reduce: boolean, time: number): WarnStyle {
  const c = WARN_COLOR[type];
  const flicker = reduce ? 0 : 0.05 * Math.sin(time * 9);
  return {
    shade: { tint: DARK, alpha: 0.3, scale: 1 },
    outline: { tint: DARK, alpha: 0.8, scale: 1.08 },
    rim: { tint: c, alpha: 0.85, scale: 1 },
    fill: { tint: c, alpha: 0.32 + flicker, scale: 1 },
    runes: { tint: c, alpha: 0, scale: 1 },
  };
}
