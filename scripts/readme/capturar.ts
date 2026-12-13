/**
 * Capturas animadas do README (docs/readme/*.webp), tiradas do jogo de verdade: o servidor de desenvolvimento do Vite,
 * o Chromium do Playwright e o jogo em tempo real, fora do modo de teste. O modo de teste congela a animação dos
 * sprites, o tremor e a pausa de impacto; aqui tudo anda como para quem joga.
 *
 * Este arquivo é a biblioteca; o roteiro é cenas.ts, e depois vêm recortar.ts, codificar.ts, parado.ts e revisar.ts.
 *
 * Para chegar rápido aos momentos de pico, o roteiro usa o que o próprio jogo oferece no desenvolvimento: o laboratório
 * de Opções (níveis, materiais, item Primoroso) e os comandos do worker (os mesmos da interface), além do `advance`
 * do worker para pular tempo de jogo. Nada é desenhado por fora: a imagem é a tela do jogo.
 *
 * O perfil do navegador (com o save) fica em art/raw/readme/perfil, e os quadros soltos para revisão em
 * art/raw/readme/<cena>/. Os WebP saem em escala inteira da tela (a arena a 4×, pixel nítido); com perda nas cenas da
 * arena, onde o tremor muda quase todos os pixels de um quadro para o outro e o sem perda passaria de 15 MB.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { PNG } from 'pngjs';
import { createServer } from 'vite';
import type { FrameSnapshot, StateSnapshot } from '../../src/bridge/snapshots';
import { animatedWebp, frameDelta, upscale, type AnimFrame, type Rgba } from './webp';

const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const PORT = 4331;
const RAW = join('art', 'raw', 'readme');
const PROFILE = join(RAW, 'perfil');
const OUT = join('docs', 'readme');
export const VIEW = { width: 1920, height: 1080 };
/** A sala a 4× no meio da tela (fitViewport: 320×192 lógicos, margem arredondada): onde o tile (0, 0) começa. */
const ROOM = { x: 4 * Math.round((VIEW.width / 4 - 320) / 2), y: 4 * Math.round((VIEW.height / 4 - 192) / 2), w: 1280, h: 768 };

/** Ganchos na página: o worker do jogo, os comandos e o avanço de tempo, e o último estado e quadro que ele mandou. */
const HOOKS = `(() => {
  const Base = window.Worker;
  let seq = 1e9;
  const waits = new Map();
  const cap = { ev: [], mons: 0, near: 0, rooms: [], worker: null, state: null, frame: null };
  window.oathCap = cap;
  window.Worker = class extends Base {
    constructor(url, opts) {
      super(url, opts);
      if (cap.worker) return;
      cap.worker = this;
      this.addEventListener('message', (e) => {
        const d = e.data;
        if (d.type === 'state') cap.state = d.state;
        else if (d.type === 'frame') {
          if (d.frame.roomKey !== cap.frame?.roomKey) cap.rooms.push({ at: Date.now(), key: d.frame.roomKey });
          cap.frame = d.frame;
          // os eventos que o roteiro espera para gravar (a hora é a do relógio, a mesma dos quadros da gravação)
          const mons = (d.frame.mons ?? []).length / 9;
          for (const x of d.frame.fx ?? []) {
            if (x.t === 'level' || x.t === 'chain' || (x.t === 'drop' && x.r >= 2) || (x.t === 'die' && x.tier >= 3)) {
              cap.ev.push({ ...x, at: Date.now(), mons, hx: d.frame.hero?.x, hy: d.frame.hero?.y });
            }
          }
          cap.mons = mons;
          // monstros a até 3,5 tiles da heroína (x e y nas posições 3 e 4 de cada 9 números)
          if (d.frame.hero) {
            const m = d.frame.mons ?? [];
            let near = 0;
            for (let i = 0; i + 4 < m.length; i += 9) if (Math.hypot(m[i + 3] - d.frame.hero.x, m[i + 4] - d.frame.hero.y) < 3.5) near++;
            cap.near = near;
          }
        } else if ((d.type === 'cmdResult' || d.type === 'advanced') && waits.has(d.id)) {
          waits.get(d.id)(d.result ?? { ok: true });
          waits.delete(d.id);
        }
      });
    }
  };
  const call = (msg) => new Promise((res) => { const id = ++seq; waits.set(id, res); cap.worker.postMessage({ ...msg, id }); });
  cap.cmd = (cmd) => call({ type: 'cmd', cmd });
  cap.advance = (ticks) => call({ type: 'advance', ticks });
})();`;

/** Um quadro gravado: a imagem (JPEG ou PNG, como veio do compositor) e a hora do relógio em ms. */
export interface Shot { data: Buffer; t: number; jpeg: boolean }

/** Um efeito do quadro do jogo que o roteiro espera (FrameFx), com a hora e os monstros na tela. */
export interface CapEvent { t: string; at: number; mons: number; r?: number; tier?: number; n?: number; level?: number; x?: number; y?: number; hx?: number; hy?: number; better?: boolean }

/** O que os ganchos deixam na página (window.oathCap). */
interface CapHooks {
  worker: Worker;
  state: StateSnapshot;
  frame: FrameSnapshot;
  ev: CapEvent[];
  mons: number;
  near: number;
  rooms: { at: number; key: string }[];
  cmd: (c: unknown) => Promise<{ ok: boolean; err?: string }>;
  advance: (n: number) => Promise<unknown>;
}
interface Hooked { oathCap: CapHooks }

export class Cap {
  constructor(readonly page: Page, readonly cdp: CDPSession, readonly ctx: BrowserContext) {}

  async cmd(cmd: Record<string, unknown>): Promise<{ ok: boolean; err?: string }> {
    return this.page.evaluate((c) => (window as unknown as Hooked).oathCap.cmd(c), cmd);
  }

  /** Pula tempo de jogo (ticks de 100 ms), em pedaços para o worker não travar a página. */
  async advance(ticks: number): Promise<void> {
    for (let left = ticks; left > 0; left -= 20000) {
      await this.page.evaluate((n) => (window as unknown as Hooked).oathCap.advance(n), Math.min(20000, left));
    }
  }

  async state(): Promise<StateSnapshot> {
    return this.page.evaluate(() => (window as unknown as Hooked).oathCap.state);
  }

  async frame(): Promise<FrameSnapshot> {
    return this.page.evaluate(() => (window as unknown as Hooked).oathCap.frame);
  }

  /** Quando a sala mudou (hora do relógio), desde que a página abriu. */
  async roomChanges(): Promise<number[]> {
    return this.page.evaluate(() => (window as unknown as Hooked).oathCap.rooms.map((r) => r.at));
  }

  async wait(ms: number): Promise<void> {
    await this.page.waitForTimeout(ms);
  }

  async shot(name: string): Promise<void> {
    mkdirSync(join(RAW, 'telas'), { recursive: true });
    await this.page.screenshot({ path: join(RAW, 'telas', `${name}.png`) });
  }

  /**
   * Liga a gravação da tela (screencast do compositor). JPEG a 100 por padrão: no Chromium ele sai igual ao PNG a olho,
   * mesmo ampliado (o texto miúdo das janelas inclusive), e chega a 37 quadros por segundo numa horda, contra 20 do PNG.
   */
  private async cast(onShot: (s: Shot) => void, nth: number, format: 'jpeg' | 'png'): Promise<() => Promise<void>> {
    const onFrame = (e: { data: string; metadata: { timestamp?: number }; sessionId: number }) => {
      void this.cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => undefined);
      // quadro velho de outra gravação (o formato denuncia) fica de fora
      const jpeg = e.data.startsWith('/9j/');
      if (jpeg !== (format === 'jpeg')) return;
      onShot({ data: Buffer.from(e.data, 'base64'), t: (e.metadata.timestamp ?? 0) * 1000, jpeg });
    };
    this.cdp.on('Page.screencastFrame', onFrame);
    await this.cdp.send('Page.startScreencast', { format, quality: 100, everyNthFrame: nth });
    return async () => {
      await this.cdp.send('Page.stopScreencast');
      this.cdp.off('Page.screencastFrame', onFrame);
    };
  }

  /**
   * Grava em janela corrida até um evento do jogo que satisfaça `match` (ou `max` ms sem ele: null) e devolve os
   * quadros de `before` ms antes a `after` ms depois dele. O evento traz `at` (hora do relógio) e `mons` (monstros na
   * tela naquele quadro).
   */
  async recordEvent(match: (e: CapEvent) => boolean, before: number, after: number, max: number, nth = 1, format: 'jpeg' | 'png' = 'jpeg'): Promise<{ shots: Shot[]; ev: CapEvent } | null> {
    const shots: Shot[] = [];
    let ev: CapEvent | null = null;
    let seen = await this.page.evaluate(() => (window as unknown as Hooked).oathCap.ev.length);
    const stop = await this.cast((s) => {
      shots.push(s);
      // sem o evento ainda, só a janela de antes fica guardada
      if (!ev) while (shots.length > 2 && shots[0]!.t < s.t - before - 500) shots.shift();
    }, nth, format);
    const t0 = Date.now();
    try {
      while (ev ? Date.now() < ev.at + after + 300 : Date.now() - t0 < max) {
        await this.page.waitForTimeout(100);
        if (ev) continue;
        const fresh = await this.page.evaluate((from) => (window as unknown as Hooked).oathCap.ev.slice(from), seen);
        seen += fresh.length;
        ev = fresh.find(match) ?? null;
      }
    } finally {
      await stop();
    }
    if (!ev) return null;
    const at = ev.at;
    return { shots: shots.filter((s) => s.t >= at - before && s.t <= at + after), ev };
  }

  /** Grava a tela por `ms` (quadros do compositor com a hora de cada um; `nth`: 1 de cada n quadros). */
  async record(ms: number, nth = 1, format: 'jpeg' | 'png' = 'jpeg'): Promise<Shot[]> {
    const shots: Shot[] = [];
    const stop = await this.cast((s) => shots.push(s), nth, format);
    await this.page.waitForTimeout(ms);
    await stop();
    return shots;
  }
}

export interface Clip { x: number; y: number; w: number; h: number }

/** A sala inteira, acima da barra de skills: o que as cenas da arena guardam (o recorte final sai com recortar.ts). */
export const ROOM_CLIP: Clip = { x: ROOM.x, y: ROOM.y - 20, w: ROOM.w, h: VIEW.height - 200 - (ROOM.y - 20) };

/** O recorte do quadro: PNG lido aqui; JPEG decodificado pelo próprio Chromium (no Node não há decodificador). */
async function crop(page: Page, shot: Shot, c: Clip): Promise<Rgba> {
  if (!shot.jpeg) {
    const img = PNG.sync.read(shot.data);
    const out = new Uint8Array(c.w * c.h * 4);
    for (let y = 0; y < c.h; y++) {
      const from = ((c.y + y) * img.width + c.x) * 4;
      out.set(img.data.subarray(from, from + c.w * 4), y * c.w * 4);
    }
    return { w: c.w, h: c.h, data: out };
  }
  const b64 = await page.evaluate(async ({ jpg, c }) => {
    const bytes = Uint8Array.from(atob(jpg), (ch) => ch.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    const can = new OffscreenCanvas(c.w, c.h);
    const g = can.getContext('2d')!;
    g.drawImage(img, -c.x, -c.y);
    const d = g.getImageData(0, 0, c.w, c.h).data;
    let s = '';
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
    return btoa(s);
  }, { jpg: shot.data.toString('base64'), c });
  return { w: c.w, h: c.h, data: new Uint8Array(Buffer.from(b64, 'base64')) };
}

/** Quadros espaçados de pelo menos 1000/fps ms, entre `from` e `from + len` ms da gravação. */
export function pick(shots: readonly Shot[], fps: number, from: number, len: number): { shot: Shot; ms: number }[] {
  if (shots.length === 0) return [];
  const t0 = shots[0]!.t + from;
  const chosen: Shot[] = [];
  for (const s of shots) {
    if (s.t < t0 || s.t > t0 + len) continue;
    const last = chosen.at(-1);
    if (!last || s.t - last.t >= 1000 / fps - 4) chosen.push(s);
  }
  return chosen.map((s, i) => ({ shot: s, ms: i + 1 < chosen.length ? chosen[i + 1]!.t - s.t : 1000 / fps }));
}

/**
 * Guarda os quadros escolhidos (recortados, em PNG) e o tempo de cada um em art/raw/readme/<nome>/, para codificar
 * depois quantas vezes for preciso (`codificar`) sem gravar de novo.
 */
export async function saveFrames(page: Page, name: string, shots: readonly Shot[], clip: Clip, fps: number, from = 0, len = Infinity): Promise<number> {
  const frames = pick(shots, fps, from, len);
  const dir = join(RAW, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [i, f] of frames.entries()) {
    const cur = await crop(page, f.shot, clip);
    const png = new PNG({ width: cur.w, height: cur.h });
    png.data.set(cur.data);
    writeFileSync(join(dir, `q${String(i).padStart(3, '0')}.png`), PNG.sync.write(png));
  }
  writeFileSync(join(dir, 'quadros.json'), JSON.stringify({ clip, ms: frames.map((f) => Math.round(f.ms)) }));
  const secs = frames.reduce((n, f) => n + f.ms, 0) / 1000;
  console.log(`${name}: ${frames.length} quadros guardados, ${secs.toFixed(1)} s (${clip.w}×${clip.h} em ${clip.x},${clip.y})`);
  return frames.length;
}

/** Um WebP parado da imagem, pelo codificador do canvas do Chromium: sem perda com q = 1, com perda abaixo. */
export async function canvasWebp(page: Page, img: Rgba, q: number): Promise<Buffer> {
  const b64 = await page.evaluate(async ({ px, w, h, q }) => {
    const bytes = Uint8ClampedArray.from(atob(px), (ch) => ch.charCodeAt(0));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.putImageData(new ImageData(bytes, w, h), 0, 0);
    const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/webp', q));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const b of buf) s += String.fromCharCode(b);
    return btoa(s);
  }, { px: Buffer.from(img.data).toString('base64'), w: img.w, h: img.h, q });
  return Buffer.from(b64, 'base64');
}

export interface EncodeOpts {
  /** Quadros a usar (índices do que foi guardado), para cortar o laço. */
  readonly first?: number;
  readonly last?: number;
  /** Tolerância por canal (0: sem perda). */
  readonly fuzz?: number;
  /** Fica com 1 de cada `step` quadros (o tempo dos que saem vai para o que fica). */
  readonly step?: number;
  /** Qualidade do WebP de cada quadro: 1 é sem perda (padrão); abaixo, com perda. */
  readonly quality?: number;
  /** Nome do arquivo em docs/readme (padrão: o da pasta). */
  readonly out?: string;
  /** Ampliação inteira, vizinho mais próximo (um close de 400×225 vira 800×450 nítido). */
  readonly scale?: number;
}

/** Codifica os quadros guardados de `name` num WebP animado em docs/readme. Devolve o tamanho em bytes. */
export async function encodeFrames(page: Page, name: string, opts: EncodeOpts = {}): Promise<number> {
  const dir = join(RAW, name);
  const meta = JSON.parse(readFileSync(join(dir, 'quadros.json'), 'utf8')) as { clip: Clip; ms: number[] };
  const first = opts.first ?? 0;
  const last = Math.min(opts.last ?? meta.ms.length - 1, meta.ms.length - 1);
  const step = opts.step ?? 1;
  const out: AnimFrame[] = [];
  let shown: Rgba | null = null;
  let changed = 0;
  for (let i = first; i <= last; i += step) {
    const img = PNG.sync.read(readFileSync(join(dir, `q${String(i).padStart(3, '0')}.png`)));
    const cur = upscale({ w: img.width, h: img.height, data: new Uint8Array(img.data) }, opts.scale ?? 1);
    let ms = 0;
    for (let k = i; k < Math.min(i + step, last + 1); k++) ms += meta.ms[k]!;
    const d = frameDelta(shown, cur, opts.fuzz ?? 0);
    changed += shown ? d.changed / (cur.w * cur.h) : 0;
    out.push({ webp: await canvasWebp(page, d.rect, opts.quality ?? 1), x: d.x, y: d.y, w: d.rect.w, h: d.rect.h, ms });
    shown = d.shown;
  }
  const file = animatedWebp(out, meta.clip.w * (opts.scale ?? 1), meta.clip.h * (opts.scale ?? 1));
  mkdirSync(OUT, { recursive: true });
  const target = join(OUT, `${opts.out ?? name}.webp`);
  writeFileSync(target, file);
  const secs = out.reduce((n, f) => n + f.ms, 0) / 1000;
  const pct = (100 * changed) / Math.max(1, out.length - 1);
  console.log(`${target}: ${out.length} quadros, ${secs.toFixed(1)} s, ${(file.length / 1024).toFixed(0)} KB, ${pct.toFixed(0)}% dos pixels mudam por quadro (fuzz ${opts.fuzz ?? 0})`);
  return file.length;
}

/** Abre um Chromium simples (sem o jogo) só para codificar. */
export async function withEncoder<T>(run: (page: Page) => Promise<T>): Promise<T> {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    const page = await browser.newPage();
    // página https servida aqui mesmo: contexto seguro, onde o ImageDecoder existe (a revisão decodifica por ele)
    await page.route('https://readme.local/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>readme</title>' }));
    await page.goto('https://readme.local/');
    return await run(page);
  } finally {
    await browser.close();
  }
}

/** Sobe o Vite e o Chromium com o perfil persistente; `fresh` apaga o perfil antes (jogo novo). */
export async function session(fresh: boolean, run: (cap: Cap) => Promise<void>): Promise<void> {
  if (fresh) rmSync(PROFILE, { recursive: true, force: true });
  mkdirSync(PROFILE, { recursive: true });
  const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'warn' });
  await server.listen();
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    executablePath: CHROME, headless: true, viewport: VIEW, deviceScaleFactor: 1,
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'],
  });
  try {
    await ctx.addInitScript({ content: `window.__name = function (f) { return f; };${HOOKS}` });
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    page.on('pageerror', (e) => console.log('erro na página:', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
    const cdp = await ctx.newCDPSession(page);
    // 1ª visita: o Vite otimiza as dependências e pode recarregar a página
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForTimeout(6000);
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => !!(window as unknown as Partial<Hooked>).oathCap?.state, null, { timeout: 60000 });
    await run(new Cap(page, cdp, ctx));
    await page.evaluate(() => (window as unknown as Hooked).oathCap.worker.postMessage({ type: 'save' }));
    await page.waitForTimeout(1500);
  } finally {
    await ctx.close();
    await server.close();
  }
}

/** Quantos monstros estão na tela agora e a até 3,5 tiles da heroína (último quadro do worker). */
export async function monstersOnScreen(page: Page): Promise<{ all: number; near: number }> {
  return page.evaluate(() => ({ all: (window as unknown as Hooked).oathCap.mons, near: (window as unknown as Hooked).oathCap.near }));
}
