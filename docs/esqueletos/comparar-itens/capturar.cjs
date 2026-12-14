// Capturas do esqueleto da comparação (mouse em 1440 × 900 e 1024 × 768, toque em 360 × 780), com o ponteiro de
// verdade do Playwright (hover, clique, toque). Uso, na raiz: node docs/esqueletos/comparar-itens/capturar.cjs <pasta>
// Salva PNG na pasta dada e escreve no console o que mediu (painel dentro da tela, bolsa descoberta, alvos de 44 px).
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd()] }));
const URL_ = pathToFileURL(path.resolve('docs/esqueletos/comparar-itens.html')).href;
const pasta = process.argv[2];
fs.mkdirSync(pasta, { recursive: true });

const medir = (page) => page.evaluate(() => {
  const vis = [...document.querySelectorAll('.comparar.aberta')][0];
  const r = vis?.getBoundingClientRect();
  const bolsa = document.querySelector('.bolsa').getBoundingClientRect();
  const fora = r ? r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 : false;
  const cobreBolsa = r && !document.body.classList.contains('toque') ? r.bottom > bolsa.top + 1 : false;
  const pequenos = [...document.querySelectorAll('.comparar.aberta button, .item')].filter((b) => {
    const q = b.getBoundingClientRect(); return q.width > 0 && (q.width < 40 || q.height < 40);
  }).map((b) => b.className || b.textContent.trim().slice(0, 20));
  const largos = [...document.querySelectorAll('.comparar.aberta *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0).length;
  return { painel: r ? `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}` : null, fora, cobreBolsa, pequenos, rola: vis ? vis.querySelector('.corpo').scrollHeight > vis.querySelector('.corpo').clientHeight + 1 : null, largos };
});

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    for (const [w, h] of [[1440, 900], [1024, 768]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      await page.goto(URL_);
      await page.evaluate(() => document.fonts.ready);
      const shot = async (nome) => { await page.waitForTimeout(150); await page.screenshot({ path: path.join(pasta, `${w}x${h}-${nome}.png`) }); console.log(w, nome, JSON.stringify(await medir(page))); };
      await shot('bolsa');
      await page.hover('.item[data-id="b-anel-frio"]');
      await shot('passar-anel');
      await page.click('.item[data-id="b-elmo"]');
      await shot('fixa-elmo');
      await page.keyboard.press('Escape');
      await page.click('.item[data-id="b-arma"]');
      await shot('fixa-arma');
      await page.keyboard.press('Escape');
      await page.click('.item[data-id="b-anel-frio"]');
      await page.click('.qual button[data-slot="ring1"]');
      await shot('fixa-anel-I');
      await page.click('.qual button[data-slot="ring2"]');
      await page.click('[data-acao="travar"]');
      await shot('fixa-anel-II-travado');
      await page.close();
    }
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(URL_);
    await page.evaluate(() => document.fonts.ready);
    const shot = async (nome, full = false) => { await page.waitForTimeout(150); await page.screenshot({ path: path.join(pasta, `360x780-${nome}.png`), fullPage: full }); console.log(360, nome, JSON.stringify(await medir(page))); };
    await shot('bolsa');
    await page.tap('.item[data-id="b-anel-frio"]');
    await shot('folha-anel');
    await page.evaluate(() => { const c = document.querySelector('#folha .corpo'); c.scrollTop = c.scrollHeight; });
    await shot('folha-anel-fim');
    await page.tap('#fundo', { position: { x: 180, y: 20 } });
    await page.tap('.item[data-id="b-arma"]');
    await shot('folha-arma');
    await ctx.close();
  } finally {
    await browser.close();
  }
})();
