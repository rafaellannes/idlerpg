/**
 * Auditoria: roda o banco de FPS (scripts/auditoria/bench/fps.html) no Chromium com o servidor de desenvolvimento do Vite.
 * Uso: npx tsx scripts/auditoria/bench/run.ts   → <AUDIT_OUT>/logs/11-fps.json e capturas <AUDIT_OUT>/screens/fps-*.png
 * Mede sem limitação de CPU e com CPU 4× mais lenta (aproxima notebook i5 com GPU integrada; não substitui o aparelho).
 * `BENCH_CPU=4` mede só a CPU 4× (padrão "1,4"); `BENCH_SCENES=pico` só os cenários da lista ("regra": o pico com a regra Inferno; "ruina": o pico com as explosões em cadeia da árvore e a Ruína em Cadeia; "votos": o pico com os 5 Votos, a Pira e cadeias de 8 elos); `BENCH_OUT=nome` grava em logs/<nome>.json em vez de 11-fps.json; `BENCH_VIEW=360x780` mede nesse tamanho de janela (padrão 1440x900).
 * Precisa da GPU livre: com outro programa segurando a VRAM perto do limite (ComfyUI ocioso com o modelo carregado,
 * ~10 de 11 GB), os quadros com a CPU 4× passam de 100 ms e a medida não vale (docs/auditoria/2026-12-10-efeitos/EFEITOS.md,
 * seção R7). Uma medição por vez (porta 4320); com a máquina ocupada por outras sessões, use a mediana de 3 rodadas.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { outDir } from '../out';

const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');

async function main(): Promise<void> {
  const server = await createServer({ server: { port: 4320, strictPort: true }, logLevel: 'warn' });
  await server.listen();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--disable-frame-rate-limit'] });
  const out: Record<string, unknown>[] = [];
  const [width, height] = (process.env.BENCH_VIEW ?? '1440x900').split('x').map(Number) as [number, number];
  try {
    for (const cpu of (process.env.BENCH_CPU ?? '1,4').split(',').map(Number)) {
      const ctx = await browser.newContext({ viewport: { width, height } });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      // 1ª visita: o Vite otimiza as dependências e recarrega a página; aquece antes de medir.
      await page.goto('http://localhost:4320/scripts/auditoria/bench/fps.html');
      await page.waitForTimeout(8000);
      await page.goto('http://localhost:4320/scripts/auditoria/bench/fps.html');
      await page.waitForFunction(() => !!window.auditBench, null, { timeout: 60000 });
      await page.waitForTimeout(1000);
      const gl = await page.evaluate(() => {
        const c = document.createElement('canvas').getContext('webgl');
        const ext = c?.getExtension('WEBGL_debug_renderer_info');
        return ext && c ? String(c.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'sem WebGL';
      });
      const only = process.env.BENCH_SCENES?.split(',');
      for (const [sc, n] of ([['normal', 0], ['horda', 200], ['pico', 200], ['regra', 200], ['ruina', 200], ['votos', 200]] as const).filter(([name]) => !only || only.includes(name))) {
        const r = await page.evaluate(([s, k]) => window.auditBench.run(s, k, 10000), [sc, n] as const);
        await page.screenshot({ path: `${outDir('screens')}/fps-${sc}-cpu${cpu}x-${width}.png` });
        out.push({ cpuThrottle: cpu, view: `${width}x${height}`, gl, ...(r as Record<string, unknown>), errors: errors.splice(0) });
        console.log(JSON.stringify(out[out.length - 1]));
        await page.reload();
        await page.waitForFunction(() => !!window.auditBench, null, { timeout: 60000 });
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  writeFileSync(`${outDir('logs')}/${process.env.BENCH_OUT ?? '11-fps'}.json`, JSON.stringify(out, null, 2));
}
void main();
