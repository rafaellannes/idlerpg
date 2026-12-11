// axe-core 4.13.0 no modo Marcar da bolsa do jogo de verdade (?test=1), em 1440 e 360: o modo ligado com peças marcadas
// e uma travada recusada, e a confirmação do lote aberta.
// Uso: node axe-marcar.cjs <raiz do projeto> <axe.min.js> <saida.json>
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
    incomplete: r.incomplete.map((i) => ({ id: i.id, count: i.nodes.length, nodes: i.nodes.filter((n) => /lote|modal|marcar|selo|atalhos/.test(String(n.target))).map((n) => n.target) })),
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
        for (let i = 0; i < 8; i++) await t.send({ type: 'lab', what: 'item' });
        const inv = t.state().inventory;
        await t.send({ type: 'lock', itemId: inv[inv.length - 1].id, locked: true });
      });
      await sleep(400);
      const equip = page.locator('nav.menu button[aria-label="Equipamento"]');
      await equip.click();
      await page.locator('.tela-heroi .bolsa-grade .item').first().waitFor({ timeout: 5000 });
      await page.getByRole('button', { name: 'Marcar' }).click();
      await page.locator('.equip.marcando').waitFor({ timeout: 5000 });
      const tiles = page.locator('.bolsa-grade .item:not(.travado)');
      const n = await tiles.count();
      for (let i = 0; i < Math.min(4, n); i++) await tiles.nth(i).click();
      await page.waitForFunction(() => document.querySelectorAll(".item.marcado").length === 4, null, { timeout: 5000 });
      const locked = page.locator('.bolsa-grade .item.travado');
      console.log(`${w}: ${n} destravadas, ${await locked.count()} travada(s), ${await page.locator('.item.marcado').count()} marcadas`);
      await locked.first().click();
      await page.locator('.lote-msg.nao').waitFor({ timeout: 5000 });
      await page.mouse.move(2, 2);
      await sleep(400);
      out.push({ largura: w, ...(await runAxe(page, 'marcar')) });
      await page.locator('.lote-acoes .lote-vender').click();
      await page.locator('.modal[role=dialog]').waitFor({ timeout: 5000 });
      await sleep(300);
      out.push({ largura: w, ...(await runAxe(page, 'marcar-confirmar')) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const r of out) console.log(`${r.largura} ${r.tela}: ${r.violations.length} violações [${r.violations.map((v) => `${v.id}(${v.impact}, ${v.nodes.length})`).join(', ')}] · incompletos ${r.incomplete.map((i) => `${i.id}:${i.count}`).join(' ')} · passes ${r.passes}`);
})().catch((e) => { console.error(e); process.exit(1); });
