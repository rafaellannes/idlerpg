/**
 * O build publicado num subcaminho (GitHub Pages: usuario.github.io/idlerpg/). Serve `dist/` só em `/idlerpg/`, com 404
 * em todo o resto, e joga por cima no Chromium: criar o herói, arena, arte em segundo plano, worker, fontes e o save no
 * IndexedDB depois de recarregar. Falha com qualquer pedido fora do lugar ou erro no console.
 *
 *   npm run build
 *   npx tsx scripts/playtest/subcaminho.ts
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';

const BASE = '/idlerpg/';
const PORT = 4324;
const DIST = resolve('dist');
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

/** Como o Pages: `/idlerpg` vai para `/idlerpg/`, e nada existe fora dele. */
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (path === BASE.slice(0, -1)) { res.writeHead(301, { location: BASE }).end(); return; }
  if (!path.startsWith(BASE)) { res.writeHead(404).end('fora do subcaminho'); return; }
  const file = normalize(join(DIST, path.slice(BASE.length) || 'index.html'));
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

async function main(): Promise<void> {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('sem dist/: rode npm run build antes');
  await new Promise<void>((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ executablePath: existsSync(CHROME) ? CHROME : undefined, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const problems: string[] = [];
  const got = new Set<string>();
  const checks: [string, boolean][] = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    // no contexto, para pegar também os pedidos do worker
    context.on('response', (r) => { got.add(new URL(r.url()).pathname); if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    context.on('requestfailed', (r) => problems.push(`falhou ${r.url()} ${r.failure()?.errorText ?? ''}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`erro: ${e.message}`));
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
    await page.reload();
    await page.getByRole('button', { name: 'Jogar' }).click();
    await arenaReady(page);
    checks.push(['depois de recarregar, o herói continua', (await page.getByText('Subcaminho').count()) > 0]);
    await page.screenshot({ path: process.env.SHOT ?? join('test-results', 'subcaminho.png') });
  } finally {
    await browser.close();
    server.close();
  }
  for (const [name, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${name}`);
  console.log(`pedidos distintos: ${got.size}; problemas (404, falhas, erros de console): ${problems.length}`);
  for (const p of problems) console.log(`  ${p}`);
  if (problems.length || checks.some(([, ok]) => !ok)) process.exitCode = 1;
}
void main();
