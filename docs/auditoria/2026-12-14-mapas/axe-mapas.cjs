// axe-core 4.13.0 (a versão do @axe-core/cli@4.13.0 da skill) nos Mapas do jogo de verdade, no servidor de desenvolvimento
// já aberto (?test=1), de 1440 a 360 px. A linha de comando do axe não roda nesta máquina (o ChromeDriver dela não casa com
// o Chrome 158) e só veria a página inicial; aqui o Playwright cria a heroína, abre os Mapas pelo trilho e injeta o axe.
// Uso: node axe-mapas.cjs <raiz do projeto> <axe.min.js> <saida.json> [porta=5176]
const path = require('path');
const fs = require('fs');
const [raiz, axePath, saida, porta = '5176'] = process.argv.slice(2);
const { chromium } = require(require.resolve('playwright', { paths: [raiz, path.join(raiz, '..', '..', '..')] }));
const axeSource = fs.readFileSync(axePath, 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const TELAS = [[1440, 900], [1366, 768], [1024, 768], [768, 1024], [360, 780]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const out = [];
  try {
    for (const [w, h] of TELAS) {
      const mobile = w <= 400;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      await page.goto(`http://localhost:${porta}/?test=1&seed=12345`);
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
      await page.getByRole('button', { name: 'Criar herói' }).click();
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.evaluate(async () => { await window.__TEST__.send({ type: 'skipOnboarding' }); });
      await sleep(400);
      const maps = page.locator('nav.menu button[aria-label^="Mapas"]');
      if (await maps.count()) await maps.first().click();
      else {
        await page.locator('nav.menu button[aria-label^="Equipamento"]').first().click();
        await page.locator('.tela-heroi').waitFor({ timeout: 5000 });
        await page.locator('.tela-heroi .trilho [role="tab"][aria-label^="Mapas"]').click();
      }
      await page.locator('.mapas .mp-degrau').first().waitFor({ timeout: 8000 });
      await sleep(400);
      await page.addScriptTag({ content: axeSource });
      const r = await page.evaluate((tags) => window.axe.run(document.querySelector('.tela-heroi'), { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] }), TAGS);
      await page.screenshot({ path: path.join(path.dirname(saida), `axe-mapas-${w}.png`) });
      out.push({
        largura: w, altura: h,
        violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target, summary: (n.failureSummary || '').slice(0, 240) })) })),
        incomplete: r.incomplete.map((i) => ({ id: i.id, count: i.nodes.length })),
        passes: r.passes.length,
      });
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const o of out) console.log(o.largura, 'violações:', o.violations.map((v) => `${v.id}(${v.impact}) x${v.nodes.length}`).join(', ') || 'nenhuma', '| a conferir:', o.incomplete.map((i) => `${i.id} x${i.count}`).join(', '));
})();
