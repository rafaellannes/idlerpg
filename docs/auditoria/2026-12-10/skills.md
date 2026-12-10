# Skills do projeto: análise e candidatas (2026-12-10)

Pedido do usuário: analisar as skills que o projeto tem hoje, buscar outras que ajudem no desenvolvimento e, nas
auditorias, validar o parecer com todas as skills relacionadas. Base: `.claude/skills/` do branch `master`
(commit `56b155c`; o conteúdo é igual ao da worktree da auditoria, só muda o fim de linha) e `SOURCES.md`.
Regra do projeto respeitada: skill só no projeto, de terceiros só depois de ler o conteúdo e conferir a licença. Nada foi
instalado.

## 1. As 9 skills de hoje

| Skill | Origem e licença | Cobre | Achados | Ação proposta |
| --- | --- | --- | --- | --- |
| `arpg-balance` | local | números de `src/data`, ritmo, drenos, mortes | (1) legitima metas mais frouxas que a SPEC: "Phase 1 accepts 80–260 s" e "≥ 30% gold sink" (linhas 23 e 25), as mesmas de `scripts/balance.ts:20-26`, que seguem iguais no `master`; (2) manda medir personas com `art/raw/playtest/personas.ts`, que o `.gitignore` ignora (`art/raw/`): a ferramenta não está no repositório; (3) não mede tempo para matar por tipo nem o jogador ocioso; (4) "Oaths" na linha 55 (o glossário diz Voto) | decidir as metas oficiais e fazer skill, `balance.ts` e SPEC dizerem o mesmo; mover `personas.ts` (e `fatia.ts`) para `scripts/playtest/`; acrescentar tempo para matar por tipo (como `audit/sim/ttk.ts`) e a persona ociosa; trocar "Oaths" por "Votos" |
| `browser-platform` | local (MDN + decisões) | worker, save, trava de aba, PWA, empacotamento | (1) a regra nova do save (o que não abre vai para quarentena, com aviso e download), já implementada no `master` (`src/persist/save.ts`), não está escrita; (2) diz que sem Web Locks a aba abre "read-only with a warning" via `BroadcastChannel`, mas o código usa pulsação no `localStorage` e não tem modo só leitura (busca por `BroadcastChannel` e `readOnly` em `src`: nada); (3) não diz como testar IndexedDB nem como medir aba em segundo plano (o Chromium sem janela deixa a aba "visible") | escrever a regra da quarentena e "nunca gravar por cima de save de versão futura"; alinhar a seção de várias abas ao código; acrescentar "como testar" (IndexedDB falso ou navegador, segundo plano só com janela) |
| `preact-ui` | local | componentes, signals, testes de UI | boa e correta para Preact 11. Faltam as regras que a auditoria mostrou serem quebradas: nenhum controle nativo (`select`, `range`, `checkbox`, `radio`), só componentes do kit; fontes e tokens únicos; alvos de toque ≥ 44 px; arranjo `.retrato` vai até 900 px (o bug do tablet nasceu de um `@media (max-width: 760px)`); error boundary por janela; chaves de texto montadas (`enchName.${stat}`) precisam de teste | acrescentar uma seção "Kit e telas" com essas regras (ou criar a skill `game-ui`, item 3.4) |
| `zod-v4` | local | schemas de dados, save e comandos | correta. Falta: o JSON aceita chave repetida sem erro (caso de `zones.json`), e o zod não vê | uma linha: "chave repetida em JSON não é erro do zod; o teste de dados confere" |
| `frontend-design` | Anthropic, Apache-2.0 | direção visual | escrita para páginas web (hero, landing, cards): ajudou a fugir do genérico, mas não fala de UI de jogo (moldura em nine-slice, escala inteira de pixel, HUD, fonte pixel, controles de jogo) | manter; complementar com `game-ui` (3.4) |
| `pixijs` | PixiJS oficial, MIT (2026-11-12) | arena | completa e atual para PixiJS 8 | manter; atualizar pela origem a cada versão do Pixi |
| `vite` | antfu, MIT (gerada do Vite 8.3.5) | build e config | atual (projeto no 8.4.2) | manter |
| `vitest` | antfu, MIT (gerada do Vitest 5.1.0-beta.1) | testes | atual (projeto no 5.1.2). Não cita o caso do Windows que a auditoria achou (snapshot regravado com LF); o `master` já resolveu com `.gitattributes` | manter |
| `javascript-testing-expert` | autor do fast-check, MIT | testes por propriedade | boa; recomenda `@fast-check/vitest`, que o projeto não usa (opcional) | manter |

Áreas do projeto **sem skill nenhuma**: arte em pixel e o fluxo PixelLab/FLUX/atlas (a maior parte do trabalho
recente); sensação de jogo e efeitos; testes de ponta a ponta com `@playwright/test`; acessibilidade; medição de
desempenho e memória; áudio (WebAudio); a própria auditoria.

## 2. Candidatas de fora (lidas)

| Candidata | Origem | Licença | O que traz | Depende de | Veredito |
| --- | --- | --- | --- | --- | --- |
| `verification-before-completion` | [obra/superpowers](https://github.com/obra/superpowers) (Jesse Vincent) | MIT (README; o arquivo LICENSE não foi lido) | "nenhuma afirmação de pronto sem prova nova": rodar o comando que prova, ler a saída inteira, checar regressão revertendo a correção, desconfiar de relatório de agente | nada; arquivo único | **instalar**: é exatamente a regra "Nenhuma tarefa está pronta sem teste" do CLAUDE.md, com método |
| `systematic-debugging` | obra/superpowers | MIT | 4 fases: causa raiz antes de corrigir, comparar com o que funciona, uma hipótese por vez, teste que falha antes da correção; parar e repensar depois de 3 tentativas | 3 anexos da mesma pasta (`root-cause-tracing.md`, `defense-in-depth.md`, `condition-based-waiting.md`) e cita duas skills do mesmo pacote | **instalar a pasta inteira** (copiar sem o plugin: o plugin acrescenta hook de início de sessão e um logo baixado da internet) |
| `test-driven-development` | obra/superpowers | MIT | vermelho → verde → refatorar, bug começa com teste que falha | anexo `writing-good-tests.md` | opcional: repete o CLAUDE.md e a `javascript-testing-expert` |
| `accessibility-engineering` | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) (Addy Osmani) | MIT | auditoria WCAG 2.2 AA: axe-core e pa11y fixados (`@axe-core/cli@4.13.0`, `pa11y@9.1.1` via `npx`), triagem por gravidade, teclado, leitor de tela, contraste, zoom 200%, movimento reduzido | `npx` baixa as ferramentas na hora; um script bash opcional; anexo `references/shared/accessibility-checklist.md` | **instalar** (com o anexo); cobre a UI em DOM, não o canvas da arena. Dá a nota de acessibilidade que a auditoria deixou "não medida" |
| `memory-leak-debugging` e `chrome-devtools` | [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) (Google; espelho do Chromium) | Apache-2.0 | instantâneos de heap antes/depois de repetir uma ação 10 vezes, comparação, retenções; perfil de desempenho com trace | o servidor MCP `chrome-devtools-mcp` com `--memoryDebugging` (estatística de uso ligada por padrão: usar `--no-usage-statistics`) | **instalar quando for medir desempenho** (W3.8): resolve a memória em sessão longa de idle, que o Playwright não mede. Fixar a versão do pacote em vez de `@latest` |
| Agentes de teste do Playwright (`npx playwright init-agents --loop=claude`) | Microsoft, oficial | Apache-2.0 (Playwright) | planejador, gerador e "curador" de testes de ponta a ponta | `@playwright/test` (o projeto só tem a biblioteca) e MCP; a documentação não diz onde os arquivos do Claude ficam | **esperar** a decisão de trazer o E2E para `tests/` (W3.9); o "curador" pode pular teste que acha quebrado: exigir revisão |
| `skill-creator` | [anthropics/skills](https://github.com/anthropics/skills) | Apache-2.0 (declarado no README do repositório) | escrever skill, criar casos de teste, comparar com e sem a skill, ajustar a descrição para disparar na hora certa | Python e `claude -p` | **usar para escrever as skills locais** do item 3 (já está disponível nesta sessão; não precisa copiar para o projeto) |
| `pixel-art-game-builder` | CookSaw/claude-skills | MIT declarado, sem arquivo LICENSE | idle em pixel art com React + Zustand + Tailwind, regras de estilo pessoais | Zustand, Tailwind | **não instalar**: outra stack e gosto pessoal apresentado como regra; serve de consulta |
| pacote de pixel art de omer-metin | omer-metin/skills-for-antigravity | Apache-2.0 | conversão em massa (462 skills) feita com IA, 1 commit; a skill de pixel art nem foi achada | — | **não instalar**: origem não verificável |
| `webapp-testing` | anthropics/skills | Apache-2.0 | Playwright em Python | Python | continua recusada (já estava em `SOURCES.md`) |

Fontes da busca: catálogo de skills da organização (nada nessas áreas) e busca pública; registros como skills.sh,
tessl e claudemarketplaces listam dezenas de skills de Playwright, acessibilidade e pixel art de autores sem
verificação, e ficaram fora pela regra do projeto.

## 3. Skills locais que valem mais do que qualquer uma de fora

Escritas para este projeto, com o `skill-creator` para testar se disparam na hora certa.

1. **`auditoria`**: o procedimento desta auditoria como skill. Pasta `docs/auditoria/<data>/`, passos 0 a 8 e 4B,
   validar cada achado com as skills da área (tabela "skills usadas"), scripts de `audit/` (jogar nas 4 larguras,
   tempo para matar, FPS, memória, save ilegível, invariantes), comparar com a auditoria anterior, nunca corrigir.
2. **`game-feel`**: camadas por evento (acerto, crítico, morte por tipo, drop, nível, forja), quando usar pausa de
   impacto e tremida, regras de cadeia (coeficiente de proc, profundidade máxima, limite por tick, celebração que cresce),
   legibilidade no pico (a heroína sempre visível), "reduzir efeitos". Base: seção 5b de `docs/auditoria/2026-12-10/AUDITORIA.md`.
3. **`pixel-art-pipeline`**: o fluxo que hoje está espalhado em `docs/arte.md` e `docs/DECISOES.md` (PixelLab no estilo da
   heroína, FLUX local, `scripts/art/*.mjs`, atlas com paleta, escala inteira, contorno, revisão de cada imagem lado a lado
   antes de mostrar).
4. **`game-ui`** (ou seção nova na `preact-ui`): kit sem controle nativo, moldura `janela.png` em nine-slice, fontes
   (Jacquard 12, Alegreya SC, Alegreya, uma fonte pixel para números), alvos de 44 px, arranjo `.retrato`, avisos que não
   cobrem a arena, a lista de "cara de IA" da auditoria como checklist.

## 4. Mapa skill → área (para a regra "validar o parecer com todas as skills relacionadas")

| Área auditada | Skills |
| --- | --- |
| Arena, efeitos, render | `pixijs`, `game-feel`*, `pixel-art-pipeline`* |
| Interface e telas | `preact-ui`, `frontend-design`, `game-ui`*, `accessibility-engineering`* |
| Worker, save, trava, PWA | `browser-platform`, `zod-v4` |
| Dados e balanceamento | `arpg-balance`, `zod-v4` |
| Build e desempenho | `vite`, `memory-leak-debugging`* |
| Testes e qualidade | `vitest`, `javascript-testing-expert`, `verification-before-completion`*, `systematic-debugging`* |

`*` = proposta deste documento, ainda não instalada.

## 5. O que foi feito (mesmo dia, autorizado pelo usuário: "pode fazer")

- Instaladas sem alteração, com a licença MIT na pasta: `verification-before-completion` e `systematic-debugging`
  (obra/superpowers, commit `22f0b46`) e `accessibility-engineering` (addyosmani/agent-skills, commit `57d90c8`).
- Escritas para o projeto: `auditoria` (com o prompt de auditoria em `references/prompt.md`), `game-feel`,
  `pixel-art-pipeline` e `game-ui`.
- Corrigidas: `arpg-balance` (metas do design × limites do script, ferramentas de medição, Votos), `browser-platform`
  (quarentena do save, aba duplicada como o código faz, aba oculta só mede com janela) e `preact-ui` (chaves montadas e
  ponte para `game-ui`).
- Ficaram para depois os agentes de teste do Playwright (esperam o `@playwright/test`). A `memory-leak-debugging` entrou
  no mesmo dia, junto com o servidor MCP `chrome-devtools` (ver `mcps.md`).
- Ferramentas da auditoria versionadas em `scripts/auditoria/`; `personas.ts` e `fatia.ts` saíram de `art/raw/` (fora do git)
  para `scripts/playtest/`. Ao levar ao master, que já tinha um `scripts/personas.ts` novo (`npm run personas`: primeira
  hora parado e ativo), a cópia virou `scripts/playtest/jornada.ts` (passivo, guiado e veterano no tutorial), e a
  `arpg-balance` passou a dizer que o `balance.ts` cobra as metas do design (commit `02ea2ee`).
- Na tabela da seção 4, todas as marcadas com `*` passaram a existir.
