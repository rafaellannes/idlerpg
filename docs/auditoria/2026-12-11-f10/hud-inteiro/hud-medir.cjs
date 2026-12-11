// Mede os grupos do HUD no jogo de verdade (?test=1) em vários tamanhos de paisagem, com o --k atual e com --k forçado,
// e acha sobreposições entre os grupos. Uso: node hud-medir.cjs <raiz> <saida.json> <pasta das capturas> [k forçado] [porta]
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, saida, capturas, kForcado, portaArg] = process.argv.slice(2);
const porta = Number(portaArg || 5292);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAMANHOS = (process.env.TAMANHOS || '1280x720,1366x768,1440x900,1536x864,1920x1080,2560x1440,3840x2160,1024x768,844x390')
  .split(',').map((s) => s.split('x').map(Number));
const GRUPOS = ['.heroi', '.zona', '.direita', '.cronica', '.bloco', '.g-vida', '.g-furia', '.g-mana', '.dock', '.guia-balao', '.hud-raiz .death-card'];

(async () => {
  const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
  const server = await createServer({ root: raiz, logLevel: 'error', server: { port: porta, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const out = [];
  try {
    for (const [w, h] of TAMANHOS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DPR || 1) });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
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
      if (kForcado) await page.evaluate((k) => document.documentElement.style.setProperty('--k', k), kForcado);
      await sleep(300);
      const m = await page.evaluate((grupos) => {
        const caixas = {}; const els = {};
        for (const s of grupos) {
          const e = document.querySelector(s);
          if (!e || e.getClientRects().length === 0 || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden') continue;
          const b = e.getBoundingClientRect();
          els[s] = e; caixas[s] = { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
        }
        const nomes = Object.keys(caixas);
        const sobre = [];
        for (let i = 0; i < nomes.length; i++) for (let j = i + 1; j < nomes.length; j++) {
          if (els[nomes[i]].contains(els[nomes[j]]) || els[nomes[j]].contains(els[nomes[i]])) continue;
          const a = caixas[nomes[i]], c = caixas[nomes[j]];
          const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l), oy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
          if (ox > 0 && oy > 0) sobre.push(`${nomes[i]}×${nomes[j]} ${ox}×${oy}`);
        }
        const fora = nomes.filter((n) => caixas[n].l < 0 || caixas[n].t < 0 || caixas[n].r > innerWidth || caixas[n].b > innerHeight);
        return { k: getComputedStyle(document.documentElement).getPropertyValue('--k'), caixas, sobre, fora };
      }, GRUPOS);
      await page.screenshot({ path: path.join(capturas, `hud-${w}x${h}${kForcado ? `-k${kForcado}` : ''}.png`) });
      out.push({ tela: `${w}x${h}`, ...m });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const r of out) console.log(`${r.tela} k=${r.k} sobre=[${r.sobre.join('; ')}] fora=[${r.fora.join(',')}]\n  ${Object.entries(r.caixas).map(([n, c]) => `${n}:${c.l},${c.t}-${c.r},${c.b}`).join('  ')}`);
})().catch((e) => { console.error(e); process.exit(1); });
