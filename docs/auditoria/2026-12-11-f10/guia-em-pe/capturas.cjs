// Capturas do jogo de verdade (?test=1) do celular em pé com o balão do guia e um aviso ao mesmo tempo (pedido da
// coordenação, F10): heroína nova com o guia ligado, joga até o guia "Item novo" aparecer, põe a dica pela loja de avisos
// da interface e mede o que está à vista, quanto da arena fica coberto e se algo entra na faixa da sala (onde a heroína
// anda). Depois tira o aviso (o balão volta) e abre a dica longa cortada em duas linhas.
// Uso: node guia-retrato.cjs <raiz> <saida.json> <pasta das capturas> [porta]   (AXE=<axe.min.js> roda o axe)
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, saida, capturas, portaArg] = process.argv.slice(2);
const porta = Number(portaArg || 5294);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CASOS = [[360, 780, 2], [768, 1024, 2]];

const medir = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false; } return true; };
  const sobra = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const arena = document.querySelector('.mundo').getBoundingClientRect();
  // a sala em escala inteira pela altura (fitViewport 'pan'): a heroína anda nela toda
  const esc = Math.max(1, Math.min(Math.floor(arena.height / 192), Math.floor(arena.width / (320 * 0.55))));
  const oy = Math.max(0, Math.round((arena.height / esc - 192) / 2)) * esc;
  const sala = { left: arena.left, right: arena.right, top: arena.top + oy, bottom: arena.top + oy + 192 * esc };
  const vistos = ['.guia-balao', '.toast'].filter((s) => { const e = document.querySelector(s); return e && vis(e); });
  const caixa = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
  const rects = vistos.map((s) => document.querySelector(s).getBoundingClientRect());
  const texto = document.querySelector('.toast .toast-texto');
  const lh = texto ? parseFloat(getComputedStyle(texto).lineHeight) : 0;
  return {
    vistos, caixas: Object.fromEntries(vistos.map((s) => [s, caixa(s)])),
    arena: { t: Math.round(arena.top), b: Math.round(arena.bottom) }, sala: { t: Math.round(sala.top), b: Math.round(sala.bottom) },
    coberturaArena: +(rects.reduce((s, r) => s + sobra(r, arena), 0) / (arena.width * arena.height)).toFixed(3),
    naSala: vistos.filter((_, i) => sobra(rects[i], sala) > 0.5),
    dockTop: Math.round(document.querySelector('.dock').getBoundingClientRect().top),
    linhasAviso: texto ? Math.round(texto.querySelector('.toast-linhas').getBoundingClientRect().height / lh) : null,
    botao: document.querySelector('.toast .btn')?.innerText ?? null,
    textoBotao: texto ? texto.tagName : null, aberto: texto?.getAttribute('aria-expanded') ?? null,
  };
};

(async () => {
  const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
  const server = await createServer({ root: raiz, logLevel: 'error', server: { port: porta, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const out = [];
  try {
    for (const [w, h, dpr] of CASOS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      const erros = [];
      page.on('pageerror', (e) => erros.push(String(e.message).slice(0, 80)));
      await page.goto(`http://localhost:${porta}/?test=1&seed=12345`);
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
      await page.getByRole('button', { name: 'Novo herói' }).click();
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      // joga até o guia de equipar aparecer (o primeiro item melhor que o equipado)
      let guia = null;
      for (let i = 0; i < 60 && guia?.id !== 'equip'; i++) {
        guia = await page.evaluate(async () => { await window.__TEST__.advance(120); return window.__TEST__.state().guide; });
      }
      await sleep(800);
      const fase = async (nome, pre) => {
        await page.evaluate(pre);
        await sleep(900);
        const m = await page.evaluate(medir);
        await page.screenshot({ path: path.join(capturas, `retrato-${w}x${h}@${dpr}-${nome}.png`) });
        let axe = null;
        if (process.env.AXE) {
          await page.addScriptTag({ path: process.env.AXE });
          axe = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => `${v.id} (${v.nodes.length})`));
        }
        out.push({ caso: `${w}x${h}@${dpr}`, fase: nome, guia: guia?.id ?? null, ...m, axe });
      };
      await fase('guia-e-aviso', async () => {
        const toasts = await import('/src/ui/toasts.ts');
        toasts.toastList.value = [{ id: 901, key: 'tip.start', kind: 'tip', until: Date.now() + 600000 }];
      });
      await fase('so-balao', async () => { (await import('/src/ui/toasts.ts')).toastList.value = []; });
      await fase('aviso-longo', async () => {
        (await import('/src/ui/toasts.ts')).toastList.value = [{ id: 902, key: 'tip.idleAuto', kind: 'tip', params: { n: 3 }, until: Date.now() + 600000 }];
      });
      if (await page.locator('button.toast-texto').count()) {
        await page.locator('button.toast-texto').tap();
        await fase('aviso-aberto', async () => {});
      }
      out.push({ caso: `${w}x${h}@${dpr}`, erros });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  console.log(out.map((o) => JSON.stringify(o)).join('\n'));
})().catch((e) => { console.error(e); process.exit(1); });
