import { beforeEach } from 'vitest';
import { commands } from 'vitest/browser';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Espera a janela de duplo toque do Chromium passar desde o último toque (vitest.config.ts). */
    touchGap: () => Promise<void>;
  }
}

/**
 * Cada teste de toque começa sem um toque recente: o último toque do teste anterior, no mesmo ponto, se juntava ao
 * primeiro deste e virava duplo toque (`dblclick`), o que equipava a peça em vez de abrir a carta (falha instável).
 */
beforeEach(async () => {
  await commands.touchGap();
});
