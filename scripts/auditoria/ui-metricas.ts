/**
 * Métricas de "confusão" e de "cara genérica" por tela (skills `game-ui` e `frontend-design`): quantos estilos
 * diferentes aparecem (fontes, tamanhos, cores de texto, fundos, bordas, cantos, sombras), quanto texto e quantos
 * controles há na tela, quanto da arena a interface cobre, e quais peças batem no checklist de "cara de IA".
 *
 * Uso: npm run build && npx tsx scripts/auditoria/ui-metricas.ts [larguras=1440,360]
 * UI_DIST=<pasta> mede outra build (ex.: a do master, para o antes e depois).
 * Saída em $AUDIT_OUT/ui/metricas-<largura>.json e capturas em screens/ui-<tela>-<largura>.png.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { preview } from 'vite';
import type { Command } from '../../src/bridge/protocol';
import { outDir } from './out';

const WIDTHS = (process.argv[2] ?? '1440,360').split(',').map(Number);
const HEIGHT: Record<number, number> = { 360: 780, 768: 1024, 1440: 900 };
const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const OUT = outDir('ui');
const SHOTS = outDir('screens');
const WINDOWS = ['Equipamento', 'Atributos', 'Skills', 'Talentos', 'Filtro', 'Bancada', 'Mapas', 'Ruptura', 'Opções'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const send = (page: Page, cmd: Command) => page.evaluate((c) => window.__TEST__!.send(c), cmd);
const slug = (s: string) => s.normalize('NFD').replace(/[^\w]/g, '').toLowerCase();

interface Metrics {
  screen: string;
  fonts: Record<string, number>; fontSizes: number; sizeList: string[]; textColors: number; backgrounds: number; borders: number;
  radii: string[]; shadows: number; words: number; textBlocks: number; controls: number; smallText: number;
  uiCoverPct: number; allCapsLabels: number; centeredBlocks: number; nativeControls: number; emoji: number;
  /** Avisos visíveis ao mesmo tempo (meta da F10: no máximo 1) e blocos de texto em fonte de sistema (meta: 0). */
  toasts: number; systemFontBlocks: number;
}

async function measure(page: Page, screen: string): Promise<Metrics> {
  return page.evaluate((name) => {
    const vis = (el: Element) => {
      const b = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
    };
    const all = [...document.querySelectorAll('#app *')].filter(vis);
    const fonts = new Map<string, number>();
    const sizes = new Set<string>();
    const colors = new Set<string>();
    const bgs = new Set<string>();
    const borders = new Set<string>();
    const radii = new Set<string>();
    const shadows = new Set<string>();
    let words = 0;
    let blocks = 0;
    let small = 0;
    let caps = 0;
    let centered = 0;
    let emoji = 0;
    for (const el of all) {
      const s = getComputedStyle(el);
      const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? '').join(' ').trim();
      if (ownText) {
        blocks++;
        words += ownText.split(/\s+/).length;
        const f = s.fontFamily.split(',')[0]!.replace(/["']/g, '').trim();
        fonts.set(f, (fonts.get(f) ?? 0) + 1);
        sizes.add(s.fontSize);
        colors.add(s.color);
        if (parseFloat(s.fontSize) < 12) small++;
        if (s.textTransform === 'uppercase' || (ownText.length > 3 && ownText === ownText.toUpperCase() && /[A-ZÀ-Ú]{3}/.test(ownText))) caps++;
        if (s.textAlign === 'center' && ownText.split(/\s+/).length > 6) centered++;
        if (/\p{Extended_Pictographic}/u.test(ownText)) emoji++;
      }
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') bgs.add(s.backgroundColor);
      if (s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) > 0) borders.add(`${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`);
      if (s.borderImageSource && s.borderImageSource !== 'none') borders.add('nine-slice');
      if (s.borderTopLeftRadius !== '0px') radii.add(s.borderTopLeftRadius);
      if (s.boxShadow !== 'none') shadows.add(s.boxShadow);
    }
    const controls = all.filter((el) => el.matches('button, [role=button], [role=tab], input, select, a[href], [tabindex="0"]')).length;
    const native = all.filter((el) => el.matches('select, input[type=range], input[type=checkbox], input[type=radio]')).length;
    // Quanto da tela está coberto por interface opaca (amostra em grade de 24 px).
    let covered = 0;
    let total = 0;
    for (let y = 12; y < innerHeight; y += 24) for (let x = 12; x < innerWidth; x += 24) {
      total++;
      const el = document.elementFromPoint(x, y);
      if (el && el.tagName !== 'CANVAS' && el.closest('#app') && !el.closest('.arena, canvas')) {
        const st = getComputedStyle(el);
        if (st.backgroundColor !== 'rgba(0, 0, 0, 0)' || st.borderImageSource !== 'none' || el.childNodes.length) covered++;
      }
    }
    return {
      screen: name, fonts: Object.fromEntries(fonts), fontSizes: sizes.size, sizeList: [...sizes].toSorted((a, b) => parseFloat(a) - parseFloat(b)), textColors: colors.size, backgrounds: bgs.size,
      borders: borders.size, radii: [...radii], shadows: shadows.size, words, textBlocks: blocks, controls, smallText: small,
      uiCoverPct: Math.round((covered / total) * 100), allCapsLabels: caps, centeredBlocks: centered, nativeControls: native, emoji,
      toasts: document.querySelectorAll('.toast').length,
      systemFontBlocks: [...fonts].filter(([f]) => !['Jacquard 12', 'Alegreya SC', 'Alegreya'].includes(f)).reduce((n, [, c]) => n + c, 0),
    };
  }, screen);
}

async function openWindow(page: Page, label: string): Promise<boolean> {
  const btn = page.locator(`nav.menu button[aria-label="${label}"]`);
  if (!(await btn.count())) return false;
  if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  await page.locator('.tela-heroi').waitFor({ timeout: 3000 });
  await sleep(250);
  return true;
}

async function main(): Promise<void> {
  const server = await preview({ preview: { port: Number(process.env.AUDIT_PORT ?? 4321), strictPort: true, open: false }, build: { outDir: process.env.UI_DIST ?? 'dist' }, logLevel: 'warn' });
  const base = `http://localhost:${process.env.AUDIT_PORT ?? 4321}`;
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    for (const w of WIDTHS) {
      const mobile = w <= 400;
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] ?? 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      const out: Metrics[] = [];
      await page.goto(`${base}/?test=1&seed=12345`);
      await page.waitForFunction(() => window.__TEST__?.ready(), null, { timeout: 30000 });
      await sleep(300);
      out.push(await measure(page, 'criar'));
      await page.screenshot({ path: join(SHOTS, `ui-criar-${w}.png`) });
      await page.getByRole('textbox', { name: 'Nome' }).fill('Isolde');
      await page.getByRole('button', { name: 'Novo herói' }).click();
      await page.waitForSelector('.arena-carregando', { state: 'detached', timeout: 30000 });
      await page.evaluate(() => window.__TEST__!.advance(300));
      await sleep(600);
      out.push(await measure(page, 'hud-inicio'));
      await page.screenshot({ path: join(SHOTS, `ui-hud-inicio-${w}.png`) });
      await send(page, { type: 'skipOnboarding' });
      await send(page, { type: 'lab', what: 'levels' });
      await send(page, { type: 'lab', what: 'levels' });
      await send(page, { type: 'lab', what: 'materials' });
      for (let i = 0; i < 4; i++) await send(page, { type: 'lab', what: 'item' });
      await page.evaluate(() => window.__TEST__!.advance(600));
      await sleep(600);
      out.push(await measure(page, 'hud-meio'));
      await page.screenshot({ path: join(SHOTS, `ui-hud-meio-${w}.png`) });
      for (const label of WINDOWS) {
        if (!(await openWindow(page, label))) continue;
        out.push(await measure(page, label));
        await page.screenshot({ path: join(SHOTS, `ui-${slug(label)}-${w}.png`) });
        await page.keyboard.press('Escape');
        await sleep(150);
      }
      writeFileSync(join(OUT, `metricas-${w}.json`), JSON.stringify(out, null, 1));
      console.log(`\n== ${w}px`);
      console.table(out.map((m) => ({
        tela: m.screen, fontes: Object.keys(m.fonts).length, tamanhos: m.fontSizes, coresTexto: m.textColors, fundos: m.backgrounds,
        bordas: m.borders, cantos: m.radii.length, sombras: m.shadows, palavras: m.words, controles: m.controls,
        textoPequeno: m.smallText, maiusculas: m.allCapsLabels, cobreTela: `${m.uiCoverPct}%`, nativos: m.nativeControls,
        avisos: m.toasts, fonteSistema: m.systemFontBlocks,
      })));
      console.log('fontes por tela:', out.map((m) => `${m.screen}: ${Object.entries(m.fonts).map(([f, n]) => `${f}(${n})`).join(', ')}`).join(' | '));
      await ctx.close();
    }
  } finally {
    await browser.close();
    await new Promise<void>((res) => server.httpServer.close(() => res()));
  }
}

await main();
