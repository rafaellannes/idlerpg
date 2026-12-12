// Equipamento nas telas baixas (reauditoria de 2026-12-12, N1), no jogo de verdade (?test=1), com a mesma medida do
// diagnóstico da reauditoria (docs/auditoria/2026-12-12/diagnosticos/equip-telas-baixas.ts): altura do boneco, menor
// espaço de peça, os três números por cima (elementFromPoint) e a bolsa (fileiras à vista, se rola por dentro). Mede duas
// vezes: com o aviso que chega com os mapas na faixa embaixo da janela (como quem joga vê por uns segundos) e sem ele.
// Uso: node medir.cjs <raiz> <pasta> <prefixo> [porta]       mede e fotografa (webp) as 5 janelas
//      node medir.cjs converter <pasta> <a.png> [<b.png> ...]   converte capturas PNG para webp na pasta
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const CHROME = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const JANELAS = [[1024, 768], [1280, 720], [1366, 768], [1366, 657], [1440, 900]];

async function paraWebp(conv, png) {
  const b64 = await conv.evaluate(async (b) => { const img = new Image(); img.src = `data:image/png;base64,${b}`; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.85).split(',')[1]; }, png.toString('base64'));
  return Buffer.from(b64, 'base64');
}

(async () => {
  const args = process.argv.slice(2);
  const raiz = args[0] === 'converter' ? process.cwd() : args[0];
  const { chromium } = require(require.resolve('playwright', { paths: [raiz] }));
  const browser = await chromium.launch({ executablePath: CHROME });
  const conv = await browser.newPage();
  try {
    if (args[0] === 'converter') {
      const [, pasta, ...pngs] = args;
      fs.mkdirSync(pasta, { recursive: true });
      for (const p of pngs) fs.writeFileSync(path.join(pasta, path.basename(p).replace(/\.png$/, '.webp')), await paraWebp(conv, fs.readFileSync(p)));
      return;
    }
    const [, pasta, prefixo, portaArg] = args;
    const porta = Number(portaArg || 5313);
    fs.mkdirSync(pasta, { recursive: true });
    const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [raiz] })).href);
    const server = await createServer({ root: raiz, logLevel: 'error', server: { port: porta, strictPort: true } });
    await server.listen();
    const out = {};
    try {
      for (const [w, h] of JANELAS) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h } });
        await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
        const page = await ctx.newPage();
        await page.goto(`http://localhost:${porta}/?test=1&seed=5`);
        await page.waitForFunction(() => window.__TEST__ && window.__TEST__.ready(), null, { timeout: 60000 });
        await page.evaluate(() => window.__TEST__.send({ type: 'createChar', name: 'Medida', skipCampaign: false }));
        await page.waitForFunction(() => !!window.__TEST__.state()?.char);
        await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
        // uns mapas, para a bolsa ter peças (a grade mostra sempre as 60 vagas)
        await page.evaluate(async () => { for (let i = 0; i < 20; i++) await window.__TEST__.advance(120); });
        await page.locator('nav.menu button[aria-label^="Equipamento"]').first().click();
        await page.locator('.boneco').waitFor({ timeout: 5000 });
        await page.waitForTimeout(400);
        const medir = () => page.evaluate(() => {
          const b = document.querySelector('.boneco').getBoundingClientRect();
          const espacos = [...document.querySelectorAll('.espaco')].map((p) => p.getBoundingClientRect());
          const numeros = [...document.querySelectorAll('.numero')].map((n) => {
            const r = n.getBoundingClientRect();
            const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return { texto: n.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), visivel: !!topo && n.contains(topo) };
          });
          const grade = document.querySelector('.bolsa-corpo');
          const casa = document.querySelector('.bolsa-grade > *');
          const corpo = document.querySelector('.janela-inventory > .janela-corpo');
          const aviso = document.querySelector('.toasts-tela .toast');
          return {
            aviso: aviso ? Math.round(aviso.getBoundingClientRect().height) : 0,
            bonecoAltura: Math.round(b.height),
            menorEspaco: Math.round(Math.min(...espacos.map((r) => Math.min(r.width, r.height)))),
            numeros,
            bolsa: { fileirasAVista: casa ? +(grade.clientHeight / (casa.getBoundingClientRect().height + 6)).toFixed(1) : 0,
              rolaPorDentro: grade.scrollHeight > grade.clientHeight + 1, janelaRola: corpo.scrollHeight > corpo.clientHeight + 1 },
          };
        });
        // 1) como aparece: a dica das automações chega com os mapas e fica 15 s na faixa de avisos embaixo da janela
        const comAviso = await medir();
        if (comAviso.aviso) fs.writeFileSync(path.join(pasta, `${prefixo}-equipamento-${w}x${h}-com-aviso.webp`), await paraWebp(conv, await page.screenshot()));
        // 2) depois do "Entendi" (ou do aviso vencer): a faixa vazia não tem altura
        for (const btn of await page.locator('.toasts-tela .toast button').all()) await btn.click().catch(() => {});
        await page.waitForFunction(() => !document.querySelector('.toasts-tela .toast'), null, { timeout: 20000 });
        await page.waitForTimeout(300);
        out[`${w}x${h}`] = { semAviso: await medir(), comAviso: comAviso.aviso ? comAviso : null };
        fs.writeFileSync(path.join(pasta, `${prefixo}-equipamento-${w}x${h}.webp`), await paraWebp(conv, await page.screenshot()));
        await ctx.close();
      }
    } finally {
      await server.close();
    }
    fs.writeFileSync(path.join(pasta, `${prefixo}-medidas.json`), JSON.stringify(out, null, 1));
    const linha = (v) => `boneco ${v.bonecoAltura}, espaço ${v.menorEspaco}, números ${v.numeros.map((n) => (n.visivel ? 'ok' : 'escondido')).join('/')}, fileiras ${v.bolsa.fileirasAVista}, rola ${v.bolsa.rolaPorDentro}, janela rola ${v.bolsa.janelaRola}`;
    for (const [k, v] of Object.entries(out)) console.log(`${k}  sem aviso: ${linha(v.semAviso)}${v.comAviso ? `  |  com aviso de ${v.comAviso.aviso} px: ${linha(v.comAviso)}` : ''}`);
  } finally {
    await browser.close();
  }
})();
