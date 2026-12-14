/**
 * O build publicado num subcaminho (GitHub Pages: usuario.github.io/idlerpg/). Serve `dist/` só em `/idlerpg/`, com 404
 * em todo o resto, e joga por cima no Chromium: criar o herói, arena, arte em segundo plano, worker, fontes e o save no
 * IndexedDB depois de recarregar ("Entrar direto": com um herói, recarregar vai à arena; com dois, à abertura), e a trava
 * de aba numa segunda aba. Depois abre o roadmap (public/roadmap, em /idlerpg/roadmap/) de 1440 a 360 px, com
 * as fontes, a arte e o caminho de volta para o jogo. Falha com qualquer pedido fora do lugar ou erro no console.
 *
 *   npm run build
 *   npx tsx scripts/playtest/subcaminho.ts             # o jogo e o roadmap
 *   npx tsx scripts/playtest/subcaminho.ts --roadmap   # só o roadmap (capturas em ROADMAP_SHOTS, ou test-results)
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const BASE = '/idlerpg/';
const PORT = 4324;
const DIST = resolve('dist');
const ONLY_ROADMAP = process.argv.includes('--roadmap');
const SHOTS = process.env.ROADMAP_SHOTS ?? 'test-results';
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

/**
 * Como o Pages: uma pasta sem a barra final (`/idlerpg`, `/idlerpg/roadmap`) vai para a mesma com barra, a pasta com barra
 * serve o index.html dela, e nada existe fora de `/idlerpg/`.
 */
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (path === BASE.slice(0, -1)) { res.writeHead(301, { location: BASE }).end(); return; }
  if (!path.startsWith(BASE)) { res.writeHead(404).end('fora do subcaminho'); return; }
  const asked = normalize(join(DIST, path.slice(BASE.length)));
  if (!path.endsWith('/') && existsSync(asked) && statSync(asked).isDirectory()) { res.writeHead(301, { location: `${path}/` }).end(); return; }
  const file = path.endsWith('/') ? join(asked, 'index.html') : asked;
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('não existe'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});

async function arenaReady(page: Page): Promise<void> {
  await page.waitForSelector('.arena-host canvas', { timeout: 60000 });
  await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
}

/** Quantos saves há no IndexedDB do jogo (o worker grava; a página só lê). */
function saved(page: Page): Promise<number> {
  return page.evaluate(() => new Promise<number>((done) => {
    const open = indexedDB.open('oathbrand');
    open.addEventListener('success', () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('saves')) { db.close(); done(0); return; }
      const count = db.transaction('saves').objectStore('saves').count();
      count.addEventListener('success', () => { db.close(); done(count.result); });
    });
    open.addEventListener('error', () => done(0));
  }));
}

interface Log { problems: string[]; got: Set<string>; checks: [string, boolean][] }

/** No contexto, para pegar também os pedidos do worker. */
function watch(context: BrowserContext, page: Page, log: Log): void {
  context.on('response', (r) => { log.got.add(new URL(r.url()).pathname); if (r.status() >= 400) log.problems.push(`${r.status()} ${r.url()}`); });
  context.on('requestfailed', (r) => log.problems.push(`falhou ${r.url()} ${r.failure()?.errorText ?? ''}`));
  page.on('console', (m) => { if (m.type() === 'error') log.problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => log.problems.push(`erro: ${e.message}`));
}

async function checkGame(browser: Browser, log: Log): Promise<void> {
  const { got, checks } = log;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  watch(context, page, log);
  let workers = 0;
  page.on('worker', (w) => { if (w.url().includes(`${BASE}assets/sim.worker`)) workers++; });

  await page.goto(`http://localhost:${PORT}${BASE.slice(0, -1)}`);
  await page.getByRole('textbox', { name: 'Nome' }).fill('Subcaminho');
  await page.getByRole('button', { name: 'Criar herói' }).click();
  await arenaReady(page);
  checks.push(['a arena carrega', true]);
  checks.push(['o worker da simulação sobe', workers > 0]);
  await page.waitForTimeout(6000); // luta um pouco; a arte em segundo plano termina de chegar
  const has = (re: RegExp) => [...got].some((p) => re.test(p));
  checks.push(['arte em segundo plano (chefe e eventos)', has(/\/carcereiro-.*\.png$/) && has(/\/guarda-.*\.png$/) && has(/\/guarda-.*\.js$/)]);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  const failed = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family));
  checks.push([`fontes carregam (${[...new Set(fonts)].join(', ')})`, fonts.length > 0 && failed.length === 0]);

  // o save: o fechamento da página pede a gravação ao worker
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(1500);
  checks.push(['o save chega ao IndexedDB', (await saved(page)) > 0]);
  // "Entrar direto": com um herói só, recarregar leva direto à arena, sem a abertura
  await page.reload();
  await arenaReady(page);
  checks.push(['com um herói, recarregar entra direto na arena', (await page.locator('.abertura').count()) === 0]);
  checks.push(['depois de recarregar, o herói continua', (await page.getByText('Subcaminho').count()) > 0]);
  await page.screenshot({ path: process.env.SHOT ?? join('test-results', 'subcaminho.png') });

  // a trava de aba: uma segunda aba do mesmo jogo não simula junto
  const other = await context.newPage();
  watch(context, other, log);
  await other.goto(`http://localhost:${PORT}${BASE}`);
  checks.push(['a segunda aba mostra a trava', await other.locator('.lock-screen').waitFor({ timeout: 15000 }).then(() => true, () => false)]);
  await other.close();

  // dois heróis: Opções → "Ir para a abertura" → criar outro; recarregar abre a abertura com os dois, e Jogar entra
  await page.locator('nav.menu button[aria-label^="Opções"]').click();
  await page.getByRole('button', { name: 'Ir para a abertura' }).click();
  await page.locator('.abertura .ab-novo').click();
  await page.locator('.abertura .campo input').fill('Segunda');
  await page.getByRole('button', { name: 'Criar herói' }).click();
  await page.waitForSelector('.abertura', { state: 'detached', timeout: 30000 });
  await arenaReady(page);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForSelector('.abertura .ab-heroi', { timeout: 60000 });
  const heroes = await page.locator('.abertura .ab-heroi b').allTextContents();
  checks.push([`com dois heróis, recarregar abre a abertura com a lista (${heroes.join(', ')})`, heroes.length === 2]);
  await page.locator('.abertura .ab-jogar').click();
  await page.waitForSelector('.abertura', { state: 'detached', timeout: 30000 });
  await arenaReady(page);
  checks.push(['da abertura, Jogar entra na arena', true]);
  await context.close();
}

/** A arte que o roadmap pede ao abrir (as peças de passar o mouse e de apertar o botão vêm junto, para não piscar). */
const ROADMAP_ART = ['abertura-fundo', 'abertura-heroina', 'abertura-braseiro', 'abertura-logo', 'janela', 'celula', 'botao-brasa', 'botao-brasa-claro', 'botao-brasa-baixo'];

/**
 * O roadmap estático (public/roadmap) em 1440, 1024, 768 e 360 px: o endereço sem barra chega na pasta, as três fontes e a arte
 * carregam, nada passa da largura da tela, e o botão "Jogar no navegador" leva ao jogo no mesmo subcaminho.
 */
async function checkRoadmap(browser: Browser, log: Log): Promise<void> {
  const { got, checks } = log;
  for (const width of [1440, 1024, 768, 360]) {
    // movimento reduzido: a heroína e o braseiro param no primeiro quadro, e a captura sai igual a cada rodada
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    watch(context, page, log);
    const res = await page.goto(`http://localhost:${PORT}${BASE}roadmap`);
    const where = new URL(page.url()).pathname;
    checks.push([`roadmap em ${width} px: 200 em ${where}`, res?.status() === 200 && where === `${BASE}roadmap/`]);
    const view = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        fonts: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')))],
        images: [...document.images].every((i) => i.complete && i.naturalWidth > 0),
        overflow: document.documentElement.scrollWidth - innerWidth,
        stages: document.querySelectorAll('.trilha > li h2').length,
        back: document.querySelector<HTMLAnchorElement>('a.botao')?.href ?? '',
      };
    });
    const wanted = ['Jacquard 12', 'Alegreya', 'Alegreya SC'];
    checks.push([`roadmap em ${width} px: fontes (${view.fonts.join(', ')})`, wanted.every((w) => view.fonts.includes(w))]);
    const missing = ROADMAP_ART.filter((n) => !got.has(`${BASE}roadmap/arte/${n}.png`));
    checks.push([`roadmap em ${width} px: arte${missing.length ? ` (faltou ${missing.join(', ')})` : ''}`, view.images && missing.length === 0]);
    checks.push([`roadmap em ${width} px: cabe na largura (sobra ${view.overflow} px) e tem as 5 etapas`, view.overflow <= 0 && view.stages === 5]);
    await page.screenshot({ path: join(SHOTS, `roadmap-${width}.png`), fullPage: true });
    if (width === 1440) {
      checks.push([`o botão de volta aponta para o jogo (${view.back})`, view.back === `http://localhost:${PORT}${BASE}`]);
      await page.getByRole('link', { name: 'Jogar no navegador' }).first().click();
      await page.getByRole('textbox', { name: 'Nome' }).waitFor({ timeout: 60000 });
      checks.push(['o botão de volta abre o jogo', new URL(page.url()).pathname === BASE]);
    }
    await context.close();
  }
}

async function main(): Promise<void> {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('sem dist/: rode npm run build antes');
  await new Promise<void>((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ executablePath: existsSync(CHROME) ? CHROME : undefined, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const log: Log = { problems: [], got: new Set<string>(), checks: [] };
  try {
    if (!ONLY_ROADMAP) await checkGame(browser, log);
    await checkRoadmap(browser, log);
  } finally {
    await browser.close();
    server.close();
  }
  for (const [name, ok] of log.checks) console.log(`${ok ? '✓' : '✗'} ${name}`);
  console.log(`pedidos distintos: ${log.got.size}; problemas (404, falhas, erros de console): ${log.problems.length}`);
  for (const p of log.problems) console.log(`  ${p}`);
  if (log.problems.length || log.checks.some(([, ok]) => !ok)) process.exitCode = 1;
}
void main();
