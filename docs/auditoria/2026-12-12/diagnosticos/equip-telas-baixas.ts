/**
 * Reauditoria 2026-12-12: o boneco do Equipamento nas telas baixas de computador.
 * Mede a altura do boneco, o menor espaço de peça e se Defesa aparece, em 6 tamanhos de janela, com o jogo de teste.
 * Rodar depois de `npm run build`: `npx tsx docs/auditoria/2026-12-12/diagnosticos/equip-telas-baixas.ts`
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const OUT = 'docs/auditoria/2026-12-12';
const SIZES: [number, number][] = [[1440, 900], [1366, 768], [1280, 720], [1280, 800], [1024, 768], [1536, 864]];
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');

async function main(): Promise<void> {
  mkdirSync(`${OUT}/screens/equip-baixo`, { recursive: true });
  const server = await preview({ preview: { port: 4321, strictPort: true, open: false }, logLevel: 'warn' });
  const browser = await chromium.launch({ executablePath: CHROME });
  const out: Record<string, unknown> = {};
  try {
    for (const [w, h] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      await page.goto('http://localhost:4321/?test=1&seed=5');
      await page.getByRole('textbox', { name: 'Nome' }).fill('Medida');
      await page.getByRole('button', { name: 'Criar herói' }).click();
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
      await page.locator('nav.menu button[aria-label="Equipamento"]').click();
      await page.locator('.boneco').waitFor({ timeout: 5000 });
      await page.waitForTimeout(400);
      out[`${w}x${h}`] = await page.evaluate(() => {
        const b = document.querySelector('.boneco')!.getBoundingClientRect();
        const pecas = [...document.querySelectorAll<HTMLElement>('.boneco .peca')].map((p) => p.getBoundingClientRect());
        const menor = Math.min(...pecas.map((r) => Math.min(r.width, r.height)));
        const nums = [...document.querySelectorAll<HTMLElement>('.numeros > *')].map((n) => {
          const r = n.getBoundingClientRect();
          const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
          const topo = document.elementFromPoint(cx, cy);
          return { texto: n.textContent?.trim().slice(0, 24), visivel: !!topo && n.contains(topo) };
        });
        return { bonecoAltura: Math.round(b.height), menorPeca: Math.round(menor), numeros: nums };
      });
      await page.screenshot({ path: `${OUT}/screens/equip-baixo/equipamento-${w}x${h}.png` });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await new Promise<void>((r) => server.httpServer.close(() => r()));
  }
  writeFileSync(`${OUT}/logs/equip-telas-baixas.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
}

void main();
