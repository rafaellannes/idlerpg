/**
 * Auditoria de acessibilidade (skill `accessibility-engineering`): roda o axe-core em cada tela do jogo, inclusive nas
 * janelas que só abrem por clique (a linha de comando do axe só enxerga a página inicial), e faz as checagens de
 * teclado, movimento, zoom e cores forçadas que dá para automatizar.
 *
 * Uso: npm run build && AXE_PATH=<pasta>/axe.min.js npx tsx scripts/auditoria/a11y.ts [larguras=1440,360]
 * O axe.min.js vem do pacote `axe-core` (MPL-2.0), na versão que o `@axe-core/cli@4.13.0` usa; baixe com
 * `npm pack axe-core@4.13.0` numa pasta à parte. Saída em $AUDIT_OUT/a11y/ (JSON por largura) e capturas em screens/.
 * Leitor de tela (NVDA, VoiceOver) não é automatizável aqui: fica como verificação manual.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { preview } from 'vite';
import type { Command } from '../../src/bridge/protocol';
import { outDir } from './out';

const WIDTHS = (process.argv[2] ?? '1440,360').split(',').map(Number);
const HEIGHT: Record<number, number> = { 360: 780, 720: 450, 768: 1024, 1024: 768, 1440: 900 };
const AXE = process.env.AXE_PATH;
if (!AXE) throw new Error('defina AXE_PATH com o caminho do axe.min.js (pacote axe-core 4.13.0)');
const axeSource = readFileSync(AXE, 'utf8');
const OUT = outDir('a11y');
const SHOTS = outDir('screens');
const WINDOWS = ['Equipamento', 'Atributos', 'Skills', 'Talentos', 'Filtro', 'Bancada', 'Mercador', 'Mapas', 'Opções'];
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

interface AxeNode { target: string[]; html: string; failureSummary?: string }
interface AxeRule { id: string; impact: string | null; help: string; helpUrl: string; tags: string[]; nodes: AxeNode[] }
interface AxeResult { violations: AxeRule[]; incomplete: AxeRule[]; passes: { id: string }[] }
interface ScreenResult { screen: string; violations: AxeRule[]; incomplete: { id: string; count: number }[]; passes: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const send = (page: Page, cmd: Command) => page.evaluate((c) => window.__TEST__!.send(c), cmd);

async function runAxe(page: Page, screen: string): Promise<ScreenResult> {
  const has = await page.evaluate(() => 'axe' in window);
  if (!has) await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(async (tags) => {
    const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<unknown> } }).axe;
    return axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] });
  }, TAGS) as AxeResult;
  const trim = (rules: AxeRule[]) => rules.map((v) => ({ ...v, nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target, html: n.html.slice(0, 160), failureSummary: n.failureSummary?.slice(0, 300) })) }));
  return { screen, violations: trim(r.violations), incomplete: r.incomplete.map((i) => ({ id: i.id, count: i.nodes.length })), passes: r.passes.length };
}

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

async function openWindow(page: Page, label: string): Promise<boolean> {
  const btn = page.locator(`nav.menu button[aria-label="${label}"]`);
  if (!(await btn.count())) return openFromRail(page, label);
  if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  await page.locator('.tela-heroi').waitFor({ timeout: 3000 });
  await sleep(200);
  return true;
}

/** Percorre o Tab: quem recebe foco, se o foco é visível e se o foco fica preso. */
async function tabWalk(page: Page, steps = 60): Promise<{ visited: number; noVisibleFocus: string[]; trapped: boolean; order: string[] }> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const order: string[] = [];
  const noVisibleFocus: string[] = [];
  let same = 0;
  let last = '';
  for (let i = 0; i < steps; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== 'none' && s.boxShadow !== '');
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      return { id: `${el.tagName.toLowerCase()}:${name}`, visible };
    });
    if (!info) continue;
    order.push(info.id);
    if (!info.visible && !noVisibleFocus.includes(info.id)) noVisibleFocus.push(info.id);
    same = info.id === last ? same + 1 : 0;
    last = info.id;
    if (same >= 3) return { visited: new Set(order).size, noVisibleFocus, trapped: true, order: order.slice(0, 40) };
  }
  return { visited: new Set(order).size, noVisibleFocus, trapped: false, order: order.slice(0, 40) };
}

async function audit(browser: Browser, base: string, w: number): Promise<Record<string, unknown>> {
  console.log(`\n== ${w}px`);
  const mobile = w <= 400;
  const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] ?? 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
  const page = await ctx.newPage();
  const screens: ScreenResult[] = [];
  const extra: Record<string, unknown> = {};

  await page.goto(`${base}/?test=1&seed=12345`);
  await page.waitForFunction(() => window.__TEST__?.ready(), null, { timeout: 30000 });
  await sleep(300);
  screens.push(await runAxe(page, 'criar'));
  if (!mobile) extra.tabCriar = await tabWalk(page, 20);

  await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
  await page.getByRole('button', { name: 'Criar herói' }).click();
  await page.waitForFunction(() => !!window.__TEST__!.state()?.char);
  await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
  await sleep(500);
  await page.evaluate(() => window.__TEST__!.advance(300));
  await sleep(500);
  screens.push(await runAxe(page, 'hud'));
  if (!mobile) extra.tabHud = await tabWalk(page, 40);

  await send(page, { type: 'skipOnboarding' });
  await send(page, { type: 'lab', what: 'levels' });
  await send(page, { type: 'lab', what: 'materials' });
  for (let i = 0; i < 3; i++) await send(page, { type: 'lab', what: 'item' });
  await page.evaluate(() => window.__TEST__!.advance(10));
  await sleep(400);

  const locked: string[] = [];
  const escNaoFecha: string[] = [];
  for (const label of WINDOWS) {
    if (!(await openWindow(page, label))) { locked.push(label); continue; }
    screens.push(await runAxe(page, label));
    // Abas internas da janela (Equipamento: Bolsa/Baú/Lixeira/Materiais; Talentos: IA do herói). A Bancada não tem abas: é só a forja.
    const tabs = page.locator('.tela-corpo [role="tab"]');
    const n = await tabs.count();
    for (let i = 1; i < n; i++) {
      const name = ((await tabs.nth(i).textContent()) ?? `aba ${i}`).trim().slice(0, 24);
      await tabs.nth(i).click();
      await sleep(200);
      screens.push(await runAxe(page, `${label} › ${name}`));
    }
    if (!mobile && label === 'Bancada') extra.tabBancada = await tabWalk(page, 40);
    if (label === 'Bancada') {
      // Crisol (a sexta ferramenta): a arma como base, o 1º afixo marcado, e a peça da bolsa do mesmo tipo se houver
      await page.getByRole('radio', { name: /^Crisol/ }).click();
      const sel = await page.evaluate(() => {
        const st = window.__TEST__!.state()!;
        const w = st.equipment.weapon;
        const donor = st.crucible.eligible.find((e) => e.ok && e.itemId !== w?.id && !e.equipped)?.itemId;
        return w ? { baseId: w.id, donorIds: donor ? [donor] : [], keep: w.affixes[0] ? [{ itemId: w.id, affixId: w.affixes[0].id }] : [] } : null;
      });
      if (sel) await send(page, { type: 'crucibleSet', ...sel });
      await sleep(300);
      screens.push(await runAxe(page, `${label} › Crisol`));
      await page.screenshot({ path: join(SHOTS, `a11y-bancada-crisol-${w}.png`) });
      await page.getByRole('radio', { name: /^Polimento/ }).click();
    }
    await page.screenshot({ path: join(SHOTS, `a11y-${label.normalize('NFD').replace(/[^\w]/g, '').toLowerCase()}-${w}.png`) });
    // Esc fecha a janela?
    await page.keyboard.press('Escape');
    await sleep(200);
    if (await page.locator('.tela-heroi').count()) {
      escNaoFecha.push(label);
      await page.locator('.tela-heroi .fechar').first().click().catch(() => undefined);
      await sleep(150);
    }
  }
  extra.trancadas = locked;
  extra.escNaoFecha = escNaoFecha;

  if (!mobile) {
    // Movimento reduzido do sistema: o jogo deveria cortar animações de CSS e tremidas.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await sleep(300);
    extra.animacoesComMovimentoReduzido = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    extra.animacoesSemPreferencia = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    // Cores forçadas (alto contraste do Windows): só captura, para olhar.
    await openWindow(page, 'Equipamento');
    await page.emulateMedia({ forcedColors: 'active' });
    await sleep(300);
    await page.screenshot({ path: join(SHOTS, `a11y-cores-forcadas-${w}.png`) });
    await page.emulateMedia({ forcedColors: 'none' });
    await page.keyboard.press('Escape');
  }
  await ctx.close();
  return { width: w, screens, extra };
}

/** Zoom de 200%: o mesmo jogo numa janela de 720×450 CSS px (1440×900 com zoom 2×). */
async function zoom200(browser: Browser, base: string): Promise<Record<string, unknown>> {
  const ctx = await browser.newContext({ viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 });
  await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
  const page = await ctx.newPage();
  await page.goto(`${base}/?test=1&seed=12345`);
  await page.waitForFunction(() => window.__TEST__?.ready(), null, { timeout: 30000 });
  await page.getByRole('textbox', { name: 'Nome do herói' }).fill('Isolde');
  await page.getByRole('button', { name: 'Criar herói' }).click();
  await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
  await send(page, { type: 'skipOnboarding' });
  const out: Record<string, unknown> = {};
  for (const label of ['Equipamento', 'Bancada', 'Opções']) {
    if (!(await openWindow(page, label))) continue;
    out[label] = await page.evaluate(() => {
      const j = document.querySelector('.janela')!.getBoundingClientRect();
      return { overflowX: document.documentElement.scrollWidth - innerWidth, janelaCortada: j.right > innerWidth + 1 || j.bottom > innerHeight + 1 || j.left < -1 || j.top < -1 };
    });
    await page.screenshot({ path: join(SHOTS, `a11y-zoom200-${label.normalize('NFD').replace(/[^\w]/g, '').toLowerCase()}.png`) });
    await page.keyboard.press('Escape');
    await sleep(150);
  }
  await ctx.close();
  return out;
}

async function main(): Promise<void> {
  const server = await preview({ preview: { port: Number(process.env.AUDIT_PORT ?? 4320), strictPort: true, open: false }, logLevel: 'warn' });
  const base = `http://localhost:${process.env.AUDIT_PORT ?? 4320}`;
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    for (const w of WIDTHS) {
      const r = await audit(browser, base, w);
      writeFileSync(join(OUT, `axe-${w}.json`), JSON.stringify(r, null, 1));
      const screens = r.screens as ScreenResult[];
      const byRule = new Map<string, { impact: string | null; help: string; screens: string[]; nodes: number }>();
      for (const s of screens) for (const v of s.violations) {
        const e = byRule.get(v.id) ?? { impact: v.impact, help: v.help, screens: [], nodes: 0 };
        e.screens.push(s.screen);
        e.nodes += v.nodes.length;
        byRule.set(v.id, e);
      }
      console.log(`telas auditadas: ${screens.length}`);
      for (const [id, e] of [...byRule].toSorted((a, b) => ['critical', 'serious', 'moderate', 'minor'].indexOf(a[1].impact ?? '') - ['critical', 'serious', 'moderate', 'minor'].indexOf(b[1].impact ?? ''))) {
        console.log(`  [${e.impact}] ${id}: ${e.help} — ${e.screens.length} tela(s), ${e.nodes} elemento(s)`);
      }
      console.log('  extra:', JSON.stringify(r.extra).slice(0, 1500));
    }
    const z = await zoom200(browser, base);
    writeFileSync(join(OUT, 'zoom200.json'), JSON.stringify(z, null, 1));
    console.log('\nzoom 200%:', JSON.stringify(z));
  } finally {
    await browser.close();
    await new Promise<void>((res) => server.httpServer.close(() => res()));
  }
}

await main();
