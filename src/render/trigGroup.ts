/**
 * Agrupamento dos efeitos de gatilho de um quadro (skill game-feel, "Chain reactions"): com a Ruína em Cadeia e as
 * Insígnias de cadeia, um tick traz dezenas de estouros, muitos no mesmo lugar. Antes, os 24 primeiros eram desenhados
 * e o resto sumia: os primeiros são os elos rasos, então o fim da cadeia (o que o jogador quer ver) era o que caía.
 * Aqui os do mesmo tipo, elemento e notável a até `TRIG_MERGE_RADIUS` tiles viram um só (o elo mais fundo, maior pela
 * contagem), e o teto corta pelos elos mais fundos. Os números de dano não passam por aqui (somam por alvo em numbers.ts).
 */

/** Distância (tiles, em x e em y) até a qual dois estouros iguais viram um. */
export const TRIG_MERGE_RADIUS = 1.2;

export interface TrigLike {
  e: string;
  x: number;
  y: number;
  r: number;
  d: number;
  el: string;
  src?: string;
  pts?: number[];
}

/** Um efeito a desenhar: o evento do elo mais fundo do grupo, quantos eventos ele junta e o lugar do primeiro. */
export interface TrigGroup<T extends TrigLike> {
  e: T;
  n: number;
  x: number;
  y: number;
}

/** Junta os gatilhos colados e devolve no máximo `max` grupos, do elo mais fundo para o mais raso (empate: maior grupo). */
export function groupTrigs<T extends TrigLike>(list: readonly T[], max: number): TrigGroup<T>[] {
  const groups: TrigGroup<T>[] = [];
  for (const t of list) {
    // Raio tem caminho próprio (pares de pontos): dois raios do mesmo lugar não são o mesmo raio.
    const g = t.pts ? undefined : groups.find((h) => !h.e.pts && h.e.e === t.e && h.e.el === t.el && h.e.src === t.src
      && Math.abs(h.x - t.x) <= TRIG_MERGE_RADIUS && Math.abs(h.y - t.y) <= TRIG_MERGE_RADIUS);
    if (!g) { groups.push({ e: t, n: 1, x: t.x, y: t.y }); continue; }
    g.n++;
    if (t.d > g.e.d) g.e = t;
  }
  if (groups.length <= max) return groups;
  return groups
    .map((g, i) => ({ g, i }))
    .toSorted((a, b) => b.g.e.d - a.g.e.d || b.g.n - a.g.n || a.i - b.i)
    .slice(0, max)
    .map((o) => o.g);
}

/** Quanto o efeito cresce por juntar `n` eventos: +12% por evento a mais, até 1,5×. */
export function groupGrow(n: number): number {
  return Math.min(1.5, 1 + 0.12 * Math.max(0, n - 1));
}
