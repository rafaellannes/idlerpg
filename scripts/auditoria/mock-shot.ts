/**
 * Auditoria: captura dos mocks HTML estáticos de uma pasta em 1440×900 e 360×780 (página inteira no celular).
 *   npx tsx scripts/auditoria/mock-shot.ts docs/auditoria/<data>/mocks   → <AUDIT_OUT>/screens/mock-<nome>-<largura>.png
 * Com MOCK_FULL=1, captura a página inteira também em 1440 (quadros mais altos que a tela).
 */
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { outDir } from './out';

const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const dir = process.argv[2];

async function main(): Promise<void> {
  if (!dir) throw new Error('Uso: npx tsx scripts/auditoria/mock-shot.ts <pasta-dos-mocks>');
  const screens = outDir('screens');
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.html'))) {
      for (const [w, h] of [[1440, 900], [360, 780]] as const) {
        const page = await browser.newPage({ viewport: { width: w, height: h } });
        await page.goto(pathToFileURL(resolve(dir, f)).href);
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${screens}/mock-${f.replace('.html', '')}-${w}.png`, fullPage: w === 360 || process.env.MOCK_FULL === '1' });
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
void main();
