import type { PNG } from 'pngjs';

export interface OpRetoque {
  op: 'apagar' | 'copiar' | 'geada' | 'cor' | 'paleta' | 'fundo';
  ret?: [number, number, number, number] | number[];
  dx?: number;
  dy?: number;
  cores?: (string | number[])[];
  semente?: number;
  salpico?: number;
  salto?: number;
  claro?: number;
  soFrio?: boolean;
  de?: string;
  para?: string;
  tol?: number;
}

export function retocar(img: PNG, ops: OpRetoque[]): PNG;
export function coresDe(img: PNG): [number, number, number][];
