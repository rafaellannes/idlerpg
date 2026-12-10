import { useEffect, useRef } from 'preact/hooks';
import heroiData from '../assets/sprites/heroi.json';
import heroiUrl from '../assets/sprites/heroi.png';
import { prefs } from './prefs';

/**
 * A heroína grande das telas do herói: os quadros "parada de frente" do atlas da arena (src/assets/sprites/heroi.*),
 * num canvas do tamanho do recorte e ampliado por inteiro no CSS (pixel nítido, sem escala fracionada). Respira em loop
 * (1 s, como na arena); com "Reduzir tremidas e flashes", fica no primeiro quadro. Na tela de Skills, `strike` (um
 * contador) faz ela dar o golpe uma vez, com os quadros de ataque do atlas, e voltar a respirar.
 */
interface AtlasFrame { frame: { x: number; y: number; w: number; h: number }; spriteSourceSize: { x: number; y: number; w: number; h: number } }
interface Box { x0: number; y0: number; x1: number; y1: number }

const FRAMES = heroiData.frames as Record<string, AtlasFrame>;
const anim = (name: string) => Object.keys(FRAMES).filter((n) => n.startsWith(`${name}/south/`)).toSorted().map((n) => FRAMES[n]!);
const IDLE = anim('parada');
const STRIKE = anim('ataque');

/** Caixa que contém todos os quadros (cada quadro do atlas vem cortado no próprio desenho). */
function boxOf(frames: readonly AtlasFrame[]): Box {
  return frames.reduce((b, f) => {
    const s = f.spriteSourceSize;
    return { x0: Math.min(b.x0, s.x), y0: Math.min(b.y0, s.y), x1: Math.max(b.x1, s.x + s.w), y1: Math.max(b.y1, s.y + s.h) };
  }, { x0: Infinity, y0: Infinity, x1: 0, y1: 0 });
}
const BOX = boxOf(IDLE);
/** Com o golpe, a caixa cobre também a espada no alto do giro (os pés ficam no mesmo lugar). */
const BOX_STRIKE = boxOf([...IDLE, ...STRIKE]);

export const HERO_W = BOX.x1 - BOX.x0;
export const HERO_H = BOX.y1 - BOX.y0;
export const HERO_STRIKE_W = BOX_STRIKE.x1 - BOX_STRIKE.x0;
export const HERO_STRIKE_H = BOX_STRIKE.y1 - BOX_STRIKE.y0;
const FRAME_MS = 1000 / Math.max(1, IDLE.length);
const STRIKE_MS = 55;

/** Maior escala inteira em que a heroína cabe na altura dada (mínimo 1): entre os anéis e o elmo, ~69% do boneco. */
export function heroScale(height: number, share = 0.69): number {
  return Math.max(1, Math.floor((height * share) / HERO_H));
}

export function HeroSprite({ scale, strike }: { scale: number; strike?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const still = prefs.value.reduceFx;
  const withStrike = strike !== undefined;
  const box = withStrike ? BOX_STRIKE : BOX;
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  /** Quadros de golpe que faltam tocar (o efeito do contador `strike` só põe a fila; o laço desenha). */
  const pending = useRef<AtlasFrame[]>([]);
  useEffect(() => {
    if (!strike || still) return;
    pending.current = [...STRIKE];
  }, [strike]);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d') ?? null;
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    const img = new Image();
    let i = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const draw = (f: AtlasFrame | undefined) => {
      if (!f) return;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, f.frame.x, f.frame.y, f.frame.w, f.frame.h, f.spriteSourceSize.x - box.x0, f.spriteSourceSize.y - box.y0, f.frame.w, f.frame.h);
    };
    let alive = true;
    const tick = () => {
      if (!alive) return;
      const s = pending.current.shift();
      if (s) { draw(s); timer = setTimeout(tick, STRIKE_MS); return; }
      i++;
      draw(IDLE[i % IDLE.length]);
      timer = setTimeout(tick, FRAME_MS);
    };
    const loaded = () => {
      if (!alive) return;
      draw(IDLE[0]);
      if (still) return;
      timer = setTimeout(tick, FRAME_MS);
    };
    img.addEventListener('load', loaded, { once: true });
    img.src = heroiUrl;
    return () => { alive = false; if (timer) clearTimeout(timer); img.removeEventListener('load', loaded); };
  }, [still, withStrike]);
  return (
    <canvas ref={ref} class="heroi-sprite" width={w} height={h} aria-hidden="true"
      style={{ width: `${w * scale}px`, height: `${h * scale}px` }} />
  );
}
