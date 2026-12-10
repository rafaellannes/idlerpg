/**
 * Diagnóstico da reauditoria (2026-12-10): o passo "desmanche e lixeira" do play.spec.ts falha em 360 e 768 px e passa
 * em 1024 e 1440. Repete o caminho no build de produção (vite preview, porta 4322) e registra, para cada largura, a
 * mensagem inteira do Playwright, a caixa do botão "Desmanchar" e o elemento que está por cima do centro dele.
 * Não altera o jogo. Rodar:  npm run build && npx tsx docs/auditoria/2026-12-10-reauditoria/diagnosticos/desmanche-retrato.ts
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import type { Command } from '../../../../src/bridge/protocol';

const OUT = 'docs/auditoria/2026-12-10-reauditoria';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const server = await preview({ preview: { port: 4322, strictPort: true, open: false }, logLevel: 'warn' });
  const browser = await chromium.launch({ executablePath: join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe'), headless: true });
  const out: Record<string, unknown> = {};
  try {
    for (const [w, h] of [[360, 780], [768, 1024], [820, 1180], [1024, 768]] as const) {
      const mobile = w <= 400;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
      await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
      const page = await ctx.newPage();
      const send = (c: Command) => page.evaluate((x) => window.__TEST__!.send(x), c);
      await page.goto('http://localhost:4322/?test=1&seed=12345');
      await page.waitForFunction(() => window.__TEST__?.ready(), null, { timeout: 30000 });
      await page.getByRole('textbox', { name: 'Nome' }).fill('Isolde');
      await page.getByRole('button', { name: 'Novo herói' }).click();
      await page.waitForFunction(() => !!window.__TEST__!.state()?.char);
      // Joga 3 min simulados com o guia ligado (como o play.spec.ts) para cair item Comum/Encantado na bolsa.
      const t0 = await page.evaluate(() => window.__TEST__!.state()!.tick);
      await page.evaluate(() => window.__TEST__!.advance(1800));
      await page.waitForFunction((t) => (window.__TEST__!.state()?.tick ?? 0) >= t, t0 + 1800, { timeout: 180000 });
      await send({ type: 'skipOnboarding' });
      await send({ type: 'lab', what: 'levels' });
      for (let i = 0; i < 3; i++) await send({ type: 'lab', what: 'item' });
      await sleep(600);
      await page.locator('nav.menu button[aria-label="Inventário"]').click();
      await page.locator('.janela').waitFor();
      await sleep(200);
      const it = page.locator('.grid.bolsa button.slot.rarity-1, .grid.bolsa button.slot.rarity-0').first();
      const r: Record<string, unknown> = { itens: await it.count() };
      // A aba Lixeira (o outro clique do passo que pode estourar o tempo).
      const lix = page.getByRole('tab', { name: 'Lixeira' });
      const lbox = await lix.boundingBox().catch(() => null);
      r.abaLixeira = lbox;
      if (lbox) {
        r.abaLixeiraPorCima = await page.evaluate(({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 60)}"` : null;
        }, { x: lbox.x + lbox.width / 2, y: lbox.y + lbox.height / 2 });
      }
      if (await it.count()) {
        // Marca a janela e o slot para ver se a tela é recriada entre um quadro e outro.
        await page.evaluate(() => { (document.querySelector('.janela') as HTMLElement & { _m?: number })._m = 1; });
        if (mobile) await it.tap(); else await it.click();
        r.gesto = mobile ? 'toque (tap)' : 'clique de mouse';
        r.logo = await page.evaluate(() => ({ selecionado: !!document.querySelector('.slot-selected'), acoes: document.querySelectorAll('.inv-dica-acoes button').length }));
        await sleep(250);
        // Segundo toque no mesmo item, depois de a tela assentar (o jogador tentaria de novo).
        await sleep(300);
        // O que se mexe: topo da janela, do slot e altura do documento em 30 quadros seguidos.
        r.movimento = await page.evaluate(async () => {
          const ys: string[] = [];
          for (let k = 0; k < 30; k++) {
            const j = document.querySelector('.janela')?.getBoundingClientRect();
            const sl = document.querySelector('.grid.bolsa button.slot')?.getBoundingClientRect();
            const sc = document.querySelector('.janela')?.scrollTop ?? 0;
            ys.push(`${Math.round(j?.top ?? -1)}/${Math.round(j?.height ?? -1)}/${Math.round(sl?.top ?? -1)}/${Math.round(sc)}`);
            await new Promise((res) => requestAnimationFrame(() => res(null)));
          }
          return [...new Set(ys)].slice(0, 12);
        });
        try {
          if (mobile) await it.tap({ timeout: 3000 }); else await it.click({ timeout: 3000 });
        } catch (e) {
          r.segundoToqueErro = e instanceof Error ? e.message.split('\n')[0] : String(e);
        }
        await sleep(250);
        r.segundoToque = await page.evaluate(() => ({ selecionado: !!document.querySelector('.slot-selected'), acoes: document.querySelectorAll('.inv-dica-acoes button').length }));
        // Mesmo item, clique de DOM (sem ponteiro) e clique de mouse no centro do slot: separa "handler" de "algo por cima".
        const sb = await it.boundingBox();
        r.slotCaixa = sb;
        r.slotPorCima = sb ? await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}` : null; }, { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 }) : null;
        await it.evaluate((el) => (el as HTMLElement).click());
        await sleep(200);
        r.cliqueDom = await page.evaluate(() => ({ selecionado: !!document.querySelector('.slot-selected'), acoes: document.querySelectorAll('.inv-dica-acoes button').length }));
        r.depois250ms = await page.evaluate(() => ({ selecionado: !!document.querySelector('.slot-selected'), acoes: document.querySelectorAll('.inv-dica-acoes button').length, mesmaJanela: (document.querySelector('.janela') as HTMLElement & { _m?: number })?._m === 1, ativo: document.activeElement?.className ?? null }));
        // A dica do item: existe? onde? quais ações? E o que se mexe sozinho (o Playwright diz "not stable").
        r.dica = await page.evaluate(async () => {
          const d = document.querySelector('.inv-dica');
          const acoes = [...document.querySelectorAll('.inv-dica-acoes button')].map((b) => (b.textContent ?? '').trim());
          const caixas: string[] = [];
          for (let k = 0; k < 3; k++) {
            const b = document.querySelector('.inv-dica-acoes button')?.getBoundingClientRect();
            const j = document.querySelector('.janela .janela-corpo, .janela')?.scrollTop;
            caixas.push(b ? `${Math.round(b.x)},${Math.round(b.y)} rolagem ${j}` : 'sem botão');
            await new Promise((r) => requestAnimationFrame(() => r(null)));
          }
          const box = d?.getBoundingClientRect();
          return { existe: !!d, caixa: box ? [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)] : null, acoes, caixas, vh: innerHeight };
        });
        const btn = page.getByRole('button', { name: /^Desmanchar/ });
        r.botoes = await btn.count();
        r.rotulos = await btn.allTextContents();
        if (await btn.count()) {
          const box = await btn.first().boundingBox();
          r.caixa = box;
          if (box) {
            r.porCima = await page.evaluate(({ x, y }) => {
              const el = document.elementFromPoint(x, y);
              return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 60)}"` : null;
            }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
          }
          try {
            await btn.first().click({ timeout: 4000 });
            r.clique = 'ok';
          } catch (e) {
            r.clique = e instanceof Error ? e.message.split('\n').filter((l) => l.trim()).slice(0, 12).join(' | ') : String(e);
          }
        }
        await page.screenshot({ path: `${OUT}/screens/diag-desmanche-${w}.png` });
      }
      out[`${w}x${h}`] = r;
      console.log(w, JSON.stringify(r));
      await ctx.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  writeFileSync(`${OUT}/logs/diag-desmanche-retrato.json`, JSON.stringify(out, null, 2));
}

void main();
