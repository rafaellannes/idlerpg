/**
 * Teto de vozes do som (sem WebAudio, testável). Skill `game-feel`: no máximo ~12 sons ao mesmo tempo, com prioridade
 * chefe > drop > abate > golpe. Cheio, um som mais importante toma o lugar do menos importante que estiver tocando;
 * um som de prioridade igual ou menor espera a vez (é descartado), então a horda nunca cala o drop nem o chefe.
 */

/** Vozes ao mesmo tempo (a auditoria mediu até 205 eventos de efeito num tick no pico). */
export const MAX_VOICES = 12;

export interface Admit {
  ok: boolean;
  /** Id da voz nova (−1 se recusada). */
  id: number;
  /** Voz que deve parar já para dar lugar à nova (null se havia vaga). */
  evict: number | null;
}

interface Voice { id: number; prio: number; end: number }

export class VoicePool {
  private voices: Voice[] = [];
  private next = 1;

  constructor(readonly cap = MAX_VOICES) {}

  /** Vozes tocando no instante `now` (segundos do relógio do áudio). */
  active(now: number): number {
    this.prune(now);
    return this.voices.length;
  }

  /** Pede uma voz de prioridade `prio` que toca até `end`. */
  admit(prio: number, now: number, end: number): Admit {
    this.prune(now);
    if (this.voices.length < this.cap) return { ok: true, id: this.add(prio, end), evict: null };
    // A menos importante; entre iguais, a que acaba primeiro (a que menos se ouviria cortada).
    let low: Voice | undefined;
    for (const v of this.voices) if (!low || v.prio < low.prio || (v.prio === low.prio && v.end < low.end)) low = v;
    if (!low || low.prio >= prio) return { ok: false, id: -1, evict: null };
    this.voices = this.voices.filter((v) => v !== low);
    return { ok: true, id: this.add(prio, end), evict: low.id };
  }

  private add(prio: number, end: number): number {
    const id = this.next++;
    this.voices.push({ id, prio, end });
    return id;
  }

  private prune(now: number): void {
    if (this.voices.some((v) => v.end <= now)) this.voices = this.voices.filter((v) => v.end > now);
  }
}

/**
 * Sequência que sobe de tom (abates seguidos, estouros em cadeia): cada repetição dentro da janela sobe `step`
 * semitons, até `max`; fora da janela, volta ao começo.
 */
export class RisingPitch {
  private last = -Infinity;
  private n = 0;

  constructor(private readonly window: number, private readonly step: number, private readonly max: number) {}

  /** Semitons acima do tom base para um som tocado em `now` (segundos). */
  next(now: number): number {
    this.n = now - this.last <= this.window ? this.n + 1 : 0;
    this.last = now;
    return Math.min(this.max, this.n * this.step);
  }
}

/** Multiplicador de frequência para `semis` semitons. */
export function semitones(semis: number): number {
  return 2 ** (semis / 12);
}
