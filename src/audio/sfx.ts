/**
 * Efeitos sonoros sintetizados com WebAudio (zero arquivos de áudio, cabe no orçamento de 2 MB).
 * Som por raridade de drop (o Comum é discreto, o Primoroso tem arpejo próprio), acerto, crítico, abate,
 * subida de nível e desbloqueio. Volume por categoria; o navegador só libera áudio após um gesto do jogador.
 */
export type SfxName =
  | 'hit' | 'crit' | 'kill' | 'boss' | 'death' | 'heal'
  | 'drop1' | 'drop2' | 'material' | 'level' | 'unlock' | 'click';

export interface Volumes { master: number; sfx: number; loot: number; muted: boolean }

type Wave = OscillatorType;
interface Note { f: number; t: number; d: number; wave?: Wave; to?: number; g?: number }

const LOOT: ReadonlySet<SfxName> = new Set(['drop1', 'drop2', 'material', 'level', 'unlock']);
/** Intervalo mínimo entre repetições do mesmo som (evita metralhadora de bipes em hordas). */
const MIN_GAP_MS: Partial<Record<SfxName, number>> = { hit: 45, crit: 60, kill: 55, material: 80, heal: 200 };

function sound(name: SfxName, rnd: number): Note[] {
  switch (name) {
    case 'hit': return [{ f: 180 + rnd * 120, t: 0, d: 0.035, wave: 'square', g: 0.25 }];
    case 'crit': return [{ f: 420, t: 0, d: 0.05, wave: 'triangle' }, { f: 640, t: 0.04, d: 0.07, wave: 'triangle' }];
    case 'kill': return [{ f: 320, to: 110, t: 0, d: 0.08, wave: 'sawtooth', g: 0.3 }];
    case 'boss': return [
      { f: 110, to: 55, t: 0, d: 0.45, wave: 'sawtooth', g: 0.5 },
      { f: 220, t: 0.05, d: 0.4, wave: 'triangle', g: 0.4 }, { f: 330, t: 0.1, d: 0.4, wave: 'triangle', g: 0.35 },
    ];
    case 'death': return [{ f: 330, to: 90, t: 0, d: 0.6, wave: 'triangle', g: 0.6 }];
    case 'heal': return [{ f: 520, to: 780, t: 0, d: 0.12, wave: 'sine', g: 0.4 }];
    case 'drop1': return [{ f: 660, t: 0, d: 0.08, wave: 'triangle' }, { f: 880, t: 0.07, d: 0.12, wave: 'triangle' }];
    case 'drop2': return [
      { f: 523, t: 0, d: 0.1, wave: 'triangle' }, { f: 659, t: 0.08, d: 0.1, wave: 'triangle' },
      { f: 784, t: 0.16, d: 0.1, wave: 'triangle' }, { f: 1046, t: 0.24, d: 0.35, wave: 'sine' },
      { f: 1568, t: 0.3, d: 0.3, wave: 'sine', g: 0.25 },
    ];
    case 'material': return [{ f: 1180 + rnd * 200, t: 0, d: 0.06, wave: 'sine', g: 0.35 }];
    case 'level': return [
      { f: 392, t: 0, d: 0.12, wave: 'square', g: 0.3 }, { f: 523, t: 0.1, d: 0.12, wave: 'square', g: 0.3 },
      { f: 659, t: 0.2, d: 0.12, wave: 'square', g: 0.3 }, { f: 784, t: 0.3, d: 0.4, wave: 'triangle', g: 0.5 },
    ];
    case 'unlock': return [{ f: 523, t: 0, d: 0.1, wave: 'triangle' }, { f: 784, t: 0.09, d: 0.25, wave: 'triangle' }];
    case 'click': return [{ f: 900, t: 0, d: 0.02, wave: 'square', g: 0.15 }];
  }
}

export class Sfx {
  private ctx: AudioContext | null = null;
  private readonly last = new Map<SfxName, number>();

  constructor(private readonly volumes: () => Volumes) {}

  /** Chamar num gesto do jogador (clique/tecla): política de autoplay dos navegadores. */
  unlock(): void {
    try {
      if (!this.ctx) this.ctx = new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null; // sem áudio no ambiente: o jogo segue mudo
    }
  }

  play(name: SfxName): void {
    const v = this.volumes();
    const ctx = this.ctx;
    if (!ctx || v.muted || ctx.state !== 'running') return;
    const vol = v.master * (LOOT.has(name) ? v.loot : v.sfx);
    if (vol <= 0) return;
    const now = performance.now();
    const gap = MIN_GAP_MS[name] ?? 0;
    if (gap && now - (this.last.get(name) ?? 0) < gap) return;
    this.last.set(name, now);
    const t0 = ctx.currentTime + 0.005;
    for (const n of sound(name, Math.random())) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.wave ?? 'square';
      osc.frequency.setValueAtTime(n.f, t0 + n.t);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t0 + n.t + n.d);
      const peak = 0.12 * vol * (n.g ?? 1);
      gain.gain.setValueAtTime(0.0001, t0 + n.t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + n.t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + n.t);
      osc.stop(t0 + n.t + n.d + 0.02);
    }
  }
}
