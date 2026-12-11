/**
 * Peso dos golpes (sem PixiJS, testável): tremida por trauma e pausa de impacto. Skill `game-feel`.
 * Só aparência: nada aqui muda a simulação (o worker não sabe que a arena tremeu ou parou).
 */

/**
 * Tremida por "trauma" (Squirrel Eiserloh, "Math for Game Programmers: Juicing Your Cameras With Math", GDC 2016):
 * cada evento SOMA trauma (0–1), a amplitude cresce com o quadrado do trauma e o trauma decai em linha reta.
 * Dois golpes seguidos tremem mais que um (antes, `shake = max(...)` fazia os dois parecerem um só).
 */
export class Trauma {
  private t = 0;

  /**
   * @param decayPerSec quanto trauma some por segundo
   * @param maxOffset deslocamento máximo, em pixels lógicos da sala, com trauma 1
   */
  constructor(private readonly decayPerSec = 1.5, private readonly maxOffset = 2.5) {}

  get value(): number { return this.t; }

  /**
   * Soma trauma de um evento (crítico, pancada, morte de chefe); o total nunca passa de 1. `cap` é o teto deste tipo
   * de evento: eventos pequenos e frequentes (crítico, morte de elite numa horda) sobem a tremida só até o teto deles,
   * sem saturar a câmera; um evento grande acima do teto não é reduzido.
   */
  add(amount: number, cap = 1): void {
    if (!(amount > 0)) return;
    const top = Math.min(1, cap);
    if (this.t >= top) return;
    this.t = Math.min(top, this.t + amount);
  }

  update(dt: number): void {
    this.t = Math.max(0, this.t - this.decayPerSec * Math.max(0, dt));
  }

  reset(): void { this.t = 0; }

  /** Amplitude agora (pixels lógicos): cresce com o quadrado do trauma. */
  amplitude(): number { return this.maxOffset * this.t * this.t; }

  /** Deslocamento da câmera neste quadro para um eixo, a partir de um ruído em −1..1. */
  offset(noise: number): number {
    return this.amplitude() * Math.max(-1, Math.min(1, noise));
  }
}

/**
 * Ruído liso −1..1 para a tremida (soma de senos com fases diferentes por eixo): treme sem o pisca-pisca de um sorteio
 * novo a cada quadro, e é o mesmo em qualquer taxa de quadros.
 */
export function shakeNoise(time: number, axis: 0 | 1): number {
  const p = axis === 0 ? 0 : 1.7;
  return Math.sin(time * 47 + p) * 0.6 + Math.sin(time * 83 + p * 2.3) * 0.4;
}

/**
 * Pausa de impacto: congela a arena por alguns milissegundos. Pedidos no mesmo instante não se somam (vale o maior),
 * e uma fonte que se repete (crítico) tem recarga própria para não travar a tela numa horda.
 */
export class HitStop {
  private left = 0;
  private readonly ready = new Map<string, number>();

  get remaining(): number { return this.left; }

  /** Pede uma pausa de `sec` segundos; com `key` e `cooldown`, a mesma fonte só pausa de novo depois da recarga. */
  request(sec: number, now: number, key?: string, cooldown = 0): boolean {
    if (!(sec > 0)) return false;
    if (key !== undefined) {
      if (now < (this.ready.get(key) ?? -Infinity)) return false;
      this.ready.set(key, now + cooldown);
    }
    this.left = Math.max(this.left, sec);
    return true;
  }

  /** Consome o tempo do quadro; devolve true se a arena deve ficar parada neste quadro. */
  step(dt: number): boolean {
    if (this.left <= 0) return false;
    this.left = Math.max(0, this.left - Math.max(0, dt));
    return true;
  }

  clear(): void { this.left = 0; }
}

/**
 * Teto de efeitos por frame da simulação (efeitos pequenos numa horda, efeitos de gatilho): cada efeito gasta um custo;
 * acabou o teto, o efeito não é desenhado até o próximo frame (`reset`).
 */
export class FrameBudget {
  private used = 0;

  constructor(readonly limit: number) {}

  get spent(): number { return this.used; }

  reset(): void { this.used = 0; }

  /** Gasta `cost` se ainda cabe; devolve se o efeito pode ser desenhado. */
  take(cost = 1): boolean {
    if (this.used + cost > this.limit) return false;
    this.used += cost;
    return true;
  }
}

/**
 * Pausas e trauma por evento (s de pausa, trauma somado, teto de trauma do evento e recarga). Números de aparência, não
 * de balanceamento. Eventos que se repetem numa horda (crítico, morte de elite/raro, Estouro, Revide) têm teto e recarga:
 * sem isso, 200 monstros morrendo deixavam a câmera tremendo no máximo e a tela parada a cada instante.
 */
export const FEEL = {
  crit: { stop: 0.045, stopCooldown: 0.4, trauma: 0.3, cap: 0.45, maxHits: 4 },
  elite: { stop: 0.03, trauma: 0.2, cap: 0.4, cooldown: 0.3, maxDeaths: 4 },
  rare: { stop: 0.06, trauma: 0.35, cap: 0.55, cooldown: 0.3, maxDeaths: 4 },
  burst: { trauma: 0.15, cap: 0.35, cooldown: 0.25 },
  counter: { trauma: 0.2, cap: 0.4, cooldown: 0.5 },
  /** Fim de cadeia com 4+ elos (especificação de gatilhos: pausa de ~40 ms). */
  chain: { stop: 0.04, trauma: 0.25, cap: 0.5, cooldown: 0.5 },
  /** Estouro em massa completo (render/burst.ts): pausa curta e tremida, no máximo uma vez a cada 0,6 s. */
  mass: { stop: 0.06, trauma: 0.5, cap: 0.75, cooldown: 0.6 },
  /** Revelação do Abrasado: acima do Primoroso. */
  abrasado: { stop: 0.1, trauma: 0.35 },
  boss: { stop: 0.09, trauma: 0.8 },
  slam: { trauma: 0.45 },
  leapLand: { trauma: 0.4 },
  awaken: { trauma: 0.35 },
  awakenEnd: { trauma: 0.5 },
  unleash: { trauma: 0.45 },
  seismic: { trauma: 0.35 },
  coffer: { trauma: 0.35 },
  primoroso: { stop: 0.06 },
} as const;

/** Um efeito na fila da arena (o que o laço do quadro precisa dele). */
export interface FxEntry {
  t: number;
  life: number;
  step: (k: number, dt: number) => void;
  done?: () => void;
}

/**
 * Avança a fila de efeitos `dt` segundos e tira os que acabaram, chamando o fim de cada um. O efeito sai da fila antes
 * do fim: um fim pode abrir efeitos e, com a fila cheia, aposentar os mais antigos (o estouro da Pira faz isso), o que
 * muda os índices; tirar depois removia outro efeito (que nunca terminava) e terminava este de novo no quadro seguinte.
 */
export function stepEffects(list: FxEntry[], dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i]!;
    e.t += dt;
    const kk = Math.min(1, e.t / e.life);
    e.step(kk, dt);
    if (kk >= 1) {
      list.splice(i, 1);
      e.done?.();
      // O fim encolheu a fila pela frente: segue do que sobrou (os pulados andam no próximo quadro).
      if (i > list.length) i = list.length;
    }
  }
}
