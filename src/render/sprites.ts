import { Texture } from 'pixi.js';
import { BLADE, CHEST, GARGOYLE, IMP, KNIGHT, RUPTURE_SPAWN, SKELETON, WRAITH, heroTemplate, type HeroDir, type LegFrame } from './templates';
import { ctx2d, flipX, makeCanvas, paint, rampSwap, recolor, type Template } from './pixel';

/** Atlas gerado em runtime: canvases → texturas Pixi (filtro nearest definido no init da arena). */
export interface MonsterSkin { normal: Texture; elite: Texture; rare: Texture; flash: Texture; h: number; w: number }

export interface Atlas {
  hero: Record<'down' | 'up' | 'left' | 'right', Record<LegFrame, Texture>>;
  heroFlash: Texture;
  blade: Texture;
  chest: Texture;
  monsters: Record<string, MonsterSkin>;
  pixel: Texture;
  glow: Texture;
  shadow: Texture;
  ring: Texture;
}

function tex(c: HTMLCanvasElement): Texture {
  return Texture.from(c);
}

interface MonsterRecipe { base: Template; elite: (t: Template) => Template; rare: (t: Template) => Template; scale?: number }

const MONSTER_RECIPES: Record<string, MonsterRecipe> = {
  skeleton: { base: SKELETON, elite: (t) => rampSwap(t, 'bone', 'ice'), rare: (t) => rampSwap(t, 'bone', 'gold') },
  imp: { base: IMP, elite: (t) => rampSwap(t, 'imp', 'violet'), rare: (t) => rampSwap(t, 'imp', 'gold') },
  knight: { base: KNIGHT, elite: (t) => rampSwap(t, 'plate', 'ice'), rare: (t) => rampSwap(t, 'plate', 'gold') },
  wraith: { base: WRAITH, elite: (t) => rampSwap(t, 'ice', 'violet'), rare: (t) => rampSwap(t, 'ice', 'gold') },
  gargoyle: { base: GARGOYLE, elite: (t) => rampSwap(t, 'stone', 'ice'), rare: (t) => rampSwap(t, 'stone', 'gold') },
  rupture_spawn: { base: RUPTURE_SPAWN, elite: (t) => rampSwap(t, 'violet', 'ice'), rare: (t) => rampSwap(t, 'violet', 'gold') },
  conjurer: { base: rampSwap(WRAITH, 'ice', 'violet'), elite: (t) => t, rare: (t) => t, scale: 1.3 },
  brood: { base: RUPTURE_SPAWN, elite: (t) => t, rare: (t) => t },
  coffer_guard: { base: rampSwap(KNIGHT, 'plate', 'gold'), elite: (t) => t, rare: (t) => t },
  jailer: { base: recolor(rampSwap(SKELETON, 'bone', 'metal'), { '1': 'V' }), elite: (t) => t, rare: (t) => t, scale: 2 },
  frost_lady: { base: recolor(WRAITH, { J: 'h' }), elite: (t) => t, rare: (t) => t, scale: 2 },
  elder_gargoyle: { base: rampSwap(GARGOYLE, 'stone', 'plate'), elite: (t) => t, rare: (t) => t, scale: 2 },
  forge_master: { base: recolor(rampSwap(KNIGHT, 'plate', 'imp'), { '1': 'E' }), elite: (t) => t, rare: (t) => t, scale: 2 },
  ember_lord: { base: recolor(rampSwap(IMP, 'imp', 'fire'), { E: 'h' }), elite: (t) => t, rare: (t) => t, scale: 2 },
  rupture_herald: { base: RUPTURE_SPAWN, elite: (t) => t, rare: (t) => t, scale: 3 },
};

function radial(size: number, color: string, steps = 4): HTMLCanvasElement {
  // Brilho em faixas (sem gradiente liso), para combinar com a iluminação pontilhada.
  const c = makeCanvas(size, size);
  const x = ctx2d(c);
  const r = size / 2;
  for (let s = steps; s >= 1; s--) {
    x.globalAlpha = 0.18 + (steps - s) * 0.12;
    x.fillStyle = color;
    x.beginPath();
    x.arc(r, r, (r * s) / steps, 0, Math.PI * 2);
    x.fill();
  }
  return c;
}

export function buildAtlas(): Atlas {
  const heroFrames = (dir: HeroDir, legs: LegFrame) => paint(heroTemplate(dir, legs));
  const legs: LegFrame[] = ['stand', 'a', 'b'];
  const mk = (dir: HeroDir, flip = false) =>
    Object.fromEntries(legs.map((l) => [l, tex(flip ? flipX(heroFrames(dir, l)) : heroFrames(dir, l))])) as Record<LegFrame, Texture>;
  const hero = { down: mk('down'), up: mk('up'), right: mk('side'), left: mk('side', true) };
  const heroFlash = tex(paint(heroTemplate('down', 'stand'), { silhouette: '#ffffff' }));

  const monsters: Record<string, MonsterSkin> = {};
  for (const [id, r] of Object.entries(MONSTER_RECIPES)) {
    const scale = r.scale ?? 1;
    const normal = paint(r.base, { scale });
    monsters[id] = {
      normal: tex(normal),
      elite: tex(paint(r.elite(r.base), { scale })),
      rare: tex(paint(r.rare(r.base), { scale })),
      flash: tex(paint(r.base, { scale, silhouette: '#ffffff' })),
      w: normal.width,
      h: normal.height,
    };
  }

  const px = makeCanvas(1, 1);
  const pc = ctx2d(px);
  pc.fillStyle = '#ffffff';
  pc.fillRect(0, 0, 1, 1);

  const sh = makeCanvas(14, 6);
  const sx = ctx2d(sh);
  sx.fillStyle = 'rgba(8,4,16,0.55)';
  sx.beginPath();
  sx.ellipse(7, 3, 7, 3, 0, 0, Math.PI * 2);
  sx.fill();

  const ring = makeCanvas(64, 64);
  const rx = ctx2d(ring);
  rx.strokeStyle = '#ffffff';
  rx.lineWidth = 2;
  rx.beginPath();
  rx.arc(32, 32, 30, 0, Math.PI * 2);
  rx.stroke();

  return {
    hero,
    heroFlash,
    blade: tex(paint(BLADE)),
    chest: tex(paint(CHEST)),
    monsters,
    pixel: tex(px),
    glow: tex(radial(48, '#ffffff')),
    shadow: tex(sh),
    ring: tex(ring),
  };
}
