/**
 * Escolha do quadro da heroína a partir do snapshot (sem PixiJS, testável).
 * Direções: 8 setores do ângulo de visão (0 = leste, PI/2 = sul, y para baixo). O atlas só tem as 5 direções
 * únicas; oeste, sudoeste e noroeste são o leste, o sudeste e o nordeste espelhados.
 */
export const HERO_CLIPS = ['parada', 'andar', 'ataque', 'dano', 'morte'] as const;
export type HeroClip = (typeof HERO_CLIPS)[number];
export const HERO_FACINGS = ['south', 'south-east', 'east', 'north-east', 'north'] as const;
export type HeroFacing = (typeof HERO_FACINGS)[number];

/** Setor 0..7 a partir do leste, no sentido horário da tela. */
const SECTORS: readonly { dir: HeroFacing; mirror: boolean }[] = [
  { dir: 'east', mirror: false },
  { dir: 'south-east', mirror: false },
  { dir: 'south', mirror: false },
  { dir: 'south-east', mirror: true },
  { dir: 'east', mirror: true },
  { dir: 'north-east', mirror: true },
  { dir: 'north', mirror: false },
  { dir: 'north-east', mirror: false },
];

export function facing8(angle: number): { dir: HeroFacing; mirror: boolean } {
  const turn = Math.PI * 2;
  const a = ((angle % turn) + turn) % turn;
  const sector = Math.round(a / (Math.PI / 4)) % 8;
  return SECTORS[sector] ?? { dir: 'south', mirror: false };
}

/** Quadros por segundo dos ciclos (ataque segue o castFrac; dano e morte tocam uma vez e param no último). */
export const HERO_FPS = { parada: 5, andar: 10, dano: 20, morte: 10 } as const;

export interface HeroPose {
  face: number;
  moving: boolean;
  /** Habilidade sendo conjurada (null fora de golpe) e o progresso 0..1. */
  cast: string | null;
  castFrac: number;
  /** Segundos desde que levou o golpe (null se não está ferida). */
  hurtFor: number | null;
  /** Segundos desde a morte (null se viva). */
  deadFor: number | null;
  /** Relógio da arena em segundos (ciclos de parada e andar). */
  time: number;
  /** Modo de teste: ciclos congelados no quadro 0 (capturas estáveis). */
  frozen: boolean;
}

export interface HeroFrame { clip: HeroClip; dir: HeroFacing; mirror: boolean; frame: number }

/**
 * `counts` é o número de quadros de cada clipe (o mesmo em todas as direções).
 * Prioridade: morte > ataque > dano > andar > parada.
 */
export function heroFrame(p: HeroPose, counts: Record<HeroClip, number>): HeroFrame {
  const { dir, mirror } = facing8(p.face);
  const last = (clip: HeroClip) => Math.max(0, counts[clip] - 1);
  const once = (clip: HeroClip, secs: number) => Math.min(last(clip), Math.max(0, Math.floor(secs * HERO_FPS[clip as 'dano' | 'morte'])));
  // Ciclos fechados: o último quadro repete o primeiro, então o laço usa só os n-1 primeiros.
  const loop = (clip: 'parada' | 'andar') => {
    const n = Math.max(1, counts[clip] - (clip === 'parada' ? 1 : 0));
    return p.frozen ? 0 : Math.floor(Math.max(0, p.time) * HERO_FPS[clip]) % n;
  };
  if (p.deadFor !== null) return { clip: 'morte', dir, mirror, frame: once('morte', p.deadFor) };
  if (p.cast !== null && p.castFrac > 0) {
    const f = Math.min(last('ataque'), Math.floor(Math.min(1, p.castFrac) * counts.ataque));
    return { clip: 'ataque', dir, mirror, frame: f };
  }
  if (p.hurtFor !== null) return { clip: 'dano', dir, mirror, frame: once('dano', p.hurtFor) };
  if (p.moving) return { clip: 'andar', dir, mirror, frame: loop('andar') };
  return { clip: 'parada', dir, mirror, frame: loop('parada') };
}
