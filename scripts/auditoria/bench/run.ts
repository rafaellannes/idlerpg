/**
 * Auditoria: roda o banco de FPS (scripts/auditoria/bench/fps.html) no Chromium com o servidor de desenvolvimento do Vite.
 * Uso: npx tsx scripts/auditoria/bench/run.ts   → <AUDIT_OUT>/logs/11-fps.json e capturas <AUDIT_OUT>/screens/fps-*.png
 * Mede sem limitação de CPU e com CPU 4× mais lenta (aproxima notebook i5 com GPU integrada; não substitui o aparelho).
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
  try {
    for (const cpu of [1, 4]) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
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
      for (const [sc, n] of [['normal', 0], ['horda', 200], ['pico', 200]] as const) {
        const r = await page.evaluate(([s, k]) => window.auditBench.run(s, k, 10000), [sc, n] as const);
        await page.screenshot({ path: `${outDir('screens')}/fps-${sc}-cpu${cpu}x.png` });
        out.push({ cpuThrottle: cpu, gl, ...(r as Record<string, unknown>), errors: errors.splice(0) });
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
  writeFileSync(`${outDir('logs')}/11-fps.json`, JSON.stringify(out, null, 2));
}
void main();
