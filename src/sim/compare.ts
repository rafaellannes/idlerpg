/**
 * Comparação de peças pela build (docs/propostas/comparar-itens.md, aprovada pelo usuário em 2026-12-14): o "melhor" e
 * a troca automática olham cada skill da barra contra os monstros da zona e o chefe (resistência deles e penetração da
 * heroína), e a vida efetiva contra o dano que a zona bate, com a recuperação de uma luta. A troca automática é vetada
 * quando a build perde (skill, defesa contra a zona, recuperação, resistência abaixo do check). Números em
 * `config.json → compare`. Funções puras: o jogo (`game.ts`) monta o conteúdo e o equipamento hipotético.
 */
import { DATA } from './data';
import type { DmgType, MonsterKindDef } from '../data/schemas';
import type { ContentInfo } from './map';
import type { Character } from './state';
import { armorReduction, computeStats, effectiveRes, potionPool, type Equipment, type HeroStats } from './stats';
import { dpsAgainst, loadoutSkills, type DpsTarget, type ResolvedSkill } from './skills';

export type EleType = 'fire' | 'cold' | 'light';
export const ELE_TYPES: readonly EleType[] = ['fire', 'cold', 'light'];

/** A zona para a conta: as famílias (com o peso do dano de cada uma), o chefe e a mistura de tipos de dano que ela bate. */
export interface ZoneProfile {
  families: { id: string; target: DpsTarget; weight: number; dmgType: DmgType }[];
  boss: { id: string; target: DpsTarget; dmgType: DmgType } | null;
  /** Fração de cada tipo no dano da zona (famílias pelo dano, o chefe com `compare.bossWeight`); soma 1. */
  mix: Record<DmgType, number>;
}

function targetOf(m: MonsterKindDef, boss: boolean): DpsTarget {
  return { res: { fire: m.res?.fire ?? 0, cold: m.res?.cold ?? 0, light: m.res?.light ?? 0 }, dr: m.dr ?? 0, boss };
}

export function zoneProfile(content: ContentInfo): ZoneProfile {
  const C = DATA.config.compare;
  const families = content.zone.families.flatMap((id) => {
    const m = DATA.monsterById.get(id);
    return m ? [{ id, target: targetOf(m, false), weight: Math.max(0, m.dmg), dmgType: m.dmgType }] : [];
  });
  const bm = DATA.monsterById.get(content.zone.boss);
  const boss = bm ? { id: bm.id, target: targetOf(bm, true), dmgType: bm.dmgType } : null;
  const mix: Record<DmgType, number> = { phys: 0, fire: 0, cold: 0, light: 0 };
  const fw = families.reduce((a, f) => a + f.weight, 0);
  const famShare = fw <= 0 ? 0 : boss ? 1 - C.bossWeight : 1;
  for (const f of families) mix[f.dmgType] += (famShare * f.weight) / fw;
  if (boss) mix[boss.dmgType] += 1 - famShare;
  // Sem família e sem chefe (não acontece nos dados): metade físico, metade elemental, como a vida efetiva da ficha.
  if (!boss && fw <= 0) return { families, boss, mix: { phys: 0.5, fire: 0.5 / 3, cold: 0.5 / 3, light: 0.5 / 3 } };
  return { families, boss, mix };
}

/** Uma skill da barra na conta: o DPS contra os monstros da zona (média das famílias) e contra o chefe. */
export interface SkillEval { id: string; slot: number; rank: number; zone: number; boss: number }

export interface BuildEval {
  stats: HeroStats;
  /** Uma por vaga da barra (null na vaga vazia); `zone` e `boss` 0 em skill sem dano (grito, aura). */
  skills: (SkillEval | null)[];
  /** Vida efetiva contra o dano da zona: vida, poção e o que se recupera numa luta de `compare.fightSeconds`. */
  ehpZone: number;
  /** Vida recuperada por segundo de luta: regeneração, roubo de vida (sobre o dano da skill principal aqui) e por abate. */
  recovery: number;
  life: number;
}

function skillEval(stats: HeroStats, s: ResolvedSkill, slot: number, p: ZoneProfile): SkillEval {
  const boss = p.boss ? dpsAgainst(stats, s, p.boss.target) : 0;
  const zone = p.families.length > 0 ? p.families.reduce((a, f) => a + dpsAgainst(stats, s, f.target), 0) / p.families.length : boss;
  return { id: s.def.id, slot, rank: s.rank, zone, boss };
}

/** A build com o equipamento `equipment` (o atual ou o hipotético da comparação), contra o conteúdo `content`. */
export function evalBuild(c: Character, equipment: Equipment, content: ContentInfo, p: ZoneProfile): BuildEval {
  const C = DATA.config.compare;
  const W = DATA.config.whatIf;
  const stats = computeStats(c, { equipment });
  const skills = loadoutSkills({ ...c, equipment }).map((s, slot) => (s ? skillEval(stats, s, slot, p) : null));
  const recovery = stats.lifeRegen + (stats.leech / 100) * (skills[0]?.zone ?? 0) + W.killsPerSecond * stats.lifeOnKill;
  const pool = stats.life + potionPool(stats) + Math.max(0, recovery) * C.fightSeconds;
  const avoid = (1 - stats.evade / 100) * (1 - stats.block / 100);
  const taken: Record<DmgType, number> = {
    phys: 1 - armorReduction(stats.armor, content.level),
    fire: 1 - effectiveRes(stats, 'fire', content.resPenalty) / 100,
    cold: 1 - effectiveRes(stats, 'cold', content.resPenalty) / 100,
    light: 1 - effectiveRes(stats, 'light', content.resPenalty) / 100,
  };
  const avg = (p.mix.phys * taken.phys + p.mix.fire * taken.fire + p.mix.cold * taken.cold + p.mix.light * taken.light) * avoid * (1 - stats.damageTakenRed);
  return { stats, skills, ehpZone: avg > 0 ? pool / avg : pool, recovery, life: stats.life };
}

/** Um check de resistência de uma área (a atual ou a próxima), com a resistência efetiva antes e depois da troca. */
export interface ResCheck { type: EleType; need: number; area: 'here' | 'next'; before: number; after: number }

/** Por que a troca automática não veste a peça. `loss`: fração perdida (0,05 = 5%). */
export type Veto =
  | { key: 'locked' }
  | { key: 'skill'; skill: string; target: 'zone' | 'boss'; loss: number; rank: [number, number] }
  | { key: 'defense'; loss: number }
  | { key: 'recovery'; loss: number; from: number; to: number }
  | { key: 'res'; type: EleType; area: 'here' | 'next'; have: number; need: number };

/** O que a troca ganha, para o veredito (só o que passa de `compare.gainShow`). */
export type Gain =
  | { key: 'skill'; skill: string; gain: number; rank: [number, number] }
  | { key: 'defense'; gain: number }
  | { key: 'life'; n: number };

export interface Judgement {
  /** Mudança do dano da build (média das skills com dano, pesada pela vaga e pelo chefe), em fração. */
  dps: number;
  /** Mudança da vida efetiva contra a zona, em fração. */
  ehp: number;
  vetoes: Veto[];
  gains: Gain[];
}

const rel = (a: number, b: number) => (a > 0 ? b / a - 1 : 0);

/** Compara a build antes e depois da troca. Os vetos não olham o critério: perder é perder. */
export function judge(before: BuildEval, after: BuildEval, checks: ResCheck[]): Judgement {
  const C = DATA.config.compare;
  const vetoes: Veto[] = [];
  const gains: Gain[] = [];
  let wsum = 0;
  let dsum = 0;
  let had = 0;
  let has = 0;
  before.skills.forEach((s, i) => {
    const t = after.skills[i];
    if (!s || !t) return;
    had += s.zone;
    has += t.zone;
    if (s.zone <= 0) return;
    const zr = rel(s.zone, t.zone);
    const br = s.boss > 0 ? rel(s.boss, t.boss) : zr;
    const w = C.skillWeights[i] ?? 0;
    wsum += w;
    dsum += w * ((1 - C.bossWeight) * zr + C.bossWeight * br);
    const rank: [number, number] = [s.rank, t.rank];
    if (zr < -C.skillLossMax) vetoes.push({ key: 'skill', skill: s.id, target: 'zone', loss: -zr, rank });
    else if (br < -C.skillLossMax) vetoes.push({ key: 'skill', skill: s.id, target: 'boss', loss: -br, rank });
    else if (zr >= C.gainShow) gains.push({ key: 'skill', skill: s.id, gain: zr, rank });
  });
  // Sem dano nenhum antes (sem arma, no começo), ganhar dano é a melhora inteira.
  const dps = wsum > 0 ? dsum / wsum : had <= 0 && has > 0 ? 1 : 0;
  const ehp = rel(before.ehpZone, after.ehpZone);
  if (ehp < -C.zoneEhpLossMax) vetoes.push({ key: 'defense', loss: -ehp });
  else if (ehp >= C.gainShow) gains.push({ key: 'defense', gain: ehp });
  const lost = before.recovery - after.recovery;
  const rr = rel(before.recovery, after.recovery);
  if (before.recovery > 0 && rr < -C.sustainLossMax && lost * C.fightSeconds >= C.sustainMinLife * before.life) {
    vetoes.push({ key: 'recovery', loss: -rr, from: before.recovery, to: after.recovery });
  }
  for (const k of checks) {
    if (k.after < k.need && k.after < k.before) vetoes.push({ key: 'res', type: k.type, area: k.area, have: k.after, need: k.need });
  }
  if (gains.length === 0 && after.life - before.life >= 1) gains.push({ key: 'life', n: Math.round(after.life - before.life) });
  return { dps, ehp, vetoes, gains };
}
