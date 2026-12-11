/**
 * Efeitos sonoros sintetizados com WebAudio (zero arquivos de áudio, cabe no orçamento de 2 MB).
 * Som por raridade de drop (o Comum é discreto, o Primoroso tem arpejo próprio), acerto, crítico, abate,
 * subida de nível e desbloqueio. Volume por categoria; o navegador só libera áudio após um gesto do jogador.
 * Skill `game-feel`: teto de 12 vozes com prioridade (chefe > drop > abate > golpe, `voices.ts`), tom variado nos sons
 * que se repetem, abates seguidos subindo de tom, som próprio para elite, raro, "melhor que o equipado" e o Estouro.
 */
import type { FrameFx, RunPhase } from '../sim/combat';
import { BurstTracker } from '../render/burst';
import { BOSS_LOOT_HOLD, bossHold, drop2Hold, layerSounds, phaseSound } from './layers';
import { RisingPitch, VoicePool, semitones } from './voices';

export type SfxName =
  | 'hit' | 'crit' | 'kill' | 'boss' | 'death' | 'heal'
  | 'drop0' | 'drop1' | 'drop2' | 'charge' | 'material' | 'level' | 'unlock' | 'click'
  | 'elite' | 'rare' | 'better' | 'burst'
  | 'zap' | 'boom' | 'shard' | 'ember' | 'summon' | 'chain' | 'clear' | 'mass' | 'drop3' | 'merchant' | 'pyre' | 'block' | 'swarm' | 'conjure' | 'forge' | 'affix' | 'forgeT1';

export interface Volumes { master: number; sfx: number; loot: number; muted: boolean }

type Wave = OscillatorType;
interface Note { f: number; t: number; d: number; wave?: Wave; to?: number; g?: number }

const LOOT: ReadonlySet<SfxName> = new Set(['drop0', 'drop1', 'drop2', 'drop3', 'charge', 'material', 'level', 'unlock', 'better', 'clear', 'merchant', 'forge', 'affix', 'forgeT1']);
/** Intervalo mínimo entre repetições do mesmo som (evita metralhadora de bipes em hordas). */
const MIN_GAP_MS: Partial<Record<SfxName, number>> = {
  hit: 45, crit: 60, kill: 55, material: 80, heal: 200, elite: 90, rare: 120, burst: 70, better: 300,
  zap: 70, boom: 80, shard: 80, ember: 120, summon: 200, chain: 250, clear: 1000, mass: 500, drop3: 1000, merchant: 2000,
  drop0: 120, charge: 1000, pyre: 1500, block: 110, swarm: 3000, conjure: 600,
};

/** Prioridade no teto de vozes: chefe e morte > drop e marcos > abate > crítico > golpe. */
export const PRIORITY: Readonly<Record<SfxName, number>> = {
  forgeT1: 5, forge: 3, affix: 3, boss: 5, death: 5, drop3: 5, pyre: 5, mass: 4,
  drop2: 4, better: 4, drop1: 4, level: 4, unlock: 4, rare: 4, clear: 4, merchant: 4, swarm: 4,
  elite: 3, kill: 3, burst: 3, material: 3, chain: 3, conjure: 3,
  charge: 4, drop0: 2, crit: 2, heal: 2, zap: 2, boom: 2, shard: 2, ember: 2, summon: 2, block: 2,
  hit: 1, click: 1,
};

/** Variação de tom (± semitons sorteados) nos sons que se repetem muito. */
const JITTER: Partial<Record<SfxName, number>> = { kill: 3, crit: 2, material: 2, click: 1, burst: 2, elite: 1, rare: 1, hit: 1, zap: 1, boom: 1, shard: 1, block: 1 };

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
    // Comum: um toque baixo de madeira. Abrasado: a nota sobe enquanto a luz junta.
    case 'drop0': return [{ f: 330, to: 440, t: 0, d: 0.05, wave: 'triangle', g: 0.22 }];
    case 'charge': return [{ f: 150, to: 600, t: 0, d: 0.85, wave: 'triangle', g: 0.22 }, { f: 300, to: 1200, t: 0, d: 0.85, wave: 'sine', g: 0.12 }];
    // Forja (a Bancada chama pelo nome): martelo na bigorna; um toque por afixo revelado (ela sobe o tom); sino do T1.
    case 'forge': return [
      { f: 110, to: 70, t: 0, d: 0.12, wave: 'square', g: 0.3 }, { f: 880, to: 660, t: 0, d: 0.05, wave: 'square', g: 0.2 },
      { f: 1760, t: 0.01, d: 0.18, wave: 'triangle', g: 0.25 },
    ];
    case 'affix': return [{ f: 988, t: 0, d: 0.07, wave: 'triangle', g: 0.35 }, { f: 1319, t: 0.03, d: 0.09, wave: 'sine', g: 0.25 }];
    case 'forgeT1': return [
      { f: 165, t: 0, d: 0.4, wave: 'sine', g: 0.35 }, { f: 659, t: 0, d: 0.6, wave: 'sine', g: 0.45 },
      { f: 988, t: 0.05, d: 0.5, wave: 'triangle', g: 0.3 }, { f: 1319, t: 0.12, d: 0.12, wave: 'triangle', g: 0.3 },
      { f: 1976, t: 0.2, d: 0.55, wave: 'sine', g: 0.35 },
    ];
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
    // Elite: baque grave e um toque de aço por cima (o abate comum é só o "zip" que desce).
    case 'elite': return [
      { f: 170, to: 70, t: 0, d: 0.16, wave: 'sawtooth', g: 0.45 }, { f: 1245, t: 0.02, d: 0.12, wave: 'triangle', g: 0.25 },
    ];
    // Raro: baque e dois sinos dourados subindo.
    case 'rare': return [
      { f: 150, to: 60, t: 0, d: 0.2, wave: 'sawtooth', g: 0.45 }, { f: 988, t: 0.04, d: 0.16, wave: 'triangle', g: 0.35 },
      { f: 1319, t: 0.12, d: 0.28, wave: 'sine', g: 0.35 },
    ];
    // Mercador Errante chegou: moedas tilintando (duas notas altas curtas) e um sino de loja que fica soando.
    case 'merchant': return [
      { f: 2093, t: 0, d: 0.05, wave: 'triangle', g: 0.3 }, { f: 2637, t: 0.07, d: 0.05, wave: 'triangle', g: 0.3 },
      { f: 2349, t: 0.14, d: 0.05, wave: 'triangle', g: 0.25 }, { f: 880, t: 0.2, d: 0.6, wave: 'sine', g: 0.4 },
      { f: 1320, t: 0.2, d: 0.5, wave: 'sine', g: 0.2 },
    ];
    // Melhor que o equipado: três notas claras subindo (diferente do arpejo do Primoroso e do sino do Encantado).
    case 'better': return [
      { f: 784, t: 0, d: 0.07, wave: 'sine', g: 0.4 }, { f: 1175, t: 0.06, d: 0.07, wave: 'sine', g: 0.4 },
      { f: 1568, t: 0.12, d: 0.22, wave: 'triangle', g: 0.35 },
    ];
    // Gatilhos: raio que estala, estouro grave, estilhaços de vidro, brasas que chiam, lâmina que surge.
    case 'zap': return [{ f: 1400, to: 500, t: 0, d: 0.06, wave: 'sawtooth', g: 0.2 }, { f: 2100, to: 900, t: 0.03, d: 0.05, wave: 'square', g: 0.12 }];
    case 'boom': return [{ f: 140, to: 50, t: 0, d: 0.18, wave: 'sawtooth', g: 0.4 }, { f: 300, to: 120, t: 0, d: 0.08, wave: 'square', g: 0.2 }];
    case 'shard': return [{ f: 1760, t: 0, d: 0.04, wave: 'triangle', g: 0.25 }, { f: 2350, t: 0.03, d: 0.05, wave: 'triangle', g: 0.2 }];
    case 'ember': return [{ f: 600, to: 300, t: 0, d: 0.14, wave: 'sawtooth', g: 0.15 }];
    case 'summon': return [{ f: 440, to: 880, t: 0, d: 0.16, wave: 'triangle', g: 0.3 }, { f: 1320, t: 0.12, d: 0.12, wave: 'sine', g: 0.2 }];
    // Fim de cadeia longa: três notas subindo (o tom inteiro sobe com o número de elos).
    case 'chain': return [
      { f: 523, t: 0, d: 0.07, wave: 'triangle', g: 0.35 }, { f: 659, t: 0.06, d: 0.07, wave: 'triangle', g: 0.35 },
      { f: 784, t: 0.12, d: 0.18, wave: 'triangle', g: 0.4 },
    ];
    // Estouro em massa completo: baque grave longo com um estrondo por cima.
    case 'mass': return [
      { f: 90, to: 38, t: 0, d: 0.55, wave: 'sawtooth', g: 0.55 }, { f: 180, to: 70, t: 0, d: 0.3, wave: 'square', g: 0.3 },
      { f: 60, t: 0.05, d: 0.6, wave: 'sine', g: 0.5 },
    ];
    // Pira Adormecida: a pira puxa o ar (0,14 s, o tempo das brasas acenderem na arena) e detona num estrondo grave,
    // com estalos de brasa caindo por cima.
    case 'pyre': return [
      { f: 70, to: 240, t: 0, d: 0.14, wave: 'sawtooth', g: 0.25 },
      { f: 110, to: 36, t: 0.14, d: 0.7, wave: 'sawtooth', g: 0.6 }, { f: 55, t: 0.16, d: 0.8, wave: 'sine', g: 0.55 },
      { f: 900, to: 300, t: 0.18, d: 0.25, wave: 'square', g: 0.12 }, { f: 1300, to: 500, t: 0.3, d: 0.2, wave: 'square', g: 0.08 },
    ];
    // Bloqueio: tinido curto de metal com um baque por baixo (o Bastião bloqueia 3 de cada 4: curto e sem cauda).
    case 'block': return [
      { f: 1250, to: 900, t: 0, d: 0.05, wave: 'square', g: 0.16 }, { f: 2500, t: 0, d: 0.08, wave: 'triangle', g: 0.1 },
      { f: 180, to: 90, t: 0, d: 0.06, wave: 'square', g: 0.2 },
    ];
    // Sala de enxame: zumbido grave de muitas asas e estalos de quitina (a sala está cheia antes da luta).
    case 'swarm': return [
      { f: 92, to: 110, t: 0, d: 0.9, wave: 'sawtooth', g: 0.12 }, { f: 97, to: 104, t: 0.05, d: 0.85, wave: 'sawtooth', g: 0.1 },
      { f: 1900, t: 0.1, d: 0.02, wave: 'square', g: 0.08 }, { f: 2300, t: 0.27, d: 0.02, wave: 'square', g: 0.07 },
      { f: 2100, t: 0.44, d: 0.02, wave: 'square', g: 0.07 }, { f: 2500, t: 0.6, d: 0.02, wave: 'square', g: 0.06 },
    ];
    // Conjuração do Elite Conjurador: zumbido violeta subindo durante a preparação (o aviso também é de ouvido).
    case 'conjure': return [
      { f: 220, to: 660, t: 0, d: 0.75, wave: 'triangle', g: 0.14 }, { f: 330, to: 990, t: 0.04, d: 0.7, wave: 'sine', g: 0.1 },
    ];
    // Abrasado: sino grave e um arpejo de brasa subindo (acima do arpejo do Primoroso).
    case 'drop3': return [
      { f: 196, t: 0, d: 0.7, wave: 'sine', g: 0.5 }, { f: 392, t: 0.05, d: 0.6, wave: 'triangle', g: 0.35 },
      { f: 587, t: 0.18, d: 0.12, wave: 'triangle', g: 0.3 }, { f: 784, t: 0.28, d: 0.12, wave: 'triangle', g: 0.3 },
      { f: 1175, t: 0.38, d: 0.5, wave: 'sine', g: 0.35 }, { f: 1568, t: 0.46, d: 0.45, wave: 'sine', g: 0.2 },
    ];
    // Sala limpa: acorde curto e grave que resolve (a luta da sala acabou).
    case 'clear': return [
      { f: 196, t: 0, d: 0.3, wave: 'triangle', g: 0.35 }, { f: 294, t: 0.05, d: 0.3, wave: 'triangle', g: 0.3 },
      { f: 392, t: 0.1, d: 0.4, wave: 'sine', g: 0.3 },
    ];
    // Estouro de Sangue: "pop" molhado que cai rápido.
    case 'burst': return [
      { f: 260, to: 80, t: 0, d: 0.12, wave: 'square', g: 0.35 }, { f: 520, to: 160, t: 0, d: 0.08, wave: 'sawtooth', g: 0.2 },
    ];
  }
}

interface Playing { osc: OscillatorNode[]; gain: GainNode[] }

export class Sfx {
  private ctx: AudioContext | null = null;
  private readonly last = new Map<SfxName, number>();
  private readonly voices = new VoicePool();
  private readonly playing = new Map<number, Playing>();
  /** Abates seguidos sobem um semitom (até uma oitava); estouros em cadeia sobem dois. */
  private readonly killRise = new RisingPitch(1.6, 1, 12);
  private readonly burstRise = new RisingPitch(0.6, 2, 12);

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

  private lastPhase: RunPhase | null = null;
  /** Até quando (s, relógio da página) os sons de drop esperam a morte do chefe. */
  private lootHeldUntil = 0;
  /** Vale só para o quadro em curso (o som base do drop chega da interface logo depois de `playFrame`). */
  private drop2Wait: number | null = 0;
  /** A mesma regra do estouro em massa da arena, com o histórico do som. */
  private readonly bursts = new BurstTracker();

  /**
   * Sons de um frame de combate que não saem da interface: camadas (elite, raro, melhor que o equipado, Estouro,
   * gatilhos e fim de cadeia, `layers.ts`) e "sala limpa" na troca de fase.
   */
  playFrame(f: { fx: readonly FrameFx[]; phase: RunPhase }): void {
    // Vale também para o som base do drop, que a interface toca depois deste (main.tsx assina o quadro primeiro).
    if (f.fx.some((e) => e.t === 'die' && e.tier === 3)) this.lootHeldUntil = performance.now() / 1000 + BOSS_LOOT_HOLD;
    this.drop2Wait = drop2Hold(f.fx);
    queueMicrotask(() => { this.drop2Wait = 0; });
    for (const l of layerSounds(f.fx, this.bursts, performance.now() / 1000)) this.play(l.name, l.delay, l.semis);
    const clear = phaseSound(this.lastPhase, f.phase);
    this.lastPhase = f.phase;
    if (clear) this.play(clear);
  }

  /** `semis`: semitons acima do tom base (elo da cadeia). */
  play(name: SfxName, delay = 0, semis = 0): void {
    const v = this.volumes();
    const ctx = this.ctx;
    if (name === 'drop2') {
      if (this.drop2Wait === null) return;
      delay += this.drop2Wait;
    }
    if (!ctx || v.muted || ctx.state !== 'running') return;
    const vol = v.master * (LOOT.has(name) ? v.loot : v.sfx);
    if (vol <= 0) return;
    const now = performance.now();
    const gap = MIN_GAP_MS[name] ?? 0;
    if (gap && now - (this.last.get(name) ?? 0) < gap) return;
    const notes = sound(name, Math.random());
    const t0 = ctx.currentTime + 0.005 + Math.max(0, delay) + bossHold(name, this.lootHeldUntil - performance.now() / 1000);
    const end = t0 + Math.max(...notes.map((n) => n.t + n.d)) + 0.02;
    const slot = this.voices.admit(PRIORITY[name], ctx.currentTime, end);
    if (!slot.ok) return;
    this.last.set(name, now);
    if (slot.evict !== null) this.silence(slot.evict, ctx.currentTime);
    const jitter = JITTER[name] ?? 0;
    const rise = name === 'kill' ? this.killRise.next(now / 1000) : name === 'burst' ? this.burstRise.next(now / 1000) : 0;
    const pitch = semitones(rise + semis + (Math.random() * 2 - 1) * jitter);
    const voice: Playing = { osc: [], gain: [] };
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.wave ?? 'square';
      osc.frequency.setValueAtTime(n.f * pitch, t0 + n.t);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to * pitch, t0 + n.t + n.d);
      const peak = 0.12 * vol * (n.g ?? 1);
      gain.gain.setValueAtTime(0.0001, t0 + n.t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + n.t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + n.t);
      osc.stop(t0 + n.t + n.d + 0.02);
      voice.osc.push(osc);
      voice.gain.push(gain);
    }
    this.playing.set(slot.id, voice);
    // A voz sai do mapa quando a nota que acaba por último termina.
    let longest = 0;
    notes.forEach((n, i) => { if (n.t + n.d > notes[longest]!.t + notes[longest]!.d) longest = i; });
    const tail = voice.osc[longest];
    tail?.addEventListener('ended', () => this.playing.delete(slot.id), { once: true });
  }

  /** Corta uma voz que perdeu a vaga (rampa curta, sem estalo). */
  private silence(id: number, at: number): void {
    const p = this.playing.get(id);
    if (!p) return;
    this.playing.delete(id);
    for (const g of p.gain) {
      g.gain.cancelScheduledValues(at);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.015);
    }
    for (const o of p.osc) {
      try { o.stop(at + 0.02); } catch { /* já parado */ }
    }
  }
}
