/** Converte RGBA no lugar: alfa = a luz mais forte do pixel; a cor é compensada (cor × alfa = cor de antes). */
export function lightToAlpha<T extends Uint8Array | Buffer>(data: T): T;
