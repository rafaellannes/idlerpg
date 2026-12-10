import { useEffect, useRef } from 'preact/hooks';
import heroiData from '../assets/sprites/heroi.json';
import heroiUrl from '../assets/sprites/heroi.png';
import { prefs } from './prefs';

/**
 * A heroína grande do Equipamento: os quadros "parada de frente" do atlas da arena (src/assets/sprites/heroi.*), num
 * canvas do tamanho do recorte e ampliado por inteiro no CSS (pixel nítido, sem escala fracionada). Respira em loop
 * (1 s, como na arena); com "Reduzir tremidas e flashes", fica no primeiro quadro.
 */
interface AtlasFrame { frame: { x: number; y: number; w: number; h: number }; spriteSourceSize: { x: number; y: number; w: number; h: number } }

const FRAMES = heroiData.frames as Record<string, AtlasFrame>;
const IDLE = Object.keys(FRAMES).filter((n) => n.startsWith('parada/south/')).toSorted().map((n) => FRAMES[n]!);

/** Caixa que contém todos os quadros parados (cada quadro do atlas vem cortado no próprio desenho). */
const BOX = IDLE.reduce((b, f) => {
  const s = f.spriteSourceSize;
  return { x0: Math.min(b.x0, s.x), y0: Math.min(b.y0, s.y), x1: Math.max(b.x1, s.x + s.w), y1: Math.max(b.y1, s.y + s.h) };
}, { x0: Infinity, y0: Infinity, x1: 0, y1: 0 });

export const HERO_W = BOX.x1 - BOX.x0;
export const HERO_H = BOX.y1 - BOX.y0;
const FRAME_MS = 1000 / Math.max(1, IDLE.length);

/** Maior escala inteira em que a heroína cabe na altura dada (mínimo 1): entre os anéis e o elmo, ~69% do boneco. */
export function heroScale(height: number, share = 0.69): number {
  return Math.max(1, Math.floor((height * share) / HERO_H));
}

export function HeroSprite({ scale }: { scale: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const still = prefs.value.reduceFx;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d') ?? null;
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    const img = new Image();
    let i = 0;
    let timer: ReturnType<typeof setInterval> | null = null;
    const draw = () => {
      const f = IDLE[i % IDLE.length];
      if (!f) return;
      ctx.clearRect(0, 0, HERO_W, HERO_H);
      ctx.drawImage(img, f.frame.x, f.frame.y, f.frame.w, f.frame.h, f.spriteSourceSize.x - BOX.x0, f.spriteSourceSize.y - BOX.y0, f.frame.w, f.frame.h);
    };
    let alive = true;
    const loaded = () => {
      if (!alive) return;
      draw();
      if (still) return;
      timer = setInterval(() => { i++; draw(); }, FRAME_MS);
    };
    img.addEventListener('load', loaded, { once: true });
    img.src = heroiUrl;
    return () => { alive = false; if (timer) clearInterval(timer); img.removeEventListener('load', loaded); };
  }, [still]);
  return (
    <canvas ref={ref} class="heroi-sprite" width={HERO_W} height={HERO_H} aria-hidden="true"
      style={{ width: `${HERO_W * scale}px`, height: `${HERO_H * scale}px` }} />
  );
}
