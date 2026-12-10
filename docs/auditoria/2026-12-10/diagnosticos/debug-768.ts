/** Auditoria: em 768×1024, que elemento recebe o clique no primeiro item da bolsa? (npx tsx audit/debug-768.ts) */
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
async function main(): Promise<void> {
  const server = await preview({ preview: { port: 4321, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ executablePath: CHROME });
  const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/?test=1&seed=12345');
  await page.waitForFunction(() => (window as unknown as { __TEST__?: { ready(): boolean } }).__TEST__?.ready());
  await page.getByRole('textbox', { name: 'Nome' }).fill('Isolde');
  await page.getByRole('button', { name: 'Novo herói' }).click();
  await page.waitForSelector('.arena-carregando', { state: 'detached' });
  await page.evaluate(() => (window as unknown as { __TEST__: { advance(n: number): void } }).__TEST__.advance(2500));
  await page.waitForTimeout(800);
  await page.locator('nav.menu button[aria-label="Inventário"]').click();
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const out: string[] = [];
    for (const sel of ['.grid.bolsa button.slot:not(.slot-empty)', '.boneco button.slot']) {
      const el = document.querySelector(sel);
      if (!el) { out.push(`${sel}: não achou`); continue; }
      const b = el.getBoundingClientRect();
      const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      const desc = (e: Element | null) => e ? `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}` : 'null';
      const chain: string[] = [];
      for (let e: Element | null = top; e && chain.length < 6; e = e.parentElement) chain.push(desc(e));
      out.push(`${sel} em ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)} → topo: ${chain.join(' < ')}`);
    }
    return out;
  });
  console.log(r.join('\n'));
  await page.locator('.grid.bolsa button.slot:not(.slot-empty)').first().click({ timeout: 3000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'audit/screens/inventario-768-dica-diagnostico.png' });
  const eq = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.trim() === 'Equipar');
    if (!b) return 'sem botão Equipar';
    const r = b.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return `Equipar em ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} (janela ${innerWidth}x${innerHeight}) -> topo: ${top?.tagName}.${top ? [...top.classList].join('.') : ''} "${top?.textContent?.slice(0, 40)}"`;
  });
  console.log(eq);
  await page.getByRole('button', { name: 'Equipar', exact: true }).first().click({ timeout: 3000 })
    .catch((e: Error) => console.log('clique Equipar:', e.message.split('\n').slice(0, 14).join(' | ')));
  await browser.close();
  await new Promise<void>((res) => server.httpServer.close(() => res()));
}
void main();
