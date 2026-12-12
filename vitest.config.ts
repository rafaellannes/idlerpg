import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import type { CDPSession } from 'playwright';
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

/**
 * Fim do último toque (relógio do Node, onde os comandos rodam). Dois toques no mesmo ponto dentro da janela de duplo
 * toque do Chromium viram `click` com detail 2 e `dblclick`, mesmo vindo de testes diferentes: o último toque de um teste
 * se juntava ao primeiro do seguinte (a carta não abria e a peça era equipada; reproduzido 3 de 3, F8, 2026-12-10).
 */
let lastTouch = 0;
const TOUCH_GAP_MS = 650;

/** Espera a janela de duplo toque passar desde o último toque (chamado antes de cada teste de toque, `tests/browser-toque/setup.ts`). */
const touchGap: BrowserCommand<[]> = async () => {
  const wait = lastTouch + TOUCH_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
};

/** Toque de dedo de verdade (Playwright `locator.tap()`, com o contexto em modo toque) num seletor da página testada. */
const tap: BrowserCommand<[selector: string]> = async (ctx, selector) => {
  await ctx.iframe.locator(selector).first().tap();
  lastTouch = Date.now();
};

/** Toque de dedo num ponto do elemento (`x`, `y` a partir do canto dele): por exemplo, no fundo fora de uma janela. */
const tapAt: BrowserCommand<[selector: string, x: number, y: number]> = async (ctx, selector, x, y) => {
  await ctx.iframe.locator(selector).first().tap({ position: { x, y } });
  lastTouch = Date.now();
};

/**
 * Pedidos que nunca terminam (a rota do Playwright segura e não responde): uma imagem apontada para esse endereço fica
 * "carregando" de verdade, como um ícone que chega tarde com a máquina ocupada. Imagem quebrada ou sem `src` não serve:
 * o Chromium desenha essas de outro jeito.
 */
const holdRequests: BrowserCommand<[pattern: string]> = async (ctx, pattern) => {
  await ctx.page.route(pattern, () => undefined);
};

/** Botão do mouse apertado e segurado em cima do elemento (o estado :active, para medir a peça "apertada"). */
const pressHold: BrowserCommand<[selector: string]> = async (ctx, selector) => {
  await ctx.iframe.locator(selector).first().hover();
  await ctx.page.mouse.down();
};

/** Solta o botão do mouse de `pressHold`. */
const pressRelease: BrowserCommand<[]> = async (ctx) => {
  await ctx.page.mouse.up();
};

/** Tira a rota de `holdRequests`: com rota ligada o Playwright desliga o cache da página, o que atrasaria os testes seguintes. */
const releaseRequests: BrowserCommand<[pattern: string]> = async (ctx, pattern) => {
  await ctx.page.unroute(pattern);
};

/** CPU mais lenta (Chromium, por CDP), para reproduzir a máquina carregada nos testes de toque; 1 volta ao normal. */
const throttle: BrowserCommand<[rate: number]> = async (ctx, rate) => {
  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await cdp.detach();
};

/**
 * Dedo parado sobre o seletor por `ms` antes de soltar (toque lento, sem mexer), pelo CDP. A espera é a do Node: a página
 * vê de 10 a 30 ms a mais, e bem mais com a máquina carregada. Perto de um limiar da página (o toque lento de 450 ms
 * contra os 500 do modo Marcar), use o gesto em partes (`touchDown`, `touchUp`) com o relógio da página.
 */
const touchHold: BrowserCommand<[selector: string, ms: number]> = async (ctx, selector, ms) => {
  const box = await ctx.iframe.locator(selector).first().boundingBox();
  if (!box) throw new Error(`sem caixa: ${selector}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await new Promise((r) => setTimeout(r, ms));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  lastTouch = Date.now();
  await cdp.detach();
};

/**
 * Gesto de dedo em partes (CDP): apertar, andar e soltar são comandos separados, e o teste passa o tempo entre eles no
 * relógio da página (setTimeout falso da vitest). O tempo do dedo parado não depende da espera do Node, que atrasa com a
 * máquina carregada: com `touchHold`, um toque lento de "450 ms" chegava à página com 460–476 ms parado e, com o Node
 * ocupado, passava dos 500 que entram no modo Marcar (falha instável do Equipamento).
 */
let gesture: { cdp: CDPSession; x: number; y: number } | null = null;

/** Dedo encosta no centro do seletor e fica. */
const touchDown: BrowserCommand<[selector: string]> = async (ctx, selector) => {
  if (gesture) throw new Error('já há um dedo na tela');
  const box = await ctx.iframe.locator(selector).first().boundingBox();
  if (!box) throw new Error(`sem caixa: ${selector}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  gesture = { cdp, x, y };
};

/** O dedo na tela anda até o centro do seletor, em 8 passos. */
const touchMoveTo: BrowserCommand<[selector: string]> = async (ctx, selector) => {
  const g = gesture;
  if (!g) throw new Error('sem dedo na tela');
  const box = await ctx.iframe.locator(selector).first().boundingBox();
  if (!box) throw new Error(`sem caixa: ${selector}`);
  const x1 = box.x + box.width / 2;
  const y1 = box.y + box.height / 2;
  for (let i = 1; i <= 8; i++) {
    await g.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: g.x + ((x1 - g.x) * i) / 8, y: g.y + ((y1 - g.y) * i) / 8 }] });
  }
  g.x = x1;
  g.y = y1;
};

/** O dedo na tela sai. */
const touchUp: BrowserCommand<[]> = async () => {
  const g = gesture;
  if (!g) throw new Error('sem dedo na tela');
  gesture = null;
  await g.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  lastTouch = Date.now();
  await g.cdp.detach();
};

/**
 * Node ocupado: espera `afterMs` e prende o laço de eventos por `ms` (laço sem pausa). É a máquina carregada do lado de
 * cá: os dois projetos de navegador rodam no mesmo Node, e um temporizador dele (a espera de `touchHold`) dispara atrasado.
 */
const nodeBusy: BrowserCommand<[afterMs: number, ms: number]> = async (_ctx, afterMs, ms) => {
  if (afterMs > 0) await new Promise((r) => setTimeout(r, afterMs));
  const end = Date.now() + ms;
  while (Date.now() < end) { /* ocupado */ }
};

/** Arrasto de dedo: segura `holdMs` sobre `from`, anda em passos até `to` e solta (pelo CDP). */
const touchDrag: BrowserCommand<[from: string, to: string, holdMs: number]> = async (ctx, from, to, holdMs) => {
  const a = await ctx.iframe.locator(from).first().boundingBox();
  const b = await ctx.iframe.locator(to).first().boundingBox();
  if (!a || !b) throw new Error(`sem caixa: ${from} ou ${to}`);
  const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, x1 = b.x + b.width / 2, y1 = b.y + b.height / 2;
  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  await new Promise((r) => setTimeout(r, holdMs));
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 8, y: y0 + ((y1 - y0) * i) / 8 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  lastTouch = Date.now();
  await cdp.detach();
};

/**
 * O que os testes de navegador carregam, pré-empacotado antes da rodada. O que o Vite só descobre no meio (o `idb`, pelo
 * worker; o `pixi.js`, por `import()`) faz ele pré-empacotar de novo e recarregar a página: "Failed to fetch dynamically
 * imported module" e "iframe did not become ready". Pacote novo entra aqui (`tests/deps-navegador.test.ts` cobra).
 */
const browserDeps = ['@preact/signals', 'idb', 'pixi.js', 'preact', 'preact/hooks', 'preact/jsx-dev-runtime', 'zod'];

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
        optimizeDeps: { include: browserDeps },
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
            // imagens presas carregando (tests/browser/caixas-imagem.test.tsx)
            commands: { holdRequests, releaseRequests, pressHold, pressRelease },
          },
        },
      },
      {
        optimizeDeps: { include: browserDeps },
        test: {
          name: 'browser-toque',
          include: ['tests/browser-toque/**/*.test.ts', 'tests/browser-toque/**/*.test.tsx'],
          setupFiles: ['tests/browser-toque/setup.ts'],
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
            commands: { tap, tapAt, holdRequests, releaseRequests, throttle, touchHold, touchDrag, touchGap, nodeBusy, touchDown, touchMoveTo, touchUp },
          },
        },
      },
    ],
  },
});
