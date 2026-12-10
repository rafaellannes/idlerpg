import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import type { BrowserCommand } from 'vitest/node';
import { defineConfig } from 'vitest/config';

/**
 * Dois projetos:
 *  - unit: simulação, UI com happy-dom, dados e scripts (rápido, roda em qualquer máquina);
 *  - browser: Chromium de verdade (tests/browser), para o que só o navegador mostra: arena PixiJS com os efeitos,
 *    layout com o CSS real (transbordo, botões cobertos);
 *  - browser-toque: o mesmo Chromium como celular (toque ligado), para os gestos de dedo de verdade (tests/browser-toque).
 *    O clique pelo DOM (element.click()) deixou passar o defeito R1 da reauditoria: aqui o toque é o do Playwright. Usa o Chromium do Playwright que já está na máquina
 *    (o mesmo dos scripts de captura); CHROME no ambiente troca o executável.
 */
const chrome = process.env.CHROME ?? join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');

/** Toque de dedo de verdade (Playwright `locator.tap()`, com o contexto em modo toque) num seletor da página testada. */
const tap: BrowserCommand<[selector: string]> = async (ctx, selector) => {
  await ctx.iframe.locator(selector).first().tap();
};

export default defineConfig({
  test: {
    testTimeout: 60000,
    coverage: {
      provider: 'v8',
      include: ['src/sim/**', 'src/persist/**', 'src/ui/**'],
    },
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
          exclude: ['tests/browser/**', 'tests/browser-toque/**'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'browser',
          include: ['tests/browser/**/*.test.ts', 'tests/browser/**/*.test.tsx'],
          testTimeout: 120000,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({ launchOptions: existsSync(chrome) ? { executablePath: chrome } : {} }),
            instances: [{ browser: 'chromium', viewport: { width: 1280, height: 720 } }],
            screenshotFailures: false,
          },
        },
      },
      {
        test: {
          name: 'browser-toque',
          include: ['tests/browser-toque/**/*.test.ts', 'tests/browser-toque/**/*.test.tsx'],
          testTimeout: 120000,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              launchOptions: existsSync(chrome) ? { executablePath: chrome } : {},
              contextOptions: { hasTouch: true, isMobile: true },
            }),
            instances: [{ browser: 'chromium', viewport: { width: 360, height: 780 } }],
            screenshotFailures: false,
            commands: { tap },
          },
        },
      },
    ],
  },
});
