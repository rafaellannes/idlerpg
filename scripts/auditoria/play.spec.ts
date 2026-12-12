/**
 * Auditoria — jogar o jogo de verdade (Playwright, sem alterar o jogo).
 *
 * O projeto não tem @playwright/test (só a biblioteca `playwright` e o Chromium já instalado), então este roteiro roda
 * direto pelo tsx:   npm run build && npx tsx scripts/auditoria/play.spec.ts [larguras=360,768,1024,1440] [fases=teste,normal]
 *
 * Sobe o build de produção (vite preview, porta 4319) e joga:
 *  - modo de teste (?test=1, seed 12345, tempo congelado): abrir → criar → 1º mapa → 1º drop → equipar → bancada
 *    (Polimento, Têmpera, Ascensão, Reforja, Desmanche) → atributos e Skills → filtro → lixeira (desfazer) → morte →
 *    estados cheio (bolsa 60/60, números grandes, nome longo) e erro (comando recusado), em 360/768/1024/1440;
 *  - modo normal (tempo real, save no IndexedDB): tempo até jogável, 60 s de combate (vídeo e quadros), recarregar,
 *    segunda aba, save corrompido (current e depois current + backup).
 * Saídas em AUDIT_OUT (padrão docs/auditoria/<hoje>, ver out.ts): screens/<tela>-<largura>-<estado>.png,
 * screens/combate/ (quadros; o vídeo do Playwright pede um ffmpeg que não está instalado) e logs/play-*.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { preview } from 'vite';
import type { Command } from '../../src/bridge/protocol';
import { outDir } from './out';


const WIDTHS = (process.argv[2] ?? '360,768,1024,1440').split(',').map(Number);
const PHASES = (process.argv[3] ?? 'teste,normal').split(',');
const HEIGHT: Record<number, number> = { 360: 780, 768: 1024, 820: 1180, 1024: 768, 1440: 900 };
/** TABLET=1: as larguras de tablet (768, 820, 1024) com toque e densidade 2, como um iPad (a passada do tablet, 2026-12-11). */
const TABLET = process.env.TABLET === '1';
const SHOTS = outDir('screens');
const LOGS = outDir('logs');
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
mkdirSync(`${SHOTS}/combate`, { recursive: true });

interface ConsoleEntry { run: string; type: string; text: string; where?: string }
const consoleLog: ConsoleEntry[] = [];
const results: Record<string, unknown> = {};
const failures: string[] = [];

function watch(page: Page, run: string): void {
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleLog.push({ run, type: m.type(), text: m.text(), where: m.location().url }); });
  page.on('pageerror', (e) => consoleLog.push({ run, type: 'pageerror', text: `${e.name}: ${e.message}` }));
  page.on('worker', (w) => w.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleLog.push({ run, type: `worker-${m.type()}`, text: m.text() }); }));
  page.on('requestfailed', (r) => consoleLog.push({ run, type: 'requestfailed', text: `${r.url()} ${r.failure()?.errorText ?? ''}` }));
}

/**
 * Depois de um passo que falhou, fecha o que ele deixou aberto (carta presa, Tela do Herói, confirmação): sem isso a
 * janela aberta cobre o menu e os passos seguintes falham em cascata, mascarando a causa (play.spec com e sem TABLET=1,
 * 2026-12-11: um só rótulo mudado derrubava três passos).
 */
let recover: (() => Promise<void>) | null = null;

async function step(name: string, fn: () => Promise<void>): Promise<void> {
  const t0 = Date.now();
  try {
    await fn();
    console.log(`  ✓ ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    const msg = `${name}: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`;
    failures.push(msg);
    console.log(`  ✗ ${msg}`);
    await recover?.().catch(() => undefined);
  }
}

/** Fecha carta presa, confirmação e Tela do Herói, se houver. */
async function closeAll(page: Page): Promise<void> {
  for (let i = 0; i < 3; i++) {
    const open = page.locator('.carta.presa, .modal, .tela-heroi');
    if (!(await open.count())) return;
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 150));
  }
  const b = page.locator('.tela-heroi .fechar').first();
  if (await b.count()) await b.click({ timeout: 2000 });
}

const shot = (page: Page, tela: string, w: number, estado: string) => page.screenshot({ path: `${SHOTS}/${tela}-${w}-${estado}.png` });
const st = (page: Page) => page.evaluate(() => window.__TEST__!.state()!);
const send = (page: Page, cmd: Command) => page.evaluate((c) => window.__TEST__!.send(c), cmd);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function advance(page: Page, ticks: number): Promise<void> {
  const before = await page.evaluate(() => window.__TEST__!.state()!.tick);
  await page.evaluate((n) => window.__TEST__!.advance(n), ticks);
  await page.waitForFunction((t) => (window.__TEST__!.state()?.tick ?? 0) >= t, before + ticks, { timeout: 180000 });
  await sleep(250);
}

/** Abre uma janela pelo botão do menu (funciona no celular, onde não há teclado). */
/**
 * Telas que não estão na barra do HUD (o Mercador: em pé a barra só cabe 8): abre a Tela do Herói pelo Equipamento e
 * troca pelo trilho.
 */
async function openFromRail(page: Page, label: string): Promise<boolean> {
  const tab = page.locator(`.tela-heroi .trilho button[aria-label="${label}"]`);
  if (!(await tab.count())) {
    const first = page.locator('nav.menu button[aria-label="Equipamento"]');
    if (!(await first.count())) return false;
    await first.click();
    await page.locator('.tela-heroi').waitFor({ timeout: 3000 });
  }
  if (!(await tab.count())) {
    // tela trancada (não está no trilho): fecha a Tela do Herói aberta só para procurar
    await page.keyboard.press('Escape');
    await page.locator('.tela-heroi').waitFor({ state: 'detached', timeout: 3000 }).catch(() => undefined);
    return false;
  }
  await tab.click();
  await page.locator('.tela-heroi').waitFor({ timeout: 3000 });
  await new Promise((r) => setTimeout(r, 200));
  return true;
}

async function openTab(page: Page, label: string): Promise<boolean> {
  const btn = page.locator(`nav.menu button[aria-label="${label}"]`);
  if (!(await btn.count())) return openFromRail(page, label);
  if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  await page.locator('.janela').waitFor({ timeout: 3000 });
  await sleep(150);
  return true;
}
async function closeTab(page: Page): Promise<void> {
  const b = page.locator('.tela-heroi .fechar').first();
  if (await b.count()) await b.click();
  await sleep(100);
}

/** Mede tamanho de alvo de toque (botões visíveis menores que 44 px) e transbordo horizontal. */
async function layoutAudit(page: Page, label: string): Promise<void> {
  const r = await page.evaluate(() => {
    const small: string[] = [];
    const vis = (el: Element) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    for (const el of document.querySelectorAll('button, [role=button], input, select, a[href]')) {
      if (!vis(el)) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 44 || b.height < 44) small.push(`${(el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).trim().slice(0, 30)} ${Math.round(b.width)}×${Math.round(b.height)}`);
    }
    const fonts = new Map<string, number>();
    for (const el of document.querySelectorAll('body *')) {
      if (!vis(el) || !el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const f = getComputedStyle(el).fontFamily.split(',')[0]!.replace(/["']/g, '').trim();
      fonts.set(f, (fonts.get(f) ?? 0) + 1);
    }
    const minFont = Math.min(...[...document.querySelectorAll('body *')].filter((el) => vis(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((el) => parseFloat(getComputedStyle(el).fontSize)));
    return { overflowX: document.documentElement.scrollWidth - innerWidth, smallTargets: small.length, sample: small.slice(0, 12), fonts: Object.fromEntries(fonts), minFontPx: minFont };
  });
  results[`layout:${label}`] = r;
}

async function newPage(browser: Browser, w: number, opts: { video?: string } = {}): Promise<{ ctx: BrowserContext; page: Page }> {
  const mobile = w <= 400 || (TABLET && w >= 700 && w <= 1100);
  const ctx = await browser.newContext({
    viewport: { width: w, height: HEIGHT[w] ?? 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile,
    ...(opts.video ? { recordVideo: { dir: opts.video, size: { width: w, height: HEIGHT[w] ?? 900 } } } : {}),
  });
  // O tsx (esbuild com keepNames) embrulha funções nomeadas em __name(); o navegador precisa do auxiliar.
  await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
  const page = await ctx.newPage();
  return { ctx, page };
}

// ─────────────────────────────── modo de teste ───────────────────────────────

async function testRun(browser: Browser, base: string, w: number): Promise<void> {
  console.log(`\n== modo de teste, ${w}px`);
  const { ctx, page } = await newPage(browser, w);
  const run = `teste-${w}`;
  watch(page, run);
  recover = () => closeAll(page);
  const m: Record<string, unknown> = {};
  results[run] = m;

  await step('abertura (carregando)', async () => {
    await page.goto(`${base}/?test=1&seed=12345`, { waitUntil: 'commit' });
    await page.waitForSelector('#app');
    await shot(page, 'abertura', w, 'carregando');
    await page.waitForFunction(() => window.__TEST__?.ready(), null, { timeout: 30000 });
    await sleep(300);
    await shot(page, 'criar', w, 'vazio');
    await layoutAudit(page, `criar-${w}`);
  });

  await step('criar personagem pela tela', async () => {
    await page.getByRole('textbox', { name: 'Nome' }).fill('Isolde');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForFunction(() => !!window.__TEST__!.state()?.char);
    await shot(page, 'hud', w, 'carregando');
    await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
    await sleep(600);
    await shot(page, 'hud', w, 'inicio');
    await layoutAudit(page, `hud-inicio-${w}`);
  });

  await step('primeiro drop e primeiro mapa', async () => {
    let ticks = 0;
    let firstItemTick: number | null = null;
    let firstAnyDropTick: number | null = null;
    while (ticks < 3000 && firstItemTick === null) {
      await page.evaluate(() => window.__TEST__!.advance(1));
      ticks++;
      if (ticks % 5 === 0) await sleep(1);
      const f = await page.evaluate(() => window.__TEST__!.frame()?.fx.filter((e) => e.t === 'drop').map((e) => ('r' in e ? e.r : 0)) ?? []);
      if (f.length && firstAnyDropTick === null) firstAnyDropTick = ticks;
      if (f.some((r) => r >= 0)) firstItemTick = ticks;
    }
    await sleep(350);
    m.firstAnyDropSeconds = firstAnyDropTick === null ? null : firstAnyDropTick / 10;
    m.firstItemDropSeconds = firstItemTick === null ? null : firstItemTick / 10;
    await shot(page, 'hud', w, 'primeiro-drop');
    // Combate no meio do mapa (para a revisão da arena e do HUD).
    await advance(page, 40);
    await shot(page, 'hud', w, 'combate');
    const s = await st(page);
    m.afterFirstDrop = { level: s.char?.level, bag: s.inventory.length, guide: s.guide?.id ?? null, tabs: s.tabs };
  });

  await step('inventário, dica e equipar', async () => {
    const s0 = await st(page);
    m.tabsAtStart = s0.tabs;
    await openTab(page, 'Equipamento');
    await shot(page, 'inventario', w, 'inicio');
    await layoutAudit(page, `inventario-${w}`);
    const first = page.locator('.bolsa-grade .item').first();
    if (await first.count()) {
      await first.click();
      await sleep(200);
      await shot(page, 'inventario', w, 'dica');
      const eq = page.getByRole('button', { name: 'Equipar', exact: true });
      if (await eq.count()) { await eq.first().click(); await sleep(250); }
      await shot(page, 'inventario', w, 'equipado');
    }
    await closeTab(page);
  });

  // Daqui em diante: tudo destravado e materiais do laboratório (o laboratório existe no modo de teste).
  await step('destravar (pular guia) e laboratório', async () => {
    await send(page, { type: 'skipOnboarding' });
    await send(page, { type: 'lab', what: 'levels' });
    await send(page, { type: 'lab', what: 'levels' });
    await send(page, { type: 'lab', what: 'materials' });
    for (let i = 0; i < 3; i++) await send(page, { type: 'lab', what: 'item' });
    await advance(page, 10);
    const s = await st(page);
    m.afterLab = { level: s.char?.level, tabs: s.tabs, gold: s.wallet.gold, attrPoints: s.tree?.attrPoints, skillPoints: s.tree?.points };
  });

  await step('todas as janelas (estado normal)', async () => {
    for (const [label, tela] of [['Equipamento', 'inventario'], ['Atributos', 'atributos'], ['Skills', 'skills'], ['Filtro', 'filtro'], ['Bancada', 'bancada'], ['Mercador', 'mercador'], ['Mapas', 'mapas'], ['Opções', 'opcoes']] as const) {
      // Janela ainda trancada pelo progresso (a Ruptura só abre depois do Salão) não é falha: fica anotada.
      if (!(await openTab(page, label))) { m[`trancada:${label}`] = true; continue; }
      await shot(page, tela, w, 'normal');
      await layoutAudit(page, `${tela}-${w}`);
      await closeTab(page);
    }
    // Skills: abas Árvore e IA.
    await openTab(page, 'Skills');
    // A aba de talentos se chamava "Árvore da Brasa" e virou "Talentos" (glossário, 2026-12-10): aceita os dois nomes.
    for (const [aba, nome] of [[/Árvore da Brasa|Talentos/, 'arvore'], [/^IA/, 'ia']] as const) {
      const tab = page.getByRole('tab', { name: aba });
      if (await tab.count()) { await tab.click(); await sleep(150); await shot(page, `skills-${nome}`, w, 'normal'); }
    }
    await closeTab(page);
  });

  await step('bancada: Polimento, Têmpera, Ascensão, Reforja', async () => {
    await openTab(page, 'Bancada');
    const pick = page.locator('.bc-pecas .item.r0, .bc-pecas .item.r1').first();
    if (await pick.count()) await pick.click(); else await page.locator('.bc-pecas .item').first().click();
    await sleep(200);
    await shot(page, 'bancada', w, 'item');
    const crafted: Record<string, boolean> = {};
    for (const [i, tool] of ['polimento', 'tempera', 'ascensao', 'reforja'].entries()) {
      await page.locator('.bc-ferr').nth(i).click();
      await sleep(100);
      const use = page.locator('.bc-previa .acao-btn');
      const before = await st(page);
      const enabled = await use.isEnabled();
      if (enabled) {
        await use.click();
        await sleep(400);
        const confirm = page.locator('.modal').getByRole('button', { name: 'Confirmar' });
        if (await confirm.count()) { await confirm.click(); await sleep(300); }
      }
      const after = await st(page);
      crafted[tool] = enabled && after.rev !== before.rev;
      await shot(page, 'bancada', w, tool);
    }
    m.crafted = crafted;
    await layoutAudit(page, `bancada-${w}`);
    // Carta de uma peça da lista (no toque, o primeiro toque mostra a carta) e o Crisol
    const peca = page.locator('.bc-pecas .item').nth(1);
    if (await peca.count()) { await peca.click(); await sleep(200); await shot(page, 'bancada', w, 'carta'); }
    const crisol = page.locator('.bc-ferr.f-crucible');
    if (await crisol.count()) {
      await crisol.click();
      await sleep(200);
      await shot(page, 'crisol', w, 'vazio');
      const doadora = page.locator('.bc-pecas .item').first();
      if (await doadora.count()) { await doadora.click(); await sleep(200); }
      await shot(page, 'crisol', w, 'peca');
      await layoutAudit(page, `crisol-${w}`);
    }
    await closeTab(page);
    // Mercador: tela própria no trilho (esqueleto aprovado)
    await openTab(page, 'Mercador');
    await sleep(150);
    await shot(page, 'mercador', w, 'normal');
    await layoutAudit(page, `mercador-${w}`);
    const oferta = page.locator('.mc-peca').first();
    if (await oferta.count()) { await oferta.click(); await sleep(200); await shot(page, 'mercador', w, 'carta'); }
    // no toque a carta fica presa: fechar antes de seguir (por cima de tudo, ela segurava os passos seguintes)
    const fechaCarta = page.locator('.carta.presa .carta-fechar');
    if (await fechaCarta.count()) { await fechaCarta.click(); await sleep(100); }
    await closeTab(page);
  });

  await step('desmanche e lixeira (desfazer)', async () => {
    await openTab(page, 'Equipamento');
    const it = page.locator('.bolsa-grade .item.r1, .bolsa-grade .item.r0').first();
    if (await it.count()) {
      await it.click();
      await page.getByRole('button', { name: /^Desmanchar por / }).click();
      await sleep(250);
    }
    await page.getByRole('tab', { name: 'Lixeira' }).click();
    await sleep(150);
    await shot(page, 'lixeira', w, 'com-itens');
    const before = (await st(page)).trash.length;
    const undo = page.getByRole('button', { name: 'Desfazer' }).first();
    if (await undo.count()) { await undo.click(); await sleep(250); }
    m.trashUndo = { before, after: (await st(page)).trash.length };
    await shot(page, 'lixeira', w, 'desfeito');
    await page.getByRole('tab', { name: 'Materiais' }).click();
    await sleep(150);
    await shot(page, 'materiais', w, 'normal');
    await page.getByRole('tab', { name: /Baú/ }).click();
    await sleep(150);
    await shot(page, 'bau', w, 'vazio');
    await closeTab(page);
  });

  await step('atributos e Skills (pontos)', async () => {
    await openTab(page, 'Atributos');
    const plus = page.getByRole('button', { name: '+1' }).first();
    const a0 = (await st(page)).tree?.attrPoints ?? 0;
    if (await plus.isEnabled()) { await plus.click(); await sleep(200); }
    m.attrClick = { before: a0, after: (await st(page)).tree?.attrPoints };
    await shot(page, 'personagem', w, 'ponto-gasto');
    await closeTab(page);
    await openTab(page, 'Skills');
    const p0 = (await st(page)).tree?.points ?? 0;
    const mais = page.locator('.skl .marca.proxima').first();
    if (await mais.count()) { await mais.click(); await sleep(200); }
    m.skillClick = { before: p0, after: (await st(page)).tree?.points };
    await shot(page, 'skills', w, 'ponto-gasto');
    await closeTab(page);
    await openTab(page, 'Talentos');
    await sleep(150);
    const node = page.locator('.tal-ramo button').first();
    if (await node.count()) { await node.click(); await sleep(250); }
    await shot(page, 'skills-arvore', w, 'ponto-gasto');
    await closeTab(page);
  });

  await step('filtro de loot', async () => {
    await openTab(page, 'Filtro');
    const strict = page.getByRole('radio', { name: /Estrito/ });
    if (await strict.count()) await strict.first().click(); else await page.getByText('Estrito').first().click();
    await sleep(200);
    m.filterAfter = (await st(page)).filter.preset;
    await shot(page, 'filtro', w, 'estrito');
    const edit = page.getByRole('button', { name: 'Editar uma cópia' });
    if (await edit.count()) { await edit.click(); await sleep(200); await shot(page, 'filtro', w, 'personalizado'); }
    await closeTab(page);
  });

  await step('morte (Covil da Ruptura acima do nível)', async () => {
    const h = await send(page, { type: 'forgeHeart' });
    const e = await send(page, { type: 'enterLair' });
    m.lair = { forge: h, enter: e };
    let n = 0;
    while (n < 4000 && !(await st(page)).death) { await advance(page, 50); n += 50; }
    m.deathAfterSeconds = n / 10;
    await sleep(300);
    await shot(page, 'morte', w, 'erro');
    await layoutAudit(page, `morte-${w}`);
    const close = page.locator('.death-card').getByRole('button', { name: 'Fechar' });
    if (await close.count()) await close.click();
  });

  await step('estado cheio: bolsa 60/60, números grandes, 1 h de jogo', async () => {
    for (let i = 0; i < 6; i++) await send(page, { type: 'lab', what: 'materials' });
    await advance(page, 36000);
    let s = await st(page);
    let guard = 0;
    while (s.inventory.length < s.inventorySize && guard++ < 70) { await send(page, { type: 'lab', what: 'item' }); s = await st(page); }
    await advance(page, 20);
    s = await st(page);
    m.full = { bag: `${s.inventory.length}/${s.inventorySize}`, gold: s.wallet.gold, level: s.char?.level, deaths: s.char?.deaths, zone: s.maps?.current?.key };
    await shot(page, 'hud', w, 'cheio');
    for (const [label, tela] of [['Equipamento', 'inventario'], ['Bancada', 'bancada'], ['Atributos', 'atributos'], ['Mapas', 'mapas']] as const) {
      if (await openTab(page, label)) { await shot(page, tela, w, 'cheio'); await closeTab(page); }
    }
  });

  await step('erro: desequipar com a bolsa cheia', async () => {
    await openTab(page, 'Equipamento');
    await page.locator('.boneco .espaco:not(.vazio)').first().click();
    await sleep(150);
    await page.getByRole('button', { name: 'Desequipar' }).click();
    await sleep(400);
    await shot(page, 'inventario', w, 'erro');
    const toasts = await page.locator('.toast').allTextContents();
    m.errorToast = toasts;
    await closeTab(page);
  });

  // Heróis da Era ficam na abertura (F8): Opções → "Ir para a abertura" → "Novo herói"; o herói criado vira o ativo.
  await step('nome longo (24 letras) e segundo herói, pela abertura', async () => {
    await openTab(page, 'Opções');
    await page.getByRole('button', { name: 'Ir para a abertura' }).click();
    await page.getByRole('button', { name: /Novo herói/ }).click();
    await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Aldegundes Brasaferro IV');
    await shot(page, 'abertura', w, 'criar');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForSelector('.abertura', { state: 'detached', timeout: 10000 });
    await sleep(400);
    const s = await st(page);
    m.chars = s.characters.map((c) => c.name);
    await advance(page, 30);
    await shot(page, 'hud', w, 'nome-longo');
    await openTab(page, 'Atributos');
    await shot(page, 'personagem', w, 'nome-longo');
    await closeTab(page);
  });

  await step('confirmação (excluir herói), na abertura', async () => {
    await openTab(page, 'Opções');
    await page.getByRole('button', { name: 'Ir para a abertura' }).click();
    await page.waitForSelector('.abertura');
    await shot(page, 'abertura', w, 'lista');
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await sleep(200);
    await shot(page, 'confirmar', w, 'modal');
    await page.getByRole('button', { name: 'Manter' }).click();
    await page.getByRole('button', { name: 'Jogar' }).click();
    await page.waitForSelector('.abertura', { state: 'detached', timeout: 10000 });
  });

  await ctx.close();
}

// ─────────────────────────────── modo normal ───────────────────────────────

async function resourceBytes(page: Page): Promise<{ transfer: number; decoded: number; count: number }> {
  return page.evaluate(() => {
    const r = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return {
      transfer: r.reduce((s, x) => s + x.transferSize, 0) + (nav?.transferSize ?? 0),
      decoded: r.reduce((s, x) => s + x.decodedBodySize, 0) + (nav?.decodedBodySize ?? 0),
      count: r.length,
    };
  });
}

/** Tempo até jogável num perfil novo: abertura → tela de criação; criar → arena desenhada. Com ou sem rede emulada. */
async function timeToPlay(browser: Browser, base: string, w: number, net: { name: string; down: number; up: number; latency: number } | null): Promise<void> {
  const { ctx, page } = await newPage(browser, w);
  watch(page, `tempo-${net?.name ?? 'local'}-${w}`);
  const cdp = await ctx.newCDPSession(page);
  if (net) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: net.latency, downloadThroughput: net.down / 8, uploadThroughput: net.up / 8 });
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const t0 = Date.now();
  await page.goto(base, { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Criar herói' }).waitFor({ timeout: 120000 });
  const tCreate = Date.now() - t0;
  const bytesCreate = await resourceBytes(page);
  await page.getByRole('textbox', { name: 'Nome' }).fill('Medida');
  const t1 = Date.now();
  await page.getByRole('button', { name: 'Criar herói' }).click();
  await page.waitForSelector('.arena-host canvas', { timeout: 120000 });
  await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 120000 });
  const tArena = Date.now() - t1;
  const bytesArena = await resourceBytes(page);
  const gl = await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('webgl');
    const ext = c?.getExtension('WEBGL_debug_renderer_info');
    return ext && c ? String(c.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'sem WebGL';
  });
  results[`tempoAteJogavel:${net?.name ?? 'local'}:${w}`] = { msAteTelaDeCriacao: tCreate, msDoCliqueAteArena: tArena, msTotal: tCreate + tArena, bytesAteCriacao: bytesCreate, bytesAteArena: bytesArena, webgl: gl };
  console.log(`  tempo até jogável (${net?.name ?? 'local'}, ${w}px): criação ${tCreate} ms, arena +${tArena} ms; ${Math.round(bytesArena.decoded / 1024)} KB`);
  await ctx.close();
}

async function normalRun(browser: Browser, base: string, w: number): Promise<void> {
  console.log(`\n== modo normal, ${w}px`);
  const { ctx, page } = await newPage(browser, w);
  const run = `normal-${w}`;
  watch(page, run);
  const m: Record<string, unknown> = {};
  results[run] = m;

  await step('abrir pela primeira vez e criar', async () => {
    await page.goto(base);
    await page.getByRole('button', { name: 'Criar herói' }).waitFor();
    await shot(page, 'criar', w, 'normal');
    await page.getByRole('textbox', { name: 'Nome' }).fill('Brunhilde');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
  });

  await step('60 s de combate em tempo real', async () => {
    const t0 = Date.now();
    let i = 0;
    while (Date.now() - t0 < 60000) {
      if (w === 1440 || i % 3 === 0) await page.screenshot({ path: `${SHOTS}/combate/${w}-${String(i).padStart(2, '0')}s.png` });
      i += 2;
      await sleep(Math.max(0, t0 + i * 1000 - Date.now()));
    }
    await shot(page, 'hud', w, 'tempo-real-60s');
    m.after60s = await page.evaluate(() => document.querySelector('.cronica')?.textContent?.slice(0, 400) ?? null);
  });

  await step('salvar e recarregar a página', async () => {
    await page.locator('nav.menu button[aria-label="Opções"]').click();
    const save = page.getByRole('button', { name: 'Salvar' }).first();
    if (await save.count()) await save.click();
    await sleep(1500);
    await closeTab(page);
    const t0 = Date.now();
    await page.reload();
    await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
    m.reloadMs = Date.now() - t0;
    m.afterReload = await page.evaluate(() => document.querySelector('.heroi .nome')?.textContent ?? null);
    await shot(page, 'recarregar', w, 'ok');
  });

  await step('segunda aba aberta', async () => {
    const p2 = await ctx.newPage();
    watch(p2, `${run}-aba2`);
    await p2.goto(base);
    await sleep(2500);
    await p2.screenshot({ path: `${SHOTS}/segunda-aba-${w}-erro.png` });
    m.secondTab = await p2.evaluate(() => document.querySelector('.lock-screen')?.textContent ?? document.body.innerText.slice(0, 200));
    // A primeira aba fecha: a segunda assume sozinha?
    await page.close();
    await sleep(4000);
    m.secondTabAfterFirstClosed = await p2.evaluate(() => (document.querySelector('.lock-screen') ? 'continua travada (precisa recarregar)' : 'assumiu'));
    await p2.screenshot({ path: `${SHOTS}/segunda-aba-${w}-depois-de-fechar-a-primeira.png` });
    await p2.reload();
    await sleep(3000);
    m.secondTabAfterReload = await p2.evaluate(() => (document.querySelector('.lock-screen') ? 'travada' : document.querySelector('.heroi .nome')?.textContent ?? 'sem herói'));
    await p2.close();
  });

  await ctx.close();
}

/** Save corrompido: estraga o `current` (o jogo deve cair no backup e avisar) e depois os dois. */
async function corruptRun(browser: Browser, base: string): Promise<void> {
  console.log('\n== save corrompido, 1440px');
  const { ctx, page } = await newPage(browser, 1440);
  watch(page, 'corrupcao');
  const m: Record<string, unknown> = {};
  results.corrupcao = m;
  const corrupt = (keys: string[]) => page.evaluate((ks) => new Promise<string>((res) => {
    const req = indexedDB.open('oathbrand');
    req.onsuccess = () => {
      const db = req.result;
      const names = [...db.objectStoreNames];
      const tx = db.transaction(names[0]!, 'readwrite');
      const store = tx.objectStore(names[0]!);
      for (const k of ks) store.put({ version: 999, state: { lixo: true } }, k);
      tx.oncomplete = () => { db.close(); res(`stores=${names.join(',')}`); };
      tx.addEventListener('error', () => res(`erro ${String(tx.error)}`));
    };
    req.addEventListener('error', () => res('sem banco'));
  }), keys);

  await step('criar e salvar duas vezes (current + backup)', async () => {
    await page.goto(base);
    await page.getByRole('textbox', { name: 'Nome' }).fill('Salva');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 60000 });
    for (let i = 0; i < 2; i++) {
      await page.locator('nav.menu button[aria-label="Opções"]').click();
      await page.getByRole('button', { name: 'Salvar' }).first().click();
      await sleep(1200);
      await closeTab(page);
      await sleep(800);
    }
  });
  await step('current corrompido → backup', async () => {
    m.corruptCurrent = await corrupt(['current']);
    await page.reload();
    await sleep(4000);
    m.afterCurrentCorrupt = await page.evaluate(() => document.querySelector('.heroi .nome')?.textContent ?? (document.querySelector('.create-screen') ? 'tela de criação (save perdido)' : document.body.innerText.slice(0, 120)));
    await page.screenshot({ path: `${SHOTS}/save-1440-current-corrompido.png` });
    await page.locator('nav.menu button[aria-label="Opções"]').click().catch(() => undefined);
    await sleep(300);
    m.errorsPanel = await page.locator('.janela').textContent().catch(() => null);
    await page.screenshot({ path: `${SHOTS}/opcoes-1440-erro-save.png` });
  });
  await step('current e backup corrompidos', async () => {
    m.corruptBoth = await corrupt(['current', 'backup']);
    await page.reload();
    await sleep(4000);
    m.afterBothCorrupt = await page.evaluate(() => (document.querySelector('.create-screen') ? 'tela de criação (save perdido sem aviso?)' : document.querySelector('.heroi .nome')?.textContent ?? document.body.innerText.slice(0, 160)));
    await page.screenshot({ path: `${SHOTS}/save-1440-tudo-corrompido.png` });
  });
  await ctx.close();
}

/** Check-in de 2 minutos: depois de 1 h fora (simulada no modo de teste), quantos toques até "pronto". */
async function checkinRun(browser: Browser, base: string): Promise<void> {
  console.log('\n== check-in, 1440px');
  const { ctx, page } = await newPage(browser, 1440);
  watch(page, 'checkin');
  let taps = 0;
  const log: string[] = [];
  const tap = async (what: string, fn: () => Promise<unknown>) => { await fn(); taps++; log.push(`${taps}. ${what}`); await sleep(250); };
  await step('preparar herói com 1 h de jogo (pontos e itens parados)', async () => {
    await page.goto(`${base}/?test=1&seed=777`);
    await page.waitForFunction(() => window.__TEST__?.ready());
    await page.getByRole('textbox', { name: 'Nome' }).fill('Volta');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForFunction(() => !!window.__TEST__!.state()?.char);
    await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
    await send(page, { type: 'skipOnboarding' });
    await advance(page, 36000);
    await shot(page, 'checkin', 1440, 'volta');
  });
  await step('fazer o check-in pela interface', async () => {
    const s0 = await st(page);
    const before = { attr: s0.tree?.attrPoints ?? 0, skill: s0.tree?.points ?? 0, upgrades: s0.upgrades, bag: s0.inventory.length, ascension: s0.wallet.ascension ?? 0, polish: s0.wallet.polish ?? 0, reforge: s0.wallet.reforge ?? 0, ash: s0.wallet.ash ?? 0, gold: s0.wallet.gold ?? 0 };
    // 1) Relatório offline: não existe (Fase 2). 2) Equipar melhorias.
    if (s0.upgrades > 0) await tap('Equipar melhorias', () => page.locator('button.melhorias').click());
    // 3) Bancada: não há "Fazer todas"; cada forja = abrir, escolher item, escolher ferramenta, usar.
    const s1 = await st(page);
    if ((s1.wallet.ascension ?? 0) > 0 || (s1.wallet.polish ?? 0) > 0) {
      await tap('abrir Bancada', () => openTab(page, 'Bancada'));
      await tap('escolher a arma equipada', () => page.locator('.g-heroina .item').first().click());
      await tap('escolher Ascensão', () => page.locator('.bc-ferr').nth(2).click());
      if (await page.locator('.bc-previa .acao-btn').isEnabled()) await tap('Usar Pedra de Ascensão', () => page.locator('.bc-previa .acao-btn').click());
      await tap('fechar Bancada', () => closeTab(page));
    }
    // 4) Pontos: Atributos → Sugestão; Skills → Sugestão.
    const s2 = await st(page);
    if ((s2.tree?.attrPoints ?? 0) > 0) {
      await tap('abrir Atributos', () => openTab(page, 'Atributos'));
      await tap('Sugestão (atributos)', () => page.getByRole('button', { name: 'Sugestão' }).first().click());
      await tap('fechar', () => closeTab(page));
    }
    const s3 = await st(page);
    if ((s3.tree?.points ?? 0) > 0) {
      await tap('abrir Skills', () => openTab(page, 'Skills'));
      const sug = page.getByRole('button', { name: 'Sugestão' }).first();
      if (await sug.count()) await tap('Sugestão (skills)', () => sug.click());
      await tap('fechar', () => closeTab(page));
    }
    // 5) Próximo mapa: automático (0 toques).
    const s4 = await st(page);
    results.checkin = { taps, log, before, after: { attr: s4.tree?.attrPoints, skill: s4.tree?.points, upgrades: s4.upgrades, bag: s4.inventory.length, ascension: s4.wallet.ascension ?? 0 }, bagFull: s4.inventory.length >= s4.inventorySize };
    await shot(page, 'checkin', 1440, 'feito');
  });
  await ctx.close();
}

async function main(): Promise<void> {
  const server = await preview({ preview: { port: 4319, strictPort: true, open: false }, logLevel: 'warn' });
  const base = 'http://localhost:4319';
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  try {
    if (PHASES.includes('teste')) for (const w of WIDTHS) await testRun(browser, base, w);
    if (PHASES.includes('checkin')) await checkinRun(browser, base);
    if (PHASES.includes('tempo')) {
      for (const w of [1440, 360]) await timeToPlay(browser, base, w, null);
      await timeToPlay(browser, base, 1440, { name: 'fast4g-9mbps-60ms', down: 9_000_000, up: 1_500_000, latency: 60 });
      await timeToPlay(browser, base, 1440, { name: 'slow4g-1.6mbps-150ms', down: 1_600_000, up: 750_000, latency: 150 });
    }
    if (PHASES.includes('normal')) for (const w of WIDTHS.filter((x) => x === 1440 || x === 360)) await normalRun(browser, base, w);
    if (PHASES.includes('corrupcao')) await corruptRun(browser, base);
  } finally {
    await browser.close();
    await new Promise<void>((r) => server.httpServer.close(() => r()));
    save();
  }
}

function save(): void {
  const stamp = PHASES.join('+');
  writeFileSync(`${LOGS}/play-${stamp}.json`, JSON.stringify({ results, failures, console: consoleLog }, null, 2));
  console.log(`\nfalhas de passo: ${failures.length}; mensagens de console (erro/aviso): ${consoleLog.length}`);
  for (const f of failures) console.log(`  ✗ ${f}`);
}

void main();
