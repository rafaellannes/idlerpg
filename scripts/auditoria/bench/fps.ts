/**
 * Auditoria: mede quadros da arena PixiJS de verdade, alimentada por um worker com a simulação de verdade.
 * window.auditBench.run(cenário, N) → { fps médio, 1% pior, quadro máximo, p95, entidades, efeitos por quadro }.
 */
import { Arena } from '../../../src/render/arena';
import type { FrameSnapshot } from '../../../src/bridge/snapshots';

declare global { interface Window { auditBench: { run: (scenario: string, count: number, ms: number) => Promise<unknown> } } }

const host = document.getElementById('host')!;
const arenaP = Arena.create(host, { reduceFx: () => false, damageNumbers: () => 'all', testMode: false });
const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });

/** Um ouvinte só; cada medição troca o tratador (addEventListener a cada rodada acumularia ouvintes). */
let onWorker: (e: MessageEvent) => void = () => undefined;
worker.addEventListener('message', (e: MessageEvent) => onWorker(e));

window.auditBench = {
  run: async (scenario, count, ms) => {
    const arena = await arenaP;
    const frames: number[] = [];
    let mons = 0; let fxMax = 0; let fxSum = 0; let nFrames = 0;
    let ticks: unknown = null;
    onWorker = (e: MessageEvent) => {
      const d = e.data as { type: string; frame: FrameSnapshot; mons: number; fx: number };
      if (d.type === 'frame') { arena.onFrame(d.frame); mons = Math.max(mons, d.mons); fxMax = Math.max(fxMax, d.fx); fxSum += d.fx; nFrames++; }
      else ticks = d;
    };
    worker.postMessage({ scenario, count });
    await new Promise((r) => setTimeout(r, 2500)); // arte da zona carregando e a sala montando
    frames.length = 0;
    let last = performance.now();
    const t0 = last;
    await new Promise<void>((res) => {
      const loop = (now: number) => {
        frames.push(now - last);
        last = now;
        if (now - t0 < ms) requestAnimationFrame(loop); else res();
      };
      requestAnimationFrame(loop);
    });
    await new Promise((r) => setTimeout(r, Math.max(0, 15000 - ms)));
    const s = frames.slice(1).toSorted((a, b) => a - b);
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    const worst1 = s.slice(Math.floor(s.length * 0.99));
    const info = (arena as unknown as { debugInfo: () => Record<string, number> }).debugInfo?.() ?? {};
    return {
      scenario, count, frames: s.length, fpsMean: Math.round(1000 / mean * 10) / 10,
      fps1pctLow: Math.round(1000 / (worst1.reduce((a, b) => a + b, 0) / worst1.length) * 10) / 10,
      frameMaxMs: Math.round(s[s.length - 1]! * 10) / 10, frameP95Ms: Math.round(s[Math.floor(s.length * 0.95)]! * 10) / 10,
      monstersInFrame: mons, fxPerTickMax: fxMax, fxPerTickMean: Math.round(fxSum / Math.max(1, nFrames) * 10) / 10,
      simTick: ticks, arena: info,
      heapMB: Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576),
    };
  },
};
