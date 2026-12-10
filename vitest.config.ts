import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

/**
 * Dois projetos:
 *  - unit: simulação, UI com happy-dom, dados e scripts (rápido, roda em qualquer máquina);
 *  - browser: Chromium de verdade (tests/browser), para o que só o navegador mostra: arena PixiJS com os efeitos,
 *    layout com o CSS real (transbordo, botões cobertos). Usa o Chromium do Playwright que já está na máquina
 *    (o mesmo dos scripts de captura); CHROME no ambiente troca o executável.
 */
const chrome = process.env.CHROME ?? join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');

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
          exclude: ['tests/browser/**'],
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
    ],
  },
});
