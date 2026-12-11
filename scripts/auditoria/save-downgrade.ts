/**
 * Auditoria — o save some quando nenhuma cópia é legível? (cenário real: abrir um build antigo depois de jogar num novo,
 * ou disco que corrompeu as duas cópias). Não altera o jogo. Uso: npm run build && npx tsx scripts/auditoria/save-downgrade.ts
 *
 * Passos: cria herói "Original" e salva duas vezes (current + backup) → marca as duas cópias como versão 999
 * (o que um build antigo vê ao abrir um save novo), guardando o herói dentro → recarrega → o jogo abre a criação →
 * fecha o aviso, cria "Novo" e salva duas vezes → lê todas as chaves do IndexedDB (inclusive a quarentena): sobrou
 * alguma cópia com "Original"? O veredito sai em `6_original_sobrevive`.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { preview } from 'vite';
import { outDir } from './out';

const CHROME = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1200', 'chrome-win64', 'chrome.exe');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Lê todas as chaves do banco (current, backup e o que o jogo tiver criado, como a quarentena) e, em `future`, marca
 * `current` e `backup` como versão 999. Cada chave vira "vN: heróis".
 */
const idb = (page: Page, op: 'read' | 'future') => page.evaluate((o) => new Promise<Record<string, string>>((res) => {
  const req = indexedDB.open('oathbrand');
  req.addEventListener('success', () => {
    const db = req.result;
    const tx = db.transaction('saves', 'readwrite');
    const st = tx.objectStore('saves');
    const out: Record<string, string> = {};
    const keys = st.getAllKeys();
    keys.addEventListener('success', () => {
      for (const key of keys.result) {
        const k = String(key);
        const g = st.get(key);
        g.addEventListener('success', () => {
          const v = g.result as { version: number; state: { characters: { name: string }[] } } | undefined;
          if (!v) { out[k] = 'vazio'; return; }
          if (o === 'future' && (k === 'current' || k === 'backup')) { v.version = 999; st.put(v, k); }
          out[k] = `v${v.version}: ${(v.state?.characters ?? []).map((c) => c.name).join(', ')}`;
        });
      }
    });
    tx.addEventListener('complete', () => { db.close(); res(out); });
  });
}), op);

/** O que o jogador vê ao abrir: tela de criação e/ou o aviso de save (`.save-aviso`, com título). */
const opening = (page: Page) => page.evaluate(() => {
  const aviso = document.querySelector('.save-aviso h3')?.textContent ?? null;
  const criacao = !!document.querySelector('.create-screen');
  return { criacao, aviso, resumo: aviso ? `aviso: ${aviso}` : criacao ? 'tela de criação, sem aviso de save ilegível' : document.body.innerText.slice(0, 120) };
});

async function save(page: Page): Promise<void> {
  await page.locator('nav.menu button[aria-label="Opções"]').click();
  await page.getByRole('button', { name: 'Salvar agora' }).first().click();
  await sleep(1200);
  await page.locator('.tela-heroi .fechar').click();
  await sleep(600);
}

async function main(): Promise<void> {
  const server = await preview({ preview: { port: 4323, strictPort: true }, logLevel: 'warn' });
  const browser = await chromium.launch({ executablePath: CHROME });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript({ content: 'window.__name = function (f) { return f; };' });
  let page = await ctx.newPage();
  const log: Record<string, unknown> = {};
  try {
    await page.goto('http://localhost:4323/');
    await page.getByRole('textbox', { name: 'Nome' }).fill('Original');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForSelector('.arena-host canvas', { timeout: 60000 });
    await save(page); await save(page);
    await page.close(); // o jogo grava no pagehide; só depois mexemos no banco
    const raw = await ctx.newPage();
    await raw.goto('http://localhost:4323/manifest.webmanifest'); // mesma origem, sem iniciar o jogo
    log['1_depois_de_jogar'] = await idb(raw, 'read');
    log['2_build_antigo_ve'] = await idb(raw, 'future');
    await raw.close();
    page = await ctx.newPage();
    await page.goto('http://localhost:4323/');
    await sleep(3000);
    log['3_tela_ao_abrir'] = (await opening(page)).resumo;
    await page.screenshot({ path: `${outDir('screens')}/save-1440-versao-futura.png` });
    // Fecha o aviso (último botão: "Entendi" / "Manter guardado") para seguir como um jogador que começa de novo.
    const aviso = page.locator('.save-aviso button');
    if (await aviso.count()) { await aviso.last().click(); await sleep(300); }
    await page.getByRole('textbox', { name: 'Nome' }).fill('Novo');
    await page.getByRole('button', { name: 'Criar herói' }).click();
    await page.waitForSelector('.arena-host canvas', { timeout: 60000 });
    await save(page);
    log['4_apos_1_save'] = await idb(page, 'read');
    await save(page);
    await page.close();
    const raw2 = await ctx.newPage();
    await raw2.goto('http://localhost:4323/manifest.webmanifest');
    const fim = await idb(raw2, 'read');
    log['5_apos_2_saves_e_fechar'] = fim;
    // Veredito: alguma chave (current, backup, quarentena...) ainda guarda o herói "Original"?
    const sobrou = Object.entries(fim).filter(([, v]) => v.includes('Original')).map(([k]) => k);
    log['6_original_sobrevive'] = sobrou.length ? `sim, em: ${sobrou.join(', ')}` : 'NÃO: o save original se perdeu';
  } finally {
    await browser.close();
    await new Promise<void>((r) => server.httpServer.close(() => r()));
  }
  console.log(JSON.stringify(log, null, 1));
  writeFileSync(`${outDir('logs')}/15-save-versao-futura.json`, JSON.stringify(log, null, 2));
}
void main();
