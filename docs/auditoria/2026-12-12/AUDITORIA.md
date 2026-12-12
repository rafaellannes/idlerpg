# Reauditoria completa — Oathbrand, versão divertida candidata à versão de teste (2026-12-12)

> **Aviso: `docs/SPEC.md` continua sem existir.** A fonte da verdade é `docs/design.md`, com `docs/DECISOES.md` como
> desvio aprovado e as **metas de diversão** aprovadas pelo usuário (DECISOES, 2026-12-10) como metas.
>
> **Base:** branch `claude/intelligent-stonebraker-6b8c5c` em `72b7d5a4`. Durante a medição o `master` andou para
> `6ddd6569`, que só muda `docs/DECISOES.md` ("só T5 na versão de teste fica para depois"); o código medido é o do
> `master` atual. A auditoria anterior é a reauditoria de 2026-12-10 em `1503936`; entre as duas entraram 393 commits
> (535 arquivos de `src/` e `tests/`, +56 mil linhas), entre eles F1 a F13, a abertura, o Crisol, a segunda regra dos
> Círculos, os avisos e o balão fora da arena, a passada do tablet, a acessibilidade, as molduras e a bolsa cheia.
>
> **Máquina:** CPU a 5–12% antes de cada rodada do banco, GPU (GTX 1080 Ti) a 12%, sem gerador de imagem rodando. Desta
> vez o banco é comparável.
>
> Banca: game design (ARPG + idle), direção de arte (pixel art e UI), engenharia front-end e performance, QA. Glossário:
> Voto, Abrasado, Crisol, Insígnia, Círculo Infernal. Nada do jogo foi alterado. O único código tocado foi a ferramenta
> da auditoria, `scripts/auditoria/play.spec.ts`: 6 rótulos "Novo herói" viraram "Criar herói". O botão mudou na abertura
> nova, e por isso os passos de check-in, tempo, modo normal e save não rodavam (R9).

## 1. Resumo

1. O jogo mudou de patamar desde a reauditoria de 2026-12-10. A abertura tem arte, há fontes de jogo em todas as telas
   (Alegreya, Alegreya SC e Jacquard 12, sem fonte de sistema) e o axe dá **0 violações em 32 telas**. Há cadeias de 4
   elos com coeficiente e teto, horda de 100 monstros vivos e 270–290 abates por minuto às 6–10 h. A bolsa em retrato
   funciona e o pico com a CPU 4× mais lenta passou de 15,5 para 150 fps com 200 monstros. São 1.859 testes unitários e
   693 de navegador passando.
2. **Puxa para baixo nº 1, as telas baixas de computador.** Com 768 px de altura ou menos, o boneco do Equipamento
   encolhe: 92 px de altura em 1024×768 (contra 422 em 1440×900) e 208 px em 1280×720. Em 1024×768, Dano por segundo e
   Defesa ficam escondidos. É a tela mais usada, e 1366×768 é a resolução de notebook mais comum. **Bloqueia a versão
   de teste.**
3. **Nº 2, desafio:** 0 mortes em 10 h nas 8 corridas das personas e 0–0,03 susto por mapa (meta 0,1–0,3). A horda
   cresce, mas a heroína nunca corre risco, e o jogador ativo não fica à frente do parado (nível 36–38 contra 37–38, DPS
   final menor).
4. **Nº 3, primeiro minuto e peso:** o 1º item cai aos 149 s (antes 34 s, porque agora só vem no fim do 1º mapa). O
   download inicial subiu de 3,3 para **4,6 MB**: são 7,7 s até jogar no 4G rápido e 20,5 s no 4G lento. No celular, o
   aviso do guia cobre a barra de skills.
5. Balanceamento perto da meta: os drenos ficam em 80–98% de 2 a 30 h e o nível 30 chega em 4,0–4,6 h. O `balance`
   ainda reprova por pouco (raro do Martelo do Trovão morre em 3,6–4,7 s, meta 5–8 s; o da Muralha Viva em 9–11 s), e o
   ouro termina em 100–470 mil sem destino (a proposta de destino existe, nada implementado).

## 2. Notas

| Área | 12-10 (1ª) | 12-10 (2ª) | Agora | Justificativa (1 linha) |
| --- | --- | --- | --- | --- |
| Identidade visual | 6 | 6 | **8** | Abertura com cena e letreiro, molduras de ferro em tudo, ícones pixel no HUD e nas janelas; sobram ◆★■ de fonte e o fundo borrado em volta da sala. |
| Arena | 7 | 7 | **8** | Covil com arte, morte de chefe, manchas, cadeias visíveis e contador ×28; no pico os números se empilham sobre a heroína e os grupos de elite viram colunas de barras de vida. |
| Interface | 5 | 4 | **7** | Bolsa em retrato corrigida, tudo no kit, avisos fora da arena; o Equipamento colapsa em telas de até 768 px de altura e o aviso do guia cobre a barra de skills no celular. |
| Sensação de jogo | 5 | 6 | **7** | Camadas completas para crítico, elite, chefe, drop e forja (tabela da F3, conferida na vitrine); sem morte nem susto em 10 h. |
| Efeitos e reações em cadeia | 3 | 3 | **7** | Sistema de gatilhos com fila, profundidade 4 (8 com o Voto do Estopim), coeficiente e teto por tick; 12–13 cadeias de 3+ elos por mapa às 6–10 h. |
| Mecânicas × SPEC | 6 | 7 | **8** | Crisol, Abrasados, Votos, Insígnias, Fervor, poções, filtro por espaço e afixo; offline continua na Fase 2, como o design manda. |
| Balanceamento | 3 | 5 | **6** | Drenos e ritmo na faixa; `balance` reprova por pouco nas 4 rodadas; 0 mortes em 10 h; ouro sem destino. |
| UX e QoL | 5 | 5 | **6** | Pontos e melhorias automáticos, check-in de 5 toques mais o "Jogar" da abertura; 1º item aos 149 s; sem tela de volta (Fase 2). |
| Performance | 7 | 5 | **7** | Horda com CPU 4×: 1% pior de 150 fps (antes 15,5); pico em 17,7 ms (meta 16,7); memória plana; download inicial 4,6 MB (meta 2 MB). |
| Código e testes | 6 | 7 | **8** | 1.859 + 693 testes, sim 93,4%, painéis 82,2%; sem limite de cobertura, CI sem `balance` nem navegador, `save.ts` com 36,8%. |
| **Cara de IA (geral, 0 = identidade, 10 = template)** | 5 | 4 | **2** | Notas por tela no Passo 2. |

## 3. Top 10 problemas que mais pioram a experiência

1. **[ALTO] Equipamento colapsa nas telas de computador com até ~800 px de altura (boneco de 92 px em 1024×768)** — Passo 7, N1. **Bloqueia.**
2. **[ALTO] Nenhum risco: 0 mortes em 10 h e 0–0,03 susto por mapa** — Passo 6, D8 (piorou).
3. **[ALTO] Jogar ativo não rende mais que deixar parado** — Passo 4, D2 (igual).
4. **[MÉDIO] Download inicial de 4,6 MB: 7,7 s até jogar no 4G rápido e 20,5 s no lento** — Passo 1, N2 (piorou).
5. **[MÉDIO] O 1º item demora 149 s (antes 34 s)** — Passo 4, N3 (piorou).
6. **[MÉDIO] No celular, o aviso do guia cobre a barra de skills e a de XP** — Passo 2, N4.
7. **[MÉDIO] O `npm run balance` ainda reprova, e o CI não roda nem ele nem o navegador** — Passo 6, R2 (melhorou, não fechou).
8. **[MÉDIO] Ouro sem destino no fim de jogo: 100–470 mil em 10 h** — Passo 6, D3 (Cinza e Lascas resolvidas, ouro não).
9. **[MÉDIO] No pico, os números de dano se empilham sobre a heroína e os grupos de elite viram colunas de barras de vida** — Passo 3, P3.1 e P3.2 (melhoraram, sobram).
10. **[MÉDIO] Novidade some depois de 2 h (0,2–0,8 a cada 10 min) e o conteúdo acaba no Círculo X (nível 48 em 30 h)** — Passo 4, D1 e R3 (iguais).

### Bloqueia ou não a versão de teste

| Achado | Bloqueia? | Por quê |
| --- | --- | --- |
| N1 Equipamento em telas baixas | **Sim** | A tela mais usada fica quase inutilizável no notebook comum (1366×768 tem ~650 px úteis no navegador); arrastar para a heroína mira peças de ~28 px. Correção de CSS, menos de 1 dia. |
| N4 Aviso cobre a barra de skills no celular | Não, mas na onda 1 | Some com "OK"; é a primeira coisa que o testador de celular vê. |
| N3 1º item aos 149 s | Não, mas na onda 1 | Os primeiros 2,5 min sem item são o momento de maior abandono. Ajuste de dado. |
| N2 Download de 4,6 MB | Não | A versão de teste roda em rede boa; vira bloqueio antes de ir a público. |
| D8 Sem risco, D2 ativo ≈ parado | Não | Sentido de longo prazo; F4 parte C. Avisar os testadores. |
| R2 `balance`, D3 ouro, P3.1/P3.2 pico, D1/R3 conteúdo | Não | Medem e melhoram com dados do teste. |
| P8.6 Segunda aba precisa recarregar, R4 backup | Não | Tem contorno e aviso claro. |

---

## 4. Passos

### Passo 0 — Reconhecimento

| Comando | 12-10 (2ª) | Agora | Log |
| --- | --- | --- | --- |
| `npm ci` | ok, 23 s | ok, 0 vulnerabilidades | — |
| `npm run typecheck` | ok | ok, 0 erros | `logs/typecheck.log` |
| `npm run lint` | ok | ok, 0 avisos (`--deny-warnings`) | `logs/lint.log` |
| `vitest --project unit --coverage` | 498/498, 65 arquivos | **1.859/1.859, 177 arquivos**, 37,1 s | `logs/vitest-cobertura.log` |
| Cobertura (instruções / ramos / linhas) | 80,4% / 71,8% / 85,0% | **87,0% / 78,6% / 91,2%** | idem |
| Por área | sim 89,4%, UI 54,7%, persist 58,1% | sim **93,4%**, sim/events 95,6%, `ui/` 69,5%, `ui/panels` 82,2%, persist 67,6% | idem |
| `npm run build` | inicial 3.315,7 KB | **inicial 4.602,9 KB** (código 2.540,7; arte inicial 1.130,5; zona 1 772,1; fontes 121,3; abertura 29,4); total 5.916,6 KB contra o orçamento de 6.144 | `logs/build.log` |
| `npm run test:browser` | 53/53 | **693 passam, 1 falha esperada** (`it.fails` documentado), 40 arquivos, 256 s | `logs/test-browser.log` |
| Vitrine | — | 409 quadros copiados para `screens/fx-vitrine/` | — |

Arquivos com cobertura baixa: `persist/save.ts` 36,8%, `persist/lock.ts` 37,3%, `ui/openingScene.ts` 6,3%,
`ui/heroSubtitle.tsx` 0%. Os quatro de 0% da reauditoria anterior (`App.tsx`, `filter.tsx`, `league.tsx`, `maps.tsx`)
saíram de zero (`filter.tsx` 73,4%, `maps.tsx` 67,6%).

**[MÉDIO] Cobertura sem limite e CI sem `balance` nem navegador** (era "[MÉDIO] Cobertura abaixo da meta e sem limite" e "[BAIXO] CI sem simulador")
- Onde: `vitest.config.ts` (sem `thresholds`); `.github/workflows/ci.yml:16-22` (`npm ci`, `typecheck`, `lint`, `npm test`, `build`).
- Evidência: a meta de sim (90%) foi cumprida (93,4%), mas nada impede que caia. O `balance` reprova nas 4 rodadas
  (Passo 6) e o CI não percebe. O save e a trava, as partes que perdem progresso, têm 37%.
- Por que importa: o save é o único sistema cujo defeito é crítico; ele é o menos testado.
- Correção: `coverage.thresholds` em `vitest.config.ts` com `'src/sim/**': { statements: 92 }`, `'src/ui/**': { statements: 68 }`;
  passo `npm run balance -- 2 1 all versao` com `continue-on-error: true` no CI; testes de `persist/save.ts` para
  backup ilegível, quarentena e versão futura (os caminhos de `logs/save-downgrade.log`).
- Como verificar: a cobertura abaixo do piso falha o `npm test`; `save.ts` acima de 70%.

**[BAIXO] R9 A ferramenta da auditoria quebrou com a abertura nova** (novo, corrigido nesta auditoria)
- Onde: `scripts/auditoria/play.spec.ts:477, 482, 507, 510, 585, 628` procuravam "Novo herói" (o botão virou "Criar herói").
- Evidência: 1ª rodada com 1 falha e o processo abortado em `timeToPlay` (`logs/play.log`); com o rótulo trocado, 0 falhas (`logs/play-2.log`, `logs/play-3.log`).
- Correção feita (ferramenta da auditoria, não o jogo). Sugestão para depois: os scripts usarem `t('opening.create')` em vez do texto.
- Observação: `scripts/auditoria/i18n-keys.mjs` aponta 9 chaves "ausentes" que são falso positivo: `tn()` usa
  `.one`/`.many` (`"bench.gone.one"` existe). A lista real de chaves ausentes é 0.

### Passo 1 — Jogar o jogo de verdade

Roteiro: `play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao` em três rodadas por causa do R9
(`logs/play-teste+…json`, `logs/play-checkin+…json`, `logs/play-normal+corrupcao.json`). Capturas em `screens/`.

| Etapa | 360 | 768 | 1024 | 1440 |
| --- | --- | --- | --- | --- |
| Abertura, criar, carregar | ok | ok | ok | ok |
| 1º mapa, 1º drop, equipar (seleção na bolsa) | ok | ok | ok | ok |
| Bancada: Polimento, Têmpera, Ascensão, Reforja | ok | ok | ok | ok |
| Desmanche, Lixeira e desfazer | ok | ok | ok | ok |
| Atributos, Skills, Filtro, Mapas, Mercador, Crisol, Opções | ok | ok | ok | ok |
| Morte (Covil acima do nível) | ok | ok | ok | ok |
| Bolsa 60/60, nome de 24 letras, 2º herói, excluir | ok | ok | ok | ok |
| Erro: desequipar com a bolsa cheia | aviso "Inventário cheio" | idem | idem | idem |

- **Console:** 0 erros. 4 avisos iguais do PixiJS, um por largura no modo de teste: `[Assets] Asset id …/arauto-n3rkYbUv.png
  was not found in the Cache` (a arte do Arauto do Covil é descarregada antes de ser pedida de novo). Avisos de save só
  no teste de save corrompido, como esperado.
- **Recarregar:** volta para a abertura ("Heróis da Era" → Jogar), como a F8 decidiu (DECISOES, 2026-12-11). Nenhum
  progresso perdido.
- **Segunda aba:** mostra "Oathbrand já está aberto em outra aba". Fechada a primeira, a segunda continua travada até
  recarregar (P8.6, igual).
- **Save:** `current` corrompido abre o backup e avisa ("O último save estava danificado", com "Baixar cópia do save",
  `screens/save-1440-current-corrompido.png`). Os dois corrompidos vão para a abertura vazia, com o original na
  quarentena. Uma versão futura (v999) sobrevive na quarentena (`logs/save-downgrade.log`).
- **Tempo até jogável** (perfil novo, sem cache):

| Rede | Até a tela de criação | Do clique até a arena | Total |
| --- | --- | --- | --- |
| local | 217–318 ms | 2.882–2.900 ms | 3,1–3,2 s |
| 4G rápido (9 Mbps, 60 ms) | 1.409 ms | 6.308 ms | **7,7 s** |
| 4G lento (1,6 Mbps, 150 ms) | 4.080 ms | 16.455 ms | **20,5 s** |

**[MÉDIO] N2 Download inicial de 4,6 MB, longe das metas de 2 MB e 3 s** (era [MÉDIO] "Download inicial acima das metas"; piorou 1,29 MB)
- Onde: `npm run build` (`logs/build.log`). `assets/index-*.js` tem 1.519 KB, dos quais **391 KB são 260 imagens em
  base64** embutidas pelo `assetsInlineLimit` do Vite (contado no `dist`). O CSS tem 233 KB, e a arte inicial subiu de
  805 para 1.130 KB.
- Evidência: 7,7 s até jogar no 4G rápido (a reauditoria anterior mediu 3,76 s no mesmo perfil). O build mostra "✓" porque
  confere só o total (5,92 de 6 MB, 96% do orçamento).
- Por que importa: no celular de rede comum, o testador olha a tela preta "Acendendo as tochas…" por 6 a 16 s.
- Correção:
  1. `build.assetsInlineLimit: 0` no `vite.config.ts`, para os ícones virem do atlas ou de arquivos com cache.
  2. Tirar da arte inicial o que só aparece depois do 1º mapa (Covil, chefes do Ato, Mercador) e carregar por zona.
  3. Fazer o script de orçamento falhar com o download inicial acima de 3,5 MB agora, baixando até 2 MB.
- Como verificar: `npm run build` mostra o download inicial abaixo de 3,5 MB e falha acima dele; `play.spec … tempo` dá
  menos de 5 s no 4G rápido.

**[BAIXO] Aviso do PixiJS "Asset id arauto… not found in the Cache" a cada partida de teste**
- Onde: carregamento do Covil (`src/render/`, arte `arauto`); `logs/play-teste+…json`, campo `console`.
- Correção: só descarregar a textura do Arauto depois que a sala do Covil sair, ou pedir com `Assets.load` antes de `Assets.get`.
- Como verificar: 0 avisos no `play.spec … teste`.

### Passo 2 — Detector de "cara de IA"

`layoutAudit` das 13 telas × 4 larguras: as famílias de fonte são só **Alegreya SC, Alegreya e Jacquard 12**, com o
menor texto em 12 px e 0 transbordo horizontal (antes eram Bahnschrift, system-ui e Consolas). O axe-core 4.13 dá 0
violações em 15 telas de 1440 e 17 de 360 (`a11y/axe-*.json`).

| Tela | Antes | Agora | Sintomas que sobram (print) |
| --- | --- | --- | --- |
| Abertura e criação | 8 | **1** | cena com braseiro, heroína e ruínas; letreiro desenhado. O nome de 24 letras corta o começo na placa ("GUNDES BRASAFERRO IV", `abertura-1440-criar.png`) |
| HUD | 5 | **2** | retrato, globos, barra de skills de ferro, ícones pixel; ◆ e ▲ de fonte nos números |
| Equipamento | 6 | **2** (1440) / **6** (1024×768) | em 1440 parece tela de personagem de ARPG; em tela baixa vira uma grade vazia com um boneco de 92 px (N1) |
| Atributos, Talentos, Skills | 6 | **2** | árvore em três ramos com cor por ramo (`skills-arvore-1440-normal.png`) |
| Bancada e Crisol | 5 | **2** | bigorna, calor em blocos, carta com moldura por raridade |
| Mercador | 6 | **3** | três blocos de texto denso embaixo (Comprar, Trocar, Desmanchar), com botões repetidos "Trocar · Tudo ×29" |
| Mapas | 3 | **2** | espiral dos Círculos; a coluna da direita fica vazia em 2/3 da altura (`mapas-1440-normal.png`) |
| Filtro, Opções | 3 | **3** | listas de texto; Opções com 22 linhas de alternância |
| Cartão de morte | 6 | **3** | bom em 1440 (canto); em 360 cobre a arena inteira com 11 linhas de texto (`hud-360-cheio.png`) |
| Materiais, Lixeira | 7 | **3** | dentro do Equipamento, em abas |

Teste da tela sem logo: todas passam como "jogo de fantasia sombria". As duas que mais se aproximam de painel são o
Mercador (bloco inferior) e Opções.

**[MÉDIO] N4 No celular, o aviso do guia cobre a barra de skills e a barra de XP**
- Onde: HUD em pé, `screens/hud-360-primeiro-drop.png` ("Seu herói luta sozinho…" com OK, por cima dos espaços 1–4,
  da poção e do XP).
- Evidência: o aviso fica fora da arena, como a F10 decidiu (DECISOES, 2026-12-11), mas o lugar escolhido é o da barra
  de ação. É a primeira tela de quem testa no celular.
- Por que importa: o jogador não vê as skills nem o XP na primeira volta; a regra da `game-ui` é que avisos não
  cobrem controles.
- Correção: em `.retrato`, pôr o aviso na faixa entre a arena e a caixa do mapa (a área de "Sala 4 de 5") ou acima da
  barra de skills, nunca sobre ela; ou encolher a caixa do mapa enquanto houver aviso. Arquivos: `src/ui/hud.tsx`,
  `src/ui/styles.css` (bloco `.retrato`).
- Como verificar: teste em `tests/browser-toque/` que, com aviso aberto em 360×780, confere com `elementFromPoint` que
  os 6 espaços da barra continuam no topo.

**[BAIXO] Texto: "Checks", "IA do herói" e "Seu herói" para a heroína**
- Onde: `src/i18n/pt-BR.json:1066-1090` ("Check de equipamento", "Checks que falharam", "Sem checks"); dica inicial
  "Seu herói luta sozinho" com a única classe sendo uma heroína (`hud-1440-primeiro-drop.png`).
- Correção: "Exigências do mapa" / "O que faltou"; "Sua heroína luta sozinha" quando a classe for a Guerreira (ou "Quem
  você criou luta sozinho"). Só textos.

**[BAIXO] P2.5 Símbolos de fonte no lugar de ícone** (era "Emoji 🔒")
- Onde: o 🔒 saiu. Sobram ★ ◆ ■ ⬟ ✦ como forma da raridade (`src/ui/panels/equipment.tsx:51`, `kit.tsx:334,343,419`,
  `merchant.tsx:315`).
- Por que importa: a forma é a outra metade da raridade (cor + forma), e o glifo de fonte muda com o sistema.
- Correção: 5 glifos de 7×7 px em pixel art (`src/assets/ui/raridade-*.png`) no lugar dos caracteres.

### Passo 3 — Visual da arena

Capturas: `screens/fx-vitrine/pico-09.png`, `enxame-22.png`, `peso-mortes-09.png`, `morte-1440-erro.png`,
`hud-1440-primeiro-drop.png`.

- **Identidade:** castelo em cinzas com tochas, ossos, poças e brasas; a heroína (cabelo branco, capa vermelha, lâmina
  com runas em brasa) se reconhece em 1 s fora do pico. O Covil tem kit próprio, com cristais roxos e o letreiro
  (antes roxo chapado).
- **Hordas:** corpos ficam no chão (`peso-mortes-09.png`), o chefe tem coluna e ondas, e o contador "×28" aparece em
  moldura (`enxame-22.png`).
- **Fundo fora da sala:** a pedra em volta da sala é um borrão ampliado com outra escala de pixel
  (`fx-vitrine/pico-09.png`, bordas). Destoa da sala nítida.

**[MÉDIO] P3.1 No pico, os números se empilham sobre a heroína** — melhorou (era [ALTO]).
- Evidência: `fx-vitrine/pico-09.png`: "9!", "7!", "5", "67", "45" e "40" no mesmo quadrado de 60 px acima da cabeça;
  a heroína aparece no meio do anel de fogo, que agora é mais fino que antes.
- Correção: junte os números por alvo e por 200 ms, como a F3 planejou na parte 7. Afaste do ponto da heroína os
  números dos alvos que estão a menos de 1,5 tile dela, em leque para cima. Arquivo: `src/render/numbers.ts`.
- Como verificar: na vitrine `pico`, no máximo 3 números visíveis a menos de 48 px da heroína.

**[MÉDIO] P3.2 Grupos de elite viram colunas de barras de vida** — parcial.
- Evidência: `enxame-22.png` (5 esqueletos empilhados no canto, 5 barras sobrepostas), `morte-1440-erro.png` (Crias da
  Ruptura em dois bolos com 6–8 barras azuis encavaladas).
- Correção: separação mínima de 0,6 tile entre membros do grupo na simulação (`combat.ts`, já existe `rad` 0,8 só na
  criação, linha 432). Só a barra do mais ferido de cada grupo aparece quando há mais de 3 a menos de 1 tile.
- Como verificar: vitrine `enxame` sem barras sobrepostas.

**[BAIXO] P3.5 Fundo em volta da sala borrado** — novo.
- Onde: `src/render/room.ts` (fundo ampliado), `fx-vitrine/pico-09.png`.
- Correção: escala inteira (2× ou 3×) com `nearest` ou escurecer até quase preto (`#0b0910`) com vinheta.

### Passo 4 — Sensação de jogo

Medido pelas personas (`npm run personas`, 8 sementes × 60 min) e pelo `diversao.ts` (4 sementes × 10 h).

| Marco (mediana) | Parado | Ativo |
| --- | --- | --- |
| 1ª melhoria | 2,6 min | 1,4 min |
| 1º drop melhor | 3,3 min | 3,3 min |
| 1º raro | 5,3 min | 5,3 min |
| 1º chefe e zona vencida | 7 min | 7 min |
| 1ª Insígnia | 7 min | 7 min |
| 1º Primoroso | 11,2 min | 13,5 min |
| Campanha (Ato I) | 15–18 min (8/8) | 15–18 min |
| 1º Círculo | 53 min | 39 min |
| 1º marco de rank de skill | 83 min | 67 min |
| Mortes na 1ª hora | 0 | 0 |

**[MÉDIO] N3 O 1º item cai aos 149 s (antes 34 s)** — piorou.
- Onde: `src/sim/game.ts:1239-1243` (`emptySlotDrop` no fim do mapa) e `zones.json` (Pátio, `gentleMaps` 2, `rarityMax` 1).
- Evidência: `play-teste…json`, `firstAnyDropSeconds` e `firstItemDropSeconds` = 149,3 nas 4 larguras. A dica "Caiu um
  item melhor" aparece com 1:25 de Crônica no relógio do mapa 2 (`hud-1440-primeiro-drop.png`).
- Por que importa: os primeiros 2,5 min sem nada no chão são o momento de maior abandono de um jogo de loot; o design
  pede o primeiro drop "logo" (o parecer de retenção usa menos de 1 min).
- Correção: garantir 1 drop de item (comum, espaço vazio) no 3º–5º abate do 1º mapa. Isso pede um campo de dado,
  `zones.json → firstItemAtKill: 4`, e não código fixo, e mantém a peça garantida do fim do mapa.
- Como verificar: `play.spec … teste` com `firstItemDropSeconds` < 40.

**[ALTO] D2 Jogar ativo não rende mais que deixar parado** — igual.
- Evidência: às 10 h, nível 36–38 (ativo) contra 37–38 (parado); DPS final 1.030–1.594 contra 1.312–1.820. O ativo
  queima Cinza no Crisol (17–47 fusões, 1.110–4.082 de Cinza) sem ganho de poder medido; termina com mais ouro
  (339–470 mil contra 13–112 mil). Meta aprovada: ativo ≥ 15% à frente às 6 h.
- Por que importa: o design pede "online 100%, offline 75%" e decisões com efeito visível; hoje mexer não muda o resultado.
- Correção: (a) a persona ativa do `bot.ts` escolhe Votos e Insígnias pelo ganho medido em `treeWhatIf`, não por regra
  fixa; (b) o Crisol só funde quando a prévia do worker mostra ganho de DPS ou vida efetiva; (c) uma decisão de
  build de alto impacto que o automático não toma (Voto). Arquivos: `src/sim/bot.ts`, `src/sim/crucible.ts`.
- Como verificar: `diversao.ts` com nível ou DPS do ativo ≥ 15% acima do parado às 6 h.

**[MÉDIO] D1 Novidade acaba depois de 2 h; R3 conteúdo acaba no Círculo X** — igual.
- Evidência: novidades a cada 10 min (parado): 2,0 em 1–2 h, 1,0 em 2–3 h, 0,6 em 3–6 h, 0,2 em 6–10 h; meta ≥ 1 até
  3 h, cumprida por pouco. A última novidade sai aos 470–496 min. No `bot … zinf 30h`, o nível 48 e o Círculo X ficam
  parados (`sim-out/bot-*-zinf-s1-30h.json`).
- Correção: é a Fase 2 (Atos novos); para a versão de teste, dizer na tela que o Círculo X é o fim desta versão.

**[MÉDIO] P7.2 Check-in: 5 toques para 1 Ascensão, mais o "Jogar" da abertura** — igual (com 1 toque a mais).
- Evidência: `play-checkin…json`: `taps` 5 (abrir Bancada, escolher a arma, escolher Ascensão, usar, fechar), com a
  bolsa 60/60 e 0 pontos parados (atributos e skills já distribuídos sozinhos). Recarregar volta para a abertura, que
  pede "Jogar" (`screens/save-1440-current-corrompido.png`).
- Correção: "Forjar sugestão" na Bancada (o worker escolhe item e ferramenta, como as ordens de forja), em 1 toque;
  "Jogar" com foco e Enter na abertura quando há 1 herói só.
- Como verificar: `taps` ≤ 3 no check-in.

### Passo 4B — Efeitos, reações em cadeia e satisfação

**Camadas por evento:** a tabela da F3 (nota da coordenação `F3-tabela-game-feel.md`, master `5c3351b`) foi conferida
nas capturas da vitrine desta rodada:

| Evento | Camadas | Antes |
| --- | --- | --- |
| Golpe | 5 | 2 |
| Crítico | 7 (inclui pausa de 45 ms e tremida) | 2 |
| Morte comum | 5 | 2 |
| Elite e raro | anéis, coluna e aura | igual ao comum |
| Chefe | 6+, com câmera lenta e crônica | — |
| Drop | feixe, forma e som por raridade | — |
| Nível | 7 | — |
| Forja | afixos um a um, ▲▼, T1 com brilho | — |

Sobra a fusão do Crisol tocando o `drop2`, e não um som de forja.

**Cadeias** (`src/sim/triggers.ts`, `src/data/triggers.json:2`):
- fila por tick, `maxDepth` 4 (8 com o Voto do Estopim, `classes.json:188`), coeficiente por elo, `maxPerTick` 48,
  `maxQueue` 256 e `dotKillCoef` 0,5;
- profundidade medida: 4;
- cadeias de 3+ elos por mapa: 1,2 em 15–30 min, 3,1 em 1–2 h e 13,5 em 6–10 h;
- 0 eventos descartados.

**Escala:** o crítico pesa mais que o acerto, o elite mais que o comum, e o Primoroso e o Abrasado mais que o comum.
Contador de combo em moldura.

**[BAIXO] O pico mais pesado passa da meta de quadro.** O gatilho de ruína e o de Votos, com 200 monstros e CPU 4×,
dão 1% pior de 25 ms (39,8 fps; `logs/bench-run.log`). A meta é 16,7 ms. A F3 já mediu a causa: o `onFrame` cria e
destrói as vistas de monstro (`docs/auditoria/2026-12-12-f3-quadros/RELATORIO.md`). Correção: pool de vistas de monstro
em `src/render/arena.ts`.

### Passo 5 — Mecânicas × SPEC

`CI=true npx vitest run --config scripts/auditoria/vitest.config.ts`: **13/13** (crafting e economia sem negativo,
determinismo de 10 min, nomes de afixo, teto do item level, Primoroso ≤ 5, Reforja preserva Têmpera e gravado). O teste
que falhava de propósito (R4) passa agora.

| Sistema | Antes | Agora | Evidência |
| --- | --- | --- | --- |
| Crafting da Fase 1 (Polimento, Têmpera, Ascensão, Reforja, Desmanche) | ok | ok | `play.spec` 4/4 receitas nas 4 larguras |
| Crisol | — | **implementado** | `crisol-1440-peca.png`; fusões nas personas |
| Abrasados (únicos) | ausente | **implementado** | 7–16 em 10 h, 1º aos 24–107 min (`balance`) |
| Votos | ausente | implementado | `classes.json` (sub `vow`), Talentos |
| Insígnias e prateleira | parcial | implementado | 2,4 encaixadas aos 60 min (ativo) |
| Filtro | sem tipo e afixo | **espaço e afixo** (`src/sim/filter.ts:16-21`) | `filtro-1440-estrito.png` |
| Poções e cinto | parcial | implementado | cartão de morte explica as cargas |
| Fervor, segunda regra do Círculo | — | implementado | personas, `circleRules.json` |
| Save, migração (v22), quarentena | ok | ok | `logs/save-downgrade.log` |
| Progresso offline (RF-27) | ausente | ausente; **Fase 2 no design** (`design.md:317, 996`) | conforme |
| Glossário | "Marcado", "Talentos" | sem nome de PoE/Hero Siege achado; anglicismos (Checks, build, buff) | Passo 2 |

### Passo 6 — Balanceamento

`npm run balance -- 10 {1,3} all [versao]` (`logs/balance-*.log`), `run-sims.sh` (12 rodadas, `sim-out/`),
`diversao.ts`.

| Métrica (meta do design) | Martelo do Trovão | Redemoinho de Sangue | Muralha Viva |
| --- | --- | --- | --- |
| Comum (0,35–1 s) | 0,32–0,35 s ✗ por 0,03 | na faixa | na faixa |
| Raro (5–8 s) | **3,6–4,7 s** ✗ | 4,1–4,7 s ✗ (3 de 4) | **9,0–11,4 s** ✗ (2 de 4) |
| Chefe (30–60 s) | 37–42 s | na faixa | 60,2 s ✗ (1 de 4) |
| Mapa | 135–145 s | — | — |
| Nível 30 (4–6 h) | 4,0–4,6 h (3,99 ✗ por 0,01) | na faixa | na faixa |
| Dreno de ouro em 10 h (80–90%) | 82–91% | 91–93% (2 de 4) ✗ | 96–98% (2 de 4) ✗ |

Resultado: as 4 rodadas com `exit 1`. Em cada uma, 1 ou 2 das 3 builds passam.

| Duração | Dreno de ouro | Dreno de Cinza | Mortes |
| --- | --- | --- | --- |
| 2–3 h | 80–98% | 92–99% | 0–3 |
| 30 h | 87–91% | 88–96% | 0–10 |

**[ALTO] D8 Nenhum risco: 0 mortes em 10 h** — piorou (antes 0–3; na 1ª auditoria 5–21).
- Evidência: `diversao.ts`, 8 corridas de 10 h, 0 mortes. Sustos por mapa (vida abaixo de 35%) de 0 a 0,03 em todas as
  janelas; meta do parecer de 0,1 a 0,3 em 1–3 h. Personas de 1 h, 0 mortes em 16. O `balance` dá 0 a 0,4 morte por
  hora.
- Por que importa: o jogo é para ser assistido; sem perigo, a horda vira papel de parede e a poção nunca importa.
- Correção: é a F4 parte C (golpes de chefe e regra por Círculo, já no quadro). Para medir já: `monsters.json`, dano
  dos raros e elites do Círculo 3+ com +25%, ou golpe telegrafado do chefe com 35% da vida máxima.
- Como verificar: `diversao.ts` com 0,1 a 0,3 susto por mapa em 1–3 h e 1 a 5 mortes em 10 h.

**[MÉDIO] R2 `balance` reprova por pouco** — melhorou (antes 3 builds fora em todas; agora 1 a 2).
- Correção: o raro do Martelo morre rápido porque o golpe de área o acerta junto com o pacote (DPS 2.570–3.070); o da
  Muralha Viva demora porque é a build de defesa, e 9–11 s cabe na identidade dela. Proposta: +15% na vida do raro de
  Círculo em `monsters.json` e faixa por arquétipo no `scripts/balance.ts` (`TARGETS` do raro para a defesa: 5–12 s).
- Como verificar: `npm run balance -- 10 1 all versao` com `exit 0` em 2 sementes.

**[MÉDIO] D3 Ouro sem destino** — Cinza e Lascas resolvidas, ouro não.
- Evidência: Lascas no fim de 10 h 118–286 (meta < 300 ✓); no máximo 4–5 Insígnias iguais (meta ≤ 5 ✓); Cinza 16–1.694.
  O ouro fica em 13–112 mil (parado) e 339–470 mil (ativo). A proposta "destino para o ouro no fim de jogo" (`7fafe25a`)
  está sem implementação.
- Correção: escolher uma das 3 opções simuladas da proposta (pergunta 2) e implementar na F1.

### Passo 7 — UX e qualidade de vida

**[ALTO] N1 O Equipamento colapsa nas telas de computador com até ~800 px de altura** — novo. **Bloqueia a versão de teste.**
- Onde: `src/ui/styles.css:1101-1105` (`.equip` com `grid-template-rows: minmax(0, 1fr) auto`; `.palco` e `.boneco`
  com `height: min(100cqh, …)`). A bolsa de 6 linhas (10 colunas) é `auto` e leva toda a altura; o palco fica com o
  que sobra.
- Evidência (`diagnosticos/equip-telas-baixas.ts`, `logs/equip-telas-baixas.json`, `screens/equip-baixo/`):

| Janela | Altura do boneco | Dano por segundo e Defesa |
| --- | --- | --- |
| 1440×900 | 422 px | visíveis |
| 1536×864 | 386 px | visíveis |
| 1280×800 | 280 px | visíveis |
| 1366×768 | 248 px | visíveis |
| 1280×720 | 208 px (peças de ~28 px) | visíveis |
| **1024×768** | **92 px** (peças de 17 px no `layoutAudit`) | **escondidos atrás da bolsa** |

  Capturas: `screens/inventario-1024-inicio.png` e `screens/inventario-1024-equipado.png`, onde a bota equipada passa
  por cima das peças. Um notebook de 1366×768 tem uns 650 px úteis no navegador, abaixo do caso de 1280×720. Nenhum
  teste cobre o Equipamento em 1024×768: `tests/browser/layout.test.tsx:1125` testa só o Mercador.
- Por que importa: arrastar para a heroína é o gesto principal da tela mais usada, e o alvo fica com 17–28 px. A
  comparação de números some.
- Correção (`styles.css`):
  - `.equip { grid-template-rows: minmax(260px, 1fr) minmax(0, auto); }`;
  - a bolsa com `max-height` e rolagem própria (`.bolsa-grade { overflow-y: auto; }`);
  - abaixo de 820 px de altura, a bolsa em 15 colunas por 4 linhas, como em 1440;
  - abaixo de 640 px de altura, o arranjo `.retrato` (números, palco e bolsa empilhados com rolagem), que já funciona
    em 768×1024.
- Como verificar: teste de navegador em 1024×768, 1280×720 e 1366×657 com boneco ≥ 240 px, cada peça ≥ 44 px e os três
  números no topo de `elementFromPoint`. Deve falhar hoje.

| Item do Passo 7 | Estado |
| --- | --- |
| Check-in em 5 toques | 5 + "Jogar" (P7.2) |
| Equipar melhorias | ok, e automático por opção |
| Dica com tier, faixa e comparação | ok (carta com T, faixa [a–b] e ▲▼) |
| Prévia "e se" | ok (Bancada, Talentos e Crisol, calculada no worker) |
| Crônica | ok |
| Tutorial contextual | balão do guia e "Já conheço ARPG: liberar tudo" |
| Confirmação só no irreversível | ok (excluir herói, desmanchar com Têmpera) |
| Abas liberadas pela campanha | ok (5 abas no início, 7 no nível 12) |
| DPS e vida efetiva visíveis | ok (falha só em N1) |
| Alvos de 44 px no toque | 0 alvos pequenos em 360 (tirando 1 no Mercador e 1 no cartão de morte) |
| Teclado | Tab não fica preso; o campo de nome não mostra foco visível (`a11y/axe-1440.json`, `tabCriar.noVisibleFocus`) |
| axe-core | **0 violações** em 32 telas; 805 nós de contraste "incompletos" (fundo de imagem, o axe não decide) |
| Zoom 200% | sem corte em Equipamento, Bancada e Opções |
| Reduzir efeitos | opção existe (Opções) |

**[BAIXO] O campo de nome da abertura não mostra foco**
- Onde: `src/ui/kit.tsx:508` (`Campo`), na abertura.
- Evidência: `a11y/axe-1440.json`: `extra.tabCriar.noVisibleFocus: ["input:"]`.
- Correção: `.campo input:focus-visible { outline: 2px solid #ff9a3c; outline-offset: 2px; }`. Na placa, alargar o
  campo para 24 letras (hoje corta o começo do nome).

### Passo 8 — Técnica

- **Arquitetura:** a UI não calcula regra de jogo. As prévias "e se" vêm do worker (`treeWhatIf.ts`,
  `insigniaPreview.ts`, `potionsView.ts`). Na UI sobra o `Math.round(r.ticks / 10)` do relatório do mapa
  (`src/ui/hud.tsx:122`), dividido pelo `tickRate` escrito à mão (P7.4, igual).
- **Determinismo:** 0 `Math.random`, `Date.now` ou `performance.now` em `src/sim/`; a invariante de 10 min passa.
- **`any`:** 0 ocorrências em `src/`.
- **Números no código:** continuam em `src/sim/combat.ts:432-446` (raio 0,8 e limites 1,5–18,5 e 2,6–10,4 da sala) e
  `:663-740` (0,35, 0,9, 0,6, 0,8 nos alcances) (P8.4, igual). A sala é `config.json → room`, mas os limites não vêm dela.
- **Save:** versão 22 com migração; quarentena e aviso de backup funcionam (Passo 1).
- **Trava de aba:** `src/persist/lock.ts:75` usa `ifAvailable: true`; a 2ª aba não assume sozinha (P8.6, igual).
- **PWA:** manifesto e ícones sim, service worker não (P8.7, igual).
- **Inglês:** 52 chaves de 2.220 (2%) em `en.json`.

| Orçamento | Meta | Medido | |
| --- | --- | --- | --- |
| Download inicial | < 2 MB | 4,6 MB | ✗ |
| Jogável | < 3 s | 3,2 s local; 7,7 s no 4G rápido | ✗ |
| 60 fps com 200 entidades | 1% pior ≤ 16,7 ms | 6,7 ms na horda com CPU 4× (150 fps); 17,7 ms no pico; 25 ms no pior gatilho | ≈ |
| RAM | < 300 MB | renderizador 277–297 MB; heap JS 10,4 MB plano; 640 MB somando os processos | ✓ (aba) |
| Aba em segundo plano | segue simulando | 636 ticks em 60 s (630 esperados) | ✓ |

**Memória em 10 min** (`bench/ab.ts`, CPU a 9%):

| Medida | Minuto 1 | Minuto 10 |
| --- | --- | --- |
| Heap JS | 9,5 MB | 10,4 MB |
| Nós do DOM | 385 | 484 |
| Renderizador | 281 MB | 279 MB |
| GPU | 151 MB | 157 MB |

Sem subida contínua. A coordenação já mediu 60 min sem vazamento.

**FPS** (`bench/run.ts` e `bench/ab.ts`, mediana de 3 rodadas):

| Cenário | CPU | Média | 1% pior |
| --- | --- | --- | --- |
| Horda de 200 | normal | 1.582 fps | 781 fps |
| Horda de 200 | 4× | 401 fps | **150 fps** (antes 15,5) |
| Pico | 4× | 299 fps | 59 fps (antes 10,6) |

A/B de pico com CPU 4×, base `1503936` contra o atual (ms por quadro):

| Janela | Lado | Média | 1% pior | p95 |
| --- | --- | --- | --- | --- |
| 1440 | base | 4,2 | 11,8 | 6,4 |
| 1440 | atual | 3,4 | 17,7 | 5,8 |
| 360 | base | 4,3 | 12,1 | 6,5 |
| 360 | atual | 3,5 | 17,2 | 5,9 |

O atual desenha muito mais efeitos que a base, e mesmo assim a média melhorou. O 1% pior ficou 5–6 ms acima, a 1 ms da
meta.

**[BAIXO] R4 Com `trustCurrent`, uma cópia ilegível em `current` vira o backup** — a invariante que falhava de propósito
passa agora (13/13). Mudou de "falha conhecida" para **corrigido** (pela invariante; o caminho não foi reproduzido no
navegador).

## 5. Conformidade com a SPEC (design.md)

| Requisito | Estado | Evidência |
| --- | --- | --- |
| Combate automático, horda, cadeias | implementado | Passo 4B |
| Loot por raridade com cor e forma | implementado (forma ainda de fonte) | P2.5 |
| Crafting da Fase 1 e Bancada | implementado | Passo 5 |
| Círculos I–X, Ruptura, Covil | implementado | `mapas-1440-normal.png`, `morte-1440-erro.png` |
| Check-in em 5 toques | parcial (5 + Jogar) | P7.2 |
| Offline com relatório | Fase 2 | `design.md:996` |
| Save local, autosave, trava de aba | implementado; 2ª aba só com recarga | Passo 1 |
| PWA | parcial (sem service worker) | P8.7 |
| Orçamento de bundle e tempo | fora | N2 |
| Celular e tablet | implementado, com N1 e N4 | Passo 7 |
| UI só manda comandos | implementado | Passo 8 |
| Dados em JSON com zod | implementado; limites da sala no código | P8.4 |

## 5b. Referências de satisfação, reações em cadeia e plano de juice

### 4B.1 Referências novas desta etapa (pesquisa na web em 2026-12-12)

As 30 fontes das duas auditorias de 2026-12-10 continuam valendo. Novas, voltadas à versão de teste (primeiro minuto,
volta, filtro, clareza):

| Jogo ou fonte | Técnica | Por que satisfaz | Como aplicar aqui | Custo | Link |
| --- | --- | --- | --- | --- | --- |
| Gold & Goblins (análise da PocketGamer.biz) | primeiros 5–10 níveis rápidos antes de os tempos esticarem; volta com moeda e um pequeno empurrão | o jogador sente velocidade no começo e tem motivo para voltar | 1º item antes de 40 s (N3); quando o offline chegar na Fase 2, volta com resumo e bônus pequeno | dado | [pocketgamer.biz](https://www.pocketgamer.biz/deconstructing-a-100m-idle-game-what-5-years-of-gold-and-goblins-reveals-about-live-ops-and-retention/) |
| Apple, "Onboarding for Games" | ensinar o laço principal em tutoriais curtos; refazer o onboarding se a retenção cai do dia 1 ao 7 | o jogador entende o que fazer sem ler | o balão do guia já faz isso; na versão de teste, medir onde o testador para (pergunta 4) | nenhum | [developer.apple.com](https://developer.apple.com/app-store/onboarding-for-games/) |
| Kolibri Games (Idle Miner Tycoon), estudo da PlaytestCloud | teste em várias sessões curtas com pausas, para achar o marco que faz o jogador sair | acha o abandono que uma sessão longa esconde | a versão de teste em 3 sessões de 10 min com intervalo; anotar onde cada testador desiste | nenhum | [playtestcloud.com](https://start.playtestcloud.com/case-studies/kolibri-games) |
| Clicker Heroes (blog) | o offline simula até onde o DPS ainda avança, sem render além disso | a volta nunca dá mais que jogar | regra para a Fase 2: teto pelo ponto em que o DPS deixa de vencer o Círculo | baixo | [blog.clickerheroes.com](https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/embed/) |
| Last Epoch, filtro (guias da Maxroll e da Icy Veins) | regras por tipo, afixo, raridade, nível e classe; até 75 regras em ordem; vários afixos numa regra | o jogador confia que o chão mostra só o que importa | o filtro já tem espaço e afixo; falta "2 afixos da lista" e grupos de afixo reutilizáveis | baixo | [maxroll.gg](https://maxroll.gg/last-epoch/resources/loot-filter-guide) |
| Diablo IV (queixa de jogadores sobre efeitos, mein-mmo) | pedido de ver o herói no meio dos efeitos ("Onde está Wally") | efeito que esconde o herói vira ruído | números agrupados e afastados da heroína (P3.1) | baixo | [mein-mmo.de](https://mein-mmo.de/en/diablo-4-players-are-annoyed-by-the-flood-of-effects-like-in-awheres-waldo-book,1162644) |

Retenção (pedido do projeto, a cada etapa): as três primeiras linhas são para `docs/retencao.md` (a auditoria não edita;
proposta para a coordenação), dentro do contrato ético (sem castigo pela ausência, sem roleta).

### 4B.3 Sistema de reações em cadeia

Implementado como a 1ª auditoria propôs: gatilhos por dado (`triggers.json`), fila por tick, profundidade 4,
coeficiente por elo, teto por tick e fila, tudo na simulação com a semente. O render só desenha, e o contador cresce
com a cadeia. O que falta, pela ordem:
1. o som subir de tom com o tamanho da cadeia (hoje o contador cresce e o som não);
2. números agregados por alvo (P3.1);
3. 2–3 Insígnias por família que estendem a cadeia (hoje só o Voto do Estopim passa de 4).

### Plano de juice (as 10 mudanças, com o estado de hoje)

| # | Mudança | Estado |
| --- | --- | --- |
| 1 | Heroína sempre legível no pico | parcial (anel fino; números ainda por cima, P3.1) |
| 2 | Morte de comum com estouro e corpo | **feito** |
| 3 | Escala por tipo (elite, raro, chefe) | **feito** |
| 4 | Contador de combo com tom subindo | contador **feito**; tom não |
| 5 | Recuo no acerto e pausa no crítico | **feito** |
| 6 | Coleta no fim da sala | não feito |
| 7 | Sistema de reações em cadeia | **feito** |
| 8 | Subida de nível com flash na heroína | **feito** ("+1") |
| 9 | Forja com T1 tirado | **feito** |
| 10 | Limite de vozes e som de "melhor que o equipado" | **feito** (seta "melhor" e som por raridade) |

## 6. Galeria

Tudo em `docs/auditoria/2026-12-12/screens/` (fora do git).

- Defeito N1: [inventario-1024-inicio](screens/inventario-1024-inicio.png), [inventario-1024-equipado](screens/inventario-1024-equipado.png), [equip-baixo/](screens/equip-baixo/) (6 tamanhos), comparar com [inventario-1440-equipado](screens/inventario-1440-equipado.png)
- Celular: [hud-360-primeiro-drop](screens/hud-360-primeiro-drop.png) (N4), [hud-360-cheio](screens/hud-360-cheio.png) (cartão de morte), [inventario-768-inicio](screens/inventario-768-inicio.png)
- Abertura e save: [abertura-1440-criar](screens/abertura-1440-criar.png), [save-1440-current-corrompido](screens/save-1440-current-corrompido.png), [save-1440-tudo-corrompido](screens/save-1440-tudo-corrompido.png), [recarregar-360-ok](screens/recarregar-360-ok.png)
- HUD e arena: [hud-1440-primeiro-drop](screens/hud-1440-primeiro-drop.png), [morte-1440-erro](screens/morte-1440-erro.png), [hud-1440-cheio](screens/hud-1440-cheio.png)
- Janelas: [mapas-1440-normal](screens/mapas-1440-normal.png), [bancada-1440-reforja](screens/bancada-1440-reforja.png), [mercador-1440-normal](screens/mercador-1440-normal.png), [skills-arvore-1440-normal](screens/skills-arvore-1440-normal.png), [crisol-1440-peca](screens/crisol-1440-peca.png)
- Vitrine: [pico-09](screens/fx-vitrine/pico-09.png), [enxame-22](screens/fx-vitrine/enxame-22.png), [peso-mortes-09](screens/fx-vitrine/peso-mortes-09.png)
- Combate em tempo real: [screens/combate/](screens/combate/)

## 7. Redesign das 5 piores telas

1. **Equipamento em tela baixa (N1):**
   - palco com altura mínima de 260 px;
   - bolsa em 15×4 com rolagem própria;
   - números (DPS, Vida, Defesa) numa faixa horizontal acima do palco quando a altura é menor que 820 px;
   - mesmo ferro e mesmas fontes de 1440.
2. **Mercador, bloco de baixo:** Comprar, Trocar e Desmanchar viram 3 abas de ferro.
   - Trocar mostra 1 linha por material, com a seta e o resultado em ícone grande.
   - "Tudo ×N" vira um botão só por linha, com o número de quantas trocas faz.
   - Cor do ouro `#e8a23a` só no preço.
3. **Opções:** as 22 alternâncias vão para 4 grupos com título gótico.
   - Grupos: Automático, Forja, Compras, Som e tela.
   - Cada grupo é um pergaminho escuro (`#1a1420`) com borda de ferro.
   - A descrição de cada alternância aparece na dica, não na linha.
4. **Cartão de morte no celular:**
   - 3 linhas: quem matou, o que faltou (ícone + número), um botão "O que melhorar" que abre a dica longa;
   - fica na faixa do mapa, não sobre a arena.
5. **Mapas, coluna da direita:**
   - o retrato do chefe e as exigências em ícones (vida, DPS, resistências) com barra cheia ou vazia, não "Sem checks";
   - o espaço livre mostra as recompensas do destino (raridade máxima, Insígnia do mapa).

## 8. Plano de correção em 3 ondas

### Onda 1 — rápidas (< 1 h cada)

| # | Item | Arquivos | Destrava |
| --- | --- | --- | --- |
| 1.1 | N4 Aviso do guia fora da barra de skills em pé | `src/ui/hud.tsx`, `styles.css` (`.retrato`) | 1ª impressão no celular |
| 1.2 | N3 1º item no 4º abate (`firstItemAtKill`) | `zones.json`, `schemas.ts`, `game.ts` | primeiro minuto |
| 1.3 | `assetsInlineLimit: 0` (−391 KB de base64 no JS) | `vite.config.ts` | N2 |
| 1.4 | Orçamento do build falhando acima de 3,5 MB iniciais | script de orçamento do `build` | N2 |
| 1.5 | Textos: "Checks" → "Exigências"; "Seu herói" → "Sua heroína" | `src/i18n/pt-BR.json` | glossário |
| 1.6 | Foco visível e largura do campo de nome | `src/ui/kit.tsx`, `styles.css` | a11y |
| 1.7 | `coverage.thresholds` e `balance` no CI (não obrigatório) | `vitest.config.ts`, `.github/workflows/ci.yml` | R2 |
| 1.8 | Aviso do PixiJS do Arauto | `src/render/` (Covil) | console limpo |

### Onda 2 — médias (até 1 dia cada)

| # | Item | Arquivos | Destrava |
| --- | --- | --- | --- |
| 2.1 | **N1 Equipamento em telas baixas + teste em 1024×768, 1280×720, 1366×657** | `styles.css:1101-1105`, `tests/browser/layout.test.tsx` | **versão de teste** |
| 2.2 | P3.1 Números agrupados por alvo e afastados da heroína | `src/render/numbers.ts` | leitura do pico |
| 2.3 | P3.2 Separação dos grupos e uma barra por grupo | `combat.ts` (separação, raio no dado), `arena.ts` | leitura da horda |
| 2.4 | P7.2 "Forjar sugestão" e "Jogar" com foco | `bench.tsx`, worker, `opening.tsx` | check-in ≤ 3 toques |
| 2.5 | R2 Faixa por arquétipo e vida do raro | `scripts/balance.ts`, `monsters.json` | `balance` verde |
| 2.6 | Pool de vistas de monstro | `src/render/arena.ts` | pico abaixo de 16,7 ms |
| 2.7 | Cobertura de `save.ts` e `lock.ts` acima de 70% | `tests/persist/` | save |
| 2.8 | Glifos de raridade em pixel art (P2.5) | `src/assets/ui/`, `kit.tsx`, `equipment.tsx` | cor + forma |

### Onda 3 — estruturais

| # | Item | Arquivos | Destrava |
| --- | --- | --- | --- |
| 3.1 | D8 Risco: golpes de chefe e regra por Círculo (F4 parte C) | `combat.ts`, `monsters.json`, `circleRules.json` | tensão |
| 3.2 | D2 Ativo à frente: decisões que o automático não toma, Crisol com prévia de ganho | `bot.ts`, `crucible.ts`, Votos | metas de diversão |
| 3.3 | D3 Destino do ouro (uma das 3 opções) | F1 | economia de fim |
| 3.4 | N2 Arte inicial por zona, abaixo de 2 MB | `src/assets`, carregador | celular |
| 3.5 | D1/R3 Conteúdo depois do Círculo X | Fase 2 | longo prazo |
| 3.6 | P8.6 Segunda aba assume sozinha; service worker | `lock.ts`, PWA | Fase 2 |

## 8b. Roteiro de to-dos

- [ ] 2.1 N1 Equipamento em telas baixas (**bloqueia a versão de teste**)
- [ ] 1.1 N4 Aviso fora da barra de skills
- [ ] 1.2 N3 1º item antes de 40 s
- [ ] 1.3 + 1.4 Download inicial e orçamento
- [ ] 1.5 Textos
- [ ] 1.6 Campo de nome
- [ ] 1.7 Limites de cobertura e `balance` no CI
- [ ] 1.8 Aviso do Arauto
- [ ] 2.2 a 2.8
- [ ] 3.1 a 3.6
- [ ] Reauditoria: `play.spec` (4 larguras), `equip-telas-baixas.ts`, `diversao.ts`, `ab.ts` com base `72b7d5a4`

## 9. Perguntas em aberto

1. A versão de teste vai para notebooks? Se sim, N1 entra antes; se for só celular e monitor grande, cai para onda 2.
2. Destino do ouro: qual das 3 opções da proposta `7fafe25a`?
3. Tensão: a F4 parte C entra antes da versão de teste, ou os testadores recebem o jogo sem risco e com o aviso de que
   é de propósito?
4. A versão de teste vai medir algo (tempo até desistir, telas abertas), no aparelho, sem servidor? Hoje não há
   telemetria local.
5. O "Jogar" da abertura a cada carga é desejado para o check-in, ou o jogo entra direto quando há 1 herói só?

## 10. Comparação com as auditorias anteriores

Base: `docs/auditoria/2026-12-10-reauditoria/AUDITORIA.md` (`1503936`), que já comparava com a 1ª (`2b022c9`). Item por item:

| Item | 2ª (12-10) | Agora (evidência nova) | Veredito |
| --- | --- | --- | --- |
| R1 Bolsa em retrato não seleciona | crítico em 360/768/820 | `play.spec` equipar, desmanchar e lixeira ok nas 4 larguras; `tests/browser-toque/` | **corrigido** |
| R2 `balance` reprova | 3 builds fora em todas | 1–2 fora por pouco; CI ainda sem ele | **melhorou** |
| R3 Teto no Círculo X | 8–10 h | nível 48, Círculo X em 30 h | **igual** |
| R4 Backup perdido com `trustCurrent` | invariante falhava | 13/13 | **corrigido** (invariante) |
| R5 Teste do P7.1 clica pelo DOM | `.click()` | projeto `browser-toque` com toque de verdade (`tap`, `touchDrag`, `touchHold` em `equipamento.test.tsx`), 9 arquivos | **corrigido** |
| R7 Arena com CPU 4× | 1% pior 15,5 fps com 200 | 150 fps (horda), 59 fps (pico) | **corrigido** |
| R8 Roteiro calado sem "Equipar" | — | não reavaliado | **não medido** |
| P0 Cobertura | sim 89,4%, UI 54,7% | sim 93,4%, painéis 82,2%, `ui/` 69,5%; sem limite | **melhorou** |
| P0 CI | sem `balance` e navegador | igual | **igual** |
| P1 Download inicial | 3.315,7 KB; 3,76 s no 4G | **4.602,9 KB; 7,7 s no 4G rápido** | **piorou** |
| P2.1 Abertura em formulário | cara de IA 8 | cena com arte, nota 1 | **corrigido** |
| P2.3 Fonte de sistema e texto demais | Bahnschrift, system-ui, Consolas | só Alegreya, Alegreya SC, Jacquard 12 | **corrigido** |
| P2.5 Emoji 🔒 | `kit.tsx:247` | saiu; ◆★■ de fonte ficam | **melhorou** |
| P2.6 Materiais e Lixeira em texto | cara de IA 7 | abas do Equipamento em grade | **corrigido** |
| P3.1 Pico ilegível, avisos sobre a arena | heroína some, 4 avisos | anel fino, avisos fora da arena; números empilhados | **melhorou** |
| P3.2 Grupos empilhados | igual | colunas de barras de vida | **igual** |
| P3.4 Covil por código | roxo chapado | kit próprio com arte | **corrigido** |
| P4.3 Quem não clica progride / offline | parcial | igual; offline é Fase 2 | **igual** (conforme o design) |
| P4B.1 Cadeia e elite | profundidade 1; elite = comum | profundidade 4 (8), elite com camadas | **corrigido** |
| P5.2 Filtro sem tipo e afixo | sem editor | `filter.ts:16-21` espaço e afixo | **corrigido** |
| P6.2 Economia | Lascas e Insígnias aos milhares | Lascas < 300, Insígnias ≤ 5 iguais; dreno 80–98% | **melhorou** (falta o ouro) |
| P7.2 Check-in | 5 toques | 5 + "Jogar" | **igual** |
| P7.3 Celular | arena 1/3, textos de teclado | arena maior; aviso sobre a barra (N4) | **melhorou** |
| P7.4 Ticks na UI | `hud.tsx:62` | `hud.tsx:122` | **igual** |
| P8.4 Números no código | `combat.ts:480,486` | `combat.ts:432-446, 663-740` | **igual** |
| P8.6 Segunda aba | recarregar | recarregar | **igual** |
| P8.7 Sem service worker; inglês | 3% | 2% | **igual** |
| Acessibilidade (axe) | contraste e alvo sérios | **0 violações** em 32 telas | **corrigido** |
| Memória após 10 min | aba 242,7 MB | renderizador 279 MB, plano; heap 10,4 MB | **igual** (sem vazamento) |

Diversão (metas aprovadas em 2026-12-10; `diversao/resumo.json` contra `docs/auditoria/2026-12-10-diversao-2/COMPARACAO.md`):

| Meta | 2ª (12-10) | Agora | Veredito |
| --- | --- | --- | --- |
| ≥ 1 novidade a cada 10 min até 3 h | 0,7–0,9 em 1–2 h | 1,4–2,0 em 1–2 h; 0,7–1,0 em 2–3 h | **melhorou** (no limite) |
| Maior deserto sem recompensa ≤ 10 min (mediana) até 6 h | 16–27 min | 4,3–9,2 min | **cumprida** |
| Objetivo parado ≤ 30 min | 64–181 min | 9–11 min | **cumprida** |
| Lascas < 300, ≤ 5 Insígnias iguais | 10,6–14,5 mil; até 24 | 118–286; 3–5 | **cumprida** |
| ≥ 1 abate de 10+ em 1 s por mapa depois de 30 min | 0,04–0,11 | 3,5–4,0 (30–60 min); 34–35 (6–10 h) | **cumprida** |
| Nenhuma skill > 60% depois de 1 h | Golpe Cortante 36–84% | 55–60% em 1–2 h, 35–48% depois | **cumprida** (no limite) |
| Ativo ≥ 15% à frente às 6 h | ativo −4% | ativo igual ou atrás no nível e no DPS | **não cumprida** (D2) |
| D7 Marco de skill aos 45 min | 77–84 min | 67–83 min | **melhorou** (fora) |
| D8 Tensão (0,1–0,3 susto por mapa) | 0,02–0,15 | 0–0,03; 0 mortes em 10 h | **piorou** |

**O que piorou, em uma linha cada:**
- o download inicial (+1,29 MB, 7,7 s no 4G rápido);
- o 1º item (34 → 149 s);
- a tensão (0 mortes em 10 h);
- o Equipamento nas telas baixas (defeito novo, N1);
- o 1% pior do pico contra a base (11,8 → 17,7 ms, com muito mais efeito na tela).

---

## Skills que validaram cada seção

| Seção | Skills | O que mudou por causa delas |
| --- | --- | --- |
| Passo 0, Passo 8 | `vitest`, `javascript-testing-expert`, `verification-before-completion`, `systematic-debugging` | Cobertura medida com `CI=true`; o falso positivo do `i18n-keys` (plural `tn`) foi conferido no `pt-BR.json` antes de virar achado; R9 foi diagnosticado pela causa (rótulo novo) antes de rodar de novo |
| Passos 1, 2, 7 | `game-ui`, `preact-ui`, `frontend-design`, `accessibility-engineering` | N1 foi medido em 6 tamanhos com `elementFromPoint` (regra "nada cortado nem escondido" da `game-ui`); N4 vem da regra "avisos nunca sobre controle"; os 44 px só contam no toque (regra da F10), por isso os alvos de 768/1024 com mouse não viraram achado; o axe foi lido em violações e não em "incompletos" |
| Passos 3, 4B | `game-feel`, `pixijs`, `pixel-art-pipeline` | A tabela de camadas foi conferida contra a da skill; o fundo borrado (P3.5) vem da regra de escala inteira; P3.1 usa "heroína achável em qualquer quadro" |
| Passos 4, 6 | `arpg-balance`, `zod-v4` | R2 e D8 comparam com o design e com as metas aprovadas, não com o `TARGETS`; N3 propõe dado (`firstItemAtKill`) e não número no código |
| Passo 8 (save, aba, PWA) | `browser-platform`, `zod-v4` | Save corrompido e versão futura conferidos pela página (o jogo grava no `pagehide`); o "Jogar" na recarga foi checado contra a decisão da F8 antes de virar achado |
| Performance | `vite`, `memory-leak-debugging`, `pixijs` | Banco só com CPU abaixo de 12% e GPU livre; download pelo relatório do build e não pelo Resource Timing (que conta 3,2 MB); `assetsInlineLimit` lido no `dist` |

## Comandos executados

| # | Comando | Resultado |
| --- | --- | --- |
| 1 | `git log -1` | `72b7d5a4` (o `master` foi a `6ddd6569`, só DECISOES) |
| 2 | `npm ci` | ok, 0 vulnerabilidades |
| 3 | `npm run typecheck` | ok |
| 4 | `npm run lint` | ok, 0 avisos |
| 5 | `CI=true npx vitest run --project unit --coverage --coverage.reportsDirectory=docs/auditoria/2026-12-12/coverage` | 1.859/1.859; 87,0% instruções |
| 6 | `npm run build` | ok; inicial 4.602,9 KB; total 5.916,6 de 6.144 KB |
| 7 | `CI=true npm run test:browser` | 693 + 1 falha esperada, 256 s |
| 8 | `npm run balance -- 10 1 all`, `-- 10 3 all`, `-- 10 1 all versao`, `-- 10 3 all versao` | as 4 com `exit 1` (1–2 builds fora por pouco) |
| 9 | `npm run personas` | ok; 0 mortes, campanha 15–18 min |
| 10 | `AUDIT_OUT=… bash scripts/auditoria/run-sims.sh` | 12 rodadas ok |
| 11 | `AUDIT_OUT=… npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao` | ok |
| 12 | `CI=true npx vitest run --config scripts/auditoria/vitest.config.ts` | 13/13 |
| 13 | `node scripts/auditoria/i18n-keys.mjs` | 9 "ausentes" (falso positivo de plural); en 2% |
| 14 | `AUDIT_OUT=… npx tsx scripts/auditoria/save-downgrade.ts` | original na quarentena |
| 15 | `AUDIT_OUT=… npx tsx scripts/auditoria/play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao` | teste ok; check-in falhou e tempo abortou (R9) |
| 16 | idem `checkin,tempo,normal,corrupcao` (rótulos corrigidos) | check-in e tempo ok; normal e save com 5 falhas (mais 3 rótulos) |
| 17 | idem `360,1440 normal,corrupcao` | 0 falhas |
| 18 | `AUDIT_OUT=… npx tsx scripts/auditoria/bench/run.ts` | horda CPU 4× 150 fps no 1% pior |
| 19 | `AUDIT_OUT=… npx tsx scripts/auditoria/bench/ab.ts 1503936 10 3` | pico 17,7 ms (base 11,8); memória plana em 10 min |
| 20 | `AXE_PATH=…/axe.min.js AUDIT_OUT=… npx tsx scripts/auditoria/a11y.ts 1440,360` | 0 violações em 32 telas; zoom 200% sem corte |
| 21 | `npx tsx docs/auditoria/2026-12-12/diagnosticos/equip-telas-baixas.ts` | boneco de 92 px em 1024×768, 208 em 1280×720 (N1) |
| 22 | 3 buscas na web (onboarding e volta no idle, clareza em horda, filtro do Last Epoch) | 6 referências novas (seção 5b) |

Quais itens do plano você autoriza? A auditoria não corrige nada: os autorizados vão para as sessões que corrigem.
