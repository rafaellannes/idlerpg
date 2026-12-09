// Teste visual jogando: um herói novo joga sozinho no modo de teste e o roteiro captura os momentos que mais pesam
// para quem joga (início, combate, drop, nível, janelas, chefe, fim de mapa), em três telas: desktop, notebook e
// celular. Gera uma página com as capturas e a lista do que olhar em cada uma (docs/teste-visual.md).
//
//   node scripts/playtest/visual.mjs [--url http://localhost:5174/?test=1] [--so desktop]
//
// Saída: art/raw/playtest/visual/<tela>/m-NN.png e art/raw/playtest/visual/index.html (abrir no navegador).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
const url = args.url ?? 'http://localhost:5174/?test=1';
const OUT = 'art/raw/playtest/visual';

/** Telas medidas. O celular usa a mesma página; o layout troca pela largura. */
const TELAS = [
  { id: 'desktop', w: 1920, h: 1080 },
  { id: 'notebook', w: 1366, h: 768 },
  { id: 'celular', w: 390, h: 844 },
  { id: 'celular-deitado', w: 844, h: 390 },
].filter((t) => !args.so || t.id === args.so);

/**
 * Momentos, na ordem em que acontecem para um jogador novo. `acao` roda na página antes da captura (pode usar await,
 * `T` = window.__TEST__, `tecla(k)`, `ate(cond, max)` para avançar a simulação até a condição).
 */
const MOMENTOS = [
  { nome: 'Tela inicial', olhar: 'Identidade do jogo, o que fazer primeiro, escolha de classe.', acao: '' },
  { nome: 'Primeiro segundo', olhar: 'Dá para achar a heroína, a vida, o nível e o que ela está fazendo?',
    acao: "await T.send({ type: 'createChar', name: 'Ysra', skipCampaign: false }); __ESPERA__ await T.advance(30);" },
  { nome: 'Combate', olhar: 'Golpe legível, número de dano, monstro reage ao golpe, morte do monstro.', acao: 'await T.advance(170);' },
  { nome: 'Primeiro drop', olhar: 'O drop chama atenção? Cor da raridade, nome, onde ele foi parar.',
    acao: 'await ate(() => (T.state()?.inventory.length ?? 0) > 0, 900);' },
  { nome: 'Inventário', olhar: 'Boneco, bolsa, item novo destacado, seta de melhor, como equipar.', acao: "tecla('i');" },
  { nome: 'Dica do item', olhar: 'Nome, raridade, afixos com tier, comparação, ações sem rolar.',
    acao: "const it = document.querySelector('.bolsa .slot:not(.slot-empty)'); it?.dispatchEvent(new MouseEvent('mouseenter')); it?.click();" },
  { nome: 'Subiu de nível', olhar: 'O nível aparece? Há efeito, som, aviso de pontos para distribuir?',
    acao: "tecla('Escape'); await ate(() => (T.state()?.char?.level ?? 1) >= 2, 3000);" },
  { nome: 'Personagem', olhar: 'Atributos, efeito do próximo ponto, números principais em destaque.', acao: "tecla('c');" },
  { nome: 'Skills', olhar: 'Vagas, ranks, o que cada skill faz, Insígnias.', acao: "tecla('Escape'); tecla('t');" },
  { nome: 'Chefe', olhar: 'Barra do chefe, nome, aviso do golpe forte, tamanho e presença do chefe.',
    acao: "tecla('Escape'); await ate(() => !!T.frame()?.map?.boss, 6000);" },
  { nome: 'Fim do mapa', olhar: 'Relatório do mapa, melhor drop, transição para o próximo.',
    acao: "await ate(() => T.frame()?.phase === 'done', 6000);" },
  { nome: 'Mapas', olhar: 'Onde estou, o que vem depois, o que falta para avançar.', acao: "tecla('m');" },
  { nome: 'Opções', olhar: 'Controles no tema do jogo, textos claros.', acao: "tecla('Escape'); tecla('o');" },
];

const PREP = `
const T = window.__TEST__;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const tecla = (k) => dispatchEvent(new KeyboardEvent('keydown', { key: k }));
async function ate(cond, max) { for (let n = 0; n < max && !cond(); n += 50) await T.advance(50); }
`;
const inicio = `${PREP}
for (let i = 0; i < 80 && !T?.ready(); i++) await pausa(100);
await pausa(800);
return true;`;
// Depois de criar o herói, espera a arena carregar as imagens (o primeiro quadro saía preto no notebook).
const esperaArena = 'for (let i = 0; i < 100 && !T.arena; i++) await pausa(100);';
const passo = `${PREP}
const M = ${JSON.stringify(MOMENTOS.map((m) => m.acao.replace('__ESPERA__', esperaArena)))};
window.__m = (window.__m ?? -1) + 1;
const codigo = M[window.__m] ?? '';
await (new (Object.getPrototypeOf(async function () {}).constructor)('T', 'pausa', 'tecla', 'ate', codigo))(T, pausa, tecla, ate);
for (const b of document.querySelectorAll('button')) if (b.textContent.trim() === 'Entendi') b.click();
await pausa(900);`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'inicio.js'), inicio);
writeFileSync(join(OUT, 'passo.js'), passo);
for (const tela of TELAS) {
  mkdirSync(join(OUT, tela.id), { recursive: true });
  console.log(`${tela.id} (${tela.w}×${tela.h})...`);
  execFileSync(process.execPath, ['scripts/art/shot.mjs', '--url', url, '--w', String(tela.w), '--h', String(tela.h),
    '--out', join(OUT, tela.id, 'm.png'), '--js', join(OUT, 'inicio.js'), '--seq', String(MOMENTOS.length),
    '--step', join(OUT, 'passo.js')], { stdio: 'inherit' });
}

const cel = (tela, i) => `<figure><img src="${tela.id}/m-${String(i).padStart(2, '0')}.png" loading="lazy"><figcaption>${tela.id}</figcaption></figure>`;
const html = `<!doctype html><meta charset="utf-8"><title>Teste visual</title>
<style>body{background:#111;color:#ddd;font:14px system-ui;margin:16px}h2{color:#ffd84a;margin:28px 0 4px}p{margin:0 0 8px;color:#bbb}
.linha{display:flex;gap:10px;align-items:flex-start}figure{margin:0}img{max-width:46vw;max-height:60vh;border:1px solid #333}
figcaption{color:#888;font-size:12px}</style>
<h1>Teste visual jogando</h1><p>Lista do que olhar: docs/teste-visual.md</p>
${MOMENTOS.map((m, i) => `<h2>${i + 1}. ${m.nome}</h2><p>${m.olhar}</p><div class="linha">${TELAS.map((t) => cel(t, i)).join('')}</div>`).join('\n')}`;
writeFileSync(join(OUT, 'index.html'), html);
console.log(`ok: ${join(OUT, 'index.html')}`);
