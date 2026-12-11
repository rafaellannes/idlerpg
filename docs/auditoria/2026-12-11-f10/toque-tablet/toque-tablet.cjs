// Capturas do jogo de verdade (?test=1) com toque, nos tablets e no celular (passada do tablet, achados da F10b mandados
// pela coordenação): HUD com o guia e uma dica, depois Equipamento, Atributos, Filtro (personalizado, com regras) e Opções.
// Em cada tela: os controles à vista com menos de 44 px, os grupos do HUD que o menu cobre e (AXE=...) o axe.
// Uso: node toque-tablet.cjs <raiz> <saida.json> <pasta das capturas> [porta]
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const [raiz, saida, capturas, portaArg] = process.argv.slice(2);
const porta = Number(portaArg || 5295);
const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CASOS = [[1024, 768, 2], [1180, 820, 2], [768, 1024, 2], [820, 1180, 2], [360, 780, 2], [844, 390, 3]];
const JANELAS = [['inventory', 'Equipamento'], ['character', 'Atributos'], ['filter', 'Filtro'], ['settings', 'Opções']];

const medir = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false; } return true; };
  const sel = 'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="slider"], input, textarea';
  const pequenos = [...document.querySelectorAll(sel)].filter(vis).flatMap((e) => {
    const r = e.getBoundingClientRect();
    // o alvo: a caixa, ou a área que recebe o toque pelo centro, se for maior (::after do "Equipar melhorias")
    let w = r.width, h = r.height;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const ac = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && e.contains(q); };
    if (r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && ac(cx, cy)) {
      const p = (dx, dy) => { let n = 0; while (n < 400 && ac(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
      w = Math.max(w, p(-1, 0) + p(1, 0) + 1); h = Math.max(h, p(0, -1) + p(0, 1) + 1);
    }
    return w >= 43.5 && h >= 43.5 ? [] : [`${e.className || e.tagName} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 18)}" ${Math.round(w)}×${Math.round(h)}`];
  });
  const g = ['.dock', '.bloco', '.direita', '.cronica', '.heroi', '.guia-balao', '.death-card', '.zona', '.toast']
    .map((s) => [s, document.querySelector(s)]).filter(([, e]) => e && vis(e)).map(([s, e]) => [s, e.getBoundingClientRect()]);
  const dock = g.find(([s]) => s === '.dock');
  const cobre = dock ? g.filter(([s, r]) => s !== '.dock' && Math.min(dock[1].right, r.right) - Math.max(dock[1].left, r.left) > 1 && Math.min(dock[1].bottom, r.bottom) - Math.max(dock[1].top, r.top) > 1).map(([s]) => s) : [];
  const menu = document.querySelector('.menu button')?.getBoundingClientRect();
  return { pequenos, menuCobre: cobre, celaMenu: menu ? `${Math.round(menu.width)}×${Math.round(menu.height)}` : null,
    k: getComputedStyle(document.documentElement).getPropertyValue('--k'), largura: document.documentElement.scrollWidth };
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
      // a criação pela tela mudou no master (abertura da F8): o herói nasce pelo comando, igual nos dois
      await page.evaluate(() => window.__TEST__.send({ type: 'createChar', name: 'Isolde', skipCampaign: false }));
      await page.waitForFunction(() => !!window.__TEST__.state()?.char);
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
      let guia = null;
      for (let i = 0; i < 60 && guia?.id !== 'equip'; i++) {
        guia = await page.evaluate(async () => { await window.__TEST__.advance(120); return window.__TEST__.state().guide; });
      }
      await sleep(800);
      const fase = async (nome) => {
        await sleep(700);
        const m = await page.evaluate(medir);
        await page.screenshot({ path: path.join(capturas, `toque-${w}x${h}@${dpr}-${nome}.png`) });
        let axe = null;
        if (process.env.AXE) {
          await page.addScriptTag({ path: process.env.AXE });
          axe = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => `${v.id} (${v.nodes.length})`));
        }
        out.push({ caso: `${w}x${h}@${dpr}`, fase: nome, ...m, axe });
      };
      // HUD com o guia e a dica; depois só o guia (em pé ele espera a dica sair)
      await page.evaluate(async () => {
        (await import('/src/ui/toasts.ts')).toastList.value = [{ id: 901, key: 'tip.idleAuto', kind: 'tip', params: { n: 3 }, until: Date.now() + 600000 }];
      });
      await fase('hud-dica');
      await page.evaluate(async () => { (await import('/src/ui/toasts.ts')).toastList.value = []; });
      await fase('hud-guia');
      // janelas: tudo liberado e o filtro personalizado com duas regras
      await page.evaluate(async () => {
        await window.__TEST__.send({ type: 'skipOnboarding' });
        await window.__TEST__.send({ type: 'setFilter', preset: 'custom', custom: { rules: [{ minRarity: 1, action: 'keep' }, { minRarity: 2, action: 'keep' }], fallback: 'sell' } });
        await window.__TEST__.advance(30);
      });
      await sleep(500);
      for (const [, nome] of JANELAS) {
        await page.locator(`.menu button[aria-label^="${nome}"]`).tap();
        await page.waitForSelector('.tela-heroi', { timeout: 10000 });
        await fase(`janela-${nome}`);
        await page.locator('.tela-topo .fechar').tap();
        await page.waitForSelector('.tela-heroi', { state: 'detached', timeout: 10000 });
      }
      out.push({ caso: `${w}x${h}@${dpr}`, erros });
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  fs.writeFileSync(saida, JSON.stringify(out, null, 1));
  for (const o of out) console.log(JSON.stringify(o));
})().catch((e) => { console.error(e); process.exit(1); });
