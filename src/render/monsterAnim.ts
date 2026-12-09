/**
 * Escolha do quadro dos monstros em alta definição (sem PixiJS, testável). Mesmas 8 direções da heroína
 * (facing8): o atlas tem só as direções desenhadas de cada clipe; as que faltam usam a vizinha mais próxima
 * (a morte, por exemplo, tem só frente, lado e costas).
 */
import { facing8, type HeroFacing } from './heroAnim';

export const MON_CLIPS = ['andar', 'ataque', 'morte'] as const;
export type MonClip = (typeof MON_CLIPS)[number];

/** Quadros por segundo: o golpe dura ~0,6 s (8 quadros), perto da preparação dos monstros (0,35–0,5 s) mais o impacto. */
export const MON_FPS: Record<MonClip, number> = { andar: 9, ataque: 13, morte: 11 };

/** Quantos quadros cada clipe tem em cada direção desenhada. */
export type MonCounts = Record<MonClip, Partial<Record<HeroFacing, number>>>;

export interface MonPose {
  /** Ângulo para onde olha (0 = leste, PI/2 = sul). */
  face: number;
  moving: boolean;
  /** Segundos desde o início do golpe (null fora de golpe). */
  attackFor: number | null;
  /** Segundos desde a morte (null se vivo). */
  deadFor: number | null;
  time: number;
  /** Modo de teste: ciclo congelado no quadro 0. */
  frozen: boolean;
}

export interface MonFrame { clip: MonClip; dir: HeroFacing; mirror: boolean; frame: number }

/** Vizinhas de cada direção, da mais parecida para a menos (as diagonais caem no perfil antes da frente/costas). */
const FALLBACK: Record<HeroFacing, readonly HeroFacing[]> = {
  'south': ['south-east', 'east', 'north-east', 'north'],
  'south-east': ['east', 'south', 'north-east', 'north'],
  'east': ['south-east', 'north-east', 'south', 'north'],
  'north-east': ['east', 'north', 'south-east', 'south'],
  'north': ['north-east', 'east', 'south-east', 'south'],
};

/** A direção pedida, se o clipe tem; senão a vizinha mais próxima que ele tem. */
export function availableDir(want: HeroFacing, have: Partial<Record<HeroFacing, number>>): HeroFacing | null {
  if (have[want]) return want;
  return FALLBACK[want].find((d) => have[d]) ?? null;
}

/** Prioridade: morte > golpe (enquanto dura) > andar (ciclo) > parado (primeiro quadro do andar). */
export function monsterFrame(p: MonPose, counts: MonCounts): MonFrame {
  const { dir: want, mirror } = facing8(p.face);
  const pick = (clip: MonClip): MonFrame | null => {
    const dir = availableDir(want, counts[clip]);
    return dir ? { clip, dir, mirror, frame: 0 } : null;
  };
  const n = (f: MonFrame) => counts[f.clip][f.dir] ?? 1;
  if (p.deadFor !== null) {
    const f = pick('morte');
    if (f) return { ...f, frame: Math.min(n(f) - 1, Math.floor(p.deadFor * MON_FPS.morte)) };
  }
  if (p.attackFor !== null) {
    const f = pick('ataque');
    if (f) {
      const k = Math.floor(p.attackFor * MON_FPS.ataque);
      if (k < n(f)) return { ...f, frame: k };
    }
  }
  const walk = pick('andar') ?? { clip: 'andar', dir: 'south', mirror: false, frame: 0 };
  if (!p.moving || p.frozen) return walk;
  return { ...walk, frame: Math.floor(p.time * MON_FPS.andar) % n(walk) };
}

/** Duração da morte em segundos (o corpo some depois dela, com um esmaecer curto). */
export function deathSeconds(counts: MonCounts): number {
  const most = Math.max(1, ...Object.values(counts.morte).map((v) => v ?? 1));
  return most / MON_FPS.morte;
}
