import type { PNG } from 'pngjs';

export interface OpRetoque {
  op: 'apagar' | 'copiar' | 'geada' | 'cor';
  ret?: [number, number, number, number] | number[];
  dx?: number;
  dy?: number;
  cores?: string[];
  semente?: number;
  salpico?: number;
  salto?: number;
  claro?: number;
  soFrio?: boolean;
  de?: string;
  para?: string;
}

export function retocar(img: PNG, ops: OpRetoque[]): PNG;
