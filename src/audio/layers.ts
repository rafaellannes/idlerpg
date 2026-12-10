import type { FrameFx, RunPhase } from '../sim/combat';
import type { SfxName } from './sfx';

/**
 * Sons em camada por cima do som base de cada evento (o som base vem da interface: golpe, abate, drop). Skill
 * `game-feel`: elite e raro morrem com som próprio, o item "melhor que o equipado" tem o seu, o Estouro de Sangue estoura,
 * cada efeito de gatilho tem o seu som e sobe ~2 semitons por elo da cadeia (`d`), e o fim de uma cadeia de 3+ elos toca
 * uma fanfarra curta que sobe com o número de elos.
 */
export interface Layer { name: SfxName; delay: number; semis: number }

/** Som de cada efeito de gatilho (o `grant`, ganho de Fúria ou carga, fica sem som: é frequente e discreto). */
const TRIG_SOUND: Readonly<Record<string, SfxName>> = {
  arc: 'zap', explode: 'boom', shockwave: 'boom', shards: 'shard', embers: 'ember', summon: 'summon',
};

/** Semitons por elo da cadeia e teto (uma oitava). */
export const SEMIS_PER_LINK = 2;
const SEMIS_MAX = 12;

export function layerSounds(fx: readonly FrameFx[]): Layer[] {
  const out: Layer[] = [];
  let better = false;
  let burst = false;
  // Um som por tipo de efeito de gatilho por frame, no tom do elo mais fundo; e uma fanfarra pela maior cadeia.
  const trig = new Map<SfxName, number>();
  let chain = 0;
  for (const e of fx) {
    if (e.t === 'die' && (e.tier === 1 || e.tier === 2)) out.push({ name: e.tier === 2 ? 'rare' : 'elite', delay: 0, semis: 0 });
    // Um "melhor que o equipado" por quadro, logo depois do som do drop.
    else if (e.t === 'drop' && e.better && e.r >= 0 && !better) { better = true; out.push({ name: 'better', delay: 0.12, semis: 0 }); }
    else if (e.t === 'cast' && e.skill === 'fever_burst' && !burst) { burst = true; out.push({ name: 'burst', delay: 0, semis: 0 }); }
    else if (e.t === 'trig') {
      const name = TRIG_SOUND[e.e];
      if (name) trig.set(name, Math.max(trig.get(name) ?? 0, e.d));
    } else if (e.t === 'chain') chain = Math.max(chain, e.n);
  }
  for (const [name, d] of trig) out.push({ name, delay: 0, semis: Math.min(SEMIS_MAX, Math.max(0, d) * SEMIS_PER_LINK) });
  if (chain >= 3) out.push({ name: 'chain', delay: 0.05, semis: Math.min(SEMIS_MAX, (chain - 1) * SEMIS_PER_LINK) });
  return out;
}

/** "Sala limpa": a luta da sala acabou (o último inimigo caiu e a heroína vai para a porta, ou o mapa terminou). */
export function phaseSound(prev: RunPhase | null, next: RunPhase): SfxName | null {
  return prev === 'fight' && (next === 'toExit' || next === 'done') ? 'clear' : null;
}
