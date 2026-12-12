// Sobras da partida de 35 min (F10c, 2026-12-12): no jogo de verdade (?test=1), em 1440 com mouse e 360 em pé com toque.
// 1. resumo "Último mapa": depois do laço de avanços e 6 s parado, o cartão sumiu e o objetivo aparece;
// 2. trocas de mapa em pé: quantos avisos "ResizeObserver loop" o navegador deu;
// 3. "Equipar melhorias": a lista aberta pelo foco e fechada pelo Esc, com o foco no botão.
// Uso: node sobras.cjs <raiz> <pasta> [porta]
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, pasta, portaArg] = process.argv.slice(2);
const porta = Number(portaArg || 5312);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(pasta, { recursive: true });
(async () => {
  const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
  const server = await createServer({ root: raiz, logLevel: 'error', server: { port: porta, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const conv = await browser.newPage();
  const foto = async (page, nome) => {
    const png = await page.screenshot();
    const b64 = await conv.evaluate(async (b) => { const img = new Image(); img.src = `data:image/png;base64,${b}`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', 0.85).split(',')[1]; }, png.toString('base64'));
    fs.writeFileSync(path.join(pasta, `${nome}.webp`), Buffer.from(b64, 'base64'));
  };
  const out = [];
  try {
    for (const [w, h, dpr, toque] of [[1440, 900, 1, false], [360, 780, 2, true]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: toque, isMobile: toque });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; }; window.__ro = 0; addEventListener("error", (e) => { if (/ResizeObserver loop/.test(e.message)) window.__ro++; }, true);' });
      const page = await ctx.newPage();
      const avisos = [];
      page.on('console', (m) => { if (/ResizeObserver/.test(m.text())) avisos.push(m.text().slice(0, 80)); });
      page.on('pageerror', (e) => { if (/ResizeObserver/.test(e.message)) avisos.push(e.message.slice(0, 80)); });
      await page.goto(`http://localhost:${porta}/?test=1&seed=12345`);
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.evaluate(() => window.__TEST__.send({ type: 'createChar', name: 'Brasa', skipCampaign: false }));
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      // 1 e 2: avança mapa a mapa (como o laço do script da F10) até 10 trocas e um mapa com objetivo em andamento
      let mapas = 0; let ultimo = '';
      for (let i = 0; i < 3000; i++) {
        const r = await page.evaluate(async () => { await window.__TEST__.advance(30); const s = window.__TEST__.state(); const g = window.__TEST__.frame()?.map?.goal ?? null;
          return { k: s.report ? `${s.report.content}:${s.report.ticks}:${s.report.kills}` : '', g: g ? !g.done : false }; });
        if (r.k && r.k !== ultimo) { mapas++; ultimo = r.k; }
        if (mapas >= 10 && r.g) break;
      }
      const t0 = Date.now();
      const sumiu = await page.waitForSelector('.report-card', { state: 'detached', timeout: 8000 }).then(() => Date.now() - t0, () => null);
      await sleep(300);
      const objetivo = await page.evaluate(() => { const o = document.querySelector('.objetivo-mapa'); return o ? o.textContent.slice(0, 80) : null; });
      await foto(page, `${w}-objetivo-depois-da-pausa`);
      const ro = await page.evaluate(() => window.__ro);
      // 3: a lista das melhorias, aberta pelo foco do teclado e fechada pelo Esc
      await page.evaluate(() => window.__TEST__.send({ type: 'setSettings', settings: { autoEquip: false } }));
      let tem = false;
      for (let i = 0; i < 200 && !tem; i++) tem = await page.evaluate(async () => { await window.__TEST__.advance(120); return !!document.querySelector('.melhorias'); });
      let lista = null;
      if (tem) {
        await page.keyboard.press('Shift');
        await page.focus('.melhorias');
        await sleep(200);
        const aberta = await page.evaluate(() => getComputedStyle(document.querySelector('.melhorias-lista')).display !== 'none');
        await foto(page, `${w}-melhorias-aberta`);
        await page.keyboard.press('Escape');
        await sleep(200);
        const fechada = await page.evaluate(() => ({ lista: getComputedStyle(document.querySelector('.melhorias-lista')).display === 'none', foco: document.activeElement?.classList.contains('melhorias') ?? false }));
        await foto(page, `${w}-melhorias-esc`);
        lista = { aberta, ...fechada };
      }
      const linha = { tela: `${w}x${h}@${dpr}`, mapas, resumoSumiuEmMs: sumiu, objetivo, avisosResizeObserver: ro + avisos.length, lista };
      out.push(linha);
      console.log(JSON.stringify(linha));
      await ctx.close();
    }
  } finally {
    fs.writeFileSync(path.join(pasta, 'sobras.json'), JSON.stringify(out, null, 2));
    await browser.close();
    await server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
