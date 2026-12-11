import type { PNG } from 'pngjs';

/** Fator do passo `redondo`: 1 até `inicio`, cai ao quadrado até 0 na borda (`d` = distância / meio lado). */
export function redondo(d: number, inicio: number): number;
/** Fator do passo `degrade`: 1 no centro, `borda` na borda e além, linear. */
export function degrade(d: number, borda: number): number;
/** Multiplica o RGB de `png` pelo fator de cada pixel (distância ao centro / meio lado menor). */
export function radial(png: PNG, fator: (d: number) => number): PNG;
