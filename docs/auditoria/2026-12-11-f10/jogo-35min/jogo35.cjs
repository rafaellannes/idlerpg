// Achados dos 35 min (coordenação): guia, lista das melhorias e objetivo do mapa no jogo de verdade (?test=1), em 1440 com
// mouse e 360 em pé com toque. Mede: lista das melhorias (moldura, retângulo central da arena), balão do guia antes e
// depois de 61 s, objetivo do mapa (dentro do cartão das salas ou solto) e o axe.
// Uso: node jogo35.cjs <raiz> <pasta> [porta] [espera-ms]
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, pasta, portaArg, esperaArg] = process.argv.slice(2);
const porta = Number(portaArg || 5299);
const ESPERA = Number(esperaArg || 61000);
const SO_OBJETIVO = process.argv[6] === 'objetivo'; // só as fases do objetivo do mapa
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(pasta, { recursive: true });
const caixa = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
  return r.width && s.display !== 'none' && s.visibility !== 'hidden' ? [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] : null; };
(async () => {
  const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
  const server = await createServer({ root: raiz, logLevel: 'error', server: { port: porta, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe') });
  const out = [];
  try {
    for (const [w, h, dpr, toque] of [[1440, 900, 1, false], [360, 780, 2, true]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: toque, isMobile: toque });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      const erros = [];
      page.on('pageerror', (e) => erros.push(String(e.message).slice(0, 100)));
      await page.goto(`http://localhost:${porta}/?test=1&seed=12345`);
      await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
      await page.evaluate(() => window.__TEST__.send({ type: 'createChar', name: 'Brasa', skipCampaign: false }));
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      const medir = async (fase) => {
        await sleep(600);
        const m = await page.evaluate(({ caixaSrc }) => {
          const caixa = eval(caixaSrc);
          const a = document.querySelector('.mundo .arena-host').getBoundingClientRect();
          const centro = [a.left + a.width / 4, a.top + a.height / 4, a.right - a.width / 4, a.bottom - a.height / 4].map(Math.round);
          const lista = document.querySelector('.melhorias-lista'); const ls = lista && getComputedStyle(lista);
          const obj = document.querySelector('.objetivo-mapa');
          return { centro, guia: caixa('.guia-balao'), guiaMarca: caixa('.guia-marca'), lista: caixa('.melhorias-lista'), listaMoldura: ls ? ls.borderImageSource !== 'none' : null,
            objetivo: caixa('.objetivo-mapa'), objetivoNoCartao: !!obj && !!obj.closest('.trilha-caixa'), objetivoTexto: obj ? obj.textContent.slice(0, 90) : null,
            cartao: caixa('.trilha-caixa'), enquanto: caixa('.objetivo-hud'), guiaId: window.__TEST__.state().guide?.id ?? null };
        }, { caixaSrc: `(${caixa.toString()})` });
        await page.screenshot({ path: path.join(pasta, `${w}-${fase}.png`) });
        out.push({ tela: `${w}x${h}@${dpr}`, fase, ...m });
        console.log(JSON.stringify(out[out.length - 1]));
      };
      // 1. o guia e o botão de melhorias da primeira hora
      if (!SO_OBJETIVO) {
      for (let i = 0; i < 60; i++) {
        // sem mexer, o jogo liga o equipar sozinho depois de 2 mapas e o botão some: desligado, como na chave das Opções
        const ok = await page.evaluate(async () => { await window.__TEST__.send({ type: 'setSettings', settings: { autoEquip: false } }); await window.__TEST__.advance(120); return !!window.__TEST__.state().guide && !!document.querySelector('.melhorias'); });
        if (ok) break;
      }
      await medir('guia');
      if (toque) await page.focus('.melhorias'); else await page.hover('.melhorias');
      await medir('melhorias');
      await page.mouse.move(5, 5);
      await page.evaluate(() => document.activeElement?.blur());
      // 2. o guia parado (o jogador não age)
      await sleep(ESPERA);
      await medir('guia-parado');
      if (await page.$('.guia-marca')) {
        // a marca reabre: com o mouse em cima (1440) ou com um toque (360)
        if (toque) await page.tap('.guia-marca'); else await page.hover('.guia-marca');
        await medir(toque ? 'guia-reaberto' : 'guia-espiando');
        await page.mouse.move(5, 5);
      }
      }
      // 3. o objetivo do mapa (depois de 3 mapas) e cumprido
      // (o resumo do último mapa cobre o cartão das salas por 5 s de relógio; o jogo de teste fica parado enquanto isso)
      // se o resumo não sumiu (no avanço rápido do modo de teste ele fica; achado à parte), uma foto a mais sem ele, para
      // mostrar o cartão das salas embaixo (o nome do arquivo diz que o resumo foi escondido)
      const semResumoFoto = async (fase) => {
        if (!(await page.$('.report-card'))) return;
        const css = await page.addStyleTag({ content: '.report-card { display: none !important; }' });
        await sleep(300);
        await page.screenshot({ path: path.join(pasta, `${w}-${fase}-sem-resumo.png`) });
        await css.evaluate((e) => e.remove());
      };
      const semResumo = () => page.waitForSelector('.report-card', { state: 'detached', timeout: 8000 }).catch(() => null);
      for (let i = 0; i < 2000; i++) {
        const g = await page.evaluate(async () => { await window.__TEST__.advance(30); return window.__TEST__.frame()?.map?.goal ?? null; });
        if (g && !g.done) break;
      }
      await semResumo();
      await medir('objetivo');
      await semResumoFoto('objetivo');
      for (let i = 0; i < 400; i++) {
        const g = await page.evaluate(async () => { await window.__TEST__.advance(60); return window.__TEST__.frame()?.map?.goal ?? null; });
        if (g && g.done) break;
      }
      await semResumo();
      await medir('objetivo-feito');
      await semResumoFoto('objetivo-feito');
      out.push({ tela: `${w}x${h}@${dpr}`, erros });
      await ctx.close();
    }
  } finally { await browser.close(); await server.close(); fs.writeFileSync(path.join(pasta, 'medidas.json'), JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error(e); process.exit(1); });
