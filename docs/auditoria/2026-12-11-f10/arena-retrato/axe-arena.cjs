// axe-core 4.13.0 e medidas do HUD em pé no jogo de verdade (?test=1), em 360×780 e 375×812 (devicePixelRatio 2) e
// 768×1024: arena, escala da sala, faixa das salas, cartão da heroína; captura de cada tela.
// Uso: node axe-arena.cjs <raiz do projeto> <axe.min.js> <saida.json> <pasta das capturas>
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, axePath, saida, capturas] = process.argv.slice(2);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const axeSource = fs.readFileSync(axePath, 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runAxe(page) {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate((tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] }), TAGS);
  return {
    violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 5).map((n) => ({ target: n.target, summary: (n.failureSummary || '').slice(0, 240) })) })),
    incomplete: r.incomplete.map((i) => ({ id: i.id, count: i.nodes.length, nodes: i.nodes.filter((n) => /direita|trilha|heroi|objetivo|zona/.test(String(n.target))).map((n) => n.target) })),
    passes: r.passes.length,
  };
}

(async () => {
  const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
  const server = await createServer({ root: raiz, logLevel: 'error', server: { port: 5291, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const out = [];
  try {
    for (const [w, h, dpr] of [[360, 780, 2], [375, 812, 2], [768, 1024, 1]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: w < 700, hasTouch: true });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      await page.goto('http://localhost:5291/?test=1&seed=12345');
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
      await page.getByRole('button', { name: 'Novo herói' }).click();
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      await page.evaluate(async () => { await window.__TEST__.send({ type: 'skipOnboarding' }); await window.__TEST__.advance(120); });
      await sleep(1500);
      const m = await page.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.height)]; };
        return { view: window.__TEST__.arena?.().view, mundo: r('.mundo'), faixa: r('.direita'), cartao: r('.trilha-caixa'), heroi: r('.heroi'), bloco: r('.bloco'), menu: r('nav.menu') };
      });
      await page.screenshot({ path: path.join(capturas, `jogo-patio-${w}.png`) });
      out.push({ tela: `${w}x${h}@${dpr}`, medidas: m, ...(await runAxe(page)) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const r of out) console.log(`${r.tela} ${JSON.stringify(r.medidas)}\n  ${r.violations.length} violações [${r.violations.map((v) => `${v.id}(${v.impact}, ${v.nodes.length})`).join(', ')}] · incompletos ${r.incomplete.map((i) => `${i.id}:${i.count}${i.nodes.length ? ` ${JSON.stringify(i.nodes)}` : ''}`).join(' ')} · passes ${r.passes}`);
})().catch((e) => { console.error(e); process.exit(1); });
