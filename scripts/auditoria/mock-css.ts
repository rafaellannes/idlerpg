/**
 * Protótipo de direção visual sobre o jogo de verdade: abre o build no meio de uma partida (modo de teste), injeta um
 * CSS de proposta (opcional) e captura a tela, para comparar antes e depois sem mexer no código do jogo. Também salva o
 * mapa do HUD (classe e posição de cada peça visível) para escrever o CSS com precisão.
 *
 * Uso: npm run build && npx tsx scripts/auditoria/mock-css.ts <nome> [css] [larguras=1440,360] [janela]
 * Saída: $AUDIT_OUT/screens/mock-<nome>-<largura>.png e $AUDIT_OUT/ui/mapa-hud-<largura>.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { outDir } from './out';

const [name = 'atual', cssPath, widthsArg = '1440,360', windowLabel] = process.argv.slice(2);
const WIDTHS = widthsArg.split(',').map(Number);
const HEIGHT: Record<number, number> = { 360: 780, 768: 1024, 1440: 900 };
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const SHOTS = outDir('screens');
const UI = outDir('ui');
const css = cssPath && cssPath !== '-' ? readFileSync(cssPath, 'utf8') : '';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const server = await preview({ preview: { port: 4322, strictPort: true, open: false }, logLevel: 'warn' });
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    for (const w of WIDTHS) {
      const mobile = w <= 400;
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] ?? 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      await page.goto('http://localhost:4322/?test=1&seed=12345');
      await page.waitForFunction(() => window.__TEST__?.ready(), null, { timeout: 30000 });
      await page.getByRole('textbox', { name: 'Nome' }).fill('Isolde');
      await page.getByRole('button', { name: 'Criar herói' }).click();
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
      await page.evaluate(() => window.__TEST__!.advance(300));
      await page.evaluate(() => { const T = window.__TEST__!; T.send({ type: 'lab', what: 'levels' }); T.send({ type: 'lab', what: 'levels' }); T.send({ type: 'lab', what: 'materials' }); });
      await page.evaluate(() => window.__TEST__!.advance(620));
      await sleep(700);
      if (windowLabel) {
        await page.locator(`nav.menu button[aria-label="${windowLabel}"]`).click();
        await page.locator('.janela').waitFor({ timeout: 3000 });
      }
      if (css) await page.addStyleTag({ content: css });
      await sleep(500);
      await page.screenshot({ path: join(SHOTS, `mock-${name}-${w}.png`) });
      const map = await page.evaluate(() => {
        const out: { cls: string; tag: string; x: number; y: number; w: number; h: number; text: string }[] = [];
        const root = document.querySelector('.hud-raiz') ?? document.querySelector('#app');
        for (const el of root ? [...root.querySelectorAll(':scope > *, :scope > * > *')] : []) {
          const b = el.getBoundingClientRect();
          if (b.width < 2 || b.height < 2) continue;
          out.push({ cls: el.className.toString(), tag: el.tagName.toLowerCase(), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60) });
        }
        return out;
      });
      writeFileSync(join(UI, `mapa-hud-${w}.json`), JSON.stringify(map, null, 1));
      console.log(`${w}px: mock-${name}-${w}.png, ${map.length} peças no mapa`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    await new Promise<void>((res) => server.httpServer.close(() => res()));
  }
}

await main();
