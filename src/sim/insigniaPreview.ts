/**
 * Prévia de uma Insígnia em três medidas (docs/analise-insignias-2026-12-11.md, parte D) e o que ela precisa para agir
 * (parte C). Estimativa média, sem sorteio e sem rodar mapa; os números de referência ficam em `config.json →
 * insigniaPreview`.
 */
import { DATA } from './data';
import type { InsigniaFamily, SkillDef, TriggerDef } from '../data/schemas';
import { ailmentChances, attackTime, critFactor, hitDamage, insigniaFits, loadoutSkills, mainDps, packetTotal, resolveSkill, socketPlan, type ResolvedSkill } from './skills';
import { skillDef, type HeroStats } from './stats';
import { TriggerRuntime } from './triggers';
import type { Character } from './state';

export interface InsigniaMeasure {
  /** DPS num alvo (o `mainDps` da ficha). */
  single: number;
  /** Dano por segundo no grupo de referência: área, alvos extras e o valor médio dos gatilhos. */
  clear: number;
  /** Fração da vida roubada por segundo + fração do tempo em que o alvo fica atordoado. */
  defense: number;
}

/** `single` e `clear` são o ganho relativo (0,1 = +10%); `defense` é a diferença das frações. */
export type InsigniaGain = InsigniaMeasure;

export const NO_GAIN: InsigniaGain = { single: 0, clear: 0, defense: 0 };

export interface InsigniaNeed {
  kind: 'shock' | 'crit';
  /** Chance atual da skill (0–1). */
  chance: number;
}

const cfg = () => DATA.config.insigniaPreview;

/** Monstros do grupo de referência a até `r` casas do ponto do golpe (espalhados por igual no círculo). */
function within(r: number): number {
  const { group, groupRadius } = cfg();
  return Math.min(group, Math.max(1, group * (r / groupRadius) ** 2));
}

/** Alvos de um uso (o respingo conta pela fração do dano) e quantas vezes cada um é atingido nele. */
function coverage(s: ResolvedSkill, area: number): { targets: number; pulses: number } {
  const { group, groupRadius } = cfg();
  switch (s.def.shape) {
    case 'melee': {
      const main = Math.min(group, s.targets);
      return { targets: main + (s.splash > 0 ? 0.6 * Math.max(0, within(s.splash * area) - main) : 0), pulses: 1 };
    }
    case 'nova': return { targets: within(s.radius * area), pulses: s.pulses };
    case 'slam': return { targets: within(s.radius * area), pulses: 1 + 0.5 * s.aftershocks };
    case 'leap': return { targets: within(s.radius * area), pulses: 1 + s.leapChain };
    case 'wave': {
      const covered = (group * s.length * s.width * area) / (Math.PI * groupRadius ** 2);
      return { targets: Math.min(group, Math.max(1, covered)), pulses: s.waves };
    }
    case 'projectile': return { targets: Math.min(group, s.projectiles * Math.max(1, s.pierce)), pulses: s.returning ? 2 : 1 };
    default: return { targets: 0, pulses: 0 };
  }
}

/** Intervalo entre usos: a recarga quando há, senão o tempo do golpe. */
function useInterval(stats: HeroStats, s: ResolvedSkill): number {
  return Math.max(s.cooldown * (1 - stats.cdr / 100), attackTime(stats, s));
}

const critChance = (stats: HeroStats, s: ResolvedSkill) => Math.min(DATA.progression.caps.crit, stats.critChance * (1 + s.critMore)) / 100;

/** Chance de o golpe chocar: sem dano de raio não há choque, qualquer que seja a chance somada. */
function shockChance(stats: HeroStats, s: ResolvedSkill): number {
  return hitDamage(stats, s, { furyHigh: true }).light > 0 ? Math.min(1, ailmentChances(stats, s).shock) : 0;
}

/** Dano médio de um acerto num monstro do grupo: crítico, execução, sangramento, queimadura e choque. */
function averageHit(stats: HeroStats, s: ResolvedSkill, between: number): number {
  const A = DATA.progression.ailments;
  const pk = hitDamage(stats, s, { furyHigh: true });
  const cf = 1 + critChance(stats, s) * (stats.critMulti / 100 - 1);
  const ch = ailmentChances(stats, s);
  const dots = Math.min(1, ch.bleed) * A.bleed.dotFrac * pk.phys * cf + Math.min(1, ch.ignite) * A.ignite.dotFrac * pk.fire * cf;
  const stacks = pk.light > 0 ? Math.min(A.shock.maxStacks, (Math.min(1, ch.shock) * A.shock.duration) / between) : 0;
  // A vida dos monstros se distribui por igual: o Carrasco vale na fração do golpe que cai abaixo do limite.
  return (packetTotal(pk) * cf + dots) * (1 + s.executeMore * s.executeMoreBelow) * (1 + A.shock.takenPerStack * stacks);
}

/** Dano médio por segundo dos gatilhos das Insígnias da skill no grupo de referência. */
function triggerDps(stats: HeroStats, s: ResolvedSkill, hitsPerSec: number, killsPerSec: number, victimLife: number): number {
  const coef = TriggerRuntime.skillCoef(s.def.id);
  const others = cfg().group - 1;
  const pk = hitDamage(stats, s, { furyHigh: true });
  const rate: Partial<Record<TriggerDef['on'], number>> = {
    hit: hitsPerSec, kill: killsPerSec, crit: hitsPerSec * critChance(stats, s), shock: hitsPerSec * shockChance(stats, s),
  };
  let total = 0;
  for (const id of s.insignias) {
    for (const d of DATA.insigniaById.get(id)?.triggers ?? []) {
      if (d.effect === 'grant' || d.effect === 'summon') continue;
      const chance = Math.min(1, d.fixedChance ? d.chance : d.chance * coef);
      let procs = (rate[d.on] ?? 0) * chance;
      if (d.icd > 0) procs /= 1 + procs * d.icd;
      const crit = d.dmg.canCrit && d.dmg.from !== 'victimLife' ? critFactor(stats) : 1;
      const one = d.dmg.eff * (d.dmg.from === 'victimLife' ? victimLife : packetTotal(pk)) * crit;
      const targets = d.effect === 'arc' ? Math.min(others, d.jumps)
        : d.effect === 'shards' ? Math.min(others, d.count * (d.pierce + 1))
          : Math.max(0, within(d.radius * stats.areaMult) - 1);
      const perProc = one * targets * (d.effect === 'embers' ? d.duration : 1);
      // Quem o gatilho mata pode disparar de novo (a explosão encadeia), com o coeficiente do efeito.
      const again = d.on === 'kill' ? Math.min(cfg().maxChain, (perProc / victimLife) * chance * d.procCoef) : 0;
      total += (procs * perProc) / (1 - again);
    }
  }
  return total;
}

/** As três medidas da skill resolvida. `victimLife`: vida dos monstros do grupo (de `referenceLife`). */
export function measure(stats: HeroStats, s: ResolvedSkill, victimLife: number): InsigniaMeasure {
  if (!s.def.tags.includes('attack')) return NO_GAIN;
  const { targets, pulses } = coverage(s, stats.areaMult);
  const interval = useInterval(stats, s);
  const between = interval / Math.max(1, pulses);
  const hitsPerSec = (targets * pulses) / interval;
  const hit = averageHit(stats, s, between);
  const direct = hitsPerSec * hit;
  const clear = direct + triggerDps(stats, s, hitsPerSec, direct / victimLife, victimLife);
  const leech = stats.noLeech ? 0 : (stats.leech + s.leech) / 100;
  const stun = Math.min(1, (Math.min(1, s.stunChance) * s.stunDuration) / between);
  return { single: mainDps(stats, s), clear, defense: Math.min(1, (clear * leech) / stats.life) + stun };
}

/** Vida de um monstro do grupo: `victimHits` golpes da skill como está (a mesma para todas as comparações). */
export function referenceLife(stats: HeroStats, current: ResolvedSkill): number {
  return Math.max(1, cfg().victimHits * averageHit(stats, current, useInterval(stats, current)));
}

export function gainOf(before: InsigniaMeasure, after: InsigniaMeasure): InsigniaGain {
  const rel = (a: number, b: number) => (a > 0 ? b / a - 1 : 0);
  return { single: rel(before.single, after.single), clear: rel(before.clear, after.clear), defense: after.defense - before.defense };
}

/** O que a Insígnia precisa que a skill faça (do `on` do gatilho dela) e a chance atual; null se não depende de nada. */
export function insigniaNeed(stats: HeroStats, s: ResolvedSkill, insId: string): InsigniaNeed | null {
  const on = DATA.insigniaById.get(insId)?.triggers?.[0]?.on;
  if (on === 'crit') return { kind: 'crit', chance: critChance(stats, s) };
  if (on === 'shock') return { kind: 'shock', chance: shockChance(stats, s) };
  return null;
}

/** Escolha da lista de compras na prateleira: a oferta, a skill da barra, o encaixe pedido e o ganho da prévia. */
export interface ShelfPick {
  offer: number;
  id: string;
  skillId: string;
  /** O encaixe pedido ao `setInsignia` (o plano pode trocar o elemento do outro encaixe). */
  index: number;
  gain: number;
}

/**
 * Oferta da prateleira que a lista de compras leva: a que cabe numa skill da barra e, pela prévia (`gainOf`), melhora
 * essa skill em pelo menos `shopList.shelfMinGain`, no encaixe vazio ou no lugar da Insígnia atual (o maior dos três
 * ganhos: alvo, limpeza, defesa). Pula a que o jogador já tem guardada (encaixar a guardada é de graça) e a que a skill já
 * tem. Empate fica com a primeira oferta e a primeira skill da barra. Null se nenhuma passa.
 */
export function shelfPick(c: Character, stats: HeroStats, offers: readonly string[], owned: (id: string) => number): ShelfPick | null {
  const min = DATA.economy.shopList.shelfMinGain;
  const bar = loadoutSkills(c);
  let best: ShelfPick | null = null;
  offers.forEach((id, offer) => {
    const ins = DATA.insigniaById.get(id);
    if (!ins || owned(id) > 0) return;
    for (const r of bar) {
      if (!r || !insigniaFits(ins, r.def)) continue;
      const pair = c.insignias[r.def.id] ?? [null, null];
      if (pair.includes(id)) continue;
      const choices = c.branches[r.def.id] ?? {};
      const current = resolveSkill(r.def, r.rank, pair, choices);
      const life = referenceLife(stats, current);
      const before = measure(stats, current, life);
      const free = pair.indexOf(null);
      for (const at of free >= 0 ? [free] : [0, 1]) {
        const plan = socketPlan(pair, at, id);
        if (plan.swaps === id) continue;
        const next: [string | null, string | null] = [pair[0], pair[1]];
        next[plan.index] = id;
        const g = gainOf(before, measure(stats, resolveSkill(r.def, r.rank, next, choices), life));
        const gain = Math.max(g.single, g.clear, g.defense);
        if (gain >= min && (best === null || gain > best.gain)) best = { offer, id, skillId: r.def.id, index: at, gain };
      }
    }
  });
  return best;
}

/**
 * Insígnia de presente para a skill principal: sorteada por `roll` (0–1) entre as que cabem nela e aumentam a limpeza em
 * pelo menos `giftMinGain` agora (a primeira Insígnia tem de mostrar efeito). Sem nenhuma assim, a de maior ganho.
 */
export function giftInsignia(c: Character, stats: HeroStats, roll: number, family?: InsigniaFamily): string {
  const all = DATA.insignias.insignias.filter((i) => !family || i.family === family);
  const sid = c.loadout[0];
  if (!sid) return all[Math.min(all.length - 1, Math.floor(roll * all.length))]!.id;
  const def: SkillDef = skillDef(sid);
  const rank = Math.max(1, c.tree[sid] ?? 1);
  const bare = resolveSkill(def, rank, [null, null]);
  const life = referenceLife(stats, bare);
  const before = measure(stats, bare, life);
  const scored = all.filter((i) => insigniaFits(i, def))
    .map((i) => ({ id: i.id, gain: gainOf(before, measure(stats, resolveSkill(def, rank, [i.id, null]), life)).clear }));
  const good = scored.filter((s) => s.gain >= cfg().giftMinGain);
  if (good.length) return good[Math.min(good.length - 1, Math.floor(roll * good.length))]!.id;
  return scored.toSorted((a, b) => b.gain - a.gain)[0]?.id ?? all[0]!.id;
}
