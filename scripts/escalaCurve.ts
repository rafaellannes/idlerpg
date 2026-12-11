/**
 * Contas puras da curva de poder (`scripts/escala.ts`): o acumulador de cada hora de jogo e o resumo de crescimento.
 * Separadas do laço da simulação para dar para testar sem rodar o jogo.
 */

/** Uma hora de jogo de uma build (valores no fim da hora; abates, mapas e estouros contados dentro dela). */
export interface HourRow {
  hour: number;
  level: number;
  /** Onde estava no fim da hora: zona@Círculo (Círculo 0 = campanha) e o Fervor do mapa. */
  where: string;
  fervor: number;
  /** DPS da skill principal contra alvo único (o número da tela). */
  dps: number;
  /** Vida efetiva contra o conteúdo em que está (cai quando o Fervor sobe: mede o que o jogador sente). */
  ehp: number;
  /** Vida efetiva contra uma referência fixa (monstro de nível fixo, sem penalidade): mede só a build. */
  ehpRef: number;
  /** Poder da build num número só: média geométrica do DPS e da vida efetiva de referência. */
  power: number;
  killsPerMin: number;
  maps: number;
  deaths: number;
  /** Maior abate em massa em 1 s num mapa da hora, e o p90 desse número entre os mapas da hora. */
  maxBurst: number;
  p90Burst: number;
  /** Maior profundidade de cadeia de gatilhos vista na hora. */
  chainDepth: number;
  /** Pontos gastos na árvore (sem skills), notáveis comprados e pontos parados sem destino no fim da hora. */
  treeSpent: number;
  notables: number;
  unspent: number;
  /** Ganho dos Votos comprados na mesma ficha: DPS e vida efetiva de referência com ÷ sem (1 sem Voto). */
  vowDps: number;
  vowEhp: number;
}

/** Percentil `p` (0–1) pelo vizinho mais próximo; 0 numa lista vazia. */
export function percentile(xs: readonly number[], p: number): number {
  if (xs.length === 0) return 0;
  const s = xs.toSorted((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1));
  return s[i]!;
}

/** Média geométrica de DPS e vida efetiva (0 se um dos dois for 0 ou negativo). */
export function powerOf(dps: number, ehp: number): number {
  return dps > 0 && ehp > 0 ? Math.sqrt(dps * ehp) : 0;
}

/** Junta os mapas e abates de uma hora. Reiniciado a cada hora pelo laço. */
export class HourAcc {
  private bursts: number[] = [];
  kills = 0;
  maps = 0;
  deaths = 0;
  chainDepth = 0;

  addMap(maxBurst: number): void {
    this.maps++;
    this.bursts.push(maxBurst);
  }

  /** Fecha a hora: abates por minuto e estouros (o maior e o p90 por mapa). */
  close(minutes: number): { killsPerMin: number; maps: number; deaths: number; maxBurst: number; p90Burst: number; chainDepth: number } {
    return {
      killsPerMin: minutes > 0 ? this.kills / minutes : 0,
      maps: this.maps,
      deaths: this.deaths,
      maxBurst: this.bursts.length ? Math.max(...this.bursts) : 0,
      p90Burst: percentile(this.bursts, 0.9),
      chainDepth: this.chainDepth,
    };
  }
}

type GrowthKey = 'dps' | 'ehp' | 'power' | 'killsPerMin' | 'maxBurst';

/** Quantas vezes o valor da hora `to` é o da hora `from` (NaN se faltar uma das horas ou a de partida for 0). */
export function growth(rows: readonly HourRow[], key: GrowthKey, from: number, to: number): number {
  const a = rows.find((r) => r.hour === from)?.[key];
  const b = rows.find((r) => r.hour === to)?.[key];
  if (a === undefined || b === undefined || a <= 0) return Number.NaN;
  return b / a;
}

/**
 * Crescimento por hora (taxa composta) entre duas horas: 1,5 = 50% a mais por hora. Compara janelas de tamanhos
 * diferentes (a meta é crescer mais rápido entre 1 h e 3 h do que depois).
 */
export function hourlyRate(rows: readonly HourRow[], key: GrowthKey, from: number, to: number): number {
  const g = growth(rows, key, from, to);
  return Number.isFinite(g) && to > from ? Math.pow(g, 1 / (to - from)) : Number.NaN;
}

/** Maior dividido pelo menor entre as builds numa hora (1 = curvas iguais). NaN se alguma build não tiver a hora. */
export function spreadAt(curves: readonly (readonly HourRow[])[], key: GrowthKey, hour: number): number {
  const vals = curves.map((rows) => rows.find((r) => r.hour === hour)?.[key]);
  if (vals.some((v) => v === undefined || v <= 0)) return Number.NaN;
  const nums = vals as number[];
  return Math.max(...nums) / Math.min(...nums);
}
