// Capturas do jogo de verdade (?test=1) para o arranjo baixo e os avisos: em cada caso, abre (ou não) uma tela, põe o
// aviso mais longo pela própria loja de avisos da interface (mesmo módulo do app no servidor do Vite) e mede se ele cruza
// o retângulo central da arena, a janela aberta ou outro grupo do HUD.
// Uso: node baixo-capturas.cjs <raiz> <saida.json> <pasta das capturas> [porta]
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, saida, capturas, portaArg] = process.argv.slice(2);
const porta = Number(portaArg || 5293);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// [largura, altura, densidade, tela aberta ou '', aviso]
const CASOS = process.env.SO_RETRATO ? [[360, 780, 2, 'talents', 'tip'], [360, 780, 2, '', 'tip'], [390, 844, 3, '', 'tip']] : process.env.SO_ERROS ? [[1366, 641, 1, '', 'tip'], [1440, 900, 1, 'maps', 'gift'], [1440, 900, 1, 'talents', 'tip'], [1366, 641, 1, 'maps', 'tip'], [360, 780, 2, 'talents', 'tip'], [844, 390, 2, 'inventory', 'gift'], [1440, 900, 1, '', 'tip']] : [
  [1366, 641, 1, '', 'tip'], [1366, 641, 1, '', 'gift'], [1280, 720, 1, '', 'gift'], [1440, 900, 1, '', 'tip'],
  [1920, 1080, 1, '', 'gift'], [844, 390, 2, '', 'gift'], [360, 780, 2, '', 'tip'],
  [1440, 900, 1, 'maps', 'gift'], [1440, 900, 1, 'talents', 'tip'], [1366, 641, 1, 'maps', 'tip'],
  [360, 780, 2, 'maps', 'gift'], [360, 780, 2, 'talents', 'tip'], [844, 390, 2, 'inventory', 'gift'],
];
const GRUPOS = ['.heroi', '.zona', '.direita', '.cronica', '.bloco', '.g-vida', '.g-furia', '.g-mana', '.dock', '.guia-balao', '.hud-raiz .death-card'];
const JANELA = ['.tela-topo > *', '.tela-corpo', '.tela-heroi .trilho'];

(async () => {
  const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
  const server = await createServer({ root: raiz, logLevel: 'error', server: { port: porta, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const out = [];
  try {
    for (const [w, h, dpr, tela, aviso] of CASOS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      const erros = [];
      page.on('pageerror', (e) => erros.push(String(e.message).slice(0, 60)));
      await page.addInitScript({ content: "window.addEventListener('error', (e) => { (window.__erros ||= []).push(e.message + ' @' + (window.__fase || '')); });" });
      await page.goto(`http://localhost:${porta}/?test=1&seed=12345`);
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
      await page.getByRole('button', { name: 'Novo herói' }).click();
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      await page.evaluate(async () => {
        await window.__TEST__.send({ type: 'skipOnboarding' });
        await window.__TEST__.send({ type: 'lab', what: 'levels' });
        await window.__TEST__.advance(300);
      });
      await sleep(1200);
      await page.evaluate(() => { window.__fase = 'aviso'; });
      await page.evaluate(async ({ tela, aviso }) => {
        const nav = await import('/src/ui/nav.ts');
        const toasts = await import('/src/ui/toasts.ts');
        if (tela) nav.openWindow.value = tela;
        toasts.toastList.value = [aviso === 'tip'
          ? { id: 901, key: 'tip.idleAuto', kind: 'tip', params: { n: 3 }, until: Date.now() + 600000 }
          : { id: 902, key: 'toast.gotChainGift', kind: 'good', params: { zone: 'z1', id: 'brutality' }, until: Date.now() + 600000 }];
      }, { tela, aviso });
      await sleep(900);
      const m = await page.evaluate(({ grupos, janela }) => {
        const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
        const box = (e) => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
        const cruza = (a, c) => Math.min(a.r, c.r) - Math.max(a.l, c.l) > 0 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 0;
        const avisos = [...document.querySelectorAll('.toast')].filter(vis).map(box);
        const arena = document.querySelector('.mundo .arena-host, .mundo canvas, .mundo');
        const a = box(arena);
        const centro = { l: a.l + (a.r - a.l) / 4, r: a.r - (a.r - a.l) / 4, t: a.t + (a.b - a.t) / 4, b: a.b - (a.b - a.t) / 4 };
        const aberta = !!document.querySelector('.tela-heroi');
        const pecas = (aberta ? janela : grupos).flatMap((s) => [...document.querySelectorAll(s)].filter(vis).map((e) => ({ s, c: box(e) })));
        return {
          k: getComputedStyle(document.documentElement).getPropertyValue('--k'),
          classes: document.documentElement.className,
          avisos,
          noCentro: aberta ? null : avisos.filter((v) => cruza(v, centro)).length,
          cobre: avisos.flatMap((v) => pecas.filter((p) => cruza(v, p.c)).map((p) => p.s)),
        };
      }, { grupos: GRUPOS, janela: JANELA });
      let axe = null;
      if (process.env.AXE) {
        await page.addScriptTag({ content: fs.readFileSync(process.env.AXE, 'utf8') });
        axe = await page.evaluate(async () => {
          const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
          return r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
        });
      }
      const nome = `${tela || 'hud'}-${w}x${h}@${dpr}-${aviso}.png`;
      await page.screenshot({ path: path.join(capturas, nome) });
      const ev = await page.evaluate(() => window.__erros || []);
      out.push({ caso: nome, ...m, erros: [...erros, ...ev], axe });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const r of out) console.log(`${r.caso} k=${r.k} [${r.classes}] avisos=${r.avisos.length} noCentro=${r.noCentro} cobre=[${r.cobre.join(', ')}] erros=${r.erros.length} axe=${JSON.stringify(r.axe)}`);
})().catch((e) => { console.error(e); process.exit(1); });
