/**
 * Ar da Era da Cinza (docs/identidade-visual.md, partes 1 e 2): cinza caindo em toda sala, brasas subindo das fontes
 * de fogo e nuvens de fumaça escura em volta da sala (no lugar da grade de rocha à mostra).
 * A conta das partículas é pura (sem Pixi) para os testes; `EraAir` só põe os sprites onde a conta manda.
 * Só aparência: nada aqui entra na simulação (o aleatório é o da arena, não o do jogo).
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import type { Atmosphere } from '../data/schemas';
import type { Rng } from '../sim/rng';

export interface Bounds { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }

/** Floco de cinza ou brasa (pixels lógicos da sala). `life` 0 = não morre (cinza). */
export interface Mote { x: number; y: number; vx: number; vy: number; phase: number; size: number; age: number; life: number }

/** Floco novo: espalhado pela sala inteira no começo (`anywhere`), depois sempre entrando pelo alto. */
export function spawnAsh(rng: Rng, b: Bounds, anywhere: boolean): Mote {
  return {
    x: b.x + rng.next() * b.w,
    y: anywhere ? b.y + rng.next() * b.h : b.y - 4 - rng.next() * 12,
    vx: (rng.next() - 0.5) * 4,
    vy: 5 + rng.next() * 7,
    phase: rng.next() * Math.PI * 2,
    size: 0.6 + rng.next() * 0.6,
    age: 0,
    life: 0,
  };
}

/** Cinza desce devagar balançando; ao passar do chão volta pelo alto, e nunca sai muito para os lados. */
export function stepAsh(m: Mote, dt: number, t: number, b: Bounds, rng: Rng): void {
  m.age += dt;
  m.x += (m.vx + Math.sin(t * 0.8 + m.phase) * 3) * dt;
  m.y += m.vy * dt;
  if (m.y > b.y + b.h + 4) {
    m.y = b.y - 4;
    m.x = b.x + rng.next() * b.w;
  }
  if (m.x < b.x - 6) m.x += b.w + 12;
  else if (m.x > b.x + b.w + 6) m.x -= b.w + 12;
}

/** Brasa nova saindo de uma fonte de fogo (ou de um ponto qualquer do chão, se a sala não tem fogo). */
export function spawnEmber(rng: Rng, sources: readonly Point[], b: Bounds): Mote {
  const s = sources.length ? sources[Math.floor(rng.next() * sources.length)]! : { x: b.x + rng.next() * b.w, y: b.y + b.h * (0.3 + rng.next() * 0.7) };
  return {
    x: s.x + (rng.next() - 0.5) * 10,
    y: s.y + (rng.next() - 0.5) * 4,
    vx: (rng.next() - 0.5) * 6,
    vy: -(8 + rng.next() * 12),
    phase: rng.next() * Math.PI * 2,
    size: 0.7 + rng.next() * 0.6,
    age: 0,
    life: 1.4 + rng.next() * 1.8,
  };
}

/** Brasa sobe tremendo e apaga; devolve se ainda está acesa. */
export function stepEmber(m: Mote, dt: number, t: number): boolean {
  m.age += dt;
  m.x += (m.vx + Math.sin(t * 3 + m.phase) * 4) * dt;
  m.y += m.vy * dt;
  return m.age < m.life;
}

/** Brilho da brasa ao longo da vida: acende rápido, apaga devagar. */
export function emberAlpha(m: Mote): number {
  const k = m.life > 0 ? m.age / m.life : 0;
  return k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.85);
}

/**
 * Onde ficam as nuvens de fumaça: na faixa entre a sala e a borda do que se vê (`view`), mais algumas sobre a muralha
 * de fora da sala, para a borda sumir na fumaça. Distribuição em volta, não amontoada num lado.
 */
export function smokeSpots(rng: Rng, n: number, room: Bounds, view: Bounds): (Point & { scale: number; phase: number })[] {
  const out: (Point & { scale: number; phase: number })[] = [];
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  // Raio da elipse que passa pela borda da sala, até a borda do que se vê (com folga para fora).
  const rx = room.w / 2;
  const ry = room.h / 2;
  const reach = Math.max((view.w - room.w) / 2, (view.h - room.h) / 2, 24) + 16;
  for (let i = 0; i < n; i++) {
    const a = ((i + rng.next() * 0.8) / Math.max(1, n)) * Math.PI * 2;
    const d = rng.next() * reach;
    const ex = Math.cos(a);
    const ey = Math.sin(a);
    // Ponto na borda do retângulo da sala na direção do ângulo, e daí para fora.
    const k = Math.min(rx / Math.max(1e-6, Math.abs(ex)), ry / Math.max(1e-6, Math.abs(ey)));
    out.push({ x: cx + ex * (k + d), y: cy + ey * (k + d), scale: 0.8 + rng.next() * 0.9, phase: rng.next() * Math.PI * 2 });
  }
  return out;
}

export interface AirTextures { ash: Texture; ember: Texture; smoke: Texture }

/** Tamanho em pixels lógicos de cada desenho (a textura vem em pixels de arte). */
const ASH_PX = 2.5;
const EMBER_PX = 3;
const SMOKE_PX = 128;

/** Camadas: fumaça embaixo da sala (fora dela), cinza por cima de tudo, brasas somando luz. */
export class EraAir {
  readonly smoke = new Container();
  readonly ash = new Container();
  readonly embers = new Container();
  private ashMotes: Mote[] = [];
  private emberMotes: Mote[] = [];
  private smokeSprites: { s: Sprite; x: number; y: number; phase: number }[] = [];
  private room: Bounds = { x: 0, y: 0, w: 1, h: 1 };
  private atm: Atmosphere | null = null;
  private sources: Point[] = [];
  private emberTarget = 0;
  private emberClock = 0;

  constructor(private readonly tex: AirTextures, private readonly rng: Rng) {
    this.embers.blendMode = 'add';
  }

  /** Sala nova: refaz os flocos, as fontes de brasa e as nuvens. `reduce`: menos partículas (Opções). */
  setRoom(atm: Atmosphere, room: Bounds, view: Bounds, sources: readonly Point[], reduce: boolean): void {
    this.room = room;
    this.atm = atm;
    this.sources = [...sources];
    const k = reduce ? 0.35 : 1;
    this.ashMotes = Array.from({ length: Math.round(atm.ash * k) }, () => spawnAsh(this.rng, room, true));
    this.emberMotes = [];
    this.emberTarget = Math.round(atm.embers * k);
    this.fill(this.ash, this.ashMotes.length, this.tex.ash, ASH_PX, Number.parseInt(atm.ashTint.slice(1), 16));
    // Cada floco no seu tamanho (0,6–1,2 do básico): a chuva de cinza não fica uniforme como neve.
    this.ashMotes.forEach((m, i) => this.ash.children[i]?.scale.set((ASH_PX * m.size) / Math.max(1, this.tex.ash.width)));
    this.fill(this.embers, this.emberTarget, this.tex.ember, EMBER_PX, 0xffa040);
    for (const c of this.embers.children) c.visible = false;
    this.setView(view);
  }

  /** Tela mudou de tamanho (ou a sala acabou de chegar): espalha a fumaça pela faixa que se vê em volta da sala. */
  setView(view: Bounds): void {
    const atm = this.atm;
    if (!atm) return;
    this.smoke.removeChildren().forEach((c) => c.destroy());
    this.smokeSprites = smokeSpots(this.rng, atm.smoke, this.room, view).map((p) => {
      const s = new Sprite(this.tex.smoke);
      s.anchor.set(0.5);
      s.tint = Number.parseInt(atm.smokeTint.slice(1), 16);
      s.scale.set((SMOKE_PX * p.scale) / Math.max(1, this.tex.smoke.width));
      s.alpha = 0.9;
      s.rotation = p.phase;
      this.smoke.addChild(s);
      return { s, x: p.x, y: p.y, phase: p.phase };
    });
  }

  update(dt: number, t: number): void {
    const ash = this.ash.children;
    for (let i = 0; i < this.ashMotes.length; i++) {
      const m = this.ashMotes[i]!;
      stepAsh(m, dt, t, this.room, this.rng);
      const s = ash[i];
      // Cinza translúcida que vai e volta de leve (não pisca branca como neve).
      if (s) { s.position.set(Math.round(m.x), Math.round(m.y)); s.alpha = 0.42 + 0.3 * Math.sin(t * 1.3 + m.phase) ** 2; }
    }
    // Brasas: nascem aos poucos até o alvo e somem ao fim da vida.
    this.emberClock -= dt;
    if (this.emberMotes.length < this.emberTarget && this.emberClock <= 0) {
      this.emberMotes.push(spawnEmber(this.rng, this.sources, this.room));
      this.emberClock = 0.18 + this.rng.next() * 0.3;
    }
    // Compacta no lugar (sem criar lista nova a cada quadro: nada de lixo para o coletor no meio do combate).
    let alive = 0;
    for (const m of this.emberMotes) if (stepEmber(m, dt, t)) this.emberMotes[alive++] = m;
    this.emberMotes.length = alive;
    const em = this.embers.children;
    for (let i = 0; i < em.length; i++) {
      const s = em[i]!;
      const m = this.emberMotes[i];
      s.visible = m !== undefined;
      if (m) { s.position.set(Math.round(m.x), Math.round(m.y)); s.alpha = emberAlpha(m); }
    }
    // Fumaça: deriva devagar em volta do ponto dela (não se acumula num lado).
    for (const f of this.smokeSprites) {
      f.s.position.set(f.x + Math.sin(t * 0.07 + f.phase) * 10, f.y + Math.cos(t * 0.05 + f.phase) * 5);
      f.s.rotation += dt * 0.01;
    }
  }

  destroy(): void {
    for (const c of [this.smoke, this.ash, this.embers]) c.destroy({ children: true });
  }

  private fill(layer: Container, n: number, tex: Texture, px: number, tint: number): void {
    layer.removeChildren().forEach((c) => c.destroy());
    for (let i = 0; i < n; i++) {
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      s.tint = tint;
      s.scale.set(px / Math.max(1, tex.width));
      layer.addChild(s);
    }
  }
}
