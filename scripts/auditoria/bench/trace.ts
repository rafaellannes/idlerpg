/**
 * Auditoria: por que o pico tem quadros acima de 16,7 ms. Grava um trace do Chromium (CPU 4×, com amostras de CPU) do
 * banco `fps.html` e separa o tempo de cada quadro lento na thread principal: coleta de lixo, script (por função),
 * estilo/layout/pintura e o que sobra (thread parada: GPU/compositor ou a máquina).
 *   npx tsx scripts/auditoria/bench/trace.ts [largura x altura]   → <AUDIT_OUT>/logs/trace-<largura>.json (resumo)
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { outDir } from '../out';

const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const SLOW = 16.7;

interface Ev { name: string; ph: string; ts: number; dur?: number; tdur?: number; pid: number; tid: number; cat: string; id?: string; args?: Record<string, any> } // eslint-disable-line @typescript-eslint/no-explicit-any

function kindOf(name: string): string | null {
  if (/GC|V8\.GC|BlinkGC|Scavenge|MarkCompact/i.test(name)) return 'coleta de lixo';
  if (name === 'UpdateLayoutTree' || name === 'Layout' || name === 'PrePaint' || name === 'Paint' || name === 'Layerize' || name === 'Commit') return 'estilo, layout e pintura';
  if (name === 'FireAnimationFrame') return 'quadro da arena (rAF)';
  if (name === 'HandlePostMessage') return 'quadro da simulação (onmessage)';
  if (name === 'TimerFire' || name === 'FunctionCall' || name === 'EventDispatch' || name === 'V8.Execute') return 'outro script';
  return null;
}

async function main(): Promise<void> {
  const [width, height] = (process.argv[2] ?? '1440x900').split('x').map(Number) as [number, number];
  const server = await createServer({ server: { port: 4320, strictPort: true }, logLevel: 'warn' });
  await server.listen();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--disable-frame-rate-limit'] });
  const events: Ev[] = [];
  try {
    const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
    await page.addInitScript({ content: 'window.__name = function (f) { return f; };' });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const url = 'http://localhost:4320/scripts/auditoria/bench/fps.html';
    await page.goto(url);
    await page.waitForTimeout(8000);
    await page.goto(url);
    await page.waitForFunction(() => !!window.auditBench, null, { timeout: 60000 });
    await page.waitForTimeout(1000);
    cdp.on('Tracing.dataCollected', (d) => { for (const e of d.value) events.push(e as unknown as Ev); });
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'blink', 'blink.user_timing', 'disabled-by-default-v8.gc', 'disabled-by-default-v8.cpu_profiler'] } });
    await page.evaluate(() => window.auditBench.run('pico', 200, 10000));
    const done = new Promise<void>((r) => cdp.once('Tracing.tracingComplete', () => r()));
    await cdp.send('Tracing.end');
    await done;
  } finally {
    await browser.close();
    await server.close();
  }

  // Thread principal da página: a que mais disparou requestAnimationFrame.
  const rafs = events.filter((e) => e.name === 'FireAnimationFrame' && e.ph !== 'E');
  const byThread = new Map<string, number>();
  for (const e of rafs) byThread.set(`${e.pid}:${e.tid}`, (byThread.get(`${e.pid}:${e.tid}`) ?? 0) + 1);
  const main = [...byThread].toSorted((a, b) => b[1] - a[1])[0]![0];
  const [pid, tid] = main.split(':').map(Number) as [number, number];
  const mine = events.filter((e) => e.pid === pid && e.tid === tid);
  // Início de cada quadro: o primeiro rAF de cada volta (o banco e o Pixi pedem um cada, no mesmo quadro).
  const starts: number[] = [];
  for (const e of rafs.filter((x) => `${x.pid}:${x.tid}` === main).toSorted((a, b) => a.ts - b.ts)) {
    if (!starts.length || e.ts - starts.at(-1)! > 1500) starts.push(e.ts);
  }
  const t0 = starts[0]! + 3_000_000; // pula o assentamento da sala (2,5 s no banco)
  const t1 = t0 + 9_000_000;
  const frames = starts.flatMap((s, i) => (i + 1 < starts.length && s >= t0 && s < t1 ? [[s, starts[i + 1]!] as const] : []));

  // Eventos completos (X) e pares B/E da thread, em intervalos.
  const spans: { name: string; a: number; b: number }[] = [];
  const open: Ev[] = [];
  for (const e of mine.toSorted((x, y) => x.ts - y.ts)) {
    if (e.ph === 'X') spans.push({ name: e.name, a: e.ts, b: e.ts + (e.dur ?? 0) });
    else if (e.ph === 'B') open.push(e);
    else if (e.ph === 'E') { const i = open.findLastIndex((o) => o.name === e.name); if (i >= 0) { spans.push({ name: e.name, a: open[i]!.ts, b: e.ts }); open.splice(i, 1); } }
  }
  const tasks = spans.filter((s) => s.name === 'RunTask' || s.name === 'ThreadControllerImpl::RunTask');
  const typed = spans.flatMap((s) => { const k = kindOf(s.name); return k ? [{ ...s, k }] : []; }).toSorted((x, y) => x.a - y.a || y.b - x.b);

  // Amostras de CPU (ProfileChunk) da mesma thread.
  const profile = events.find((e) => e.name === 'Profile' && e.pid === pid && e.tid === tid);
  const nodes = new Map<number, { fn: string; parent?: number }>();
  const samples: { ts: number; node: number; dt: number }[] = [];
  let clock = profile?.args?.data?.startTime as number;
  for (const e of events.filter((x) => x.name === 'ProfileChunk' && x.pid === pid && x.id === profile?.id)) {
    const d = e.args!.data as { cpuProfile?: { nodes?: { id: number; parent?: number; callFrame: { functionName: string; url?: string; lineNumber?: number } }[]; samples?: number[] }; timeDeltas?: number[] };
    for (const n of d.cpuProfile?.nodes ?? []) {
      const f = n.callFrame;
      const file = (f.url ?? '').replace(/^.*?\/(src|node_modules|scripts)\//, '$1/').replace(/\?.*$/, '').replace(/^node_modules\/\.vite\/deps\//, 'deps/');
      nodes.set(n.id, { fn: `${f.functionName || '(anônima)'}${file ? ` ${file}:${(f.lineNumber ?? 0) + 1}` : ''}`, parent: n.parent });
    }
    (d.cpuProfile?.samples ?? []).forEach((s, i) => { const dt = d.timeDeltas?.[i] ?? 0; clock += dt; samples.push({ ts: clock, node: s, dt: Math.max(0, dt) }); });
  }
  samples.sort((a, b) => a.ts - b.ts);

  const summary = (list: (readonly [number, number])[]) => {
    const kinds = new Map<string, number>();
    const self = new Map<string, number>();
    const own = new Map<string, number>();
    const native = new Map<string, number>();
    const incl = new Map<string, number>();
    let total = 0;
    for (const [a, b] of list) {
      total += b - a;
      // Tempo próprio por tipo: o intervalo mais fundo (o que começou por último) leva o trecho.
      const inside = typed.filter((s) => s.b > a && s.a < b);
      const cuts = [...new Set([a, b, ...inside.flatMap((s) => [s.a, s.b])])].filter((t) => t >= a && t <= b).toSorted((x, y) => x - y);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const m = (cuts[i]! + cuts[i + 1]!) / 2;
        const top = inside.filter((s) => s.a <= m && s.b >= m).toSorted((x, y) => (x.b - x.a) - (y.b - y.a))[0];
        let k = top?.k;
        if (!k) k = tasks.some((s) => s.a <= m && s.b >= m) ? 'outra tarefa da thread' : 'thread parada (GPU, compositor ou máquina)';
        kinds.set(k, (kinds.get(k) ?? 0) + (cuts[i + 1]! - cuts[i]!));
      }
      for (const s of samples) {
        if (s.ts < a || s.ts >= b) continue;
        const n = nodes.get(s.node);
        if (!n || /^\((idle|program|root)\)/.test(n.fn)) continue;
        self.set(n.fn, (self.get(n.fn) ?? 0) + s.dt);
        // Primeira função do jogo na pilha (quem chamou o trabalho do Pixi).
        let p: typeof n | undefined = n;
        while (p && !/ (src|scripts)\//.test(p.fn)) p = p.parent ? nodes.get(p.parent) : undefined;
        if (p) own.set(p.fn, (own.get(p.fn) ?? 0) + s.dt);
        // Tempo com tudo o que a função chama (uma vez por pilha); "desenho" = o render do Pixi.
        const seen = new Set<string>();
        for (let q: typeof n | undefined = n; q; q = q.parent ? nodes.get(q.parent) : undefined) {
          if (/ src\//.test(q.fn)) seen.add(q.fn.replace(/ src\/render\//, ' '));
          else if (/^render |^_tick |^update deps/.test(q.fn)) seen.add(q.fn.startsWith('render ') ? 'desenho do Pixi (render)' : q.fn);
        }
        for (const k of seen) incl.set(k, (incl.get(k) ?? 0) + s.dt);
        // Trabalho nativo (canvas e textura): a pilha até a primeira função do jogo.
        if (/^(texImage2D|texSubImage2D|fillRect|drawImage|putImageData|getImageData|createElement)/.test(n.fn)) {
          const path = [n.fn];
          for (let q = n.parent ? nodes.get(n.parent) : undefined; q && path.length < 14; q = q.parent ? nodes.get(q.parent) : undefined) {
            if (/ src\//.test(q.fn)) path.push(q.fn.replace(/ src\/render\//, ' '));
          }
          const key = path.slice(0, 4).join(' ← ');
          native.set(key, (native.get(key) ?? 0) + s.dt);
        }
      }
    }
    const top = (m: Map<string, number>, n: number) => [...m].toSorted((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => ({ onde: k, ms: Math.round(v / list.length / 10) / 100, parte: `${Math.round((100 * v) / total)}%` }));
    return { quadros: list.length, msPorQuadro: Math.round(total / list.length / 10) / 100, porTipo: top(kinds, 8), funcoes: top(self, 25), doJogo: top(own, 15), nativas: top(native, 12), inclusivo: top(incl, 30) };
  };
  const slow = frames.filter(([a, b]) => b - a > SLOW * 1000);
  const worst = frames.toSorted((x, y) => (y[1] - y[0]) - (x[1] - x[0])).slice(0, Math.max(1, Math.floor(frames.length / 100)));
  // Quantos quadros lentos têm cada causa dentro deles (pelo menos 4 ms).
  const has = (name: RegExp, [a, b]: readonly [number, number]) => spans.filter((s) => name.test(s.name) && s.b > a && s.a < b).reduce((t, s) => t + Math.min(b, s.b) - Math.max(a, s.a), 0) >= 4000;
  const out = {
    view: `${width}x${height}`, quadros: frames.length, lentos: slow.length,
    lentosCom: { coletaDeLixo: slow.filter((f) => has(/^(MajorGC|MinorGC|V8\.GC|BlinkGC)/, f)).length, simulacao: slow.filter((f) => has(/^HandlePostMessage$/, f)).length, layoutOuPintura: slow.filter((f) => has(/^(UpdateLayoutTree|Layout|Paint|PrePaint|Commit)$/, f)).length },
    todos: summary(frames), acima: summary(slow), piores1pct: summary(worst),
  };
  writeFileSync(`${outDir('logs')}/trace-${width}.json`, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1));
}
void main();
