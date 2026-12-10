# Reauditoria do protótipo — Oathbrand, Fase 1 (2026-12-10, 2ª rodada)

> **Aviso: `docs/SPEC.md` continua sem existir.** A fonte da verdade é `docs/design.md`, com `docs/DECISOES.md` contando
> como desvio aprovado e as **metas de diversão** do projeto (DECISOES, 2026-12-10) como metas novas.
>
> **Base:** `master` em `1503936` ("mock-shot: MOCK_FULL=1 captura a página inteira também em 1440"), o mesmo de
> `git log -1 master` no início. A 1ª auditoria foi feita em `2b022c9`. Entraram no meio: `6d9f3e0` (Bancada com Calor,
> Afinar e Grampo), `4913b54` (ordens de forja), `8275a63` (correções da auditoria), `56b155c` (Círculos I–X),
> `02ea2ee` (ritmo do design e automação para quem não mexe), `c235180` e `429fd3a` (telas 1 e 2), `acdc3cf` (glifos),
> `87ee534` e `bdefd73` (skills novas), `40bc227` (identidade visual 1 e 2), `802ac18` e `1503936` (fluxo e ferramentas).
>
> **Fora do escopo** (em andamento em outros branches, conforme `docs/QUADRO.md`; nada disso foi medido): F1 economia,
> objetivo e lojinha; F2 especificação de Abrasados e gatilhos (`cc19baf`, fora do `master`); F3 efeitos e legibilidade
> da arena; F4 parte A, poções e balanceamento; F8 arte (abertura e lâmina das Lâminas Espectrais); ícones de talento
> (`claude/f0a-icones`). F9 (acessibilidade) e F10 (interface) esperam aprovação. Durante a medição, a F1 entrou no
> `master` em `28ad4bf` (economia, objetivo, Mercador, aposta, save versão 10). A pedido da coordenação, a medição
> continuou em `1503936` para os números serem comparáveis entre si: os itens da F1 (D3, D4, D5 e a lojinha) ficaram
> fora desta medição e entram na próxima.
>
> **Ponto de partida:** as três análises especializadas de hoje, medidas de novo aqui com as mesmas ferramentas:
> `docs/auditoria/2026-12-10-diversao/DIVERSAO.md` (base `d4eb532`, antes das skills e das telas), o adendo
> `ADENDO-unicos-loja-pocoes.md`, `docs/auditoria/2026-12-10-acessibilidade/ACESSIBILIDADE.md` (base `bdefd73`) e
> `docs/auditoria/2026-12-10-ui/UI.md` (base `40bc227`). Nenhum arquivo de `src/` ou `tests/` mudou entre `40bc227` e
> `1503936` (`git diff --stat 40bc227 master -- src tests` vazio): por isso acessibilidade e interface repetem os números
> daquelas análises, e só a diversão mostra diferença.
>
> **Limite desta medição:** a máquina estava dividida com as frentes em andamento. O gerador de imagens local (ComfyUI,
> da frente de arte) deixou a GPU a 100% com 10,3 de 11 GB de memória, e a CPU ficou em 59%. A 1ª rodada do banco de FPS saiu
> contaminada e foi descartada; o banco foi refeito no fim, com a GPU livre (1–14%). A memória de GPU não se compara.
>
> Banca: game design (ARPG + idle), direção de arte (pixel art e UI), engenharia front-end e performance, QA. Glossário:
> **Voto** (não "Juramento"); a raridade nova se chama **Abrasado** (DECISOES, 2026-12-10). Nada do jogo foi alterado; o
> único código tocado foi a ferramenta da auditoria (`scripts/auditoria/invariants.test.ts`, 3 invariantes novas).

## 1. Resumo

1. O jogo deu o maior salto onde a 1ª auditoria doía mais: a versão tem agora 8–10 h de conteúdo (Círculos I–X), o
   ritmo da versão está na faixa do design (comum 0,4–0,8 s, raro 4,3–7,4 s, chefe 42–66 s, mapa 101–169 s), quem não
   clica progride (nível 23–26 em 3 h, antes 11) e o save que não abre vai para a quarentena com aviso. São 498 testes
   unitários e 53 de navegador passando, com CI no repositório.
2. **Puxa para baixo nº 1 — celular e tablet em pé:** tocar ou clicar num item da bolsa não seleciona o item, porque o
   conteúdo da janela pula 26 px quando o ponteiro passa por cima. Sem seleção não aparecem Equipar, Vender, Desmanchar,
   Travar, Baú e Bancada, em 360, 768 e 820 px. O teste que fechou o P7.1 clica pelo DOM e não vê o defeito.
3. **Nº 2 — recursos e decisões:** em 10 h sobram 10,6–14,5 mil Lascas, 140–214 Insígnias (até 24 iguais) e 130–233 mil
   de ouro, e ninguém visita o Covil. O jogador ativo termina atrás do parado (nível 33–35 contra 34–38 às 6 h), e o
   `npm run balance` reprova as 3 builds.
4. **Nº 3 — o que se vê:** a abertura ainda é um formulário, as telas usam fonte de sistema, 4 avisos se empilham sobre a
   arena e sobre as janelas, e a heroína some no pico. Os efeitos têm as mesmas camadas da 1ª auditoria. As frentes F3,
   F8 e F10 cuidam disso, e nada delas está no `master`.
5. Performance: com a CPU normal a arena roda como antes e a aba usa menos memória (243 MB), mas com a CPU 4× mais lenta
   (o que se espera de um celular) 200 monstros caem de 132 para 15,5 fps no 1% pior; o download inicial subiu para
   3,32 MB e leva 3,76 s no 4G.

## 2. Notas

| Área | Antes | Agora | Justificativa (1 linha) |
| --- | --- | --- | --- |
| Identidade visual | 6 | 6 | A arena ganhou cinza caindo, poças de luz e fumaça, e os glifos novos; a abertura, a fonte de sistema e as listas de texto continuam. |
| Arena | 7 | 7 | Atmosfera melhor e chefes que duram 30–60 s; no pico a heroína ainda some, os grupos se empilham e o Covil ainda é arte por código. |
| Interface | 5 | **4** | Os 20 controles nativos viraram peças do kit, mas em retrato (360–900 px) não se seleciona item da bolsa, e 4 avisos cobrem a arena e as janelas. |
| Sensação de jogo | 5 | 6 | O golpe tem tempo para pesar (comum 0,4–0,8 s, chefe 42–66 s), há 12 skills e a suprema entra na barra; acerto, crítico e elite iguais. |
| Efeitos e reações em cadeia | 3 | 3 | Primeira cadeia (o estouro da Febre de Sangue, profundidade 1); camadas por evento iguais, elite morre como comum, pico ilegível. |
| Mecânicas × SPEC | 6 | 7 | Círculos I–X, Covil no nível 14, automação para quem não mexe, crafting dirigido, quarentena do save; sem progresso offline, filtro sem tipo e afixo. |
| Balanceamento | 3 | 5 | Ritmo da versão na meta; o `balance` reprova as 3 builds por pouco (mapa 107–119 s, raro 4–5 s, nível 30 em 2,9–3,6 h) e o dreno de 10 h fica fora de 80–90% nas 12 rodadas; Lascas e Insígnias aos milhares. |
| UX e QoL | 5 | 5 | Idle progride, 1º item aos 34 s, objetivo legível no celular; check-in ainda gasta 5 toques numa ação, não há relatório da volta, e o aviso de bolsa cheia aparece 752–779 vezes em 10 h. |
| Performance | 7 | **5** | Com a CPU normal igual a antes e memória menor (aba 243 MB); com a CPU 4× mais lenta, 200 monstros caem para 15,5 fps no 1% pior (antes 132); download inicial 3,32 MB e 3,76 s no 4G. |
| Código e testes | 6 | 7 | 498 + 53 testes, CI, proteção de erro por janela e save testado; UI com 54,7% de cobertura (meta 70%), 4 telas com 0%, números do combate no código, e o teste do P7.1 deixou passar o defeito novo. |
| **Cara de IA (geral)** | **5** | **4** | Opções, Filtro, Mapas e Ruptura saíram de 6–8 para 3–4; abertura 8, Lixeira e Materiais 7, Personagem 6 e fonte de sistema em todas as telas. Notas por tela no Passo 2. |

## 3. Top 10 problemas que mais pioram a experiência

1. **[CRÍTICO] Em retrato (celular e tablet em pé) não dá para selecionar item da bolsa: sem Equipar, Vender, Desmanchar à mão** — Passo 1, R1 (regressão do P7.1 por outra causa).
2. **[ALTO] Recursos sem destino: Lascas 10,6–14,5 mil, 140–214 Insígnias, ouro 130–233 mil em 10 h; Covil sem visita** — Passo 6, D3 (pior que no parecer de diversão).
3. **[ALTO] A novidade e as decisões acabam na 1ª hora; o jogador ativo termina atrás do parado** — Passo 4, D1 e D2.
4. **[ALTO] Pico ilegível: heroína some no Redemoinho, 4 avisos e o cartão de morte cobrem arena e janelas** — Passo 3, P3.1 (igual; F3 em andamento).
5. **[ALTO] Efeitos com as camadas de antes: elite morre como comum, crítico sem pausa, cadeia de profundidade 1** — Passo 4B, P4B.1 (F3 e F4 em andamento).
6. **[ALTO] O `npm run balance` reprova as 3 builds no `master`, e o CI não roda o simulador** — Passo 6, R2.
7. **[ALTO] Abertura com cara de formulário** — Passo 2, P2.1 (igual; F8 parte 4 em andamento).
8. **[ALTO] Fonte de sistema e texto demais em todas as telas (Bahnschrift, system-ui, Consolas; 177 palavras no HUD)** — Passo 2, P2.3 e UI.md (F10 aguardando).
9. **[ALTO] Check-in de 5 toques para uma única Ascensão, sem relatório da volta; fechar a aba não rende nada** — Passo 7, P7.2 e P4.3.
10. **[ALTO] Com a CPU 4× mais lenta, 200 monstros caem para 15,5 fps no 1% pior (antes 132) e o pico para 10,6** — Passo 1, R7 (novo). O download inicial (3,32 MB, 3,76 s no 4G) segue no Passo 1.

---

## 4. Passos

### Passo 0 — Reconhecimento

| Comando | Antes (1ª auditoria) | Agora | Log |
| --- | --- | --- | --- |
| `npm ci` | ok, 114 pacotes, 31,6 s | ok, 114 pacotes, 23 s, 0 vulnerabilidades | `logs/01-install.txt` |
| `npm run typecheck` | ok | ok, 4,0 s, 0 erros | `logs/02-typecheck.txt` |
| `npm run lint` | ok | ok, 0 avisos | `logs/03-lint.txt` |
| `vitest --project unit --coverage` | 388/388, 53 arquivos | **498/498, 65 arquivos**, 10,4 s | `logs/04-test-coverage.txt` |
| Cobertura (instruções / ramos / linhas) | 78,1% / 68,7% / 82,9% | 80,4% / 71,8% / 85,0% | idem |
| Cobertura por área | sim 88,2%, UI 44,2%, `save.ts` 27,8% | sim **89,4%**, UI **54,7%**, persist 58,1%, `save.ts` 38,5% | `logs/04b-cobertura-por-area.txt` |
| `npm run build` | download inicial 3.231,8 KB | **3.315,7 KB** (código 1.635,7; arte inicial 805,5; zona 1 744,4; fontes 121,3); total 4.036,2 KB; "✓" no orçamento de 6 MB | `logs/05-build.txt` |
| `npm run test:browser` | não rodado (gravava fora da pasta) | **53/53** em 157,6 s; quadros da vitrine copiados para `screens/fx-vitrine/` | `logs/06-test-browser.txt` |
| `git status` depois dos testes | 3 snapshots "modificados" (fim de linha) | limpo (`.gitattributes` com `*.snap text eol=lf`) | — |
| CI | ausente | `.github/workflows/ci.yml`: typecheck, lint, testes unitários, build | — |

Arquivos de interface ainda com 0%: `ui/App.tsx` (133 instruções), `panels/filter.tsx`, `panels/league.tsx`,
`panels/maps.tsx`; `ui/hud.tsx` tem 19,4%. O `vitest.config.ts:19-21` mede só `sim`, `persist` e `ui` e não tem limite.

**[MÉDIO] R5 O teste do P7.1 clica pelo DOM e deixou passar o defeito novo do inventário**
- Onde: `tests/browser/layout.test.tsx:97` (`(...).click()` no slot da bolsa) e `:98` (espera 3 botões na dica).
- Evidência: o `.click()` do DOM não passa por `mouseenter`, `focus` nem `mousedown`; com ele a seleção funciona nas 3
  larguras em retrato (`logs/diag-desmanche-retrato.json`, campo `cliqueDom`), e com o ponteiro de verdade não funciona
  (campos `logo` e `segundoToque`). O teste passou (53/53) com o defeito R1 no jogo.
- Por que importa: o teste que deveria proteger o celular e o tablet dá verde com o jogador travado.
- Correção: no `layout.test.tsx`, trocar o `.click()` por `userEvent.click` (`vitest/browser`), que gera os eventos de
  ponteiro, e repetir para 360×780 (toque), 768×1024 e 820×1180; conferir `.slot-selected` e o botão "Equipar".
- Como verificar: o teste novo falha no `master` atual e passa depois da correção do R1.

**[MÉDIO] Cobertura abaixo da meta e sem limite** (era "[MÉDIO] Cobertura abaixo da meta da SPEC")
- Onde: `vitest.config.ts:19-21`.
- Evidência: simulação 89,4% (meta 90%), UI 54,7% (meta 70%), 4 arquivos de tela com 0%.
- Por que importa: as telas sem teste são as que mostram defeito (o inventário em retrato, os avisos).
- Correção: `coverage.thresholds` com o piso de hoje (`src/sim/**` 89, `src/ui/**` 54) para não cair, subindo até 90 e
  70; testes de componente para `App.tsx`, `hud.tsx`, `filter.tsx`, `maps.tsx` e `league.tsx` no padrão de
  `tests/ui/panels/bench.test.tsx`.
- Como verificar: `npx vitest run --project unit --coverage` falha abaixo do piso.

**[BAIXO] CI sem simulador e sem navegador; o PROGRESSO diz que não há CI**
- Onde: `.github/workflows/ci.yml` (sem `npm run balance` e sem `test:browser`); `docs/PROGRESSO.md:325` ("[ ] Playwright")
  e `:330` ("[ ] CI").
- Evidência: o `balance` falha hoje (R2) e o CI não percebe; o documento contradiz o repositório.
- Correção: um passo `npm run balance -- 2 1 all versao` com `continue-on-error: true` até a F4 parte A fechar, depois
  obrigatório; marcar CI como feito no PROGRESSO e anotar que o navegador roda só na máquina.
- Como verificar: o job mostra o aviso do `balance`; o PROGRESSO bate com `.github/`.

### Passo 1 — Jogar o jogo de verdade

Roteiro: `npx tsx scripts/auditoria/play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao`
(`logs/11-play.txt`, `logs/play-teste+checkin+tempo+normal+corrupcao.json`, capturas em `screens/`).

| Etapa do fluxo | 360 | 768 | 1024 | 1440 |
| --- | --- | --- | --- | --- |
| Abrir, carregar, criar herói | ok | ok | ok | ok |
| 1º mapa, 1º drop, combate | ok | ok | ok | ok |
| Inventário → dica → **Equipar** | **passa calado: o botão não existe** (R1, R8) | **passa calado** (antes: falhava, botão em x = −297) | ok | ok |
| Bancada: Polimento, Têmpera, Ascensão, Reforja | ok | ok | ok | ok |
| Desmanche + Lixeira | **falha** (R1) | **falha** (R1) | ok | ok |
| Atributo +1, rank de Skill, nó de Talento | ok | ok | ok | ok |
| Filtro, morte (Covil), cheio (60/60), erro, nome longo, confirmar | ok | ok | ok | ok |
| Modo normal: recarregar mantém o herói | ok | — | — | ok |
| Segunda aba | trava com aviso; não assume ao fechar a 1ª | — | — | idem |
| Save corrompido (as duas cópias) | — | — | — | aviso "Não deu para abrir o seu save" com "Baixar cópia" (`save-1440-tudo-corrompido.png`) |

Medidas:

| Medida | Antes | Agora | Meta | Status |
| --- | --- | --- | --- | --- |
| Download inicial (build) | 3.231,8 KB | **3.315,7 KB** (`index-*.js` 945,8 KB, antes 908,6; `carcereiro` 317,6 e `guarda` 273,9 ainda no pacote inicial) | < 2 MB (prompt) · < 3 MB (DECISOES) | **acima das duas** |
| Tempo até jogável, local | 0,54 s | 0,89 s (0,24 s até a criação + 0,65 s até a arena) | < 3 s | ok |
| Tempo até jogável, 4G rápido (9 Mbit/s, 60 ms) | 3,71 s | **3,76 s** | < 3 s | **falha** |
| Tempo até jogável, 4G lento (1,6 Mbit/s, 150 ms) | 12,8 s | 13,7 s | — | ruim |
| 1º item que cai (modo de teste, seed 12345) | 240,5 s | **34,5 s** | — | melhor |
| FPS com 200 monstros, CPU normal | 793 médio · 326 no 1% pior | 740 · 307 (GPU livre) | 60 | ok |
| FPS no pico, CPU normal | 693 · 300 | 402 · 137; quadro máx. 16,8 ms | 60 | ok, mais pesado |
| FPS com 200 monstros, **CPU 4× mais lenta** | 320 · 132; quadro máx. 17 ms | **144 · 15,5; quadro máx. 109 ms** | 60 | **falha** (R7) |
| FPS no pico, **CPU 4× mais lenta** | 238 · 84; quadro máx. 23 ms | **84 · 10,6; quadro máx. 122 ms** | 60 | **falha** (R7) |
| Simulação por tick (200 monstros, pico) | 0,39 ms médio, 2,4 ms máx. | 0,56 ms médio, 4,7 ms máx. | < 100 ms | ok |
| Memória após 10 min | aba 267 MB | aba **242,7 MB**, estável desde o minuto 1; heap JS 8,9 MB | < 300 MB | ok |
| Erros de console | 0 erros, 2 avisos | 0 erros, 3 avisos (todos do teste de save corrompido) | 0 | ok |
| Check-in de 2 min | 5 toques para uma Ascensão | 5 toques para uma Ascensão (bolsa 51/60, 4 Pedras) | 5 para tudo | **falha** (P7.2) |

Vídeo dos 60 s: não gravado (o ffmpeg do Playwright continua fora da máquina). Em troca, 30 quadros de 2 em 2 s em
`screens/combate/1440-*.png` e 10 quadros em `screens/combate/360-*.png`.

**[CRÍTICO] R1 Em retrato, tocar ou clicar num item da bolsa não o seleciona: sem Equipar, Vender, Desmanchar, Travar, Baú e Bancada à mão**
- Onde: `src/ui/panels/inventory.tsx:93` (o slot chama `setHover` ao receber o ponteiro e o foco) e `:187` (com a
  prévia ligada, o quadro acima da bolsa ganha a linha `inv-ficha-dica`); `src/ui/styles.css:717`
  (`.retrato .inv-topo { grid-template-columns: 1fr }` põe o quadro em cima da bolsa); `kit.tsx:235-238`
  (`onMouseEnter`, `onFocus`).
- Evidência: `docs/auditoria/2026-12-10-reauditoria/diagnosticos/desmanche-retrato.ts` →
  `logs/diag-desmanche-retrato.json`:
  - 360×780 com toque (`tap`), 768×1024 e 820×1180 com mouse: depois do toque ou clique, `.slot-selected` não existe e a
    dica tem 0 ações; o segundo toque também falha; em 1024×768 a dica abre com 6 ações;
  - o clique pelo DOM (`element.click()`) seleciona nas 4 larguras, então o código do clique funciona e o problema é o
    ponteiro;
  - em 768 e 820, com o ponteiro parado sobre o item, o topo do primeiro slot alterna entre 891 e 865 px a cada quadro
    (26 px), com a janela parada: a prévia liga, a bolsa desce, o ponteiro sai do item, a prévia desliga, a bolsa sobe;
  - o Playwright desiste depois de 30 s com "element is not stable" (`logs/11-play.txt`, passo "desmanche e lixeira").
- Por que importa: no celular e no tablet em pé o jogador não equipa à mão, não vende nem desmancha um item escolhido,
  não trava, não guarda no Baú e não leva à Bancada. Na 1ª auditoria isso só acontecia no tablet; agora inclui o celular,
  que funcionava.
- Correção: (1) a prévia não pode mudar a altura do que está acima da bolsa: a linha `inv-ficha-dica` sempre presente,
  com `visibility: hidden` sem prévia, e o número de diferença com largura fixa; (2) em `@media (hover: none)` e em
  `.retrato`, não ligar a prévia por `mouseenter`/`focus` (no toque, a prévia é a própria seleção); (3) o teste do R5.
- Como verificar: `npx tsx docs/auditoria/2026-12-10-reauditoria/diagnosticos/desmanche-retrato.ts` com `logo` e
  `segundoToque` selecionados e `movimento` com um valor só em todas as larguras; `play.spec.ts` sem falhas em 360 e 768.

**[MÉDIO] Download inicial acima das duas metas, e o build ainda não confere o download inicial** (era [ALTO]; piorou 84 KB)
- Onde: `scripts/bundle-budget.ts` (só compara o total com 6 MB); atlas do chefe e do Guarda do Cofre no pacote inicial.
- Evidência: `logs/05-build.txt` ("Download inicial (até a z1): 3315.7 KB"); 3,76 s no 4G rápido.
- Por que importa: o primeiro contato no celular passa de 3 s; em 4G lento são 13,7 s.
- Correção: a mesma da 1ª auditoria (W1.4 e W2.15): falhar acima de 3 MB de download inicial; chefe e Guarda sob
  demanda (~590 KB a menos); `import()` por janela.
- Como verificar: `npm run build` com download inicial < 3 MB; o passo `tempo` < 3 s no 4G rápido.

**[ALTO] R7 Com a CPU 4× mais lenta (o que se espera de um celular), a arena cai para 10–16 fps no 1% pior**
- Onde: `src/render/` — a mudança grande de render desde a 1ª auditoria é a atmosfera (`40bc227`:
  `render/atmosphere.ts`, 203 linhas, cinza caindo, brasas, fumaça e luz), mais os efeitos das skills novas (`87ee534`).
- Evidência: `scripts/auditoria/bench/run.ts` rodado duas vezes. Na 1ª, com a GPU a 100% pelo ComfyUI de outra frente,
  tudo caiu (`logs/11-fps-gpu-ocupada.json`, descartado). Na 2ª, com a GPU livre (1–14% de uso, `logs/12-fps-run.txt`):
  com a CPU normal quase nada mudou (200 monstros: 1% pior 326 → 307 fps); com a CPU 4× mais lenta, 200 monstros foram
  de 131,7 para **15,5 fps** no 1% pior (quadro p95 4,3 → 29,8 ms, máximo 17,2 → 108,8 ms) e o pico de 84,2 para
  **10,6 fps** (p95 6,1 → 49,4 ms, máximo 23 → 122 ms). A simulação, no worker, continua em 0,4–0,7 ms por tick.
  Ressalva: a CPU da máquina estava em ~59% com as outras sessões; isso pesa nos dois modos, e o modo normal quase não
  mudou, então a queda no modo 4× é do jogo.
- Por que importa: a meta é 60 fps com 200 entidades e o jogo é para celular também; a horda maior (S1, F4 parte B) e as
  cadeias (W3.2) vão somar carga em cima disso.
- Correção: (1) medir com a atmosfera desligada (`rooms.json → atmosphere` zerado num build de teste) para confirmar a
  origem; (2) se for ela, teto de partículas de cinza e brasa por quadro, menos quadros de fumaça e luz calculada a
  cada 2 quadros quando o tempo de quadro passar de 12 ms; (3) o banco "pico" com CPU 4× no CI local
  (`npm run test:browser` ou o `bench`) com limite de p95 ≤ 16,7 ms.
- Como verificar: `bench/run.ts` com a CPU 4× e 200 monstros com 1% pior ≥ 60 fps e p95 ≤ 16,7 ms.

**[BAIXO] R8 O roteiro da auditoria passa calado quando o botão "Equipar" não existe**
- Onde: `scripts/auditoria/play.spec.ts:182-183` (`if (await eq.count())`).
- Evidência: em 360 e 768 o passo "inventário, dica e equipar" deu ✓ sem equipar nada (R1).
- Correção: o passo falha se a dica não tiver "Equipar"; usar `tap()` no celular.
- Como verificar: o roteiro marca ✗ no `master` atual em 360 e 768.

### Passo 2 — Detector de "cara de IA"

Medido no navegador por `scripts/auditoria/ui-metricas.ts 1440,360` (`ui/metricas-*.json`, `logs/17-ui-metricas-run.txt`)
e pelo `layoutAudit` do `play.spec.ts`. Os números repetem os da análise de interface (`docs/auditoria/2026-12-10-ui/UI.md`,
seção 1), porque o código das telas é o mesmo: HUD no meio da partida com 5 famílias de fonte, 10 tamanhos, 17 cores de
texto, 16 fundos e 177 palavras; Personagem com 408 palavras; Filtro com 390 palavras e 103 controles; Skills com 335
palavras e 45 controles. **Controles nativos: 0 em todas as telas** (eram 18). Fontes no HUD em 1440: Bahnschrift 34
blocos, system-ui 22, Alegreya SC 6; Consolas em Personagem (25), Inventário (6) e Bancada (6).

| Tela | Antes | Agora | O que mudou | Teste sem logo |
| --- | --- | --- | --- | --- |
| Abertura (`criar-1440-vazio.png`) | 8 | **8** | nada: formulário no topo, `system-ui`, sem heroína | painel administrativo escuro |
| Carregando | 7 | 7 | nada | site em manutenção |
| HUD e arena (`hud-1440-combate.png`) | 2 | 3 | atmosfera melhor; 4 avisos empilhados à esquerda (`opcoes-1440-normal.png`) | jogo de fantasia sombria |
| Inventário (`inventario-1440-dica.png`) | 3 | 3 | quadro do herói, 60 casas, ordem em ferro; selo "T5" em pílula cinza | jogo |
| Dica do item | 4 | 3 | sem chave crua; moldura de ferro com 6 ações | jogo |
| Bancada | 3 | 3 | — | jogo |
| Skills (`skills-1440-normal.png`) | 3 | 3 | 12 skills com ícone; densa (45 controles) | jogo |
| Talentos | 4 | 3 | glifos refeitos | jogo |
| Personagem (`personagem-1440-normal.png`) | 6 | **6** | vírgula certa; continua planilha em Consolas, "+1"/"+ tudo" pequenos | planilha |
| Filtro (`filtro-360-personalizado.png`) | 7 | 4 | presets em placas de ferro, `Choice` no lugar de select e rádio | ferramenta de jogo |
| Mapas (`mapas-1440-cheio.png`) | 4 | 3 | sem select nativo | jogo |
| Ruptura | 6 | 4 | `Choice` de ferro | jogo |
| Opções (`opcoes-1440-normal.png`) | 8 | 4 | chave de ferro com brasa, corrente com losango, botões de ferro | configurações de jogo |
| Lixeira (`lixeira-1440-com-itens.png`) | 8 | 7 | dentro da moldura; ainda uma linha de texto | lista |
| Materiais (`materiais-1440-normal.png`) | 8 | 7 | dentro da moldura; ainda 6 nomes em texto, sem ícone | planilha |
| Baú da Era | 7 | 6 | — | genérico |
| Cartão de morte (`morte-1440-erro.png`) | 6 | 6 | igual, no centro da arena | modal genérico |
| Confirmar (`confirmar-1440-modal.png`) | 7 | 6 | borda dourada de 2 px, sem `janela.png` | diálogo de site |
| Segunda aba | 8 | 8 | igual | página de erro |

**[ALTO] P2.1 Abertura com cara de formulário (primeira impressão)** — igual. Evidência nova: `criar-1440-vazio.png` e
`criar-360-vazio.png` idênticas às da 1ª auditoria; 3 textos em `system-ui`. Correção: o mock
`docs/auditoria/2026-12-10/mocks/abertura.html` e a parte 4 de `docs/identidade-visual.md`, que a F8 está fazendo
(**em andamento**). Verificar: captura nova sem `system-ui` no `layoutAudit` e com a heroína.

**[ALTO] P2.3 Fonte de sistema em todas as telas e texto demais** (era [MÉDIO] "três famílias de fonte para números")
- Onde: `src/ui/styles.css:33` (`--font-body: system-ui, 'Segoe UI', Roboto`), `:34` (`--font-num: Consolas`), `:255`
  (`--t-num: Bahnschrift`).
- Evidência: as contagens acima; Bahnschrift só existe no Windows, então no Mac, no Android e no iPhone todo número vira
  `system-ui`. A análise de interface (UI.md, causas 2 e 3) mediu o mesmo e o usuário disse que a interface "continua
  feia".
- Por que importa: é o que faz avisos, Crônica, objetivo e números lerem como site; e o mesmo número muda de cara entre
  HUD, ficha e dica.
- Correção: a base da F10 (UI.md, seção 4): `--font-body` → `Alegreya`; números em `Alegreya SC` com
  `font-variant-numeric: lining-nums tabular-nums` (conferir o recurso `tnum` no subconjunto `woff2`); apagar `--font-num`
  e `--t-num`; 6 tamanhos no total.
- Como verificar: `ui-metricas.ts` com 0 blocos em `system-ui`, `Bahnschrift` ou `Consolas` e no máximo 3 famílias por tela.

**[BAIXO] P2.5 Emoji no lugar de ícone pixel** — igual: `src/ui/kit.tsx:247` (🔒). Mesma correção da 1ª auditoria.

**[MÉDIO] P2.6 Materiais e Lixeira ainda são listas de texto** (parte do antigo P2.2)
- Onde: `src/ui/kit.tsx` (`MaterialList`), `panels/inventory.tsx:106-118` (Lixeira).
- Evidência: `materiais-1440-normal.png` (6 nomes e números, sem os ícones que a barra de moedas já usa);
  `lixeira-1440-com-itens.png` (uma frase).
- Correção: grade de células de 64 px com o ícone do material e a quantidade no canto em `#ffc04a`; Lixeira como grade de
  20 células com o item apagado (alfa 0,5) e o que rendeu (seção 7, tela 3).
- Como verificar: captura nova com ícone em cada material.

### Passo 3 — Visual da arena

- **Identidade:** melhorou com `40bc227`: cinza caindo, brasas subindo das tochas, poças de luz quente e fumaça em volta
  da sala (`combate/1440-30s.png`). O Pátio e o Salão leem como castelo tomado. O Covil da Ruptura continua com tijolo
  roxo chapado e círculos com cruz (`morte-1440-erro.png`).
- **Heroína:** silhueta clara no desktop (capa vermelha, trança branca, montante com runas). No celular tem cerca de 20 px
  (`combate/360-30s.png`). A divergência com a SPEC (sem ciano) continua sem registro num `SPEC.md`.
- **Hordas:** elite e raro têm, além da tinta, um disco de aura no chão (`render/arena.ts:68` e `:670-678`, alfa 0,35;
  `fx-vitrine/estado-raros-07.png`). A 1ª auditoria escreveu "elite sem aura"; o disco já existia em `2b022c9`, então
  aquele achado estava errado e fica corrigido aqui. O que vale: a aura é um disco liso, e não a troca de paleta que a
  SPEC pede. Os grupos continuam empilhados: 6 esqueletos num bolo (`combate/1440-30s.png`).
- **Números e efeitos:** "BLQ" e "ESQ" ainda passam por cima dos números (`checkin-1440-volta.png`). O feixe de drop por
  raridade continua legível.
- **Coerência:** os glifos novos (`acdc3cf`) conversam com os ícones de item; o Covil por código e os efeitos de brilho
  liso (Redemoinho) seguem destoando.

**[ALTO] P3.1 No pico a heroína some, e avisos e o cartão de morte cobrem a arena e as janelas** — igual (**F3 em andamento**).
- Evidência nova: `fps-pico-cpu1x.png` (200 monstros: a heroína não é achável); `checkin-1440-volta.png` (heroína dentro
  do anel do Redemoinho, 4 avisos à esquerda, "BLQ" por cima dos números); `mapas-1440-cheio.png` e `morte-1440-erro.png`
  (cartão de morte no centro, por cima da janela de Mapas). Mudança parcial: os crescentes do Redemoinho têm teto de alfa
  0,5 (`render/arena.ts:1066-1067`), mas são 3 sobrepostos no rank 10 (`:1061`), então a soma esconde a heroína
  (`fx-vitrine/heroi-whirlwind-r10-02.png`).
- Correção: a mesma da 1ª auditoria (heroína acima dos próprios efeitos e com contorno, "BLQ"/"ESQ" dentro do limite de
  12 números, no máximo 2 avisos fora do centro, cartão de morte no canto inferior esquerdo); o teto de alfa vale para a
  soma dos crescentes, não para cada um.
- Como verificar: `fps-pico-*.png` com a heroína visível; `npm run test:browser` com o quadro da vitrine do Redemoinho rank
  10 mostrando a heroína.

**[MÉDIO] P3.2 Grupos empilhados e elite sem troca de paleta** — parcial (ver "Hordas" acima). Correção: separação
mínima de 0,8 casa no grupo (`config.json`, campo novo), contorno de 1 px na cor do tipo (elite `#5a8cff`, raro
`#ffd84a`). Verificar: captura parada com elite distinguível e sobreposição < 30% do sprite.

**[BAIXO] P3.4 Covil da Ruptura com arte por código** — igual (`morte-1440-erro.png`). Agora que o Covil é alcançável
no nível 14, ele vira vitrine de recompensa: a prioridade sobe quando o Covil entrar no objetivo (D3).

### Passo 4 — Sensação de jogo

Ritmo no simulador da auditoria (`scripts/auditoria/ttk.ts`, versão do jogador; `logs/08-sim-comparado.txt`):

| Marco | Ativo s1/s2/s3, antes | Ativo agora | Ocioso antes | Ocioso agora |
| --- | --- | --- | --- | --- |
| 1º equipamento trocado | 1,5 / 2,9 / 1,3 min | 2,2 / 4,1 / 2,0 min | nunca | **3,8 / 4,1 / 3,9 min** |
| 1ª subida de nível | 2,8 / 3,3 / 3,5 min | 2,7 / 2,9 / 3,2 min | 2,8–3,5 min | 2,8–3,2 min |
| 1º chefe vencido | 5,9 / 6,1 / 6,1 min | 7,8 / 9,0 / 9,7 min | 6,5–6,6 min | 8,1–9,9 min |
| Entra no Salão da Geada | 10,3–12,8 min | 13,2 / 18,6 / 21,8 min | nunca | **12,2 / 19,2 / 15,2 min** |
| Campanha das 2 zonas vencida | 13,5–14,6 min | 21,4 / 24,5 / 28,8 min | nunca | **21,4 / 24,9 / 27,4 min** |
| Nível em 2 h (ativo) / 3 h (ocioso) | 15 | 22 / 19 / 23 | 11 | **26 / 23 / 26** |
| Círculo no fim | — | III / II / V | — | V / IV / V |

Diversão, 10 h, 4 sementes (`scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao`; comparação completa em
`logs/diversao-comparado.txt`, metas em `logs/diversao-metas.txt`):

| Meta de diversão do projeto (DECISOES, 2026-12-10) | Parecer (`d4eb532`), parado · ativo | Agora, parado · ativo | Status |
| --- | --- | --- | --- |
| ≥ 1 novidade a cada 10 min até 3 h | 0–15 min 6,5 · 6,5; 1–2 h 0,4 · 0,6; 2–3 h 0,5 · 0,6 | 6,5 · 6,5; **0,9 · 0,7**; 0,4 · 0,6 | falha (melhorou em 1–2 h) |
| Maior deserto (mediana) ≤ 10 min até 6 h | 1–2 h 11,1 · 8; 3–6 h 19,7 · 19,2 | 7,4 · 8,7; **18,1 · 16,1** | falha em 3–6 h (melhorou) |
| Objetivo parado ≤ 30 min | 77–144 · 65–333 min | **64–181** · 105–127 min | falha |
| Lascas < 300 e ≤ 5 Insígnias iguais em 10 h | 6.638–10.734 · 8.197–11.966; pilha 12–16 · 16–20 | **11.215–14.540 · 10.627–11.756; pilha 16–24 · 17–20** | falha (**piorou**) |
| ≥ 1 abate de 10+ em 1 s por mapa depois de 30 min | 0 até 2 h; 0,63 · 0,58 em 6–10 h | 0 · 0 em 30–60 min; **1,75 · 1,67** em 6–10 h | falha antes de 6 h (melhorou no fim) |
| Nenhuma skill > 60% dos lançamentos depois de 1 h | Golpe Cortante 69–78% | Golpe Cortante **67–69% em 1–2 h**; ≤ 59% depois de 2 h | falha só em 1–2 h (melhorou) |
| Ativo ≥ 15% à frente do parado em 6 h | ativo 29–33 × parado 26–32 (≈ +5%) | **ativo 33–35 × parado 34–38 (≈ −4%)** | falha (**piorou**) |

Outros números do mesmo `diversao.ts`: mortes em 10 h caíram de 10–21 para 2–9 (parado) e de 5–21 para 4–7 (ativo);
1º Círculo aos 40,6 min (parado, antes 101,8) e 59,5 min (ativo, antes 61,4); 1º marco de rank 5 aos 77 min (parado,
antes 125) e 84 (ativo, antes 89); a suprema (Fúria Desencadeada) entra na barra e faz 3–4% dos lançamentos desde os
15 min (antes, nunca); o aviso "Inventário cheio" aparece 779 (parado) e 752 (ativo) vezes em 10 h (antes 637 e 675);
nenhuma das 8 partidas entrou no Covil (0 de 1.274 mapas).

**Primeiros 5 minutos:** bons: 1º item aos 34,5 s no modo de teste, nível 2 aos 2,7–3,2 min, guia apontando o que
fazer. Problema: os avisos se acumulam (4 na tela em `opcoes-1440-normal.png`) e o aviso "siga o balão no canto de baixo"
fica mesmo depois de pular o guia, e no celular o balão está em cima (`hud-360-combate.png`).
**Primeiros 30 minutos:** o 1º chefe aos 8–10 min e a campanha das 2 zonas aos 21–29 min, com Círculo I logo em seguida:
há para onde ir. O ritmo de recompensa fica em 14,8–16,5 por 10 min até os 30 min.
**Volta depois de horas fora:** igual à 1ª auditoria: sem progresso offline (`config.json → maxCatchUpTicks: 3000`, 5 min).
Quem deixa a aba aberta volta com a bolsa cheia e um aviso de inventário cheio por minuto.
**Decisões:** a automação passou a tomar as decisões que o jogador tomaria, e bem: o parado termina na frente.

**[ALTO] D2 Jogar ativo não muda o resultado** (parecer de diversão; agora **pior**)
- Onde: `src/sim/onboarding.ts` (automações), `onboarding.json → idleAuto.maps` (liga tudo depois de 2 mapas sem comando).
- Evidência: nível às 6 h, ativo 33–35 × parado 34–38; "Nada melhor no inventário" 160 vezes em 10 h para quem usa
  "Equipar melhorias".
- Por que importa: sem decisão que faça diferença, falta autonomia (PENS); o jogador olha, mas a build não é dele.
- Correção: as decisões com troca que a automação não toma sozinha: Fervor do mapa (F6), Abrasados com mecânica (F5),
  encaixe de Insígnias com evolução (S3). O modo automático escolhe a opção segura; quem escolhe ganha mais.
- Como verificar: `diversao.ts` com uma persona que decide ≥ 15% à frente da parada em 6 h.

**[ALTO] D1 A novidade acaba na primeira hora** — igual (os 8 monstros e 4 eventos aparecem antes dos 60 min; depois só
muda o número do Círculo). Correção: regra nova por Círculo em dados (F4 parte C). Verificar: meta 1 acima.

**[ALTO] P4.3 Quem não clica progride, mas fechar a aba não rende nada** (era "quem não clica não progride")
- Evidência: ocioso nível 23–26 e Círculo IV–V em 3 h (`sim-out/ocioso-*.json`), antes nível 11 no Pátio; sem
  progresso offline.
- Correção: a parte (3) do P4.3 original: estimativa da volta pela média dos últimos 20 mapas × 75%, teto de 12 h, com o
  relatório da volta (P7.2). Referências na seção 5b (Clicker Heroes, tela de "bem-vindo de volta").
- Como verificar: teste de unidade com seed fixa e `lastSeen` 2 h atrás.

**[MÉDIO] D4 Bolsa cheia com aviso a cada minuto** — piorou: 752–779 avisos em 10 h (antes 637–675). Correção do
parecer (aviso uma vez e contador na bolsa). **F1 em andamento** cuida do objetivo e dos recursos.

**[MÉDIO] D5 O objetivo fica parado por horas** — igual: 64–181 min com "Vencer o Círculo N". **F1 em andamento.**

### Passo 4B — Efeitos, reações em cadeia e satisfação

Pesquisa nova na seção 5b; a tabela da 1ª auditoria continua valendo.

**4B.2 Camadas por evento** (lidas em `src/render/arena.ts` e `src/audio/sfx.ts`, conferidas nas capturas da vitrine):

| Evento | Antes | Agora | O que mudou |
| --- | --- | --- | --- |
| Acerto da heroína | 4 | 4 | nada (`sfx.ts:7`, tom variável) |
| Crítico | 6, sem pausa | 6, **sem pausa** | nada (a pausa só existe na morte de chefe, `arena.ts:915`, e no Primoroso, `:1282`) |
| Morte de comum | 4 | 4 | nada (`arena.ts:911-922`: 8 partículas) |
| Morte de elite / raro | 4 (igual ao comum) | 4 (**igual ao comum**) | nada: 14 partículas, mesmo som `kill` (`sfx.ts:9`) |
| Morte de chefe | 6 | 6 | nada (pausa 0,09 s, tremida 0,35) |
| Drop Comum / Encantado / Primoroso | 3 / 4 / 7 | 3 / 4 / 7 | nada |
| Subida de nível | 4 | 4 | coluna de luz, 18 faíscas, "NV" e som (`arena.ts:998-1010`); ainda sem flash na heroína |
| Skills novas (Salto Brutal, Febre, Suprema) | — | 3–4 cada | tremida própria 0,2–0,32 e estouro (`arena.ts`, casos `leap`, `fever_burst`, `unleash`) |
| Estouro da Febre de Sangue | — | 3 | partículas vermelhas e tremida 0,2; som não próprio |

- **Escalonamento:** igual; elite = raro = comum na morte.
- **Reações em cadeia:** **profundidade 1**. O único gatilho é o estouro da Febre de Sangue no rank 5
  (`src/sim/combat.ts:884-913`): ao matar, aplica sangramento nos vizinhos a 1,6 casa; como só faz sangrar, não mata na
  hora e "a cadeia acaba sozinha". Respeita a regra de não haver laço da `game-feel`, mas não tem fila, coeficiente nem
  celebração. A especificação de gatilhos da F2 (`cc19baf`) está fora do `master`.
- **Som:** sem limite global de vozes (`sfx.ts:69-70` só tem intervalo mínimo por nome), sem tom que sobe em sequência.
- **Pico:** ver P3.1. Efeitos vivos no instante da captura do cenário "pico": 19 (antes 365); os eventos de efeito por
  tick no pico continuam em 200 (`logs/11-fps.json`). Com a CPU 4× mais lenta, ver R7.
- **Reduzir efeitos:** igual; não segue o "reduzir movimento" do sistema (A4).

**[ALTO] P4B.1 Nenhuma reação em cadeia de verdade, e o elite morre como comum** — parcial (profundidade 0 → 1).
Correção: o sistema da seção 5b com a ordem do plano de juice; a F3 (legibilidade, peso do golpe, elite e raro) está **em
andamento** e a F4 parte B (gatilhos e horda) espera a especificação da F2.

### Passo 5 — Mecânicas × SPEC

Invariantes da auditoria (`CI=true npx vitest run --config scripts/auditoria/vitest.config.ts`, `logs/13-invariantes.txt`):
**12 passam, 1 falha de propósito.** As 3 últimas foram escritas nesta reauditoria.

| Invariante | Antes | Agora |
| --- | --- | --- |
| Implícitos fora do limite e intocados (decisão 1) | passa | passa (agora com Afinar entre as receitas sorteadas) |
| Ascensão mantém e soma 1 (decisão 2) | passa | passa |
| Polimento só muda valores (decisão 12) | passa | passa |
| Têmpera só nos stats base, +4% (decisão 6) | passa | passa |
| Contador de Reforja persiste (decisão 7) | passa | passa |
| Desmanche temperado devolve 50% da Cinza (decisão 8) | passa | passa |
| RNG = seed do item + contador (decisão 18) | passa | passa |
| Ouro e materiais nunca negativos, bolsa ≤ 60, estado válido (13 comandos aleatórios + ticks) | passa | passa |
| Mesma seed + mesmos comandos por 10 min = mesmo estado | passa | passa |
| Todo stat de afixo tem nome de Encantado | **falha (21)** | **passa** |
| Afinar repetido em afixos sorteados nunca passa do teto do nível do item nem deixa Calor negativo | — | passa (200 casos) |
| Reforja com Grampo repetida nunca muda o afixo preso nem deixa Calor negativo | — | passa (200 casos) |
| Cópia ilegível em `current` nunca vira backup, com ou sem `trustCurrent` | — | **falha** (R4) |

As 18 decisões de crafting estão como na 1ª auditoria (as 9 da Fase 2 continuam ausentes, como previsto). Novidades
desde então, todas com teste de exemplo no projeto: Calor do item, Afinar e Grampo (`tests/sim/directed.test.ts`) e
ordens de forja que guardam 40% do ouro (`tests/sim/forgeOrders.test.ts:38`).

**[MÉDIO] P5.2 Filtro sem condição por tipo de item e por afixo na tela** — igual: `panels/filter.tsx:104-105` só
preserva `slots` e `stats`. Correção da 1ª auditoria (W2.14), agora com o `Choice` do kit.

### Passo 6 — Balanceamento

Três fontes: o simulador da auditoria (`ttk.ts`, 12 rodadas; `logs/08-sim-comparado.txt`), o do projeto
(`npm run balance`, 10 h, sementes 1 e 3, campanha e versão; `logs/07-balance-*.txt`) e o `diversao.ts`.

**Versão do jogador** (zonas 1–2 e Círculos I–X), `ttk.ts`, 2–3 h, medianas:

| Medida | Meta | Antes | Agora |
| --- | --- | --- | --- |
| Tempo para matar comum | 0,5–1 s | 0,1 s (1 golpe) | 0,4–0,8 s (Muralha 1,1; Martelo 0,1) |
| Tempo para matar raro | 5–8 s | 1,0–2,6 s | 4,3–7,4 s |
| Tempo para matar chefe | 30–60 s | 6,0–11,0 s | 42–66 s |
| Duração do mapa | 120–240 s | 73–100 s | 101–169 s |
| Mortes por hora | 0–1 no tier certo, ≤ 4 no total | 0–0,67 | 0–3,67 (Martelo 3,67) |
| Dreno de ouro em 2–3 h | 80–90% | 41–81% | **94–99%** (ativo e veterano); 36–49% (ocioso) |

**Versão do jogador, 10 h, `npm run balance -- 10 <s> all versao`** (sementes 1 / 3):

| Build | Mapa | Comum | Raro | Chefe | Nível 30 | Dreno de ouro | Carteira no fim (ouro · Pedras · Lascas) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Redemoinho de Sangue | **113,6 / 108,2 s** | 0,79 / 0,69 s | **4,87 / 3,97 s** | 44,0 / 43,3 s | **2,92 / 3,45 h** | **47 / 38%** | 308 mil · 106 · 197 / 316 mil · 92 · 215 |
| Muralha Viva | 137,0 / 142,7 s | **1,60 / 1,46 s** | 7,70 / 6,66 s | 49,2 / **62,3 s** | 4,05 / **3,64 h** | **55** / 99% | 153 mil · 67 · 197 / 2,8 mil · 56 · 71 |
| Martelo Trovejante | **109,0 / 107,5 s** | 0,94 / 0,62 s | 5,69 / **4,60 s** | 39,1 / 37,0 s | 4,11 / 4,83 h | **64** / 97% | 148 mil · 120 · 69 / 7,0 mil · 68 · 131 |

1ª hora (mesmas rodadas): raro em 9,6–16,6 s, acima da meta, e a Muralha leva 4,55 s por comum. A campanha inteira
(`npm run balance -- 10 <s> all`, sem limite de zonas) reprova do mesmo jeito: drenos de 35–90% e o raro do Redemoinho em
4,33 s (`logs/07-balance-s1.txt`, `07-balance-s3.txt`).

Curvas e becos:
- **Build dominante:** o Martelo limpa mais rápido (mapa 107–109 s) e mata o chefe mais rápido (37–39 s), com 2,4 mortes
  por hora na semente 1; na semente 3 para no Círculo VI com DPS 780 (pendência já anotada no quadro: checks de
  resistência).
- **Dreno que depende da duração:** 94–99% em 2–3 h, 38–64% em 10 h na versão e 11–18% em 30 h na campanha
  (`sim-out/bot-*-zinf-*-30h.json`). Os gastos têm teto e a renda cresce: a regra de Pecorella (custo exponencial contra
  renda linear) citada no parecer.
- **Fim do conteúdo:** o Círculo X é o teto da versão. Na campanha de 30 h o herói chega ao Círculo X por volta de 10 h;
  daí até as 30 h o DPS para em 1.876–1.948 e o mapa mediano cai para 21–28 s (`sim-out/bot-*-zinf-s1-30h.json`, campo
  `hourly`).

**[ALTO] R2 O `npm run balance` reprova as 3 builds no `master`, e o CI não roda o simulador**
- Onde: `scripts/balance.ts` (`TARGETS`), `src/data/monsters.json`, `economy.json`; `.github/workflows/ci.yml`.
- Evidência: as 4 rodadas terminam com `exit 1` e 3 linhas "✗" cada (`logs/07-balance-*.txt`): mapa 107–119 s, raro
  3,97–4,87 s, comum da Muralha 1,36–1,78 s, chefe da Muralha 62–64 s, nível 30 em 2,92–3,64 h e dreno de ouro de 10 h
  fora de 80–90% nas 12 rodadas (35–75%, ou 90–99% na Muralha da semente 1 da campanha e na semente 3 da versão de
  Muralha e Martelo).
- Por que importa: a regra do projeto ("rodar o `balance` e comparar com as metas") é a única defesa do ritmo; hoje ele
  está vermelho e ninguém é avisado.
- Correção: a F4 parte A (**em andamento**) é dona dos números; o ponto de partida desta banca, para validar no
  simulador com a `arpg-balance`: raro `tiers.rare.hp` +20% (para tirar o Redemoinho de 4–4,9 s), um grupo a mais nas
  salas dos Círculos I–III (mapa ≥ 120 s), e um dreno que acompanha a renda (custo da Têmpera e do Afinar crescendo com o
  nível do item). Depois, o passo de CI do Passo 0.
- Como verificar: `npm run balance -- 10 1 all versao` e `-- 10 3 all versao` com "✓ dentro das metas".

**[ALTO] D3 Recursos empilham sem destino** — piorou (tabela de metas acima). Lascas 10,6–14,5 mil, Insígnias 140–214 com
pilha de até 24 iguais, ouro 130–233 mil, Covil com 0 visitas em 1.274 mapas; o ocioso junta 1.007–1.673 Lascas em 3 h.
Correção do parecer (Covil no objetivo e no automático, fundir Insígnias, gasto que cresce com a renda): **F1 em
andamento**. Verificar: Lascas < 300 e ≥ 1 mapa no Covil por partida no `diversao.ts`.

**[MÉDIO] R3 Depois do Círculo X (8–10 h) não há mais para onde subir**
- Onde: `src/data/zones.json → circles` (I–X), `flags.json → content.zoneLimit: 2`.
- Evidência: campanha de 30 h com DPS parado em 1.876–1.948 e mapa mediano de 21–28 s de 10 h em diante.
- Por que importa: o critério da Fase 1 ("dá pra jogar 10 h") é atendido; depois disso o jogo vira espera, como era aos
  15 min antes.
- Correção: decisão sua (pergunta 3): aceitar como o fim da Fase 1 ou abrir um Círculo sem teto (a Espiral é Fase 2).
- Como verificar: `ttk.ts bot 30 1 inf` com DPS ainda crescendo depois de 10 h, se a decisão for abrir.

### Passo 7 — UX e qualidade de vida

| Item | Antes | Agora | Evidência |
| --- | --- | --- | --- |
| Check-in em 5 toques | falha | **falha** (5 toques para uma Ascensão) | `play-*.json → checkin` |
| "Equipar melhorias" | ok | ok | — |
| Dica com tier, faixa e comparação | ok, com chave crua | ok | `inventario-1440-dica.png` |
| Equipar à mão no celular e no tablet em pé | ok no celular, falha no tablet | **falha nos dois** | R1 |
| Simulação "e se" | ok | ok, também ao passar o mouse na bolsa (o que causa o R1 em retrato) | `inventory.tsx:187` |
| Journal | parcial | parcial (aba Receitas) | — |
| Tutorial contextual | ok e excessivo | ok e excessivo; aviso de início fica depois de pular o guia | `opcoes-1440-normal.png` |
| Confirmação só no irreversível | ok | ok | `confirmar-1440-modal.png` |
| DPS, vida efetiva e tempo do mapa | ok, média só na ficha | ok | HUD |
| Botões ≥ 44 px no celular | parcial | parcial: inventário 17, Filtro 40, Skills 21, Personagem 13, Opções 9 alvos menores | `play-*.json → layout:*-360` |
| axe-core | não medido | **medido**: 0 crítico; contraste em 14 telas (73 elementos), "+" menores que 24 px (6), regiões e títulos | `a11y/axe-*.json`, `logs/16-a11y-run.txt` |
| Teclado e foco | ok | ok; o Fechar sem foco visível; Esc fecha todas as janelas | `logs/16-a11y-run.txt` |
| Zoom 200% | — | ok (sem transbordo em Inventário, Bancada e Opções) | `a11y/zoom200.json` |
| Raridade com cor + forma | ok | ok | — |
| Reduzir efeitos | ok | ok; não segue `prefers-reduced-motion` | A4 |

A acessibilidade repete a análise de hoje (`docs/auditoria/2026-12-10-acessibilidade/ACESSIBILIDADE.md`) número por
número, porque as telas não mudaram: A1 contraste (ALTO), A2 alvo dos "+" (MÉDIO), A3 atalhos de uma letra sem como
desligar (MÉDIO, nível A), A4 "reduzir movimento" do sistema (BAIXO), A5 regiões e títulos (BAIXO), A6 foco do Fechar
(BAIXO). Correção na F9, dentro da F10 (**aguardando aprovação**).

**[ALTO] P7.2 Check-in passa de 5 toques e não conta o que aconteceu** — igual. Evidência nova: 5 toques para 1
Ascensão (`logs/play-*.json → checkin.log`); bolsa 51/60 e só 4 Pedras de Ascensão na volta (antes 60/60 e 18: a
escassez de materiais deixou o check-in com menos o que fazer, não com menos toques). Correção da 1ª auditoria (tela de
volta com "Equipar melhorias", "Forjar o recomendado" e "Limpar a bolsa").

**[MÉDIO] P7.3 Celular: arena pequena e textos de computador** — parcial.
- Melhorou: rota e objetivo acima da barra e legíveis (`combate/360-30s.png`; antes o objetivo ficava sob o ornamento).
- Igual: a arena ocupa um terço da altura e a heroína tem ~20 px; o aviso `tip.start` diz "siga o balão no canto de
  baixo" com o balão em cima (`hud-360-combate.png`; `src/i18n/pt-BR.json:926`, sem variante de toque); "Pontos novos…
  Personagem (C) e Skills (T)" cita teclas no celular (`opcoes-360-normal.png`); 2 avisos por cima da janela de Opções
  (a regra `.retrato .toasts .toast:nth-last-child(n+3)` em `styles.css:515` deixa 2, mas sobre a janela).
- Correção: `touchKey` nos dois textos; com janela aberta no retrato, nenhum aviso visível (só o contador na Crônica);
  câmera do celular com a heroína ≥ 32 px.
- Como verificar: capturas `hud-360-*` e `opcoes-360-*` sem aviso por cima e com o texto de toque.

**[BAIXO] P7.4 Segundos calculados na interface** — parcial: a ficha usa vírgula (`panels/character.tsx:49`, `dec1`),
mas o relatório do mapa ainda divide ticks por 10 na tela (`src/ui/hud.tsx:62`). Correção: o worker manda `seconds` no
`MapReport`.

### Passo 8 — Técnica

**Arquitetura:** a UI continua sem regra de jogo; a única conversão é a do P7.4. Todos os comandos passam por zod no
worker. **Determinismo:** mesma seed + mesmos comandos por 10 min = estado idêntico (invariante); `Math.random` e
`Date.now` ausentes em `src/sim` (0 ocorrências). **Qualidade:** 0 `any`, 0 `@ts-ignore`; `src` com 15.068 linhas;
código morto: `TAB_UNLOCK` ainda mapeia cada aba para ela mesma (`src/ui/App.tsx:23-26`).
**Performance × orçamento:** download inicial acima (Passo 1); simulação 0,4–0,7 ms por tick com 200 monstros (orçamento
de 100 ms); 60 fps com 200 entidades só com a CPU normal (R7).
**Memória após 10 min** (`perf-mem.ts 10`, `logs/14-memoria-run.txt`): processo da aba (renderizador, inclui o worker)
142,8 MB no minuto 0, 244,4 MB no minuto 1 e **242,7 MB aos 10 min** (antes 267 MB), estável de 235 a 244 MB desde o
minuto 1; heap JS da página 8,9 MB; nós de DOM 445 (antes 502). O processo de GPU subiu para 206,7 MB (antes 148), mas
com outra frente usando a GPU o número não se compara. Depois de 60 s com a aba "escondida" o renderizador foi a
295,9 MB; o Chromium sem janela manteve a aba `visible` (armadilha da skill), então o segundo plano segue **não medido**.
No fim da medição a GPU já estava livre (3%) e o FPS voltou a 144 (limite do monitor) com 1% pior de 140,8: a queda de
FPS medida antes vinha da GPU ocupada.
**Save:** quarentena, aviso e restauração funcionam (abaixo); trava de aba igual; salto de relógio igual (o driver usa
`performance.now()`).

**[CRÍTICO → corrigido] P8.1 Save apagado quando nenhuma cópia é legível**
- Evidência nova: `npx tsx scripts/auditoria/save-downgrade.ts` → `logs/15-save-versao-futura.json`: as duas cópias do
  "Original" marcadas como versão 999; ao abrir, aviso "Não deu para abrir o seu save"; depois de criar "Novo" e salvar
  duas vezes, `quarentena-…-current` e `quarentena-…-backup` guardam "v999: Original" ("6_original_sobrevive": "sim").

**[BAIXO] R4 Com `trustCurrent`, uma cópia ilegível em `current` vira o backup e o backup bom se perde**
- Onde: `src/persist/save.ts:151-160` (`backupToKeep` devolve `prev` sem validar quando `trustCurrent` é verdadeiro) e
  `:169-177`; `src/worker/sim.worker.ts:88` (`trustCurrent = true` depois do 1º save).
- Evidência: a invariante nova da auditoria falha (`expected { version: 999, … } to be null`); no roteiro de corrupção
  (`logs/play-*.json → console`), com a página aberta, a cópia 999 de `current` foi parar no backup e só a quarentena
  da carga seguinte a pegou. A regra da `browser-platform` diz "an invalid current never overwrites a good backup".
- Por que importa: hoje só acontece se algo de fora gravar em `current` com o jogo aberto (outra versão sem a trava,
  disco). Raro, mas é a rede de segurança.
- Correção: `backupToKeep` valida sempre (`migrateSave(prev)`), ou guarda o `savedAt` da última gravação do worker e só
  confia se for igual; teste em `tests/persist/save.test.ts`.
- Como verificar: a invariante "cópia ilegível em current nunca vira backup" passa.

**[MÉDIO → corrigido no código] P8.2 Backup usado em silêncio** — o worker manda `saveNotice` (`sim.worker.ts:145`) e o
HUD mostra o aviso (`src/ui/hud.tsx:123-157`, `tests/ui/saveNotice.test.tsx`). O roteiro da auditoria não reproduziu o
caso "só `current` estragado", porque a página grava ao recarregar e conserta `current` antes de ler (armadilha da skill).

**[MÉDIO → corrigido] P8.3 Sem proteção de erro por janela** — `WindowBoundary` em `src/ui/kit.tsx:34`, testada em
`tests/ui/windowBoundary.test.tsx`.

**[MÉDIO] P8.4 Números de balanceamento no código** — igual: `src/sim/combat.ts:480` (área do golpe a 0,6), `:486`
(projétil a 0,8), `:682` (alcance 2,5), `:767` (volta a 0,7), `:779` (puxar a 3,5), `:909` (estouro da Febre a 1,6
casa, novo), `:1136-1137` (frio e espinhos a 2,5). Correção da 1ª auditoria (W2.13), mais o raio do estouro.

**[BAIXO → corrigido] P8.5 Laboratório no build de produção** — `src/main.tsx:52` (`testMode || import.meta.env.DEV`).

**[BAIXO] P8.6 Segunda aba não assume sozinha** — igual (`src/persist/lock.ts:75`, `ifAvailable: true`;
`play-*.json → normal-*.secondTabAfterFirstClosed = "continua travada (precisa recarregar)"`).

**[BAIXO] P8.7 PWA sem service worker; inglês em 3%** — igual (busca por `serviceWorker` vazia; `logs/10-i18n.txt`: 32 de
1.118 chaves).

---

## 5. Conformidade com a SPEC

| Sistema | Antes | Agora | Evidência | Teste |
| --- | --- | --- | --- | --- |
| Classes e especializações | parcial (1 classe) | parcial (1 classe, esperado) | `classes.json` | `tests/data.test.ts` |
| Skills e ranks | implementado (8 skills) | implementado: **12 skills**, 3 por vaga, vagas por marco, rank 1 grátis, troca livre | `classes.json`, `skills.tsx` | `tests/sim/branches.test.ts`, `skillView.test.ts` |
| Insígnias | implementado | implementado; **nenhuma encaixada pela automação** (S3) | `insignias.json` | `tests/sim/insignia.test.ts` |
| Votos | ausente (Fase 2) | ausente (Fase 2) | — | — |
| Presets de build | parcial | parcial | `presets.json` | `tests/sim/balance.test.ts` |
| Atributos | divergente aprovado | igual | DECISOES 2026-12-09 | `autoAllocate.test.ts` |
| Renome, Nível de Lenda | implementado / parcial | igual | — | sem teste |
| Árvore da Brasa (pós-100) | ausente, nome usado na árvore da classe | ausente; **a árvore da classe virou "Talentos"** | `pt-BR.json:370` | — |
| Itens, afixos, tiers, percentil | implementado | implementado, mais o Calor do item | `items.ts` | `tests/sim/items.test.ts`, `directed.test.ts` |
| Filtro | parcial | parcial (sem tipo e afixo, P5.2) | `filter.tsx` | `tests/sim/filter.test.ts` |
| Lixeira, bolsa de materiais | implementado | implementado | `game.ts:361` | `tests/sim/game.test.ts` |
| Crafting Fase 1 | implementado | implementado, mais Afinar, Grampo e ordens de forja | `crafting.ts` | `crafting.test.ts`, `directed.test.ts`, `forgeOrders.test.ts` |
| Economia e drenos | implementado, drenos fora | implementado; dreno na meta só nas 2–3 primeiras horas (R2, D3) | `economy.ts` | `economy.test.ts` |
| Círculos Infernais | trancados nesta versão | **I–X abertos ao vencer o Salão** | `zones.json → circles` | `tests/sim/circleBoss.test.ts` |
| Ruptura e Covil | Arauto inalcançável (nível 44) | **Covil no nível 14**, alcançável; nunca visitado pela automação | `zones.json`, `events.json` | `tests/sim/items.test.ts`; Covil sem teste de visita |
| Morte e resumo | implementado | implementado | `hud.tsx` | `tests/sim/game.test.ts` |
| Save | perde o save quando nada é legível | **quarentena, aviso, baixar e restaurar** | `persist/save.ts` | `tests/persist/save.test.ts`, `saveNotice.test.tsx`, `save-downgrade.ts` |
| Trava de aba | implementado | igual (não assume sozinha) | `lock.ts` | `tests/persist/lock.test.ts` |
| Automação conquistada | só por ação manual | **também depois de 2 mapas sem comando**, com aviso | `onboarding.json → idleAuto` | `tests/sim/idleAuto.test.ts` |
| Progresso offline (RF-27) | ausente | ausente | — | — |
| Ponta a ponta no Playwright | só na auditoria | só na auditoria; `tests/browser` cobre layout e vitrine | — | `tests/browser/*.test.ts` |
| CI | ausente | **existe** (sem `balance` e sem navegador) | `.github/workflows/ci.yml` | — |
| Orçamento de bundle | só total | só total | `scripts/bundle-budget.ts` | `tests/scripts/bundleParts.test.ts` |
| Acessibilidade | axe não medido | **axe medido**: 0 crítico, contraste e alvo sérios | `a11y/` | `tests/browser/layout.test.tsx` (parcial) |

## 5b. Referências de satisfação, reações em cadeia e plano de juice

### 4B.1 Referências novas desta etapa (pesquisa na web em 2026-12-10)

A tabela da 1ª auditoria (seção 5b de `docs/auditoria/2026-12-10/AUDITORIA.md`, 21 fontes) continua valendo. Novas,
voltadas ao que esta etapa mostrou (pico ilegível, elite igual a comum, avisos empilhados, volta sem relatório):

| Jogo ou fonte | Técnica | Por que satisfaz | Como aplicar aqui | Custo | Link |
| --- | --- | --- | --- | --- | --- |
| Lin et al., "What Features Influence Impact Feel?" (2022) | 19 recursos de retorno de impacto; pausa de impacto, som coerente e câmera são os de maior efeito | sem um dos três, o golpe perde peso | pausa de 30–60 ms no crítico e na morte de elite (hoje só chefe e Primoroso têm), som de morte por tipo | baixo | [arXiv](https://arxiv.org/pdf/2208.06155) |
| Vampire Survivors (acessibilidade) | desligar flashes e números de dano em opções separadas | quem enjoa continua jogando sem perder a leitura | separar "Reduzir flashes" de "Reduzir tremidas" (hoje é uma opção só) e ligar pelo `prefers-reduced-motion` (A4) | baixo | [Family Gaming Database](https://www.familygamingdatabase.com/accessibility/Vampire+Survivors) |
| Diablo IV (clareza visual) | jogadores pedem opacidade dos efeitos; o jogo só deixa esconder o texto de combate | efeito que cobre a tela vira ruído | teto de alfa somado dos efeitos da heroína sobre ela (P3.1) e uma opção "transparência dos efeitos" | baixo | [Icy Veins](https://www.icy-veins.com/d4/news/diablo-4-effect-toggles-players-renew-calls-for-this-feature/) |
| Last Epoch (fórum) | pedido de desligar o flash branco de acerto | o flash repetido cansa | manter o flash (é a leitura do golpe), mas com intensidade menor na opção de reduzir | baixo | [fórum do Last Epoch](https://forum.lastepoch.com/t/option-to-turn-off-on-hit-flashing-white-effects/32545) |
| Warhammer: Darktide (Fatshark) | prioridade de leitura por papel: não dá para destacar todos, então elites ganham cores e acessórios próprios | o olho acha a ameaça na horda | elite com paleta própria e contorno de 1 px; comum sem nada; raro com coroa | baixo | [blog da Fatshark](https://forums.fatsharkgames.com/t/darktide-101-enemy-character-art-dev-blog/105178) |
| Vermintide (Fatshark) | especiais com contorno e som próprios | leitura pelo ouvido quando a tela está cheia | som de surgimento do elite e som de morte diferente do comum | baixo | [fórum da Fatshark](https://forums.fatsharkgames.com/t/special-enemy-silhouettes-and-visibility/57690) |
| Clicker Heroes | progresso offline calculado ao voltar, pela build atual | a volta sempre vale a pena | estimativa pela média dos últimos mapas (P4.3) | baixo | [blog do Clicker Heroes](https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/embed/) |
| Game Bootcamp, módulo de idle | a tela de "bem-vindo de volta" é um dos momentos mais satisfatórios do idle | fecha o ciclo da ausência | tela de volta do P7.2, com o que rendeu e 3 botões | baixo | [Game Bootcamp](https://seanking11.github.io/gamebootcamp/modules/34-idle-incremental) |
| Devlog no itch.io (avisos acumulados) | juntar notificações numa síntese em vez de cartões em fila | pilha de cartões flutuando vira ruído | 1 aviso por vez e o resto resumido na Crônica (D4, UI.md causa 4) | — | [itch.io](https://itch.io/post/15735060/view-in-topic) |

Retenção (pedido do projeto, a cada etapa): as quatro últimas linhas são referências de retenção para esta etapa
(volta sem castigo, resumo em vez de enxurrada). A auditoria não edita `docs/retencao.md`; a proposta é a coordenação
acrescentá-las lá, dentro do contrato ético (a tela de volta nunca vira roleta nem pune a ausência).

### 4B.3 Sistema de reações em cadeia

A proposta da 1ª auditoria continua de pé (fila por tick, profundidade 4, coeficiente por elo, agregação de números,
celebração que cresce). O que mudou: o jogo tem um primeiro gatilho (o estouro da Febre de Sangue, profundidade 1, que
termina sozinho porque só aplica sangramento) e a F2 escreveu uma especificação de gatilhos e Abrasados (`cc19baf`, fora
do `master`, não avaliada aqui). Quando a F4 parte B implementar, o estouro da Febre deve migrar para o mesmo sistema de
dados (`on: kill`, `effect: bleedSpread`, `procCoef`) em vez de ficar como caso especial em `combat.ts:884-913`.

### Plano de juice (as 10 mudanças, com o estado de hoje)

| # | Mudança | Estado | Quem |
| --- | --- | --- | --- |
| 1 | Heroína sempre legível no pico | parcial: teto de alfa 0,5 por crescente, mas 3 crescentes somados ainda a escondem | F3, em andamento |
| 2 | Morte de comum com "pop" e pedaços | não feito | F3 |
| 3 | Escalonamento por tipo (elite, raro, chefe) | não feito | F3 |
| 4 | Contador de combo com tom subindo | não feito | F3 |
| 5 | Recuo no acerto e pausa no crítico | não feito | F3 |
| 6 | Coleta no fim da sala | não feito | — |
| 7 | Sistema de reações em cadeia | 1º gatilho (Febre); sistema não feito | F2 (spec), F4 parte B |
| 8 | Subida de nível com flash na heroína | não feito (coluna, faíscas e "NV" já existiam) | F3 |
| 9 | Forja com T1 tirado | não feito | — |
| 10 | Limite global de vozes e som de "melhor que o equipado" | não feito | F3 |

## 6. Galeria

Tudo em `docs/auditoria/2026-12-10-reauditoria/screens/` (fora do git; `<tela>-<largura>-<estado>.png`). As de antes
estão na máquina da coordenação, em `.claude/worktrees/idle-arpg-prototype-audit-5f2def/docs/auditoria/2026-12-10/screens/`.

- Defeito novo do inventário: [diag-desmanche-360](screens/diag-desmanche-360.png), [diag-desmanche-768](screens/diag-desmanche-768.png), [diag-desmanche-820](screens/diag-desmanche-820.png), [diag-desmanche-1024](screens/diag-desmanche-1024.png), [inventario-768-dica](screens/inventario-768-dica.png), [inventario-360-dica](screens/inventario-360-dica.png)
- Abertura e save: [criar-1440-vazio](screens/criar-1440-vazio.png), [criar-360-vazio](screens/criar-360-vazio.png), [save-1440-tudo-corrompido](screens/save-1440-tudo-corrompido.png), [save-1440-current-corrompido](screens/save-1440-current-corrompido.png), [segunda-aba-1440-erro](screens/segunda-aba-1440-erro.png)
- HUD e arena: [hud-1440-combate](screens/hud-1440-combate.png), [hud-1440-cheio](screens/hud-1440-cheio.png), [hud-360-combate](screens/hud-360-combate.png), [checkin-1440-volta](screens/checkin-1440-volta.png), [morte-1440-erro](screens/morte-1440-erro.png)
- Janelas: [inventario-1440-dica](screens/inventario-1440-dica.png), [personagem-1440-normal](screens/personagem-1440-normal.png), [skills-1440-normal](screens/skills-1440-normal.png), [filtro-360-personalizado](screens/filtro-360-personalizado.png), [opcoes-1440-normal](screens/opcoes-1440-normal.png), [opcoes-360-normal](screens/opcoes-360-normal.png), [materiais-1440-normal](screens/materiais-1440-normal.png), [lixeira-1440-com-itens](screens/lixeira-1440-com-itens.png), [mapas-1440-cheio](screens/mapas-1440-cheio.png), [confirmar-1440-modal](screens/confirmar-1440-modal.png)
- Combate em tempo real: [screens/combate/](screens/combate/) (`1440-00s` a `1440-58s`, `360-00s` a `360-54s`)
- FPS (GPU ocupada, ver R7): [fps-normal-cpu1x](screens/fps-normal-cpu1x.png), [fps-horda-cpu1x](screens/fps-horda-cpu1x.png), [fps-pico-cpu1x](screens/fps-pico-cpu1x.png)
- Vitrine de efeitos (cópia de `art/raw/fx-vitrine`): [heroi-whirlwind-r10-02](screens/fx-vitrine/heroi-whirlwind-r10-02.png), [estado-raros-07](screens/fx-vitrine/estado-raros-07.png), [heroi-awaken-r10-10](screens/fx-vitrine/heroi-awaken-r10-10.png), [chefe-jailer-13](screens/fx-vitrine/chefe-jailer-13.png)
- Acessibilidade e interface: `screens/a11y-*` e `screens/ui-*` (gravadas pelo `a11y.ts` e pelo `ui-metricas.ts`)

## 7. Redesign das 5 piores telas

Paleta da SPEC: pedra `#1b1424 #2e2440 #4a3d5c #6e5f80 #9a8aa6`; fogo `#6a1a10 #b8361a #f07a24 #ffc04a #fff2b0`;
raridade `#e8e8e8 #5a8cff #ffd84a`; violeta das runas `#c07af0`. Molduras: `janela.png`, `celula.png`,
`celula-bolsa.png`. A direção geral é a da análise de interface ("uma âncora, o resto em silêncio", UI.md seção 4); as
telas abaixo são as que mais pesam hoje.

1. **Abertura** (8 → alvo 2). Igual à proposta da 1ª auditoria (mock `docs/auditoria/2026-12-10/mocks/abertura.html`):
   heroína 3× num pedestal de brasa, logo em Jacquard 12 a 96 px `#f07a24` com sombra `#6a1a10`, heróis da Era em linhas
   com retrato na `celula.png`, nome como placa gravada (`#0f0b14`, borda `#4a3d5c`), "Despertar" de ferro em brasa
   (`#b8361a`). Referência: título e "Load" de Chrono Trigger; seleção de personagem do Hero Siege. **F8 parte 4 em
   andamento.**
2. **Inventário em retrato** (novo, por causa do R1). Referência: o inventário do PoE 2 no Steam Deck (a dica abre
   presa embaixo, sem depender de passar o mouse). Layout: boneco no topo, quadro do herói numa faixa de 2 linhas com
   altura fixa (DPS e vida efetiva em Alegreya SC 20 px, resistências como 3 gemas), bolsa em grade de 6 colunas de
   44 px, e a dica como folha que sobe de baixo (`janela.png`, fundo `#1b1424`) com as ações em 2 linhas de botões de
   44 px; a prévia só aparece ao tocar, nunca ao passar.
3. **Materiais, Lixeira e Baú** (7/7/6 → 3). Grade de células de 64 px com o ícone do material (os mesmos da barra de
   moedas) e a quantidade em `#ffc04a` no canto; dica "de onde vem / para que serve". Lixeira: 20 células com o item
   apagado (alfa 0,5), o que rendeu embaixo e "Desfazer" no toque. Baú: abas como lombadas de livro (`#2e2440` com borda
   `#4a3d5c`). Referência: bolsa de moedas do PoE e cofre do Hero Siege.
4. **Personagem** (6 → 3). Proposta da UI.md: 4 emblemas de atributo com número grande e um "+" de 44 px; o que o
   atributo dá vai para a dica; 3 blocos (Ataque, Defesa, Outros) com 5–6 números cada, em Alegreya SC tabular; menos de
   120 palavras visíveis (hoje 408). Referência: painel do Torchlight II e o separador Ataque/Defesa do PoE.
5. **Cartão de morte, Confirmar e Segunda aba** (6/6/8 → 3). As três numa moldura `janela.png`; o cartão de morte no canto
   inferior esquerdo da arena, nunca sobre uma janela, com o golpe em `#b8361a` e os checks como 3 selos (vida, DPS,
   resistência) em vez de lista com marcadores; a Segunda aba como tela de jogo com a heroína parada e o texto em Alegreya,
   assumindo sozinha quando a outra fechar (P8.6).

## 8. Plano de correção em 3 ondas

"Em andamento" quer dizer que uma frente do quadro já é dona; o item fica aqui para a próxima reauditoria cobrar.

### Onda 1 — rápidas (< 1 h cada)

| # | Item | Esforço | Arquivos | Destrava |
| --- | --- | --- | --- | --- |
| W1.1 | Inventário em retrato seleciona item (R1): prévia sem mudar a altura, sem prévia por passar no toque | 45 min | `ui/panels/inventory.tsx:93,187`, `ui/styles.css:674,717` | equipar, vender e desmanchar no celular e no tablet |
| W1.2 | Teste do inventário com clique de ponteiro em 360, 768 e 820 (R5) | 30 min | `tests/browser/layout.test.tsx:97` | o defeito não volta |
| W1.3 | `tip.start` e "Pontos novos" com texto de toque; aviso de início some ao pular o guia (P7.3) | 20 min | `i18n/pt-BR.json:926`, `ui/hud.tsx` | texto certo no celular |
| W1.4 | Segundos do relatório vindos do worker (P7.4) | 20 min | `ui/hud.tsx:62`, `sim/game.ts` | nenhuma regra na tela |
| W1.5 | Orçamento de 3 MB para o download inicial | 20 min | `scripts/bundle-budget.ts` | regressão de tamanho barrada |
| W1.6 | `backupToKeep` valida sempre (R4) + teste | 30 min | `persist/save.ts:151-160`, `tests/persist/save.test.ts` | rede de segurança completa |
| W1.7 | CI com `balance` como aviso e piso de cobertura | 30 min | `.github/workflows/ci.yml`, `vitest.config.ts` | regressão de ritmo e de teste visível |
| W1.8 | Cadeado em pixel e Materiais com ícone (P2.5, P2.6) | 50 min | `ui/kit.tsx:247`, `MaterialList` | duas telas menos genéricas |
| W1.9 | Apagar `TAB_UNLOCK` identidade | 10 min | `ui/App.tsx:23-26` | código morto |
| W1.10 | PROGRESSO com CI e Playwright corretos | 5 min | `docs/PROGRESSO.md:325,330` | documento confiável |
| W1.11 | Roteiro da auditoria falha sem "Equipar" e usa `tap()` no celular (R8) | 15 min | `scripts/auditoria/play.spec.ts:182-183` | a ferramenta não engana |
| W1.12 | Contraste, "+" de 24 px e foco do Fechar (A1, A2, A6) | 45 min | `ui/styles.css`, `panels/skills.tsx` | WCAG AA nos pontos sérios (F9) |

### Onda 2 — médias (até 1 dia cada)

| # | Item | Esforço | Arquivos | Destrava |
| --- | --- | --- | --- | --- |
| W2.1 | Destino para Lascas e Insígnias, Covil no objetivo e no automático, gasto de ouro que cresce com a renda (D3) | 1 dia | `economy.json`, `events.json`, `sim/snapshot.ts`, `onboarding.ts` | recursos com propósito (**F1 em andamento**) |
| W2.2 | Avisos: 1 por vez, nunca sobre janela ou centro da arena; bolsa cheia uma vez com contador (D4, P3.1 item 4) | 0,5 dia | `ui/styles.css:115,513-515`, `ui/hud.tsx`, `sim/game.ts:334` | arena e janelas limpas |
| W2.3 | `npm run balance` verde nas 3 builds e 2 sementes (R2) | 1 dia | `monsters.json`, `zones.json`, `economy.json` | ritmo garantido (**F4 parte A em andamento**) |
| W2.4 | FPS com a CPU 4× de volta a 60: isolar a atmosfera, teto de partículas, luz a cada 2 quadros; medir numa GPU integrada e num celular (R7) | 1 dia | `render/atmosphere.ts`, `render/arena.ts`, `scripts/auditoria/bench` | horda maior e cadeias sem travar |
| W2.5 | Números do combate em `data/` (P8.4), com o raio do estouro | 0,5 dia | `sim/combat.ts`, `data/progression.json`, `schemas.ts` | balancear sem código |
| W2.6 | Check-in em 5 toques com tela de volta (P7.2) | 1 dia | `sim/game.ts`, `bridge/snapshots.ts`, `ui/` | sessão curta de verdade |
| W2.7 | Download inicial < 3 MB (chefe e Guarda sob demanda, `import()` por janela) | 1 dia | `render/zoneArt.ts`, `ui/App.tsx` | < 3 s no 4G |
| W2.8 | Cobertura de UI ≥ 70% (App, hud, filter, maps, league) | 1 dia | `tests/ui/*` | mexer nas telas sem medo (F10) |
| W2.9 | Filtro com tipo e afixo (P5.2) | 0,5 dia | `panels/filter.tsx` | RF-12 completo |
| W2.10 | Segunda aba assume sozinha (P8.6) | 2 h | `main.tsx`, `persist/lock.ts` | menos "travado" |
| W2.11 | Grupos separados e elite com contorno e paleta (P3.2) | 0,5 dia | `sim/combat.ts`, `render/arena.ts`, `config.json` | horda legível (**F3 em andamento**) |

### Onda 3 — estruturais

| # | Item | Esforço | Arquivos | Destrava |
| --- | --- | --- | --- | --- |
| W3.1 | Legibilidade do pico e peso dos golpes (P3.1, plano de juice 1–5, 8, 10) | 1–2 semanas | `render/`, `audio/` | satisfação de assistir (**F3 em andamento**) |
| W3.2 | Sistema de gatilhos e cadeias, com a Febre migrada para ele (4B.3, S3) | 1–2 semanas | `sim/chains.ts`, `combat.ts`, `data/` | sinergia visível (**F2 spec; F4 parte B**) |
| W3.3 | Decisões com troca: Fervor (F6) e Abrasados (F5) (D2) | 1–2 semanas | `zones.json`, `items.ts`, `uniques.json` | o ativo à frente do parado |
| W3.4 | Regra nova por Círculo e golpe próprio de cada chefe (D1) | 1 semana | `zones.json`, `combat.ts` | novidade depois da 1ª hora (**F4 parte C**) |
| W3.5 | Interface nova: fontes, escala, kit de janela, telas uma a uma, celular (P2.3, UI.md) | 2–3 semanas | `ui/` | cara de jogo em todas as telas (**F10 aguardando**) |
| W3.6 | Abertura com cena (P2.1) | 3–5 dias | `ui/`, `assets/` | primeira impressão (**F8 em andamento**) |
| W3.7 | Progresso offline mínimo com o relatório da volta (P4.3) | 3–4 dias | `worker/sim.worker.ts`, `sim/game.ts`, `ui/` | o idle vale a pena |
| W3.8 | `docs/SPEC.md` consolidado (P3.3) | 1 dia | `docs/` | uma fonte da verdade |
| W3.9 | Kit HD do Covil (P3.4) | 2–3 dias | `art/prompts/`, `assets/rooms/` | recompensa com cara de recompensa |
| W3.10 | Service worker do PWA (P8.7) | 2 dias | `public/`, `main.tsx` | jogar offline |

## 8b. Roteiro de to-dos

**Antes de qualquer coisa (o jogador no celular)**
- [ ] Inventário em retrato seleciona item no toque e no clique (R1 · W1.1)
- [ ] Teste de navegador com clique de ponteiro em 360, 768 e 820 (R5 · W1.2)
- [ ] Roteiro da auditoria falha quando "Equipar" não existe (R8 · W1.11)

**Rápidas que protegem**
- [ ] `backupToKeep` valida sempre (R4 · W1.6)
- [ ] CI com `balance` como aviso e piso de cobertura (R2 · W1.7)
- [ ] Orçamento do download inicial (W1.5)
- [ ] Textos de toque e aviso de início que some ao pular o guia (P7.3 · W1.3)
- [ ] Segundos do worker no relatório (P7.4 · W1.4)
- [ ] Restantes: W1.8, W1.9, W1.10, W1.12

**Medir de novo com a máquina livre**
- [ ] FPS com a CPU 4× de volta a 60 e medida num celular (R7 · W2.4)
- [ ] Responder as perguntas 1, 3, 4 e 5 da seção 9

**O que as frentes já estão fazendo (cobrar na próxima reauditoria)**
- [ ] F1: Lascas, Insígnias, Covil, objetivo e aviso de bolsa cheia (D3, D4, D5 · W2.1)
- [ ] F4 parte A: `npm run balance` verde (R2 · W2.3)
- [ ] F3: pico legível, elite e raro com morte própria, pausa no crítico (P3.1, P4B.1 · W3.1, W2.11)
- [ ] F8: abertura com cena (P2.1 · W3.6)
- [ ] F2 → F4 parte B: gatilhos e cadeias (W3.2)

**Depois**
- [ ] Avisos 1 por vez, fora das janelas (W2.2)
- [ ] Check-in em 5 toques com tela de volta (P7.2 · W2.6)
- [ ] Progresso offline mínimo (P4.3 · W3.7)
- [ ] Decisões com troca: Fervor e Abrasados (D2 · W3.3)
- [ ] Interface nova, F10 com F9 (P2.3 · W3.5)
- [ ] Números do combate em `data/`, filtro com tipo e afixo, segunda aba, download < 3 MB, cobertura de UI (W2.5, W2.9, W2.10, W2.7, W2.8)
- [ ] `docs/SPEC.md`, Covil HD, service worker (W3.8, W3.9, W3.10)

## 9. Perguntas em aberto

1. O defeito do inventário em retrato (R1) vai para uma sessão curta própria agora, ou entra na F10?
2. O `npm run balance` entra no CI já como aviso (sem bloquear), ou só depois que a F4 parte A fechar?
3. O Círculo X como teto da versão (8–10 h) basta para a revisão da Fase 1, ou quer um Círculo sem teto antes da Espiral?
4. O FPS com a CPU 4× mais lenta (R7) passa na frente da horda maior da F4 parte B?
5. A meta "ativo ≥ 15% à frente do parado" continua, sabendo que a automação para quem não mexe deixou o parado na frente?
6. Progresso offline mínimo com relatório da volta entra antes da revisão da Fase 1?
7. Crio o `docs/SPEC.md` consolidado (pergunta 9 da 1ª auditoria, ainda aberta)?
8. A coordenação acrescenta ao `docs/retencao.md` as referências de retenção desta etapa (seção 5b)?

## 10. Comparação com a auditoria anterior

Base anterior: `docs/auditoria/2026-12-10/AUDITORIA.md` (`2b022c9`). Item por item:

| Item da 1ª auditoria | Antes | Agora (evidência nova) | Veredito |
| --- | --- | --- | --- |
| P0 Sem CI | ausente | `.github/workflows/ci.yml` com typecheck, lint, testes e build; sem `balance` e sem navegador | **melhorou** (parcial) |
| P0 Cobertura | sim 88,2%, UI 44,2% | sim 89,4%, UI 54,7%; 4 telas com 0%; sem limite | **melhorou** (abaixo da meta) |
| P0 `npm test` suja a árvore | 3 snapshots com CRLF | `git status` limpo; `.gitattributes` | **corrigido** |
| P0 Chave duplicada em `zones.json` | `"waves"` 2× na zona 5 | 5 chaves em 5 zonas; teste em `tests/data.test.ts` | **corrigido** |
| P1 Download inicial | 3.231,8 KB; 3,71 s no 4G | 3.315,7 KB; 3,76 s; orçamento só do total | **piorou** (pouco) |
| P2.1 Abertura em formulário | cara de IA 8 | igual (`criar-1440-vazio.png`) | **igual** (F8 em andamento) |
| P2.2 Controles nativos nas telas secundárias | 18 controles | 0 em todas as telas (`ui-metricas`); Materiais e Lixeira ainda texto (P2.6) | **melhorou** |
| P2.3 Fontes de sistema | 3 famílias para números | igual: Bahnschrift 34, system-ui 22 no HUD; Consolas 25 em Personagem | **igual** |
| P2.4 Chave crua no nome do item | 21 stats | invariante passa; 0 chaves ausentes (`logs/10-i18n.txt`) | **corrigido** |
| P2.5 Emoji 🔒 | `kit.tsx:133` | `kit.tsx:247` | **igual** |
| P3.1 Pico ilegível, avisos e cartão de morte por cima | heroína some, 4 avisos | igual (`fps-pico-cpu1x.png`, `checkin-1440-volta.png`, `mapas-1440-cheio.png`); teto de alfa por crescente | **igual** (F3 em andamento) |
| P3.2 Elite sem aura e hordas empilhadas | "sem aura" | o disco de aura já existia (a 1ª auditoria errou); grupos ainda empilhados | **igual** |
| P3.3 Divergências de arte sem SPEC | sem `SPEC.md` | sem `SPEC.md` | **igual** |
| P3.4 Covil por código | roxo chapado | igual (`morte-1440-erro.png`), agora alcançável | **igual** |
| P4.1 / P6.3 Versão acaba aos 14 min | 13,5–14,6 min | Círculos I–X; teto aos 8–10 h (R3) | **melhorou** |
| P4.2 / P7.2 Check-in sem relatório | 5 toques para 1 Ascensão | 5 toques para 1 Ascensão; sem tela de volta | **igual** |
| P4.3 Quem não clica não progride | nível 11, Pátio, 3 h | nível 23–26, Círculo IV–V, 3 h; offline ainda ausente | **melhorou** (parcial) |
| P4.4 Regra das 3 repetições | 3 lugares | ordens de forja e filtro que desmancha; aviso de bolsa cheia 752–779×/10 h | **melhorou** (parcial) |
| P4B.1 Nenhuma cadeia, elite igual a comum | profundidade 0 | profundidade 1 (Febre); elite igual | **melhorou** (pouco) |
| P5.1 Glossário (Exilado, Árvore da Brasa) | 3 nomes | "Marcado" e "Talentos" (`pt-BR.json:72,80,370`) | **corrigido** |
| P5.2 Filtro sem tipo e afixo | sem editor | igual (`filter.tsx:104-105`) | **igual** |
| P6.1 Ritmo 3–10× rápido demais | chefe 6–9 s, comum 1 golpe | chefe 42–66 s, comum 0,4–0,8 s, mapa 101–169 s; `balance` reprova por pouco (R2) | **melhorou** |
| P6.2 Economia sem dreno | 12–21% em 30 h, milhares de materiais | 94–99% em 2–3 h, 38–64% em 10 h, 11–18% em 30 h; Pedras 56–120 em 10 h; Lascas e Insígnias aos milhares | **melhorou** (parcial) |
| P7.1 Tablet em pé: ações fora da tela | falha em 768 | CSS corrigido, mas a seleção não funciona em 360–900 px (R1) | **piorou** (agora também no celular) |
| P7.3 Celular apertado | objetivo coberto | objetivo legível; arena em 1/3; textos de teclado e balão errado | **melhorou** (parcial) |
| P7.4 Decimal da ficha e ticks na UI | "1.5 físico"; `hud.tsx:61` | "1,5 físico"; `hud.tsx:62` ainda divide por 10 | **melhorou** (parcial) |
| P8.1 Save apagado quando nada abre | "Original" perdido | "Original" na quarentena, aviso e baixar | **corrigido** |
| P8.2 Backup usado em silêncio | só no log | aviso `backupUsed` no HUD, com teste | **corrigido** (no código) |
| P8.3 Sem proteção de erro por janela | 0 ocorrências | `WindowBoundary` com teste | **corrigido** |
| P8.4 Números de balanceamento no código | 8 lugares | os mesmos, mais o raio do estouro da Febre | **igual** |
| P8.5 Laboratório no build | `?lab=1` | só dev e teste | **corrigido** |
| P8.6 Segunda aba não assume | precisa recarregar | precisa recarregar | **igual** |
| P8.7 Sem service worker, inglês em 3% | — | igual | **igual** |
| Passo 7: axe-core | não medido | medido: 0 crítico, contraste e alvo sérios | **medido** |
| Passo 1: FPS | 200 monstros com CPU 4×: 1% pior 132 fps | 15,5 fps (GPU livre na 2ª rodada) | **piorou** (R7) |
| Passo 1: memória após 10 min | aba 267 MB | aba 242,7 MB | **melhorou** |

Das análises especializadas de hoje:

| Item | Antes | Agora | Veredito |
| --- | --- | --- | --- |
| D1 Novidade acaba na 1ª hora | 0,4–0,6 por 10 min em 1–2 h | 0,7–0,9 | **igual** (melhora pequena) |
| D2 Ativo ≈ parado | ativo +5% às 6 h | ativo −4% às 6 h | **piorou** |
| D3 Recursos empilham | Lascas 6,6–12 mil; Insígnias 108–173 | Lascas 10,6–14,5 mil; Insígnias 140–214 | **piorou** (F1 em andamento) |
| D4 Aviso de bolsa cheia | 637–675 em 10 h | 752–779 | **piorou** |
| D5 Objetivo parado | 65–333 min | 64–181 min | **igual** |
| D6 Desertos depois de 3 h | 19–28 min | 16–27 min | **igual** |
| D7 Marcos de skill tarde | rank 5 aos 89–125 min | 77–84 min | **melhorou** (meta 45) |
| D8 Meio sem tensão | 0–0,1 susto por mapa | 0,02–0,15 | **igual** |
| D9 Loot sem item de caça | — | igual (Abrasados na F5) | **igual** |
| D11 Nível 30 tarde para o parado | 5,0–7,4 h | 34–38 às 6 h; `balance` 2,9–4,8 h | **melhorou** (agora cedo para o Redemoinho) |
| S1 Horda pequena | 10+ em 1 s: 0 antes de 2 h | 0,04–0,11 em 1–3 h; 1,7 em 6–10 h | **melhorou** (pouco) |
| S2 Uma skill faz tudo, suprema fora | Golpe Cortante 68–90%; suprema nunca | 36–84%; suprema na barra desde 15 min | **melhorou** |
| S3 Insígnias paradas, cadeia 0 | 0 encaixadas | 0 encaixadas pela automação; cadeia 1 | **igual** |
| S4 Poder não cresce dentro do mapa | — | a Febre acumula por abate (`combat.ts:891-899`) | **melhorou** |
| A1–A6 Acessibilidade | contraste 73 em 14 telas | idêntico | **igual** (F9 aguardando) |
| UI: fonte de sistema, texto demais, avisos empilhados, janela como página, mesmo peso em tudo | medidos em `40bc227` | idênticos | **igual** (F10 aguardando) |

**O que piorou, em uma linha cada:** o inventário em retrato (R1, agora também no celular); o jogador ativo ficou atrás
do parado (D2); Lascas, Insígnias e ouro empilham mais (D3); o aviso de bolsa cheia aparece mais (D4); o download
inicial subiu 84 KB; com a CPU 4× mais lenta a arena caiu de 132 para 15,5 fps no 1% pior (R7); e o `npm run balance`,
que passou a cobrar as metas do design, reprova as 3 builds (R2).

---

## Skills que validaram cada seção

| Seção | Skills | O que mudou por causa delas |
| --- | --- | --- |
| Passo 0, Passo 8 | `vitest`, `javascript-testing-expert`, `verification-before-completion`, `systematic-debugging` | R5 (o teste do P7.1 clica pelo DOM) saiu da regra "testar o caminho do usuário"; o R1 foi diagnosticado com uma hipótese por vez (DOM × ponteiro × segundo toque × movimento) antes de virar achado; as 3 invariantes novas são por propriedade |
| Passos 1, 2, 7 | `game-ui`, `preact-ui`, `frontend-design`, `accessibility-engineering` | R1 usa a regra "o que flutua fica dentro da tela e, no toque, abre como folha, não no passar"; P7.3 usa "textos que combinam com o aparelho" e "avisos nunca sobre janela"; P2.3 usa a dívida de fontes registrada na `game-ui`; A1–A6 repetem a skill de acessibilidade |
| Passos 3, 4B | `game-feel`, `pixijs`, `pixel-art-pipeline` | P3.1 mede o teto de alfa contra a soma dos 3 crescentes (a regra é "a heroína achável em qualquer quadro"); a Febre foi conferida contra as regras de cadeia (sem laço, mas sem fila nem coeficiente); a tabela de camadas segue a da skill |
| Passos 4, 6 | `arpg-balance`, `zod-v4` | R2 e D3 comparam com as metas do design, não com o `TARGETS`; a lição "materiais não empilham aos milhares" vale para Lascas e Insígnias; o dreno foi lido por duração (2–3 h, 10 h, 30 h) |
| Passo 8 (save, aba, PWA) | `browser-platform`, `zod-v4` | R4 vem da regra "an invalid current never overwrites a good backup"; P8.2 foi marcado como corrigido no código porque a skill avisa que a página grava no `pagehide` e o roteiro não reproduz o caso |
| Performance | `vite`, `memory-leak-debugging`, `pixijs` | R7: a rodada com a GPU ocupada foi descartada e o banco refeito com ela livre antes de virar achado; a memória cita o processo da aba e não o da GPU |

## Comandos executados

| # | Comando | Resultado |
| --- | --- | --- |
| 1 | `git log -1 master` | `1503936` |
| 2 | `npm ci` | ok, 23 s, 0 vulnerabilidades |
| 3 | `npm run typecheck` | ok, 0 erros |
| 4 | `npm run lint` | ok, 0 avisos |
| 5 | `CI=true npx vitest run --project unit --coverage --coverage.reportsDirectory=docs/auditoria/2026-12-10-reauditoria/coverage` | 498/498; cobertura 80,4% (sim 89,4%, UI 54,7%, persist 58,1%) |
| 6 | `npm run build` | ok; download inicial 3.315,7 KB |
| 7 | `CI=true npm run test:browser` | 53/53 em 157,6 s; quadros copiados para `screens/fx-vitrine/` |
| 8 | `AUDIT_OUT=… bash scripts/auditoria/run-sims.sh` | 12 rodadas do `ttk.ts` em 43 s, sem erro |
| 9 | `npm run balance -- 10 1 all`, `-- 10 3 all`, `-- 10 1 all versao`, `-- 10 3 all versao` | as 4 com `exit 1` (3 builds fora das metas) |
| 10 | `AUDIT_OUT=… npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao` | ok em 65 s |
| 11 | `CI=true npx vitest run --config scripts/auditoria/vitest.config.ts` | 12 passam, 1 falha de propósito (R4) |
| 12 | `node scripts/auditoria/i18n-keys.mjs` | 0 chaves ausentes; inglês com 32 de 1.118 (3%) |
| 13 | `AUDIT_OUT=… npx tsx scripts/auditoria/play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao` | 2 falhas (desmanche em 360 e 768, R1); 0 erros de console; 3 avisos do teste de save |
| 14 | `npx tsx docs/auditoria/2026-12-10-reauditoria/diagnosticos/desmanche-retrato.ts` (6 rodadas, uma hipótese por vez) | toque e clique não selecionam em 360, 768 e 820; o DOM seleciona; a bolsa oscila 26 px |
| 15 | `AUDIT_OUT=… npx tsx scripts/auditoria/save-downgrade.ts` | "Original" sobrevive na quarentena |
| 16 | `AXE_PATH=… AUDIT_OUT=… npx tsx scripts/auditoria/a11y.ts 1440,360` | 0 crítico; contraste e alvo sérios, como na análise de acessibilidade |
| 17 | `AUDIT_OUT=… npx tsx scripts/auditoria/ui-metricas.ts 1440,360` | 0 controles nativos; números da análise de interface repetidos |
| 18 | `AUDIT_OUT=… npx tsx scripts/auditoria/bench/run.ts` (2 vezes) | 1ª com a GPU a 100% (descartada, `logs/11-fps-gpu-ocupada.json`); 2ª com a GPU livre: CPU normal como antes, CPU 4× com 1% pior de 15,5 fps (R7) |
| 19 | `AUDIT_OUT=… npx tsx scripts/auditoria/perf-mem.ts 10` | aba 242,7 MB aos 10 min, estável; segundo plano não medido (aba seguiu `visible`) |
| 20 | `nvidia-smi`, `Get-Process` | GPU 100% e 10,3 GB com o ComfyUI; CPU 59% |
| 21 | 4 buscas na web (pausa de impacto, opções de clareza visual, leitura de elite na horda, tela de volta do idle) | 9 referências novas (seção 5b) |

Quais itens do plano você autoriza? A auditoria não corrige nada: os itens autorizados vão para a sessão que corrige.
