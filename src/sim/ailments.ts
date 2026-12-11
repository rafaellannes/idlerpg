/**
 * Doenças por tipo de dano (docs/analise-sistemas.md, regra 1), no padrão do Last Epoch e do PoE:
 * físico sangra (acumula), fogo queima (vale a mais forte), frio deixa lento por acúmulo e, no máximo, pode congelar
 * (chefe não congela), raio choca (o alvo toma mais dano por acúmulo). Números em `progression.json → ailments`.
 * Funções puras sobre o depósito de monstros, para testar sem rodar um mapa.
 */
import { DATA } from './data';
import type { MonsterPool } from './monsters';
import type { DmgPacket } from './skills';

/** Chances de doença de um acerto; `bleedStacks`: acúmulos máximos de sangramento (sem ele, a regra global). */
export interface AilmentChances { bleed: number; ignite: number; shock: number; freeze: number; bleedStacks?: number }
export interface EleRes { fire: number; cold: number; light: number }

const BOSS_TIER = 3;

/** Dano que chega no monstro: a armadura dele (`dr`) só reduz o físico; cada elemento usa a resistência própria. */
export function mitigate(pk: DmgPacket, dr: number, res: EleRes): DmgPacket {
  return { phys: pk.phys * (1 - dr), fire: pk.fire * (1 - res.fire), cold: pk.cold * (1 - res.cold), light: pk.light * (1 - res.light) };
}

/** O que o acerto aplicou agora (para os gatilhos "ao queimar", "ao chocar" e "ao congelar"). */
export const APPLIED = { ignite: 1, shock: 2, freeze: 4 } as const;

/**
 * Aplica as doenças de um acerto (`dealt` = dano já reduzido, por tipo). `roll` sorteia 0–1. Devolve a máscara do que
 * foi aplicado agora (`APPLIED`): queimadura só se o monstro não queimava, choque quando o acúmulo sobe, congelamento
 * quando sai de 0.
 */
export function applyAilments(m: MonsterPool, i: number, dealt: DmgPacket, ch: AilmentChances, roll: () => number): number {
  const A = DATA.progression.ailments;
  let applied = 0;
  if (dealt.phys > 0 && ch.bleed > 0 && roll() < ch.bleed) {
    const dps = (A.bleed.dotFrac * dealt.phys) / A.bleed.duration;
    // Acima do limite, o novo entra no lugar de um acúmulo médio (a soma não cresce sem fim).
    const max = ch.bleedStacks ?? A.bleed.maxStacks;
    if (m.bleedStacks[i] < max) { m.bleedStacks[i]++; m.bleedDps[i] += dps; } else m.bleedDps[i] = (m.bleedDps[i] * (max - 1)) / max + dps;
    m.bleedT[i] = A.bleed.duration;
  }
  if (dealt.fire > 0 && ch.ignite > 0 && roll() < ch.ignite) {
    const dps = (A.ignite.dotFrac * dealt.fire) / A.ignite.duration;
    if (m.burnT[i] <= 0) applied |= APPLIED.ignite;
    if (dps >= m.burnDps[i] || m.burnT[i] <= 0) m.burnDps[i] = dps;
    m.burnT[i] = A.ignite.duration;
  }
  if (dealt.cold > 0) {
    const atMax = m.chillStacks[i] >= A.chill.maxStacks;
    if (atMax && m.tier[i] !== BOSS_TIER && ch.freeze > 0 && roll() < ch.freeze) {
      if (m.freezeT[i] <= 0) applied |= APPLIED.freeze;
      m.freezeT[i] = A.chill.freezeDuration;
    }
    m.chillStacks[i] = Math.min(A.chill.maxStacks, m.chillStacks[i] + 1);
    m.chill[i] = A.chill.duration;
  }
  if (dealt.light > 0 && ch.shock > 0 && roll() < ch.shock) {
    if (m.shockStacks[i] < A.shock.maxStacks) applied |= APPLIED.shock;
    m.shockStacks[i] = Math.min(A.shock.maxStacks, m.shockStacks[i] + 1);
    m.shockT[i] = A.shock.duration;
  }
  return applied;
}

/** Multiplicador de velocidade do monstro (anda, prepara e recupera o golpe): 0 se congelado. */
export function slowMult(m: MonsterPool, i: number): number {
  if (m.freezeT[i] > 0) return 0;
  return 1 - DATA.progression.ailments.chill.slowPerStack * m.chillStacks[i];
}

/** Quanto a mais o monstro toma por estar chocado. */
export function takenMult(m: MonsterPool, i: number): number {
  return 1 + DATA.progression.ailments.shock.takenPerStack * m.shockStacks[i] + (m.vulnT[i] > 0 ? m.vulnAmt[i] : 0);
}

/** Passa o tempo das doenças; devolve o dano ao longo do tempo deste passo (sangramento + queimadura). */
export function tickAilments(m: MonsterPool, i: number, dt: number): number {
  let dmg = 0;
  if (m.bleedT[i] > 0) { dmg += m.bleedDps[i] * dt; m.bleedT[i] -= dt; if (m.bleedT[i] <= 0) { m.bleedDps[i] = 0; m.bleedStacks[i] = 0; } }
  if (m.burnT[i] > 0) { dmg += m.burnDps[i] * dt; m.burnT[i] -= dt; if (m.burnT[i] <= 0) m.burnDps[i] = 0; }
  if (m.chill[i] > 0) { m.chill[i] -= dt; if (m.chill[i] <= 0) m.chillStacks[i] = 0; }
  if (m.shockT[i] > 0) { m.shockT[i] -= dt; if (m.shockT[i] <= 0) m.shockStacks[i] = 0; }
  if (m.freezeT[i] > 0) m.freezeT[i] = Math.max(0, m.freezeT[i] - dt);
  if (m.vulnT[i] > 0) m.vulnT[i] = Math.max(0, m.vulnT[i] - dt);
  if (m.weakT[i] > 0) m.weakT[i] = Math.max(0, m.weakT[i] - dt);
  return dmg;
}
