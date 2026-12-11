import { DROP_REVEAL } from '../render/dropLook';
import type { FrameFx, RunPhase } from '../sim/combat';
import type { BurstTracker } from '../render/burst';
import type { SfxName } from './sfx';

/**
 * Sons em camada por cima do som base de cada evento (o som base vem da interface: golpe, abate, drop). Skill
 * `game-feel`: elite e raro morrem com som próprio, o item "melhor que o equipado" tem o seu, o Estouro de Sangue estoura,
 * cada efeito de gatilho tem o seu som e sobe ~2 semitons por elo da cadeia (`d`), e o fim de uma cadeia de 3+ elos toca
 * uma fanfarra curta que sobe com o número de elos (até o 8º, da Ruína em Cadeia). Votos (F3b): a Pira Adormecida detona
 * com som próprio no lugar do estouro em massa, a brasa guardada não faz som e o bloqueio tem um tinido por quadro.
 */
export interface Layer { name: SfxName; delay: number; semis: number }

/** Som de cada efeito de gatilho (o `grant`, ganho de Fúria ou carga, fica sem som: é frequente e discreto). */
const TRIG_SOUND: Readonly<Record<string, SfxName>> = {
  arc: 'zap', explode: 'boom', shockwave: 'boom', shards: 'shard', embers: 'ember', summon: 'summon',
};

/** Semitons por elo da cadeia e teto (8 elos do Voto Ruína em Cadeia: 2 por elo, até 16). */
export const SEMIS_PER_LINK = 2;
const SEMIS_MAX = 16;

/**
 * `bursts`: a mesma regra do estouro em massa da arena (render/burst.ts), contada aqui com o histórico do som: o completo
 * toca o estouro grave (`mass`), o médio, um estouro mais curto (`boom` grave).
 */
export function layerSounds(fx: readonly FrameFx[], bursts?: BurstTracker, now?: number): Layer[] {
  const out: Layer[] = [];
  let deaths = 0;
  let better = false;
  let burst = false;
  // Um som por tipo de efeito de gatilho por frame, no tom do elo mais fundo; e uma fanfarra pela maior cadeia.
  const trig = new Map<SfxName, number>();
  let chain = 0;
  let pyre = false;
  let block = false;
  for (const e of fx) {
    if (e.t === 'die' && e.tier >= 0) deaths++;
    // O Elite Conjurador encerra a sala de enxame: soa como raro (maior que a morte de um elite comum).
    if (e.t === 'die' && (e.tier === 1 || e.tier === 2)) out.push({ name: e.tier === 2 || e.kind === 'conjurer' ? 'rare' : 'elite', delay: 0, semis: 0 });
    else if (e.t === 'drop' && e.r >= 0) {
      // O Comum só tinha o clique da interface; o Abrasado anuncia a luz juntando e toca o sino na revelação.
      if (e.r === 0) out.push({ name: 'drop0', delay: 0, semis: 0 });
      if (e.r === 3) out.push({ name: 'charge', delay: 0, semis: 0 }, { name: 'drop3', delay: DROP_REVEAL[3]!, semis: 0 });
      // Um "melhor que o equipado" por quadro, logo depois de o item aparecer.
      if (e.better && !better) { better = true; out.push({ name: 'better', delay: (DROP_REVEAL[e.r] ?? 0) + 0.12, semis: 0 }); }
    }
    else if (e.t === 'cast' && e.skill === 'fever_burst' && !burst) { burst = true; out.push({ name: 'burst', delay: 0, semis: 0 }); }
    // Mercador Errante chegou à sala: som próprio (moedas e sino), para quem não estava olhando.
    else if (e.t === 'event' && e.id === 'merchant' && e.state === 'appear') out.push({ name: 'merchant', delay: 0, semis: 0 });
    // Sala de enxame (F6): zumbido ao entrar (a sala cheia antes da luta) e o som da conjuração.
    else if (e.t === 'event' && e.id === 'swarm' && e.state === 'active') out.push({ name: 'swarm', delay: 0, semis: 0 });
    else if (e.t === 'conjure') out.push({ name: 'conjure', delay: 0, semis: 0 });
    else if (e.t === 'miss' && e.kind === 'block') block = true;
    else if (e.t === 'trig' && e.e === 'pyre') pyre = true;
    else if (e.t === 'trig') {
      const name = TRIG_SOUND[e.e];
      if (name) trig.set(name, Math.max(trig.get(name) ?? 0, e.d));
    } else if (e.t === 'chain') chain = Math.max(chain, e.n);
  }
  for (const [name, d] of trig) out.push({ name, delay: 0, semis: Math.min(SEMIS_MAX, Math.max(0, d) * SEMIS_PER_LINK) });
  if (chain >= 3) out.push({ name: 'chain', delay: 0.05, semis: Math.min(SEMIS_MAX, (chain - 1) * SEMIS_PER_LINK) });
  if (block) out.push({ name: 'block', delay: 0, semis: 0 });
  // A Pira detonando é o estouro do quadro: o som dela no lugar do estouro em massa (a regra continua contando a morte).
  const call = bursts && deaths > 0 ? bursts.call(deaths, now) : null;
  if (pyre) out.push({ name: 'pyre', delay: 0, semis: 0 });
  else if (call?.tier === 'full') out.push({ name: 'mass', delay: 0, semis: call.record || call.firstBig ? 3 : 0 });
  else if (call?.tier === 'medium') out.push({ name: 'boom', delay: 0, semis: -5 });
  return out;
}

/**
 * Morte de chefe: o item só aparece quando o clipe de morte acaba (~0,73 s, mais a pausa e a câmera lenta), então os sons
 * de drop esperam junto.
 */
export const BOSS_LOOT_HOLD = 0.9;
const DROP_SOUNDS: ReadonlySet<SfxName> = new Set(['drop0', 'drop1', 'drop2', 'drop3', 'charge', 'better', 'material', 'click']);

/** Segundos que um som ainda espera pela morte do chefe (`left` = quanto falta; só os de drop). */
export function bossHold(name: SfxName, left: number): number {
  return DROP_SOUNDS.has(name) ? Math.max(0, left) : 0;
}

/**
 * O arpejo do Primoroso sai da interface no quadro da queda; ele espera a revelação (segundos). `null` = não toca: o
 * quadro só tem Abrasado, que tem som próprio.
 */
export function drop2Hold(fx: readonly FrameFx[]): number | null {
  if (fx.some((e) => e.t === 'drop' && e.r === 2)) return DROP_REVEAL[2]!;
  return fx.some((e) => e.t === 'drop' && e.r === 3) ? null : 0;
}

/** Segundos até a linha do `i`-ésimo afixo novo aparecer, contados do golpe da forja (a tela usa o mesmo tempo). */
export function forgeRevealDelay(i: number): number {
  return 0.12 + i * 0.11;
}

/**
 * Sons de uma forja: o golpe na bigorna e um toque por afixo novo (`tiers` na ordem em que as linhas aparecem), subindo
 * de tom. O primeiro T1 troca o toque pelo som próprio dele.
 */
export function forgeCues(tiers: readonly number[]): Layer[] {
  const t1 = tiers.indexOf(1);
  return [
    { name: 'forge', delay: 0, semis: 0 },
    ...tiers.map((_, i): Layer => ({ name: i === t1 ? 'forgeT1' : 'affix', delay: forgeRevealDelay(i), semis: i === t1 ? 0 : 2 * i })),
  ];
}

/** "Sala limpa": a luta da sala acabou (o último inimigo caiu e a heroína vai para a porta, ou o mapa terminou). */
export function phaseSound(prev: RunPhase | null, next: RunPhase): SfxName | null {
  return prev === 'fight' && (next === 'toExit' || next === 'done') ? 'clear' : null;
}
