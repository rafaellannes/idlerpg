/**
 * Auditoria — memória depois de 10 min de jogo real e aba em segundo plano (RNF-04 e RNF-09). Não altera o jogo.
 * Uso: npm run build && npx tsx scripts/auditoria/perf-mem.ts [minutos=10]  → <AUDIT_OUT>/logs/13-memoria.json
 *
 * - Modo normal (tempo real, save no IndexedDB), 1440×900, Chromium do Playwright com perfil próprio.
 * - A cada minuto: heap JS da página (CDP), memória do sistema operacional de cada processo do Chromium deste perfil
 *   (navegador, GPU e renderizador, pelo Win32_Process), e FPS da página numa janela de 5 s.
 * - No fim: a aba vai para segundo plano por 60 s (outra aba na frente); compara os ticks do save antes e depois
 *   (a simulação deveria seguir, RNF-09) e o FPS ao voltar.
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { preview } from 'vite';
import { outDir } from './out';

const MIN = Number(process.argv[2] ?? 10);
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function osMemory(profile: string): { totalMB: number; byType: Record<string, number> } {
  const marker = profile.split('\\').pop()!;
  const ps = `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${marker}*' } | ForEach-Object { $t = if ($_.CommandLine -match '--type=([a-z-]+)') { $Matches[1] } else { 'browser' }; '{0};{1}' -f $t, $_.WorkingSetSize }`;
  const out = execSync(`powershell -NoProfile -Command "${ps.replace(/"/g, '\\"')}"`, { encoding: 'utf8' });
  const byType: Record<string, number> = {};
  for (const line of out.trim().split(/\r?\n/)) {
    const [t, ws] = line.split(';');
    if (!t || !ws) continue;
    byType[t] = Math.round(((byType[t] ?? 0) + Number(ws) / 1048576) * 10) / 10;
  }
  return { totalMB: Math.round(Object.values(byType).reduce((a, b) => a + b, 0)), byType };
}

async function fps(page: Page, ms = 5000): Promise<{ mean: number; low1: number; maxMs: number }> {
  return page.evaluate((dur) => new Promise<{ mean: number; low1: number; maxMs: number }>((res) => {
    const d: number[] = [];
    let last = performance.now();
    const t0 = last;
    const loop = (now: number) => {
      d.push(now - last); last = now;
      if (now - t0 < dur) requestAnimationFrame(loop);
      else {
        const s = d.slice(1).toSorted((a, b) => a - b);
        const mean = s.reduce((a, b) => a + b, 0) / s.length;
        const w = s.slice(Math.floor(s.length * 0.99));
        res({ mean: Math.round(10000 / mean) / 10, low1: Math.round(10000 / (w.reduce((a, b) => a + b, 0) / w.length)) / 10, maxMs: Math.round(s[s.length - 1]! * 10) / 10 });
      }
    };
    requestAnimationFrame(loop);
  }), ms);
}

async function saveTick(page: Page): Promise<number | null> {
  return page.evaluate(() => new Promise<number | null>((res) => {
    const req = indexedDB.open('oathbrand');
    req.onsuccess = () => {
      const db = req.result;
      const store = [...db.objectStoreNames][0];
      if (!store) { res(null); return; }
      const g = db.transaction(store).objectStore(store).get('current');
      g.onsuccess = () => { const v = g.result as { state?: { tick?: number } } | undefined; db.close(); res(v?.state?.tick ?? null); };
      g.addEventListener('error', () => res(null));
    };
    req.addEventListener('error', () => res(null));
  }));
}

async function forceSave(page: Page): Promise<void> {
  await page.locator('nav.menu button[aria-label="Opções"]').click();
  await page.getByRole('button', { name: 'Salvar' }).first().click();
  await sleep(1500);
  await page.locator('.tela-heroi .fechar').click();
}

async function main(): Promise<void> {
  const server = await preview({ preview: { port: 4322, strictPort: true }, logLevel: 'warn' });
  const profile = mkdtempSync(join(tmpdir(), 'oathbrand-audit-mem-'));
  const ctx = await chromium.launchPersistentContext(profile, { executablePath: CHROME, headless: true, viewport: { width: 1440, height: 900 }, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-precise-memory-info'] });
  await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
  const page = ctx.pages()[0] ?? await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const samples: unknown[] = [];
  try {
    await page.goto('http://localhost:4322/');
    await page.getByRole('textbox', { name: 'Nome' }).fill('Memória');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
    const t0 = Date.now();
    for (let m = 0; m <= MIN; m++) {
      while (Date.now() - t0 < m * 60000) await sleep(1000);
      // Coleta forçada antes de ler: sem ela o heap é um serrote e uma amostra alta parece crescimento.
      await cdp.send('HeapProfiler.collectGarbage');
      const metrics = (await cdp.send('Performance.getMetrics')).metrics;
      const get = (n: string) => Math.round((metrics.find((x) => x.name === n)?.value ?? 0) / 1048576 * 10) / 10;
      const s = { minute: m, jsHeapUsedMB: get('JSHeapUsedSize'), jsHeapTotalMB: get('JSHeapTotalSize'), domNodes: metrics.find((x) => x.name === 'Nodes')?.value, os: osMemory(profile), fps: await fps(page) };
      samples.push(s);
      console.log(JSON.stringify(s));
    }
    // Aba em segundo plano: outra aba na frente por 60 s.
    await forceSave(page);
    const before = await saveTick(page);
    const other = await ctx.newPage();
    await other.goto('about:blank');
    await other.bringToFront();
    await sleep(500);
    const hiddenState = await page.evaluate(() => document.visibilityState);
    const tHidden = Date.now();
    await sleep(60000);
    const hiddenMs = Date.now() - tHidden;
    await page.bringToFront();
    await sleep(1500);
    await forceSave(page);
    const after = await saveTick(page);
    const back = await fps(page);
    const bg = { visibilityStateWhileHidden: hiddenState, hiddenMs, saveTickBefore: before, saveTickAfter: after, ticksAdvanced: before !== null && after !== null ? after - before : null,
      expectedTicks: Math.round((hiddenMs + 3000) / 100), fpsAfterReturn: back, os: osMemory(profile) };
    console.log(JSON.stringify(bg));
    writeFileSync(`${outDir('logs')}/13-memoria.json`, JSON.stringify({ minutes: MIN, samples, background: bg, errors }, null, 2));
  } finally {
    await ctx.close();
    await new Promise<void>((r) => server.httpServer.close(() => r()));
  }
}
void main();
