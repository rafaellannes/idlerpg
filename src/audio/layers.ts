import type { FrameFx } from '../sim/combat';
import type { SfxName } from './sfx';

/**
 * Sons em camada por cima do som base de cada evento (o som base vem da interface: golpe, abate, drop). Skill
 * `game-feel`: elite e raro morrem com som próprio, o item "melhor que o equipado" tem o seu, e o Estouro de Sangue (a
 * 1ª reação em cadeia) estoura com som que sobe de tom em sequência.
 */
export interface Layer { name: SfxName; delay: number }

export function layerSounds(fx: readonly FrameFx[]): Layer[] {
  const out: Layer[] = [];
  let better = false;
  let burst = false;
  for (const e of fx) {
    if (e.t === 'die' && (e.tier === 1 || e.tier === 2)) out.push({ name: e.tier === 2 ? 'rare' : 'elite', delay: 0 });
    // Um "melhor que o equipado" por quadro, logo depois do som do drop.
    else if (e.t === 'drop' && e.better && e.r >= 0 && !better) { better = true; out.push({ name: 'better', delay: 0.12 }); }
    else if (e.t === 'cast' && e.skill === 'fever_burst' && !burst) { burst = true; out.push({ name: 'burst', delay: 0 }); }
  }
  return out;
}
