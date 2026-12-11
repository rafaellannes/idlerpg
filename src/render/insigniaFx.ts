/**
 * Assinatura visual de cada Insígnia (docs/analise-insignias-2026-12-11.md, seção F; aprovado pelo usuário). A
 * simulação (F13) diz no quadro quais Insígnias a skill carrega (`ins` no `cast` e no golpe direto), o 1º uso depois do
 * encaixe (`fresh`), a execução do Carrasco (`exec`) e o alvo extra da Corrente (`extra`); a arena só desenha.
 *
 * Escala: comum < Insígnia < cadeia < Voto. O efeito vai em cima do golpe da skill, nunca em cima da heroína com alfa
 * acima de 0,55.
 */
import insignias from '../data/insignias.json';

/** Efeitos de Insígnia desenhados por quadro (golpes de horda: além disso, o golpe fica só com a estrela comum). */
export const INS_PER_FRAME = 24;
/** Teto da estrela de impacto de Insígnia (px): a do crítico é 28; a de fim de cadeia é uma explosão de 2,6 tiles. */
export const INS_STAR_MAX = 22;

type InsRow = { id: string; executeBelow?: number };
const ROWS = (Array.isArray(insignias) ? insignias : (insignias as { insignias: InsRow[] }).insignias) as InsRow[];

/**
 * Vida (fração) abaixo da qual o Carrasco executa: a marca sobre o monstro usa o número dos dados (a regra é da
 * simulação; aqui é só onde a caveira aparece).
 */
export const EXECUTE_BELOW: number = ROWS.find((r) => r.id === 'execute')?.executeBelow ?? 0.35;

/** Estrela da Brutalidade: 40% maior que a do golpe (com teto) e escura (vermelho de sangue seco). */
export function brutalStar(base: number): { size: number; tint: number } {
  return { size: Math.min(INS_STAR_MAX, base * 1.4), tint: 0x9a2020 };
}

/** Ponto da partícula do Vampiro em `k` (0–1): do alvo (a) à heroína (b), num arco para cima. */
export function leechPath(k: number, ax: number, ay: number, bx: number, by: number): { x: number; y: number } {
  const lift = Math.sin(Math.PI * k) * (8 + Math.hypot(bx - ax, by - ay) * 0.15);
  return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k - lift };
}

/** Cor de família dos gatilhos de Insígnia (`src` "ins_..."): brasa. null: não é gatilho de Insígnia. */
export function insFamilyTint(src: string | undefined): number | null {
  return src?.startsWith('ins_') ? 0xff8a3a : null;
}
