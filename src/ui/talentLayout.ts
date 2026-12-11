/**
 * Geometria da árvore de Talentos (só desenho), no traçado do esqueleto aprovado
 * (docs/auditoria/2026-12-10-ui/prototipo-talentos-2): três ramos lado a lado numa mesa de 1080 × 684 (o esqueleto tinha 1060 × 660: os Votos de ramos vizinhos se
 * tocavam e o losango do topo saía da mesa), 5 colunas por
 * ramo (raízes nas colunas 1 e 3, sub-ramos nas 0, 2 e 4), linhas de baixo (raiz) para cima (Voto). Num ramo por vez
 * (celular e toque), a mesa tem a largura de um ramo e os nós ficam no tamanho cheio. As posições vêm dos dados
 * (`pos` = [coluna com o deslocamento do ramo, linha]); as linhas dos anéis saem das linhas dos nós de cada anel.
 */
export type Branch = 'blood' | 'iron' | 'fury';
export const BRANCHES: readonly Branch[] = ['blood', 'iron', 'fury'];
const BRANCH_I: Record<Branch, number> = { blood: 0, iron: 1, fury: 2 };

/** Largura de um ramo, margem esquerda, passo de coluna; base e passo das linhas. */
const LARG = 350;
const X0 = 50;
const COL = 66;
const BASE_Y = 572;
const STEP = 70;
export const MESA = { w: 1080, h: 684 } as const;
/** A mesa de um ramo só: a faixa do ramo com a mesma margem dos dois lados. */
export const MESA_UM = { w: 364, h: 684 } as const;

/**
 * Linhas da proposta (0, 1, 1,5, 2, 2,5, 3, 3,5, 4,5) viram degraus iguais, para o par normal + notável não encostar;
 * uma linha nova no meio de duas fica no meio dos degraus delas.
 */
const SLOT: readonly [number, number][] = [[0, 0], [1, 1], [1.5, 2], [2, 3], [2.5, 4], [3, 5], [3.5, 6], [4.5, 7.4]];
export function slotOf(row: number): number {
  const exact = SLOT.find(([r]) => r === row);
  if (exact) return exact[1];
  const hi = SLOT.findIndex(([r]) => r > row);
  if (hi <= 0) return hi === 0 ? SLOT[0]![1] : SLOT.at(-1)![1] + (row - SLOT.at(-1)![0]);
  const [r0, s0] = SLOT[hi - 1]!;
  const [r1, s1] = SLOT[hi]!;
  return s0 + ((row - r0) / (r1 - r0)) * (s1 - s0);
}

export const yOfSlot = (s: number): number => BASE_Y - s * STEP;

/** Coluna do nó dentro do ramo (0–4), a partir da coluna dos dados (que soma 6 por ramo). */
export function colOf(b: Branch, pos: readonly [number, number]): number {
  return pos[0] - BRANCH_I[b] * 6;
}

/** Centro do nó na mesa; `single`: só o ramo dele na mesa. */
export function nodeXY(b: Branch, pos: readonly [number, number], single: boolean): { x: number; y: number } {
  const left = single ? X0 : X0 + BRANCH_I[b] * LARG;
  return { x: left + colOf(b, pos) * COL, y: yOfSlot(slotOf(pos[1])) };
}

/** A faixa do ramo (fundo na cor dele), as linhas dos anéis passam por ela de ponta a ponta. */
export function bandOf(b: Branch, single: boolean): { left: number; width: number; center: number } {
  const left = (single ? X0 : X0 + BRANCH_I[b] * LARG) - 34;
  const width = COL * 4 + 68;
  return { left, width, center: left + width / 2 };
}

/** Raio do nó (comum 23, notável 30, Voto 41: o losango de 58 px girado), para as linhas, o "−" e o teste de sobreposição. */
export function radiusOf(kind: 'small' | 'notable' | 'vow'): number {
  return kind === 'vow' ? 41 : kind === 'notable' ? 30 : 23;
}

/**
 * Altura de cada anel (1 a 4) num ramo: no meio entre a linha mais alta dos nós de anel menor e a mais baixa dos nós
 * daquele anel. Vem dos dados, então um nó novo num anel não deixa a linha cortar o nó.
 */
export function ringLines(nodes: readonly { tier: number; pos: readonly [number, number] }[], rings: number): (number | null)[] {
  const out: (number | null)[] = [null];
  for (let i = 1; i < rings; i++) {
    const below = nodes.filter((n) => n.tier < i).map((n) => slotOf(n.pos[1]));
    const above = nodes.filter((n) => n.tier >= i).map((n) => slotOf(n.pos[1]));
    out.push(below.length && above.length ? yOfSlot((Math.max(...below) + Math.min(...above)) / 2) : null);
  }
  return out;
}
