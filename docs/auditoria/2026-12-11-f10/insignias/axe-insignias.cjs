// axe-core 4.13.0 na vista das Insígnias do jogo de verdade (?test=1), em 1440 e 360, sem e com a carta aberta.
// Uso: node axe-insignias.cjs <raiz do projeto> <axe.min.js> <saida.json>
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, axePath, saida] = process.argv.slice(2);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const axeSource = fs.readFileSync(axePath, 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runAxe(page, tela) {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate((tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] }), TAGS);
  return {
    tela,
    violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 5).map((n) => ({ target: n.target, summary: (n.failureSummary || '').slice(0, 240) })) })),
    incomplete: r.incomplete.map((i) => ({ id: i.id, count: i.nodes.length, nodes: i.nodes.filter((n) => String(n.target).includes('ins')).slice(0, 3).map((n) => n.target) })),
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
    for (const w of [1440, 360]) {
      const mobile = w <= 400;
      const ctx = await browser.newContext({ viewport: { width: w, height: mobile ? 780 : 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      await page.goto('http://localhost:5291/?test=1&seed=12345');
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
      await page.getByRole('button', { name: 'Novo herói' }).click();
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      await page.evaluate(async () => {
        const t = window.__TEST__;
        await t.send({ type: 'skipOnboarding' });
        await t.send({ type: 'lab', what: 'materials' });
        for (let i = 0; i < 10; i++) await t.send({ type: 'buy', id: 'insignia' });
      });
      await sleep(400);
      // a Tela do Herói pelo Equipamento e a aba Skills pelo trilho (no celular a barra do HUD não tem todas)
      const skills = page.locator('nav.menu button[aria-label="Skills"]');
      if (await skills.count()) await skills.click();
      else {
        await page.locator('nav.menu button[aria-label="Equipamento"]').click();
        await page.locator('.tela-heroi').waitFor({ timeout: 5000 });
        await page.locator('.tela-heroi .trilho button[aria-label="Skills"]').click();
      }
      await page.locator('.tela-heroi').waitFor({ timeout: 5000 });
      await page.getByRole('radio', { name: 'Insígnias' }).click();
      await page.locator('.ins-corpo').waitFor({ timeout: 5000 });
      await sleep(400);
      out.push({ largura: w, ...(await runAxe(page, 'insignias')) });
      await page.locator('.ins-medalhao:not(.nao-cabe)').first().click();
      await page.locator('.ins-carta.aberta').waitFor({ timeout: 5000 });
      await sleep(300);
      out.push({ largura: w, ...(await runAxe(page, 'insignias-carta')) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const r of out) console.log(`${r.largura} ${r.tela}: ${r.violations.length} violações [${r.violations.map((v) => `${v.id}(${v.impact}, ${v.nodes.length})`).join(', ')}] · incompletos ${r.incomplete.map((i) => `${i.id}:${i.count}`).join(' ')} · passes ${r.passes}`);
})().catch((e) => { console.error(e); process.exit(1); });
