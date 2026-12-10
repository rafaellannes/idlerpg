# Auditoria do protótipo — Oathbrand, Fase 1 (2026-12-10)

> **Aviso: `docs/SPEC.md` não existe.** A fonte da verdade usada foi `docs/design.md` (tabelas e a seção "O prompt"),
> com `docs/DECISOES.md` contando como desvio aprovado. Onde o design e uma decisão posterior divergem, o relatório
> aponta a divergência e pede para atualizar a SPEC. Não havia `docs/AUDITORIA.md` anterior; a seção 10 compara com
> o teste jogando de 2026-12-09 (`docs/playtest-2026-12-09.md`).
>
> Glossário: o pedido da auditoria fala em "Juramentos"; o jogo trocou o nome para **Voto** (DECISOES, 2026-12-09,
> porque "Juramento" coincidia com o Ashensfall). O relatório usa Voto.
>
> Banca: game design (ARPG + idle), direção de arte (pixel art e UI), engenharia front-end e performance, QA.
> Nada do jogo foi alterado. Esta auditoria foi feita em `docs/AUDITORIA.md` + `audit/` e, a pedido do usuário, movida
> depois para `docs/auditoria/2026-12-10/` (relatório, logs, capturas, mocks, diagnósticos e saída do simulador); as
> ferramentas reutilizáveis foram para `scripts/auditoria/` (ver o `README.md` de lá). Os comandos citados já usam os
> caminhos novos; as capturas (`screens/`) ficam fora do git.

## 1. Resumo

1. Protótipo jogável e tecnicamente sólido: TS estrito sem `any`, lint limpo, 388 testes passando, simulação determinística e 0 erros de console em 4 larguras; a arena e o HUD têm cara de jogo.
2. **Puxa para baixo nº 1 — confiança no save e no tablet:** quando nenhuma cópia do save é legível (build antigo abrindo save novo, ou as duas cópias corrompidas), o jogo abre a criação sem avisar e, segundos depois de criar um herói, apaga as duas cópias. Em tablet em pé (761–900 px) as ações do item (Equipar, Vender, Desmanchar) são desenhadas fora da tela.
3. **Nº 2 — o jogo acaba cedo e é fácil demais:** a fatia desta versão termina em 13–15 min para quem joga; depois nada muda por horas (monstros nível ≤ 4, arma de nível de item 4). Chefe cai em 6–9 s (meta 30–60 s), comum em 1 golpe (meta 0,5–1 s), mapa em 73–100 s (meta 2–4 min). O simulador do projeto aprova isso porque usa metas mais frouxas que a SPEC.
4. **Nº 3 — economia e idle sem tensão:** dreno de ouro de 12–21% em 30 h (meta 80–90%), Cinza 3–5%, milhares de Pedras e Óleos sobrando; quem não clica fica na zona 1 com DPS 11 e 11 pontos parados por 3 h, e fechar a aba não rende nada.
5. Arte forte na arena (estilo único entre heroína, monstros e salas), mas as telas secundárias (abertura, Opções, Filtro, Lixeira, Materiais, modal) são formulários web; efeitos sem reação em cadeia, elite morre igual a comum e no pico a heroína some dentro do Redemoinho.

## 2. Notas

| Área | Nota | Justificativa (1 linha) |
| --- | --- | --- |
| Identidade visual | 6 | HUD e arena com molduras de ferro do PixelLab, fontes góticas e paleta própria; abertura e telas secundárias são formulários com `system-ui`. |
| Arena | 7 | Salas HD, heroína e 8 monstros no mesmo estilo e escala; perde no pico (heroína some), no celular (heroína com ~20 px) e no Covil da Ruptura (arte por código). |
| Interface | 5 | Inventário, Bancada, Skills e Mapas bons; Opções, Filtro, Lixeira, Materiais e modal genéricos; painel do item fora da tela no tablet; avisos cobrindo a arena. |
| Sensação de jogo | 5 | Drop por raridade com antecipação e som, martelada na Bancada; golpe comum sem peso, elite igual a comum, ritmo rápido e raso. |
| Efeitos e reações em cadeia | 3 | Crítico, chefe e Primoroso têm 5–7 camadas; nenhuma cadeia existe (profundidade 0), escalonamento por tipo fraco, sopa visual no pico. |
| Mecânicas × SPEC | 6 | Quase toda a Fase 1 implementada e testada; Círculos trancados nesta versão, sem progresso offline, nomes e atributos divergentes. |
| Balanceamento | 3 | Tempos de morte 3–10× abaixo da SPEC, drenos 4–6× abaixo, materiais aos milhares, versão acaba em 15 min; o simulador do projeto aprova com metas frouxas. |
| UX e QoL | 5 | "Equipar melhorias", dica com tier, faixa e comparação, prévias da Bancada e guia; check-in passa de 5 toques, sem "Fazer todas" nem relatório da volta, celular apertado. |
| Performance | 7 | CPU com folga (200 monstros e pico de efeitos acima de 200 fps com CPU 4× mais lenta); download inicial de 3,2 MB e 3,7 s em 4G; GPU integrada e celular não medidos. |
| Código e testes | 6 | Estrito, determinístico, fast-check e golden; UI com 44% de cobertura, sem CI, sem error boundary, números de balanceamento no código e o save que se apaga. |
| **Cara de IA (geral)** | **5** | O jogo em si tem identidade; metade das telas fora da arena parece painel administrativo escuro. Notas por tela no Passo 2. |

## 3. Top 10 problemas que mais pioram a experiência

1. **[CRÍTICO] O save some sem aviso quando nenhuma cópia é legível** — Passo 8, P8.1.
2. **[CRÍTICO] Tablet em pé (761–900 px): Equipar/Vender/Desmanchar fora da tela** — Passo 7, P7.1.
3. **[ALTO] A versão acaba em ~15 min e depois nada muda por horas** — Passo 6, P6.3.
4. **[ALTO] Ritmo 3–10× mais rápido que a SPEC (chefe em 6–9 s, comum em 1 golpe)** — Passo 6, P6.1.
5. **[ALTO] Economia sem dreno: 12–21% de ouro, 3–5% de Cinza, materiais aos milhares** — Passo 6, P6.2.
6. **[ALTO] Quem não clica não progride, e fechar a aba não rende nada** — Passo 4, P4.3.
7. **[ALTO] 21 de 54 tipos de afixo mostram a chave crua no nome do item ("enchName.potionCharges")** — Passo 2, P2.4.
8. **[ALTO] Pico ilegível: heroína some no Redemoinho, avisos e cartão de morte cobrem a arena** — Passo 3, P3.1.
9. **[ALTO] Nenhuma reação em cadeia; elite e raro morrem como comum** — Passo 4B, P4B.1.
10. **[ALTO] Abertura e telas secundárias com cara de formulário web** — Passo 2, P2.1 e P2.2.

---

## 4. Passos

### Passo 0 — Reconhecimento

| Comando | Resultado | Log |
| --- | --- | --- |
| `npm ci` | ok, 114 pacotes em 31,6 s, 0 vulnerabilidades | `docs/auditoria/2026-12-10/logs/01-install.log` |
| `npm run typecheck` (TS 7) | ok, 1,4 s, 0 erros | `02-typecheck.log` |
| `npm run lint` (oxlint, `--deny-warnings`) | ok, 0 avisos | `03-lint.log` |
| `vitest run --project unit --coverage` | 53 arquivos, **388/388** em 8,8 s; cobertura total 78,1% instruções, 68,7% ramos, 82,9% linhas | `04-test-coverage.log` |
| `npm run build` | ok em 2,4 s; total 3.952 KB (gzip 2.874 KB); **download inicial 3.231,8 KB**; orçamento de 6 MB "✓" | `05-build.log` |
| `vitest --project browser tests/browser/layout.test.tsx` | 6/6 | `06-test-browser-layout.log` |
| `npm run test:browser` (vitrine `fx`) | **não rodado**: grava capturas em `art/raw/fx-vitrine`, fora de `docs/auditoria/2026-12-10/` e `scripts/auditoria/` (regra da auditoria) | — |

Estrutura: `src/{sim,bridge,worker,render,ui,persist,data,i18n}` como no design; `ui/kit` e `ui/hooks` do design viraram
os arquivos `ui/kit.tsx` e `ui/runtime.tsx`. Cobertura medida só em `src/sim`, `src/persist` e `src/ui`
(`vitest.config.ts:19-21`): `render/`, `worker/` e `bridge/` ficam fora.

**[MÉDIO] Não existe CI, e a arquitetura diz que existe**
- Onde: `.github/workflows/` ausente; `docs/ARQUITETURA.md` ("CI (`.github/workflows/ci.yml`): typecheck → testes → build").
- Evidência: `ls .github/workflows` → "No such file or directory"; `docs/PROGRESSO.md` marca "[ ] CI".
- Por que importa: nenhuma regressão (como as 21 chaves cruas, P2.4) é barrada antes de chegar ao jogador.
- Correção: criar `.github/workflows/ci.yml` com `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run balance -- 2 1 all`; corrigir a frase da arquitetura até lá.
- Como verificar: um PR com um teste quebrado fica vermelho.

**[MÉDIO] Cobertura abaixo da meta da SPEC**
- Onde: `vitest.config.ts:19-21`; relatório em `docs/auditoria/2026-12-10/coverage`.
- Evidência: simulação 88,15% de instruções (meta 90%); UI 44,24% (meta 70%); 0% em `ui/App.tsx`, `ui/hud.tsx`, `panels/character.tsx`, `panels/filter.tsx`, `panels/league.tsx`, `panels/maps.tsx`; `persist/save.ts` 27,8%.
- Por que importa: as telas sem teste são exatamente as que mostraram defeito (Personagem com decimal em ponto, Ruptura com "1529/100", cartão de morte por cima das janelas).
- Correção: testes de componente (Testing Library, padrão de `tests/ui/panels/bench.test.tsx`) para os 6 arquivos em 0%; incluir `src/render/**` e `src/worker/**` no `coverage.include`; `coverage.thresholds: { 'src/sim/**': { statements: 90 }, 'src/ui/**': { statements: 70 } }`.
- Como verificar: `npx vitest run --project unit --coverage` falha abaixo dos limites.

**[BAIXO] `npm test` suja a árvore no Windows**
- Onde: `tests/sim/__snapshots__/*.snap`, sem `.gitattributes`, `core.autocrlf=true`.
- Evidência: depois do primeiro `vitest run`, `git status` mostrou 3 snapshots modificados; `git diff --ignore-cr-at-eol` vazio (só fim de linha). A auditoria restaurou os arquivos e passou a rodar com `CI=true`.
- Por que importa: commit acidental de 3 arquivos "mudados" esconde mudança real de golden.
- Correção: `.gitattributes` com `*.snap text eol=lf` (e `*.json`, `*.ts` se quiser), depois `git add --renormalize .`.
- Como verificar: `npm test` seguido de `git status` limpo.

**[BAIXO] Chave duplicada em `zones.json`**
- Onde: `src/data/zones.json:16` (`"waves": [2, 2], "waves": [2, 2]` na zona 5).
- Evidência: leitura do arquivo; o `JSON.parse` fica com a última e o zod não percebe.
- Por que importa: hoje é inofensivo; a próxima edição de uma das duas não terá efeito.
- Correção: apagar a repetição; checagem de chave duplicada no `tests/data.test.ts` (ler o texto e comparar contagem de chaves).
- Como verificar: o teste novo falha com a duplicata.

### Passo 1 — Jogar o jogo de verdade

Roteiro: `scripts/auditoria/play.spec.ts` (Playwright com o Chromium já instalado; o projeto não tem `@playwright/test`, então roda
pelo `tsx`). Fases: modo de teste em 360/768/1024/1440 (fluxo completo), check-in, tempo até jogável, modo normal
(60 s de combate em tempo real, recarregar, segunda aba) e save corrompido. Resultado: `docs/auditoria/2026-12-10/logs/play-*.json`,
capturas em `docs/auditoria/2026-12-10/screens/`.

| Etapa do fluxo | 360 | 768 | 1024 | 1440 |
| --- | --- | --- | --- | --- |
| Abrir, carregar, criar herói | ok | ok | ok | ok |
| 1º mapa, 1º drop, combate | ok | ok | ok | ok |
| Inventário → dica → **Equipar** | ok (precisa rolar) | **falha: botão em x = −297** | ok | ok |
| Bancada: Polimento, Têmpera, Ascensão, Reforja | ok | ok | ok | ok |
| Desmanche + Lixeira (Desfazer) | ok | **falha (mesma causa)** | ok | ok |
| Atributo +1, rank de Skill, nó da Árvore | ok | ok | ok | ok |
| Filtro (Estrito, Personalizado) | ok | ok | ok | ok |
| Morte (Covil da Ruptura, nível 44) | ok | ok | ok | ok |
| Cheio (bolsa 60/60, 146 mil de ouro, 1 h) | ok | ok | ok | ok |
| Erro (Desequipar com bolsa cheia → "Inventário cheio") | ok | **falha (mesma causa)** | ok | ok |
| Nome de 24 letras ("Aldegundes Brasaferro IV") | ok, cabe no cartão | ok | ok | ok |
| Modo normal: recarregar mantém o herói | ok | — | — | ok |
| Segunda aba | trava com aviso | — | — | trava com aviso |

Medidas:

| Medida | Resultado | Meta | Status |
| --- | --- | --- | --- |
| Download inicial (build) | 3.231,8 KB (JS 1.560,9 KB; arte inicial 796 KB; zona 1 744 KB; fontes 121 KB) | < 2 MB (prompt) · < 3 MB (DECISOES) | **acima das duas** |
| Bytes até a arena aparecer (Resource Timing) | 1,10 MB transferidos / 2,10 MB decodificados, 20 arquivos | — | — |
| Tempo até jogável, local | 0,21 s até a criação + 0,33 s até a arena = 0,54 s | < 3 s | ok |
| Tempo até jogável, 4G rápido emulado (9 Mbit/s, 60 ms) | 0,91 s + 2,80 s = **3,71 s** | < 3 s no 4G | **falha** |
| Tempo até jogável, 4G lento emulado (1,6 Mbit/s, 150 ms) | 2,52 s + 10,27 s = **12,8 s** | — | ruim |
| FPS com 200 monstros (GTX 1080 Ti, CPU normal) | 793 médio · 326 no 1% pior · quadro máx. 5,7 ms | 60 | ok neste hardware |
| FPS no pico de efeitos, CPU 4× mais lenta | 238 médio · 84 no 1% pior · quadro máx. 23 ms | 60 | ok na média; 1 quadro acima de 16,7 ms |
| FPS em GPU integrada (i5) ou celular | **não medido** (máquina só tem GPU dedicada) | 60 / 30 | plano W3.8 |
| Memória após 10 min | processo da aba (renderizador, inclui o worker) 234 MB no 1º minuto → **267 MB aos 10 min** (estável desde o minuto 3); processo de GPU 148 MB; Chromium inteiro 621 MB; heap JS da página 9 MB; nós de DOM 351 → 502 (param de crescer no minuto 8) | < 300 MB na aba | ok por pouco (11% de folga); em GPU integrada as texturas (148 MB) também saem da RAM |
| Erros de console (todas as fases) | 0 erros; 2 avisos, ambos do teste de save corrompido | 0 | ok |
| Check-in de 2 min | 5 toques para **uma** Ascensão; ver P7.2 | 5 toques para tudo | **falha** |

A emulação de rede do Chrome freia as imagens que o PixiJS busca? A arena levou 10,3 s no 4G lento, então sim neste
caso (o `docs/PROGRESSO.md` dizia que não freava). Vídeo dos 60 s: **não gravado** (o Playwright pede um ffmpeg que não
está instalado; instalar seria download novo). Em troca, 30 quadros de 2 em 2 s em `docs/auditoria/2026-12-10/screens/combate/1440-*.png` e
10 quadros em `360-*.png`.

**[ALTO] Download inicial acima das duas metas, e o build não confere o download inicial**
- Onde: `scripts/bundle-budget.ts:15` (só compara o total com 6 MB); `dist/assets/index-*.js` 908,6 KB; atlas `carcereiro` 318 KB e `guarda` 274 KB no pacote inicial.
- Evidência: `docs/auditoria/2026-12-10/logs/05-build.log` ("Download inicial (até a z1): 3231.8 KB"); `docs/PROGRESSO.md` registrava 2,58 MB na zona 2 (piorou 25%); 3,71 s até jogável em 4G rápido.
- Por que importa: o primeiro contato no celular passa de 3 s; em 4G lento são 12,8 s olhando "Preparando a arena…".
- Correção: (1) `bundle-budget.ts` falhar acima de 3 MB no download inicial; (2) o chefe da zona e o Guarda do Cofre só carregam quando aparecem (o Guarda já entra "com a zona 1" por ser de evento: carregar no início do 1º evento, ~600 KB a menos); (3) `import()` por janela em `ui/App.tsx` (code splitting que a SPEC pede); (4) não empacotar o `WebGPURenderer` (59 KB) se a arena força WebGL.
- Como verificar: `npm run build` mostra download inicial < 3 MB; `scripts/auditoria/play.spec.ts … tempo` < 3 s no perfil de 9 Mbit/s.

### Passo 2 — Detector de "cara de IA"

Medido no navegador (`layoutAudit` em `scripts/auditoria/play.spec.ts`): família de fonte de cada texto visível e alvos de toque.
O HUD usa as fontes certas nos títulos (Jacquard 12, Alegreya SC), mas os números usam **Bahnschrift** (fonte do
Windows; em Mac/Android cai no `system-ui`), o corpo da página usa `system-ui` (`src/ui/styles.css:33,41`) e a ficha
usa **Consolas** (`--font-num`, `styles.css:34`). Contagem no inventário em 1440: Bahnschrift 40 textos, system-ui 13,
Consolas 7, Alegreya 11, Alegreya SC 8. Há dois sistemas de tokens: o antigo (`styles.css:10-36`) e o do HUD
(`styles.css:245-260`), e componentes antigos (`.panel`, `.btn`, `.modal`) convivem com os novos (`.janela`).

Controles nativos do navegador: 9 `<select>`, 1 `type=range`, 6 checkboxes e 2 radios (Opções, Filtro, Inventário,
Mapas, Ruptura), todos com o azul padrão do Chrome.

| Tela | Sintomas | Teste sem logo | Cara de IA (0–10) |
| --- | --- | --- | --- |
| Abertura / criar herói (`criar-1440-vazio.png`) | formulário pequeno no topo de página escura; `system-ui`; painel cinza-roxo; nenhum herói, cenário ou ícone; texto "Seu herói luta sozinho" de manual | painel administrativo escuro | **8** |
| Carregando (`abertura-1440-carregando.png`) | só um texto centrado | site em manutenção | 7 |
| HUD e arena (`hud-1440-combate.png`) | molduras de ferro, globos, fonte gótica; ressalvas: rótulos em system-ui e pilha de avisos HTML | jogo de fantasia sombria | **2** |
| Inventário (`inventario-1440-dica.png`) | boneco no arranjo do PoE com células de ferro; busca e `<select>` nativos; dica sem moldura própria; selos T5 como pílulas cinza | jogo | 3 |
| Dica do item | chave crua no nome (P2.4); faixas "[3–6]" em Consolas; sem separador de implícito/afixo com ornamento | jogo, mas "inacabado" | 4 |
| Bancada (`bancada-1440-ascensao.png`) | bigorna, ferramentas com ícone, antes → depois: bom | jogo | 3 |
| Skills (`skills-1440-normal.png`) | árvore de medalhões; vagas vazias em caixa tracejada | jogo | 3 |
| Árvore da Brasa (`skills-arvore-1440-normal.png`) | ícones repetidos por ramo, metade de baixo vazia | jogo | 4 |
| Personagem (`personagem-1440-normal.png`) | tabela longa em duas fontes, botões "+1"/"+tudo" pequenos, "1.5 físico" com ponto, Consolas | planilha | **6** |
| Filtro (`filtro-1440-personalizado.png`) | radios, selects, checkbox e campo numérico nativos em grade de formulário | painel administrativo | **7** |
| Mapas (`mapas-1440-cheio.png`) | rota de medalhões boa; `<select>` nativo no topo | jogo | 4 |
| Ruptura (`ruptura-1440-cheio.png`) | radios nativos azuis, barra "1529/100", texto corrido | página de configurações | 6 |
| Opções (`opcoes-1440-normal.png`) | sliders azuis nativos, checkboxes e select nativos, rótulos em lista | configurações de app web | **8** |
| Lixeira (`lixeira-1440-com-itens.png`) | uma linha de texto e "Desfazer" numa janela vazia | lista de admin | **8** |
| Materiais (`materiais-1440-normal.png`) | 6 nomes em texto, sem os ícones que o jogo já tem | planilha | **8** |
| Baú da Era (`bau-1440-vazio.png`) | botões "Aba 1/2/3" e grade vazia | genérico | 7 |
| Cartão de morte (`morte-1440-erro.png`) | caixa escura com borda vermelha e lista com marcadores, em cima do centro da arena | modal genérico | 6 |
| Confirmar (`confirmar-1440-modal.png`) | modal HTML padrão, borda dourada, system-ui | diálogo de site | 7 |
| Segunda aba (`segunda-aba-1440-erro.png`) | título gótico + parágrafo system-ui desalinhado à esquerda | página de erro | 8 |

**[ALTO] P2.1 Abertura com cara de formulário (primeira impressão do jogo)**
- Onde: `src/ui/App.tsx:84-98` (`CreateScreen`), `styles.css:59-62`; captura `criar-1440-vazio.png`.
- Evidência: Cara de IA 8; 3 textos em system-ui; o herói, que é o melhor asset do jogo, não aparece.
- Por que importa: é a primeira tela e a de toda volta ao jogo; hoje parece um cadastro.
- Correção: o mock `docs/auditoria/2026-12-10/mocks/abertura.html` (captura `docs/auditoria/2026-12-10/screens/mock-abertura-1440.png`): heroína em escala inteira 3× sobre pedestal de brasa, logo em Jacquard 12 a 96 px, janela de ferro (`assets/ui/janela.png`) com os heróis da Era em linhas com retrato, nível e onde pararam, campo como placa gravada e botão "Despertar" de ferro em brasa. Detalhes na seção 7.
- Como verificar: captura nova de `criar-*-vazio` com a heroína visível, 0 textos em system-ui (`layoutAudit`).

**[ALTO] P2.2 Opções, Filtro, Lixeira, Materiais, Ruptura e modal com controles nativos e fontes do sistema**
- Onde: `panels/settings.tsx:30,36,42,56,68,72,77`; `panels/filter.tsx:33-80`; `panels/league.tsx`; `ui/kit.tsx:197-210` (`MaterialList`); `App.tsx:190-209` (`ConfirmHost`).
- Evidência: 18 controles nativos; notas de cara de IA 6–8; capturas citadas na tabela.
- Por que importa: cada visita a essas janelas tira o jogador do castelo; Opções e Filtro são telas de toda sessão.
- Correção: componentes no kit (`ui/kit.tsx`) desenhados com as peças existentes: `Alternar` (chave de ferro 2 estados, ícone de brasa aceso/apagado), `Escolha` (fileira de botões de ferro, no lugar de radio e select), `Deslizante` (trilho de corrente com marcador em losango de bronze, passos de 10%) e `Numero` (− valor + com 44 px). Fontes: `--font-body` passa a `'Alegreya'`, números com uma fonte pixel única (a 5×7 da arena já existe em `render/font.ts`; exportar como bitmap CSS ou usar a mesma família em `--t-num`). Modal e cartão de morte com a moldura `janela.png`.
- Como verificar: `grep -c "<select\|type=\"range\"\|type=\"checkbox\"\|type=\"radio\"" src/ui` = 0; `layoutAudit` sem `system-ui`, `Bahnschrift` ou `Consolas`.

**[MÉDIO] P2.3 Três famílias de fonte para números e duas camadas de tokens**
- Onde: `styles.css:32-34` (`--font-body` system-ui, `--font-num` Consolas) e `styles.css:247-250` (`--t-num` Bahnschrift).
- Evidência: medição de fontes acima; Bahnschrift não existe fora do Windows.
- Por que importa: o mesmo número muda de cara entre HUD, ficha e tooltip; no Mac ou Android tudo cai em fonte de sistema.
- Correção: um só conjunto de tokens (`--t-titulo`, `--t-texto`, `--t-num`, `--t-display`); `--t-num` aponta para uma fonte empacotada (pixel 5×7 da arena ou uma OFL tabular como "Pixelify Sans"); apagar `--font-*`.
- Como verificar: `layoutAudit` lista no máximo 4 famílias, todas empacotadas.

**[ALTO] P2.4 Chave crua no nome de itens Encantados**
- Onde: `src/ui/format.ts:16` (`t('enchName.' + stat)`), `src/i18n/pt-BR.json`.
- Evidência: `inventario-1440-dica.png` mostra "CINTO DE CORDA ENCHNAME.POTIONCHARGES"; `scripts/auditoria/invariants.test.ts` ("todo stat de afixo tem nome de Encantado") falha com 21 stats: rankMain, rankAll, rankArea, fireInc, coldInc, lightInc, bleedChance, igniteChance, shockChance, freezeChance, firePen, coldPen, lightPen, ailingDamageInc, bossDamageInc, damageTakenRed, lifeOnKill, thorns, potionHealInc, potionCharges, xpGainInc.
- Por que importa: aparece no 1º equipar da primeira hora e na Crônica; parece jogo quebrado.
- Correção: 21 entradas `enchName.*` no pt-BR (ex.: `potionCharges` "do Alquimista", `thorns` "dos Espinhos", `lifeOnKill` "da Colheita", `bossDamageInc` "do Regicida", `xpGainInc` "do Aprendiz", `rankMain` "do Mestre") e no en; mover o teste da auditoria para `tests/ui/format.test.ts`.
- Como verificar: `npx vitest run --config scripts/auditoria/vitest.config.ts` 10/10.

**[BAIXO] P2.5 Emoji e símbolos de fonte no lugar de ícone pixel**
- Onde: `ui/kit.tsx:133` (🔒 no item travado); "✓", "☠", "×", "▲", "◆", "★" vindos do texto.
- Evidência: único emoji colorido do jogo; os outros glifos usam a fonte do sistema e mudam por plataforma.
- Por que importa: o cadeado colorido do sistema destoa da pixel art do slot.
- Correção: ícones 12×12 de pixel (cadeado, caveira, visto) no mesmo lote dos glifos (`src/assets/glyphs/`), via `<img>` com `image-rendering: pixelated`.
- Como verificar: `grep -n "🔒" src` vazio; captura de slot travado.

### Passo 3 — Visual da arena

- **Identidade:** Pátio em Cinzas e Salão da Geada leem como castelo tomado (muralhas, tochas, estandartes, ossos, gelo). O Covil da Ruptura (`morte-1440-erro.png`) e as zonas 3–5 ainda usam arte por código: tijolo roxo chapado e círculos com cruz que parecem mira.
- **Heroína:** silhueta reconhecível em 1 s no desktop (capa vermelha, trança branca, montante com runas, marca em brasa). **Diverge da SPEC** ("capuz escuro, cachecol ciano, lâmina ciano"): é a decisão A1 do usuário (PROGRESSO), mas o design não foi atualizado e o ciano "só do herói" não existe mais em lugar nenhum.
- **Luz:** a SPEC pede faixas com pontilhado, "nunca gradiente liso"; as salas HD usam escuridão lisa (DECISOES, "escuridão lisa nas salas HD") e poças com queda quadrática (`hud-1440-combate.png`). Bonito, mas é outra direção de arte. Sombra elíptica sob cada personagem: sim. Escala inteira: 4× em 1080p (DECISOES); no celular a câmera escala pela altura.
- **Hordas:** comum, raro (barra dourada no topo + tinta dourada) e chefe (barra com crânio) se distinguem parados; **elite** só tem barra azul e tinta (sem aura, que a SPEC pede). Packs se empilham: 5 esqueletos um sobre o outro em `checkin-1440-feito.png`.
- **Números e efeitos:** fonte 5×7 com contorno, cor por elemento, crítico dourado com "!" e soma no mesmo alvo (bom); no pico viram sopa (P3.1). Feixe de drop com altura por raridade e forma (losango/estrela): legível.
- **Animações:** heroína 5 clipes × 5 direções desenhadas (8–9 quadros em andar/ataque/morte); monstros andar 8–9, ataque 9 (esqueleto 7 numa direção), morte 9 em 3 direções; **sem clipe parado nos monstros** (parado = quadro de andar). Ataque NE da heroína usa o de leste (PROGRESSO).
- **Coerência de assets:** não há mais LPC; heroína, monstros e salas do PixelLab conversam bem. Destoam: o Covil (código), os círculos rúnicos do chão do Pátio (parecem marcador de UI, `combate/1440-20s.png`) e os efeitos FLUX com brilho liso (Redemoinho, bola de fogo) ao lado de sprites de pixel duro.

**[ALTO] P3.1 No pico, a heroína some e a tela vira sopa; avisos e o cartão de morte cobrem a arena**
- Onde: `render/arena.ts` (ordem das camadas em `:293`, `castFx`), `render/numbers.ts:49` (`MAX_NUMBERS = 12`, mas "BLQ"/"ESQ" e críticos passam do limite), `styles.css:458` (pilha de avisos sobre a arena), `ui/hud.tsx:24-43` (cartão de morte no centro).
- Evidência: `checkin-1440-volta.png` (heroína invisível no anel do Redemoinho, "BLQ" sobre os números, 4 avisos à esquerda, cartão de morte no centro); `fps-pico-cpu1x.png` (200 monstros: a heroína não é encontrável); `mapas-1440-cheio.png` (cartão de morte por cima da janela de Mapas).
- Por que importa: no idle o jogador olha a tela; se não acha a heroína nem o loot, o espetáculo vira ruído.
- Correção: (1) heroína numa camada acima dos efeitos da própria skill, com contorno claro de 1 px quando há mais de 6 efeitos ativos; (2) alfa máximo 0,55 para efeitos da heroína sobre o sprite dela; (3) "BLQ"/"ESQ" contam no limite de 12 e somem com mais de 6 números vivos; (4) avisos no canto direito acima do menu, no máximo 2 visíveis, "tip.*" vira balão uma vez só; (5) cartão de morte ancorado no canto inferior esquerdo, nunca sobre `.janela`.
- Como verificar: no banco de FPS (`scripts/auditoria/bench`, cenário "pico") a heroína aparece no centro da captura; captura de `checkin` sem sobreposição de números.

**[MÉDIO] P3.2 Elite sem aura e hordas empilhadas**
- Onde: `render/arena.ts:69, 570, 600-660` (`TIER_TINT`, aura só em raro/evento), separação em `sim/combat.ts:705-715` (`min = 0.55 + radius`).
- Evidência: `checkin-1440-feito.png` (pack de 5 esqueletos sobrepostos), `fps-horda-cpu1x.png`.
- Por que importa: a SPEC define elite = troca de paleta + aura; sem isso o elite não é lido como ameaça nem como recompensa.
- Correção: aura de 1 px pontilhada na cor do tier (elite `#5a8cff`) e paleta trocada (não só tinta); separação mínima 0,8 tile no pack (`data/config.json`, campo novo `packSpacing`).
- Como verificar: captura parada com elite distinguível a 1 s; contagem de sobreposição < 30% da área do sprite.

**[MÉDIO] P3.3 Divergências da direção de arte não registradas na SPEC (heroína sem ciano, luz lisa)**
- Onde: `docs/design.md` (Identidade visual, Paleta) × `docs/DECISOES.md` (heroína A1, luz em poças).
- Evidência: capturas da arena; nenhuma linha do design foi atualizada.
- Por que importa: a próxima pessoa (ou agente) vai "corrigir" o jogo para o design antigo.
- Correção: criar `docs/SPEC.md` consolidando design + decisões (heroína A1, paleta da marca em brasa, luz em poças com pontilhado só nas bordas, atributos 1×5, orçamento de 3 MB).
- Como verificar: `docs/SPEC.md` existe e o glossário/paleta batem com o jogo.

**[BAIXO] P3.4 Covil da Ruptura com arte por código**
- Onde: `render/room.ts` (caminho sem kit HD), `render/zoneArt.ts` (sem pacote para `rupture`).
- Evidência: `morte-1440-erro.png`: roxo chapado e 8 círculos com cruz.
- Por que importa: é a recompensa da Ruptura e parece placeholder.
- Correção: kit do Covil pelo mesmo fluxo de `art/prompts/sala-salao.json`; trocar o círculo com cruz pela runa de brasa do kit do Pátio.
- Como verificar: captura do Covil com `roomHd: 4` no `debugInfo`.

### Passo 4 — Sensação de jogo

Ritmo medido no simulador da auditoria (`scripts/auditoria/ttk.ts`, 3 sementes; "ativo" = jogador novo com guia que faz o
check-in a cada mapa, "ocioso" = não clica; fatia desta versão, zonas 1 e 2):

| Marco | Ativo (s1/s2/s3) | Ocioso (s1/s2/s3) |
| --- | --- | --- |
| 1º item na bolsa | 0,0 / 1,5 / 0,1 min | 0,0 / 1,5 / 0,1 min |
| 1º equipamento trocado | 1,5 / 2,9 / 1,3 min | nunca (3 h) |
| 1ª subida de nível | 2,8 / 3,3 / 3,5 min | 2,8 / 3,3 / 3,5 min |
| 1º desbloqueio de sistema (Skills) | 2,8 / 3,3 / 3,5 min | 2,8 / 3,3 / 3,5 min |
| 1º chefe vencido | 5,9 / 6,1 / 6,1 min | 6,5 / 6,6 / 6,6 min |
| Entra no Salão da Geada | 10,8 / 10,3 / 12,8 min | nunca |
| **Fatia da versão vencida** | **13,5 / 14,4 / 14,6 min** | nunca |
| Nível depois de 2–3 h | 15 / 15 / 15 | 11 / 11 / 11 |
| Pontos parados no fim | 0 | **10 de atributo, 11 de skill** |
| Bolsa no fim | 0 | **60/60** |

**Primeiros 5 minutos:** muito bons de ritmo (item em segundos, nível aos 3 min, guia aponta o que fazer). Problema: 3–4
avisos empilhados cobrem a arena e o balão do guia cobre o centro no celular (`hud-360-combate.png`).
**Primeiros 30 minutos:** o jogador ativo vence a versão aos 14 min; daí até os 30 min nada novo cai (monstros nível ≤ 4,
arma `short_sword` de nível de item 4 após 2 h), e a única meta (Arauto da Ruptura, nível 44, vida 2.000) é impossível.
**Volta depois de horas fora:** nada aconteceu (sem progresso offline; o worker recupera no máximo 5 min,
`config.json → maxCatchUpTicks: 3000`); quem deixou a aba aberta volta com a bolsa cheia e o resto parado.
**Decisões:** a única decisão com impacto visível hoje é distribuir pontos e encaixar Insígnia; a Bancada muda pouco
(arma Encantada +36% de DPS na Ascensão é a maior vitória medida) e há material para forjar tudo mil vezes (P6.2).

**[ALTO] P4.1 A versão acaba aos 14 min e depois nada muda** — ver P6.3 (balanceamento) para números e correção.

**[ALTO] P4.2 Check-in e volta sem relatório** — ver P7.2.

**[ALTO] P4.3 Quem não clica não progride; fechar a aba não rende nada**
- Onde: `src/data/onboarding.json` (automação liberada só depois de 3 equipadas e 1 distribuição + 1 rank à mão); `src/sim/onboarding.ts`; `config.json → maxCatchUpTicks: 3000`; progresso offline é Fase 2 (RF-27).
- Evidência: persona ocioso, 3 sementes × 3 h (`docs/auditoria/2026-12-10/sim-out/ocioso-*.json`): fica no Pátio, nível 11, DPS 9–11, vida 215, 10/11 pontos parados, bolsa 60/60 com 14,6 mil de ouro sem uso.
- Por que importa: pilar 3 da SPEC ("progresso sempre, online ou offline"); o público é quem "não tem tempo para jogar 3 h seguidas".
- Correção: (1) automações liberam também depois de 2 mapas inteiros sem nenhum comando do jogador (o guia continua ensinando, mas o herói não trava); (2) com a aba escondida, gastar pontos parados na hora (já anotado como opção em DECISOES, 2026-12-09); (3) puxar uma versão mínima do RF-27: ao abrir, simular por estimativa (média dos últimos 20 mapas da telemetria × 75%, teto de 12 h) e mostrar o relatório da volta.
- Como verificar: `npx tsx scripts/auditoria/ttk.ts ocioso 3 1 2` chega ao Salão e gasta os pontos; teste de unidade do relatório offline com seed fixa.

**[MÉDIO] P4.4 Regra das 3 repetições quebrada em 3 lugares**
- Onde: Bancada (cada Pedra = escolher item + ferramenta + Usar), bolsa cheia (vender/desmanchar à mão), avisos "Entendi" que voltam a cada etapa.
- Evidência: check-in com 18 Pedras de Ascensão e 23 Óleos parados (`play-*.json → checkin.before`); bolsa 60/60 nas 4 larguras no estado "cheio".
- Por que importa: a SPEC manda virar botão ou automação o que se repete 3 vezes.
- Correção: "Fazer todas" na Bancada para Polimento em lote ("polir até subir algum afixo") e para Desmanche (a SPEC proíbe só na Reforja); filtro com ação "ao encher a bolsa: desmanchar o pior Encantado"; avisos "tip.*" viram balão uma vez por conta.
- Como verificar: check-in ≤ 5 toques no `scripts/auditoria/play.spec.ts checkin`.

### Passo 4B — Efeitos, reações em cadeia e satisfação

As referências pesquisadas (4B.1), a proposta do sistema de cadeias (4B.3) e o plano de juice estão na seção 5b.

**4B.2 Camadas por evento (lidas no código e conferidas nas capturas):**

| Evento | Animação | Flash | Partícula | Tremida | Pausa | Som | Número | Luz | Camadas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Acerto da heroína | — (sem recuo) | branco no monstro 0,12 s | estrela 14 px | — | — | `hit` (180–300 Hz, intervalo 45 ms) | cor do elemento | — | 4 |
| Crítico | — | idem | estrela 22 px | 0,12 | **não** | `crit` (2 notas) | dourado, maior, "!" | — | 6 |
| Morte de comum | clipe de morte 9 quadros e some | — | 8 | — | — | `kill` (intervalo 55 ms) | contador "×N" a partir de 10 | — | 4 |
| Morte de elite / raro | igual | — | **14** | — | — | **igual ao comum** | igual | — | 4 |
| Morte de chefe | clipe | — | 28 | 0,35 | 0,09 s | `boss` | — | — | 6 |
| Drop Comum | — | — | faísca | — | — | `click` | — | feixe 24 px, alfa 0,45 | 3 |
| Drop Encantado | — | — | losango | — | — | `drop1` | Crônica | feixe 38 px | 4 |
| Drop Primoroso | luz que se junta 0,32 s | — | estouro 14 + estrela | — | 0,06 s | `drop2` (arpejo) | Crônica | feixe 52 px | 7 |
| Melhor que o equipado | seta verde | — | — | — | — | **nenhum** | — | — | +1 |
| Subida de nível | — | **nenhum na heroína** | — | — | — | `level` | aviso | coluna de luz | 4 |
| Forja na Bancada | cartão remonta, afixos um a um | — | faíscas CSS | — | — | `drop1`/`material` | antes → depois | — | 4–5 |

- **Escalonamento:** crítico > acerto e Primoroso > Encantado > Comum funcionam; **elite = raro = comum** na morte (só 8 → 14 partículas); forja de T1 não difere de T5.
- **Reações em cadeia:** nenhuma. Profundidade máxima hoje = 0 (um golpe aplica doença; nada dispara outra coisa). A Insígnia "Encadear" só soma 1 alvo (`data/insignias.json:9`, `addTargets`). Não há efeito ao matar além de `lifeOnKill` (sem visual).
- **Morte de monstro:** clipe de queda e o corpo some; sem pedaços, sem mancha que fique (a mancha de sangue no chão vem do sangramento).
- **Som:** sintetizado (WebAudio); variação de tom só em `hit` e `material`; sem tom que sobe em sequência; limite por nome de som, **sem limite global de vozes** (`audio/sfx.ts:17,62-90`).
- **Pico:** 365 efeitos vivos e até 205 eventos de efeito num tick no cenário "pico"; quadro máximo 5,3 ms (CPU normal) e 23 ms (CPU 4×). Legibilidade: falha (P3.1).
- **Reduzir efeitos** (`Opções`): metade das partículas, sem tremida e sem pausa de impacto; o flash branco continua (o que é bom: não mata a leitura do golpe).

**[ALTO] P4B.1 Nenhuma reação em cadeia e escalonamento fraco por tipo de monstro**
- Onde: `sim/combat.ts:630-680` (`hitMonster`/`kill`), `render/arena.ts:884-893` (morte), `audio/sfx.ts:20-48`.
- Evidência: tabela acima; busca por gatilhos ao matar/critar em `src/sim` só acha `lifeOnKill` (`combat.ts:671`).
- Por que importa: o jogador passa a maior parte do tempo assistindo; sem cadeia e sem diferença entre elite e comum, o mapa 50 parece o mapa 1.
- Correção: sistema de gatilhos da seção 5b (4B.3), começando pelo "plano de juice" itens 2, 3 e 4.
- Como verificar: testes de propriedade da 4B.3; captura de uma cadeia de 4 elos no banco de FPS.

### Passo 5 — Mecânicas × SPEC

Tabela completa na seção 5. Invariantes do crafting: o projeto já cobria (fast-check em `tests/sim/crafting.test.ts`)
teto de tier pelo item level, Primoroso ≤ 5, Reforja sem mexer na Têmpera, ouro e materiais não negativos e mesma seed =
mesmo item. A auditoria escreveu o que faltava em `scripts/auditoria/invariants.test.ts` (9 passam, 1 falha de propósito, P2.4):

| Invariante | Resultado |
| --- | --- |
| Implícitos fora do limite e intocados por qualquer receita (decisão 1) | passa (200 casos) |
| Ascensão mantém afixos e soma 1 (decisão 2) | passa (200 casos) |
| Polimento muda só valores: tipo e tier ficam (decisão 12) | passa (200 casos) |
| Têmpera escala só os stats base, +4% por nível (decisão 6) | passa (100 casos) |
| Contador de Reforja persiste no save e nunca zera (decisão 7) | passa |
| Desmanche de item temperado devolve 50% da Cinza investida (decisão 8) | passa |
| RNG da ação depende só da seed do item + contador (decisão 18) | passa (100 casos) |
| Ouro e materiais nunca negativos nem NaN, bolsa ≤ 60, estado válido no schema, com 13 tipos de comando aleatórios + ticks | passa (60 × 120 comandos) |
| Mesma seed + mesmos comandos por 10 min simulados = estado idêntico | passa |
| Todo stat de afixo tem nome de Encantado | **falha (21 ausentes)** |

As 18 decisões de crafting, uma a uma:

| # | Decisão | Status | Evidência |
| --- | --- | --- | --- |
| 1 | Implícitos fora do limite 3/5 | implementado | `items.ts:100` `maxAffixes`; teste da auditoria |
| 2 | Ascensão mantém e adiciona 1 | implementado | `crafting.ts:81-88`; teste da auditoria |
| 3 | Inscrição só em Comum | ausente (Fase 2) | — |
| 4 | Glifo e gema no mesmo item | ausente (Fase 2) | — |
| 5 | Reforja não apaga Têmpera nem engastes | implementado para Têmpera e Cinza investida; engastes e gravação não existem (Fase 2) | `crafting.ts:89-94`; `tests/sim/crafting.test.ts:28-33` |
| 6 | Têmpera só nos stats base, +4% | implementado (com 1 casa decimal) | `items.ts:176`; teste da auditoria |
| 7 | Contador de Reforja nunca zera | implementado e persiste | teste da auditoria |
| 8 | Desmanche temperado devolve 50% da Cinza | implementado | `items.ts:199`; teste da auditoria |
| 9 | Joias da Cicatriz na Árvore da Brasa | ausente (Fase 2) | — |
| 10 | Lágrimas de Bruma no amuleto | ausente (Fase 2) | — |
| 11 | Âmago só Comum → Encantado | ausente (Fase 2) | — |
| 12 | Polimento muda valor, não tipo | implementado | teste da auditoria |
| 13 | Gravação não vincula o item | flag `tradable` existe; Gravação ausente (Fase 2) | `state.ts:20` |
| 14 | Engaste só em Comum | ausente (Fase 2) | — |
| 15 | Glifo sobe só dentro da faixa | ausente (Fase 2) | — |
| 16 | Têmpera na Fase 1 | implementado | `crafting.ts:35-40` |
| 17 | Receitas básicas = Ascensão, Reforja, Polimento, Desmanche, Têmpera | implementado | Bancada e `tests/sim/bench.test.ts` |
| 18 | RNG = seed do item + contador | implementado | `crafting.ts:69-71`; teste da auditoria |

Regras de tela do crafting: prévia com chance por tier e teto pelo item level — sim (`bench.tsx:199-205`); confirmação
só em Reforja com Têmpera 3+ e desmanche de temperado — sim; "Fazer todas" só em combinar e desmanche — desmanche em lote
existe; Journal com todas as receitas — parcial (aba Receitas da Bancada, sem fontes de drop nem lista de afixos);
proteção contra azar — sim (`economy.json → drops.pity`).

**[MÉDIO] P5.1 Glossário: "Árvore da Brasa" no lugar errado e "Exilado" de PoE**
- Onde: `src/i18n/pt-BR.json:348` (`skills.tab.tree` = "Árvore da Brasa" para a árvore de talentos da classe); `pt-BR.json:72,80,895` ("Lâmina do Exílio", "Elmo do Exilado", "Um novo Exilado desperta nas cinzas"); `pt-BR.json:742` ("Raro" para monstro).
- Evidência: `docs/design.md:91` define Árvore da Brasa como a árvore pós-nível-100 alimentada pelo Nível de Lenda; "Exile" é como o Path of Exile chama o jogador (o glossário trocou "Rogue Exile" por "Renegado" justamente por isso).
- Por que importa: quando a Fase 2 trouxer a árvore do Nível de Lenda, o nome já estará gasto; "Exilado" é o termo mais reconhecível do PoE.
- Correção: árvore da classe vira "Árvore do Guerreiro" (ou nome por classe), reservando "Árvore da Brasa"; "Exilado" vira "Marcado" (liga com a marca em brasa); monstro "Raro" vira "Campeão" para não confundir com a raridade de item.
- Como verificar: busca por "Exil" e "Árvore da Brasa" no `pt-BR.json` só nos lugares do glossário.

**[MÉDIO] P5.2 Filtro sem condição por tipo de item e por afixo na tela**
- Onde: `panels/filter.tsx:44-80` (campos: raridade mínima/máxima, tier, quantos afixos, só se melhor, ação); `slots` e `stats` só são preservados (`:102-103`).
- Evidência: `filtro-1440-personalizado.png`.
- Por que importa: RF-12 pede regras "por raridade, tipo e mod"; quem quer guardar só botas com movimento não consegue.
- Correção: dois seletores no editor (tipo: os 10 espaços com ícone; afixo: lista dos stats com nome) usando os componentes do kit de P2.2.
- Como verificar: teste de componente que cria a regra "botas com movimento → Guardar" e o `filter.test.ts` aplica.

### Passo 6 — Balanceamento

Duas fontes: o simulador do projeto (`npm run balance`, 10 h, sementes 1 e 3, campanha inteira sem limite de zonas) e
o da auditoria (`scripts/auditoria/ttk.ts`, com tempo para matar por tipo; morte num golpe conta 0,1 s).

| Medida | Meta da SPEC | Redemoinho de Sangue | Muralha Viva | Martelo Trovejante | Fonte |
| --- | --- | --- | --- | --- | --- |
| Tempo para matar comum (mediana / p90) | 0,5–1 s | fatia 0,1/0,4 · campanha 0,4/1,1 | 0,1/0,1 · 0,4/2,0 | 0,1/0,3 · 0,1/1,3 | auditoria |
| Tempo para matar raro | 5–8 s | 1,2/4,0 · 2,9/7,0 | 2,6/7,4 · 3,5/7,9 | 1,3/4,4 · 2,1/4,9 | auditoria |
| Tempo para matar chefe | 30–60 s | **6,0** · 20,0 | 9,6 · 19,5 | **6,1** · 12,2 | auditoria |
| Duração do mapa (mediana) | 120–240 s | 78 · 126 | 100 · 112 | **73** · 101 | auditoria |
| Mapa médio (projeto, 10 h) | 120–240 s | 135 / 114 | 140 / 126 | 104 / 122 | `npm run balance` s1/s3 |
| Chefe médio (projeto, 10 h) | 30–60 s | 29 / 25 | 37 / 36 | 23 / 24 | `npm run balance` |
| Nível 10 | — | 0,45 h | 0,88 h | 0,68 h | auditoria, 30 h |
| Nível 30 | — | 4,7 h | 5,3 h | 3,8 h | auditoria, 30 h |
| Nível 60 | (nível 100 em 2–3 semanas) | **não chega em 30 h** (nível 50) | não chega (51) | não chega (52) | auditoria, 30 h |
| Mortes por hora | 0–1 no tier certo | 0,33 | 0,07 | 0,27 | auditoria, 30 h |
| Dreno de ouro (gasto ÷ ganho) | 80–90% | **21%** (10 h: 39% / 80%) | **16%** (94% / 91%) | **12%** (53% / 32%) | 30 h / projeto 10 h |
| Dreno de Cinza | — | 4% | 5% | 3% | auditoria, 30 h |
| Sobra na carteira em 30 h | — | 1,15 M ouro, 1.190 Pedras, 2.266 Óleos, 904 Martelos, 93 mil Cinza | 1,57 M, 1.278, 2.477, 1.000, 107 mil | 1,88 M, 1.602, 3.057, 1.245, 135 mil | auditoria |
| DPS / vida em 30 h | — | 1.270 / 2.986 | 1.401 / 2.935 | **1.916** / 2.457 | auditoria |

Curvas e becos:
- **Build dominante:** Martelo Trovejante limpa 25% mais rápido, mata chefe na metade do tempo e tem o maior DPS; a Muralha Viva quase não morre mas leva 25 min para vencer a fatia (o dobro das outras).
- **Beco sem saída:** Arauto da Ruptura (nível 44, checks vida 2.000 / DPS 650 / raio 60%) num jogo cujo conteúdo para no nível 4; o herói junta 1.529 Lascas (`ruptura-1440-cheio.png`) sem uso.
- **Curva quebrada:** nesta versão o herói passa do nível 15 com monstros nível 4; o XP continua subindo, o loot não.

**[ALTO] P6.1 Ritmo 3–10× mais rápido que a SPEC, e o simulador do projeto aprova**
- Onde: `src/data/monsters.json → scaling.hpBase: 2.42` e `bosses[].hp` (jailer 30, frost_lady 42); `scripts/balance.ts:14-20` (`mapSeconds [80, 260]`, `bossSeconds [20, 75]`, `goldDrain [0.3, 1]`).
- Evidência: tabela acima; `npm run balance` imprime "✓ dentro das metas" com dreno de 32% e chefe de 23 s.
- Por que importa: a sensação do usuário ("build inicial forte demais", playtest) e a da banca: nada resiste, então nada importa.
- Correção: (1) `balance.ts` com as metas da SPEC (`mapSeconds [120, 240]`, `bossSeconds [30, 60]`, `goldDrain [0.8, 0.9]`) e duas novas (`commonTtk [0.5, 1]`, `rareTtk [5, 8]`), lendo o tempo para matar como o `scripts/auditoria/ttk.ts`; (2) ponto de partida para iterar com a skill `arpg-balance`: `hpBase` 2,42 → 6,0, `tiers.rare.hp` 8 → 14, chefes ×4 nas zonas 1–2 (jailer 120, frost_lady 170) e os pisos dos Círculos na mesma proporção; checar mortes e personas antes de aceitar.
- Como verificar: `npm run balance` passa com as metas novas; `scripts/auditoria/ttk.ts bot 3 1 2` com chefe mediano ≥ 30 s.

**[ALTO] P6.2 Economia sem dreno e materiais aos milhares**
- Onde: `src/data/economy.json → drops.materials` (ascension 0,0025, reforge 0,002, polish 0,005 por abate), `recipes`, `vendor`.
- Evidência: 30 h: dreno de ouro 12–21%, Cinza 3–5%, 1.190–1.602 Pedras de Ascensão e 2.266–3.057 Óleos sobrando; fatia 3 h: ocioso com 41–47 Pedras sem usar.
- Por que importa: pilar 1 ("caçar loot"): se a Pedra não é rara, o Primoroso não é especial e a Bancada vira formalidade.
- Correção: ponto de partida a validar no simulador: `drops.materials.ascension` 0,0025 → 0,0006, `reforge` 0,002 → 0,0005, `polish` 0,005 → 0,0015; `recipes.temper.goldPerLevel` 60 → 250 e `ashPerLevel` 10 → 25; Reforja `growth` 0,5 → 0,8; dreno de ouro novo pela Têmpera e por um custo de "Desfazer" na lixeira; meta 80–90% no `balance.ts`.
- Como verificar: `npm run balance` com dreno ≥ 80% nas 3 builds e carteira de 30 h com menos de 50 Pedras.

**[ALTO] P6.3 A versão acaba aos 14 min (zonas 1 e 2) e o resto é espera**
- Onde: `src/data/flags.json → content.zoneLimit: 2`; Círculos "em breve"; `zones.json → ruptureBoss.level: 44`.
- Evidência: fatia vencida aos 12,8–25,4 min (veterano) e 13,5–14,6 min (ativo); nível 15–16 em 2–3 h com monstros nível 4; Arauto inalcançável.
- Por que importa: depois de 15 min não há nada para caçar nem decidir; o teste de 10 h da Fase 1 ("dá pra jogar 10 h com progressão sem travar") não é atendido pela versão entregue.
- Correção: decisão sua (pergunta 1): abrir os Círculos I–X nas zonas 1 e 2 (dados existem; `zones.json → circles`, `circleZones`) ou baixar o Arauto para o nível 12 nesta versão (checks vida 700, DPS 120, raio 30%).
- Como verificar: `scripts/auditoria/ttk.ts ativo 10 1 2` com item novo de nível de item > 4 depois de 1 h e nível de monstro subindo.

### Passo 7 — UX e qualidade de vida

| Item | Status | Evidência |
| --- | --- | --- |
| Check-in em 5 toques | **falha** | P7.2 |
| "Equipar melhorias" com critério e prévia do plano | ok | botão com contagem por espaço e lista do que entra (`frame.tsx:322-330`) |
| Dica com tier, faixa e comparação | ok, com a chave crua de P2.4 | `inventario-1440-dica.png` |
| Simulação "e se" | ok na comparação de item (DPS e vida efetiva vindos do worker) | `item.cmp` |
| Prévia de stats na árvore | ok ("Prévia: DPS ±0% · vida efetiva +4,9%") | `skills-arvore-1440-normal.png` |
| Journal completo (nada exige wiki) | parcial: só receitas; faltam fontes de drop, afixos por espaço, monstros | aba Receitas |
| Tutorial contextual | ok (guia por passos) e excessivo (3–4 avisos ao mesmo tempo) | `hud-360-combate.png` |
| Confirmação só no irreversível | ok (Reforja Têmpera 3+, desmanche temperado, excluir herói, apagar save) | `confirmar-1440-modal.png` |
| Abas liberadas pelo progresso | ok (por gatilho, decisão registrada) | `afterLab.tabs` |
| DPS, vida efetiva e tempo por mapa sempre visíveis | DPS e vida efetiva no cartão; tempo do mapa na trilha; **média por mapa só na ficha** | HUD |
| Botões ≥ 44 px no celular | parcial: HUD ok (1 alvo menor); inventário 20, Filtro 38, Opções 19, Skills 16, Personagem 14 alvos menores | `play-*.json → layout:*-360` |
| Tooltip em modal no celular | parcial: a dica desce para baixo da bolsa e exige rolar; avisos cobrem | `inventario-360-dica.png` |
| Teclado e foco | ok: atalhos I/C/T/M/F/B/R/O, Esc fecha, foco ciano visível | `styles.css:43` |
| axe-core | **não medido** (pacote não instalado; instalar é dependência nova) | plano W3.9 |
| Raridade com cor + forma | ok: ■ ◆ ★ e bordas diferentes (borda arredondada azul, dupla dourada) | `kit.tsx`, `format.ts:5` |
| Texto escalável | ok: Normal / Grande / Maior | `opcoes-1440-normal.png` |
| Reduzir efeitos | ok (tremida e pausa desligam, metade das partículas) | `arena.ts:757,1346` |

**[CRÍTICO] P7.1 Tablet em pé (761–900 px): Equipar, Vender, Desmanchar, Travar, Baú e Bancada ficam fora da tela**
- Onde: `src/ui/styles.css:565` (`.inv-dica { position: absolute; right: calc(100% + 10px) }`), `styles.css:574` (`@media (max-width: 760px)` corrige só até 760 px), `src/ui/layout.ts:18-19` (`isPortrait`: até 900 px).
- Evidência: `docs/auditoria/2026-12-10/diagnosticos/debug-768.ts` → "Equipar em −297,575 69×34 (janela 768×1024)", Playwright "element is outside of the viewport"; 3 passos do roteiro falham em 768 (`docs/auditoria/2026-12-10/logs/10-play.log`); `inventario-768-dica-diagnostico.png`.
- Por que importa: iPad, tablets Android e celulares grandes: sem clique direito, o jogador não consegue equipar à mão, vender nem levar item à Bancada (só "Equipar melhorias").
- Correção: trocar a regra para o arranjo, não para a largura: `.retrato .inv-dica, .retrato .inv-dica.dupla { position: relative; right: auto; top: auto; width: auto; max-height: none; }` e o mesmo para `.inv-dica.dupla .inv-dica-cartas`; abrir a dica como folha que sobe de baixo (modal) no `.retrato`.
- Como verificar: `tests/browser/layout.test.tsx` com 768×1024 e 820×1180 conferindo que o botão "Equipar" está dentro da janela e recebe o clique; `npx tsx scripts/auditoria/play.spec.ts 768 teste` sem falhas.

**[ALTO] P7.2 Check-in passa de 5 toques e não conta o que aconteceu**
- Onde: SPEC "Fluxo do check-in"; `ui/panels/bench.tsx` (uma forja por vez), ausência de relatório da volta (RF-27, Fase 2).
- Evidência: `scripts/auditoria/play.spec.ts checkin` (1 h depois): pontos e melhorias já tinham sido gastos pela automação; **5 toques** para uma única Ascensão (abrir Bancada, escolher item, escolher ferramenta, Usar, fechar); restavam 17 Pedras, 23 Óleos, 13 Martelos e a bolsa 60/60. Estimativa (não medida) de um check-in completo: 4 toques para limpar a bolsa + 4 para a 1ª forja + 1 por forja extra ≈ 25 toques.
- Por que importa: é a sessão típica do público-alvo (check-in de 2–5 min).
- Correção: tela de volta ("Enquanto você estava fora: 312 abates, 2 Encantados guardados, 18 vendidos, +4.200 de ouro") com 3 botões grandes: "Equipar melhorias", "Forjar o recomendado" (usa a melhor Pedra no item de maior ganho, com prévia) e "Limpar a bolsa" (aplica o filtro de novo); pontos com "Sugestão" em 1 toque.
- Como verificar: o passo `checkin` do roteiro termina com bolsa < 50, Pedras = 0 no item recomendado e ≤ 5 toques.

**[MÉDIO] P7.3 Celular: arena pequena, objetivo coberto, avisos por cima das janelas**
- Onde: `styles.css:487-489` (avisos no `.retrato`), `layout.ts` (`portraitScale`), objetivo sob o ornamento da barra.
- Evidência: `combate/360-30s.png` (sala ocupa 1/3 da altura, heroína ~20 px, "Explore Pátio em Cinza[ornamento]ereiro Ossudo"); `skills-360-normal.png` (aviso cobre a lista); aviso `tip.start` manda "siga o balão no canto de baixo" quando no celular o balão fica no topo (`styles.css:681`).
- Por que importa: no celular o jogador vê painéis, não o jogo.
- Correção: câmera do celular com escala mínima que deixe a heroína ≥ 32 px de tela; trilha das salas recolhida numa linha ("Sala 2/4 · 2 inimigos · 0:30"); objetivo acima da barra com `margin-bottom` = altura do ornamento; avisos escondidos com janela aberta (já existe para 3+, estender a todos) e `tip.start` com `touchKey`.
- Como verificar: captura `combate/360-*` com a heroína ≥ 32 px e sem texto sob a barra.

**[MÉDIO] P7.4 Ficha com número em formato errado e tempo do mapa fixo em 10 ticks/s na UI**
- Onde: `panels/character.tsx:49` (`${s.breakdown.added[k]}` → "1.5 físico"); `ui/hud.tsx:61` (`r.ticks / 10`).
- Evidência: `personagem-1440-normal.png`.
- Por que importa: a ficha mistura vírgula e ponto; o dia em que `tickRate` mudar, o relatório mente.
- Correção: `dec1()` em `character.tsx:49`; o worker manda `seconds` no `MapReport` (a UI não converte ticks).
- Como verificar: teste de componente da ficha com 1,5.

### Passo 8 — Técnica

**Arquitetura:** a UI não calcula regra de jogo: busca por fórmulas em `src/ui` só acha formatação (percentual, segundos,
largura de barra). A UI importa `sim/rng.ts` no render (`arena.ts:20`, `room.ts:1`) para efeitos visuais, o que é
aceitável. Todos os comandos passam por zod no worker (`sim.worker.ts:164-168`).
**Determinismo:** mesma seed + mesmos comandos por 10 min simulados, duas execuções → `JSON.stringify(state)` idêntico
(`scripts/auditoria/invariants.test.ts`); `Math.random`/`Date.now` ausentes em `src/sim` (lint bloqueia).
**Performance × orçamento:** ver tabela do Passo 1. Simulação com 200 monstros: 0,33 ms por tick em média, 2,6 ms no
pior (orçamento de 100 ms por tick). Aba em segundo plano: **não medido**: no Chromium sem janela a aba seguiu "visible" mesmo com outra na frente (`docs/auditoria/2026-12-10/logs/13-memoria.json`); pelo código, com a aba oculta o worker continua simulando (`setInterval` de 50 ms) e manda quadros 1×/s, mas o navegador pode espaçar os timers; medir num Chrome com janela (W3.8).
**Save:** migração v1→v5 testada; trava de aba ok; salto de relógio: o driver usa `performance.now()` (monotônico) e a
trava ignora posse com data futura (`lock.ts:31`); corrupção: P8.1 e P8.2.
**Qualidade:** 0 `any`, 0 `@ts-ignore`; números de balanceamento no código (P8.4); sem error boundary (P8.3); código morto
pequeno (`App.tsx:23-27`, `TAB_UNLOCK` mapeia cada aba para ela mesma); arte por código (`render/sprites.ts`,
`templates.ts`) ainda empacotada para zonas 3–5 e Covil.

**[CRÍTICO] P8.1 Save apagado quando nenhuma cópia é legível**
- Onde: `src/persist/save.ts:23-35` (`loadGame` devolve `file: null`), `src/worker/sim.worker.ts:137-142` (começa jogo novo e só registra o erro no log), `save.ts:55-67` (o próximo save grava por cima do `current` ilegível e, no seguinte, o backup recebe o jogo novo).
- Evidência: `scripts/auditoria/save-downgrade.ts` → `docs/auditoria/2026-12-10/logs/15-save-versao-futura.json`: herói "Original" salvo em `current` e `backup`; as duas cópias marcadas como versão 999 (o que um build antigo vê ao abrir um save novo); ao abrir, **tela de criação sem aviso**; depois de criar "Novo" e salvar, `current` e `backup` = "v5: Novo". O "Original" não existe mais.
- Por que importa: RNF-07 ("nenhum save perdido em atualização"); acontece em quem abre uma aba antiga do PWA, volta um build na Steam, ou tem as duas cópias corrompidas por disco cheio. Perda total e silenciosa.
- Correção: (1) `loadGame` distinguir "não há save" de "há save ilegível"; (2) se ilegível, mover as cópias para `quarentena-<data>` antes de qualquer gravação e mostrar tela de jogo: "Não foi possível ler seu save (versão 999, este jogo lê até a 5). Ele foi guardado. [Exportar arquivo] [Tentar de novo] [Começar outra Era]"; (3) `saveGame` nunca grava por cima de um `current` com `version > SAVE_VERSION`; (4) exportar o save em arquivo (RF-28 mínimo).
- Como verificar: `scripts/auditoria/save-downgrade.ts` termina com o "Original" ainda legível na quarentena; teste em `tests/persist/save.test.ts` com IndexedDB falso.

**[MÉDIO] P8.2 Backup usado em silêncio**
- Onde: `sim.worker.ts:142` (`reportError` → `console.warn` e log em Opções).
- Evidência: `play-*.json → corrupcao.afterCurrentCorrupt = "Salva"`; aviso só no "Log de erros" de Opções e no console.
- Por que importa: o jogador perde até 30 s de jogo sem saber por quê, e não tem motivo para exportar o save.
- Correção: aviso de jogo no canto: "Seu último save estava danificado; carregamos a cópia anterior (há N min)".
- Como verificar: estragar o `current` (roteiro `corrupcao`) mostra o aviso.

**[MÉDIO] P8.3 Sem error boundary por janela**
- Onde: `ui/App.tsx:177-188` (`TabContent`), nenhum `componentDidCatch`/`ErrorBoundary` em `src`.
- Evidência: busca no código: 0 ocorrências.
- Por que importa: um erro de render numa janela derruba o HUD inteiro (a SPEC pede "um painel quebrado não derruba o jogo").
- Correção: componente `JanelaSegura` em `kit.tsx` com `componentDidCatch` (Preact `Component`) que mostra "Esta janela falhou. [Copiar relatório]" e manda o erro para `client.pushError`.
- Como verificar: teste de componente com um painel que lança erro: o HUD continua.

**[MÉDIO] P8.4 Números de balanceamento no código**
- Onde: `sim/combat.ts:448` (área do golpe a 60%), `:454` (projétil a 80%), `:578` (lâminas que voltam a 70%), `:590` (alcance 3,5), `:894-895` (espinhos e frio em 2,5), `:809/815/846` (atraso e raio padrão dos golpes), `sim/game.ts:981` (poção a 45%), limites da sala `combat.ts:700-701,778-779` (duplicam `config.room`).
- Evidência: leitura do código; regra do `CLAUDE.md` ("nunca hardcode número de balanceamento").
- Por que importa: rebalancear exige editar código e ninguém vê esses números no simulador.
- Correção: `progression.json → combat: { splashPct: 0.6, projectilePct: 0.8, returnPct: 0.7, pullRange: 3.5, retaliateRange: 2.5, potionAtDefault: 0.45 }` validado no `schemas.ts`.
- Como verificar: `grep -nE "scalePk\(pk, 0\.[0-9]" src/sim` vazio.

**[BAIXO] P8.5 Laboratório (trapaça) ligado no build de produção com `?lab=1`**
- Onde: `src/main.tsx:50`.
- Evidência: `lab = testMode || DEV || params.get('lab') === '1'`.
- Por que importa: hoje é SSF; com ladder (Fase 3) qualquer um gera níveis e materiais.
- Correção: no build de produção, só `import.meta.env.DEV`; marcar o save como "laboratório" se usado.
- Como verificar: `vite preview` com `?lab=1` não mostra a seção.

**[BAIXO] P8.6 Segunda aba não assume sozinha quando a primeira fecha**
- Onde: `main.tsx:33-46`, `persist/lock.ts` (`ifAvailable: true`).
- Evidência: `play-*.json → normal-*.secondTabAfterFirstClosed = "continua travada (precisa recarregar)"`.
- Por que importa: o jogador fecha a aba velha e a nova fica parada até recarregar.
- Correção: depois de mostrar o aviso, chamar `navigator.locks.request('oathbrand-sim', cb)` sem `ifAvailable` e recarregar quando a posse chegar.
- Como verificar: o passo "segunda aba" do roteiro termina com "assumiu".

**[BAIXO] P8.7 PWA sem service worker; EN em 3%**
- Onde: `public/manifest.webmanifest` sem service worker; `src/i18n/en.json` com 32 de 967 chaves.
- Evidência: `scripts/auditoria/i18n-keys.mjs`; busca por `serviceWorker` vazia.
- Por que importa: RNF-06 (funcionar sem internet) e RNF-11 (pronto para EN) não atendidos; os dois são Fase 3 no plano, mas o RNF-06 vale desde já para quem instala o PWA.
- Correção: service worker com cache dos arquivos com hash do `dist` (sem biblioteca nova: 40 linhas com `caches`); EN fica para a Fase 3.
- Como verificar: Lighthouse PWA; abrir offline depois da 1ª visita.

---

## 5. Conformidade com a SPEC

| Sistema | Status | Evidência | Teste que comprova |
| --- | --- | --- | --- |
| Classes e especializações | parcial (esperado: 1 classe na Fase 1); especialização ausente (Fase 2) | `classes.json` só `warrior` | `tests/data.test.ts` |
| Skills e ranks (8 skills, 4 vagas, ranks 1–10, marcos 5 e 10) | implementado (marcos também em 2, 4, 6, 8) | `classes.json`, `skills.tsx` | `tests/sim/branches.test.ts`, `skillView.test.ts` |
| Insígnias (2 por skill, por tag) | implementado (13 tipos) | `insignias.json` | `tests/sim/insignia.test.ts` |
| Votos (keystones) | ausente (Fase 2, com a Árvore do Nível de Lenda) | — | — |
| Presets de build | parcial: 3 do Guerreiro (os 3 do design para a classe), sem etapa "subida/endgame", sem exportar | `presets.json` | `tests/sim/balance.test.ts` |
| Atributos | **divergente (aprovado)**: 1 ponto por nível valendo 5× (SPEC: 5 por nível); reset com ouro e 1 grátis | DECISOES 2026-12-09 | `tests/sim/autoAllocate.test.ts`; reset **sem teste** |
| Renome | implementado (+1 ponto de skill na 1ª vitória contra chefe) | `toast.renown` | **sem teste** |
| Nível de Lenda | parcial: conta níveis depois do 100; nada a gastar | `state.legend` | **sem teste** |
| Árvore da Brasa (pós-100) | ausente (Fase 2); **o nome foi usado na árvore da classe** (P5.1) | `pt-BR.json:348` | — |
| Itens: raridades, implícitos, afixos, tiers, item level, percentil | implementado | `items.ts`, `affixes.json` | `tests/sim/items.test.ts`, `crafting.test.ts`, auditoria |
| Filtro de loot | parcial: presets e regras por raridade/tier; sem tipo e afixo na tela (P5.2) | `filter.tsx` | `tests/sim/filter.test.ts` |
| Lixeira (desfaz 20) | implementado | `game.ts:1005-1015` | `tests/sim/game.test.ts` |
| Bolsa de materiais sem limite | implementado (carteira da Era) | `state.wallet` | `tests/sim/economy.test.ts` |
| Crafting Fase 1 (Ascensão, Reforja, Polimento, Desmanche, Têmpera) | implementado, com prévia e antes → depois | `crafting.ts`, `bench.tsx` | `tests/sim/crafting.test.ts`, `bench.test.ts`, auditoria |
| Economia e ledger (compactação, `EconomyService`) | implementado; **drenos fora da meta** (P6.2) | `economy.ts` | `tests/sim/economy.test.ts` |
| Círculos Infernais I–III | implementado na simulação, **trancado nesta versão** ("em breve") | `flags.json`, `maps.tsx` | `tests/sim/circleBoss.test.ts` |
| Ruptura (evento, Lascas, Coração, Covil) | implementado; Arauto inalcançável nesta versão | `events/rupture.ts` | `tests/sim/items.test.ts` (anel); Covil **sem teste** |
| Morte e resumo da morte | implementado (quem matou, golpe, tipo, checks que falharam) | `hud.tsx:24-43` | `tests/sim/game.test.ts` |
| Save (IndexedDB, versão, backup, migração) | implementado; **perde o save quando nada é legível** (P8.1) | `persist/` | `tests/persist/*.test.ts`; auditoria `save-downgrade.ts` |
| Trava de aba | implementado (Web Locks + reserva no localStorage) | `persist/lock.ts` | `tests/persist/lock.test.ts` |
| "Equipar melhorias" (RF-33) | implementado | `game.ts` `upgradePlan` | `tests/sim/upgrades.test.ts` |
| Proteção contra azar | implementado | `economy.json → drops.pity` | `tests/sim/onboarding.test.ts` |
| Telemetria local | implementado (20 mapas) | `state` amostras | `tests/sim/game.test.ts` |
| Busca e ordenação (RF-37) | parcial: só na bolsa | `inventory.tsx` | `tests/ui/panels/inventory.test.tsx` |
| Reset barato até 60 e 1 grátis (RF-39) | implementado | `character.tsx`, `skills.tsx` | **sem teste** |
| Aviso de check antes de entrar (RF-42) | implementado (checks na janela Mapas e espera do avanço) | `maps.tsx` | `tests/sim/game.test.ts` (`awaitChecks`) |
| Progresso offline (RF-27) | ausente (Fase 2) — ver P4.3 | — | — |
| Ponta a ponta no Playwright (SPEC "Testes") | ausente no projeto; a auditoria criou `scripts/auditoria/play.spec.ts` | — | — |
| CI | ausente | — | — |
| Orçamento de bundle | parcial: só total de 6 MB | `scripts/bundle-budget.ts` | `tests/scripts/bundleParts.test.ts` |
| Acessibilidade (cor + forma, texto escalável, reduzir efeitos, teclado) | implementado; axe-core não medido | — | `tests/browser/layout.test.tsx` (parcial) |

## 5b. Referências de satisfação, sistema de reações em cadeia e plano de juice

### 4B.1 Referências (pesquisa na web em 2026-12-10)

Custos de performance são estimativas da banca para este motor (PixiJS com pool de sprites), não medições.

| Jogo ou fonte | Técnica | Por que satisfaz | Como aplicar aqui | Custo | Link |
| --- | --- | --- | --- | --- | --- |
| "Juice It or Lose It" (Jonasson e Purho, GDC Europe 2012) | mesma mecânica, camadas somadas (partícula, tremida, som, animação) | o jogador sente resposta a cada ação | toda ação da heroína com ≥ 3 camadas; nenhuma com 1 | baixo | [GDC Vault](https://gdcvault.com/play/1016789/Juice-It-or-Lose) |
| "The Art of Screenshake" (Nijman, Vlambeer, 2013) | ~30 melhorias num shooter: tremida que decai, recuo, câmera desloca, inimigo com menos vida | peso e permanência | tremida por "trauma" acumulado (amplitude = trauma²), recuo de 1–2 px no monstro, fumaça que fica | baixo | [Game Developer](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games) |
| "Secrets of Game Feel and Juice" (Game Maker's Toolkit, 2015) | juice reforça o que o jogo é | coerência entre feedback e fantasia | no idle, o espetáculo é "ver a build trabalhar": o efeito mais forte vai para o que veio da build (Insígnia, doença) | — | [vídeo legendado](https://amara.org/v/C3BGA) |
| "Why Your Death Animation Sucks" (Berbece, GDC Europe 2015) | morte reconstruída ao vivo: antecipação, flash, partículas, tremida, som | a morte é a recompensa do golpe | morte de comum com flash de 1 quadro, "pop" e pedaços por espécie | médio | [Game Developer](https://gamedeveloper.com/design/video-understanding-why-your-game-feels-bad-and-how-to-fix-it-) |
| "Good Game Feel" (Hicks et al., DiGRA 2018) | framework empírico de "juicy design" a partir de desenvolvedores | dá vocabulário para auditar camadas | a tabela 4B.2 é o checklist por evento | — | [DiGRA](https://dl.digra.org/index.php/dl/article/view/936) |
| "Designing Game Feel. A Survey" (Pichlmair e Johansen, IEEE ToG) | três domínios: ajuste (tuning), amplificação (juicing), suporte (streamlining) | separa "quanto dura" de "como parece" e "se dá para ler" | o plano separa TTK (P6.1), efeitos (plano de juice) e legibilidade (P3.1) | — | [arXiv](https://arxiv.org/abs/2011.09201) |
| Vampire Survivors | hordas simples, gemas a cada abate, gemas fora da tela fundidas numa vermelha | recompensa contínua e leve | XP e ouro viram orbes que voam até a heroína; fora da vista, fundem | baixo | [TV Tropes](https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/VampireSurvivors) |
| Brotato | ondas curtas; "colheita" paga no fim da onda | marco claro de fim de sala | fim de sala com coleta: todo o ouro e as moedas voam juntos para a barra | baixo | [Rogueliker](https://rogueliker.com/brotato-review/) |
| Halls of Torment | Diablo + horda auto-ataque, "derreter hordas" | poder visível em massa | escalar mortes por segundo nos Círculos sem perder a leitura (P3.1) | — | [PC Gamer](https://www.pcgamer.com/games/action/halls-of-torment-review) |
| Hero Siege | relíquias de "proc" ao atacar (ex.: caveiras do Death's Scythe) | surpresa recorrente | Insígnias com proc visível e ícone que acende | baixo | [guia de relíquias](https://www.mejoress.com/hero-siegue-relics-guide/) |
| Path of Exile | Cast on Critical Strike: crítico dispara feitiço ligado | build vira máquina de gatilhos | Insígnia "ao critar, lança…" com energia e recarga | médio | [PoE Wiki](https://poewiki.net/wiki/CoC) |
| Diablo III | mortes como "sistema de efeitos"; crítico faz o monstro explodir em pedaços | a morte mostra o quão forte foi o golpe | morte por crítico estoura em pedaços; por fogo, queima | médio | [GameSpot](https://gamespot.com/6282909/) · [GamesBeat](https://gamesbeat.com/creating-corpses-making-bodies-matter-in-diablo-3/) |
| Diablo IV | Explosão de Cadáver em cadeia; ajuste posterior porque cobria a tela | cadeia que limpa o pack sozinha | explosão de cadáver como Voto/Insígnia, com limite de brilho | médio | [PC Gamer](https://www.pcgamer.com/i-cant-stop-exploding-corpses-in-diablo-4) · [GamesRadar](https://www.gamesradar.com/diablo-4-necromancer-corpse-explosions-have-finally-been-fixed-so-you-can-actually-see-the-game) |
| Last Epoch | Time Rot espalha do morto para os vizinhos (cadeia de tela) | ver a doença se alastrar | doença que espalha ao matar (sangramento, queimadura) | baixo | [Icy Veins](https://www.icy-veins.com/last-epoch/void-knight-time-rot-hammerstorm-endgame-build) |
| Torchlight: Infinite | explosões que deixam marca que aumenta as próximas | acúmulo visível | "Marca de Brasa" acumulativa que engrossa a próxima explosão | baixo | [Odealo](https://odealo.com/articles/blazing-bullet-carino-3-build-torchlight-infinite) |
| Risk of Rain 2 | coeficiente de proc (Ukulele 0,2) multiplica a chance dos gatilhos seguintes; mods limitam cadeia | cadeias longas sem explodir | coeficiente por efeito e profundidade máxima | — (regra) | [Rogue Ranker](https://rogueranker.com/risk-of-rain-2-ukulele/) · [ProcSolver](https://thunderstore.io/c/riskofrain2/p/RiskOfBrainrot/ProcSolver/) |
| Balatro | contagem que sobe com som em escala, tremida e cartas "batendo" | antecipação que cresce até o número final | contador de combo com tom subindo a cada abate | baixo | [GMTK](https://gmtk.substack.com/p/balatros-cursed-design-problem) · [análise](https://blakecrosley.com/pt-BR/guides/design/balatro) |
| Peggle | Extreme Fever: câmera lenta no último pino, efeitos empilhados, "Ode à Alegria" | celebração exagerada e rara | celebração rara (chefe, Primoroso T1, recorde de combo) | baixo | [Gamezebo](https://www.gamezebo.com/news/peggle-how-a-spark-started-a-fever/) |
| Peglin | pino crítico vale para a cadeia inteira, inclusive os já atingidos | gatilho que reavalia a cadeia | crítico no meio da cadeia fortalece os elos anteriores | baixo | [Peglin Wiki](https://peglin.wiki.gg/wiki/Critical_Peg) |
| Noita | modificadores à esquerda do feitiço, gatilhos e temporizadores | combinação emergente | Insígnias como modificadores com gatilho e ordem | médio | [Noita Wiki](https://noita.wiki.gg/wiki/Guide:_Wand_Mechanics) |
| Nuclear Throne | cada tiro: som, câmera desloca para o alvo, tremida que decai rápido | peso de cada tiro | kick de câmera de 1 px na direção do golpe da heroína | baixo | [infovore](https://infovore.org/tag/feel/) |
| Hades / Dead Cells | pausa de impacto (relatos de 2–8 quadros; números não confirmados pela Supergiant), partículas e câmera lenta de jogo de luta | o golpe "trava" no alvo | pausa de 30–60 ms no crítico e na morte de elite | baixo | [Dead Cells, Game Developer](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive) · [impact feel (UW)](https://faculty.washington.edu/zkwen/articles/lin22features.pdf) |

### 4B.3 Proposta: sistema de reações em cadeia

**Princípio:** a cadeia roda inteira na simulação (worker, RNG com seed); a arena só desenha os eventos do quadro.

1. **Dados** (`src/data/triggers.json`, schema zod em `schemas.ts`): `{ id, on, chance, icd, effect: { kind, radius, dmgPct, type, targets }, procCoef, tags }`.
   - `on`: `hit`, `crit`, `kill`, `freeze`, `ignite`, `shock`, `block`, `minionDeath`.
   - `kind`: `explode` (explosão), `arc` (salto de raio), `shards` (estilhaços de gelo), `embers` (chuva de brasas), `summon` (invocação temporária), `shockwave` (onda de choque).
2. **Simulação** (`src/sim/chains.ts`, chamado em `combat.ts` no `hitMonster` e no `kill`):
   - fila por tick (FIFO) de eventos `{ trigger, source, x, y, depth, coef, chainId }`;
   - chance efetiva = `chance × coef` do elo anterior (como o coeficiente de proc do Risk of Rain 2); o efeito herda `coef × procCoef`;
   - limites: `maxDepth` 4 (5 com o Voto "Eco"), no máximo 48 eventos de gatilho por tick (o resto vai para o tick seguinte, sem perder), recarga interna por fonte (`icd`), um monstro só é alvo de um mesmo gatilho uma vez por cadeia;
   - dano dos elos soma num evento só por alvo e tick (o número de dano agrega).
3. **Quadro:** `FrameFx { t: 'proc', kind, x, y, depth, chainId, n }` (n = elos já disparados).
4. **Render** (`render/arena.ts`, `audio/sfx.ts`):
   - pool de partículas com teto de 400 e nível de detalhe (acima de 250 vivas, metade das partículas por efeito);
   - **celebração que cresce:** contador "×N" junto da heroína quando a cadeia passa de 3 elos; número mais quente por profundidade (branco → amarelo #ffc04a → laranja #f07a24 → vermelho #b8361a); tom do som sobe 2 semitons por elo (até +12); no fim de cadeias com 6+ elos, pausa de 40 ms e tremida pequena (respeitando "reduzir efeitos").
5. **Na build** (tags existentes nas Insígnias e skills):
   - Insígnias novas: **Estilhaçar** (frio: congelado que morre lança 3 estilhaços, 40% do dano, coef 0,5); **Pira** (fogo: abate com queimadura explode em 2 casas, 35%, coef 0,4); **Arco** (raio: crítico salta para 3 alvos, 30%, coef 0,3); **Sangria Contagiosa** (físico: abate com sangramento passa 2 acúmulos aos vizinhos, coef 0,5).
   - Votos (Fase 2): **Eco** (+1 de profundidade, custo das skills ×2, como no design); **Mão Firme** desliga gatilhos de crítico (coerente com "sem crítico").
   - Afixos: amuleto "chance de explodir ao matar" (T5 3% → T1 12%); anel Primoroso "+1 de profundidade de cadeia" (só T1–T2).
   - Presets atuais: **Redemoinho de Sangue** = Sangria Contagiosa + Pira (limpa pack em cascata, fraco contra chefe isolado); **Martelo Trovejante** = Arco no crítico + choque (o salto aplica choque, que aumenta o dano do próximo salto); **Muralha Viva** = gatilho "ao bloquear: onda de choque" (Bastião na Fase 2). Fase 2: Chuva de Flechas (perfurar → estilhaços), Tempestade em Cadeia (salto que encadeia choque), Legião de Ossos (lacaio que morre explode).
6. **Testes** (fast-check em `tests/sim/chains.test.ts`):
   - para qualquer conjunto de gatilhos e monstros, profundidade ≤ `maxDepth`;
   - eventos por tick ≤ 48 e a fila termina (sem laço infinito);
   - mesma seed = mesma cadeia;
   - no banco de FPS (`scripts/auditoria/bench`, cenário "pico" com as 4 Insígnias), quadro máximo ≤ 16,7 ms com CPU 4×.

### Plano de juice (10 mudanças, em ordem de impacto)

| # | Mudança | Esforço | Arquivos |
| --- | --- | --- | --- |
| 1 | Heroína sempre legível no pico: camada acima dos próprios efeitos, contorno claro com 6+ efeitos, alfa ≤ 0,55 dos efeitos dela sobre o sprite (P3.1) | 0,5 dia | `render/arena.ts` |
| 2 | Morte de comum com "pop": flash de 1 quadro, escala 1,15 → 0 em 120 ms, 3 pedaços por espécie que ficam 2 s, som `kill` com tom aleatório ±3 semitons | 1 dia | `render/arena.ts`, `render/fxtex.ts`, `audio/sfx.ts` |
| 3 | Escalonamento por tipo: elite com aura e morte própria (20 partículas, pausa 30 ms, som grave), raro com pausa 60 ms e feixe dourado garantido, chefe com câmera lenta de 0,3 s | 1 dia | `render/arena.ts`, `audio/sfx.ts` |
| 4 | Contador de combo com tom subindo (Balatro): "×N" maior a cada 10, `kill` +1 semitom por abate na janela de 1,6 s | 0,5 dia | `render/arena.ts` (`streak`), `audio/sfx.ts` |
| 5 | Recuo de 1–2 px no monstro atingido e kick de câmera de 1 px na direção do golpe; pausa de 40 ms no crítico | 0,5 dia | `render/arena.ts` |
| 6 | Coleta no fim da sala: ouro, Cinza e Lascas voam até a barra de moedas (Brotato/Vampire Survivors) | 1 dia | `render/arena.ts`, `ui/frame.tsx` |
| 7 | Sistema de reações em cadeia (4B.3) | 1–2 semanas | `sim/chains.ts`, `sim/combat.ts`, `data/triggers.json`, `render/arena.ts` |
| 8 | Subida de nível com flash na heroína, anel de luz e "+1" sobre a cabeça | 0,5 dia | `render/arena.ts` |
| 9 | Forja com T1 tirado: pausa, flash dourado e som próprio; Primoroso novo com fanfarra curta | 0,5 dia | `ui/panels/bench.tsx`, `audio/sfx.ts` |
| 10 | Áudio com limite global de 12 vozes e prioridade (chefe > drop > abate > acerto), som de "melhor que o equipado" | 0,5 dia | `audio/sfx.ts` |

## 6. Galeria

Tudo em `docs/auditoria/2026-12-10/screens/` (`<tela>-<largura>-<estado>.png`; larguras 360, 768, 1024, 1440).

- Abertura e criação: [criar-1440-vazio](screens/criar-1440-vazio.png), [criar-360-vazio](screens/criar-360-vazio.png), [abertura-1440-carregando](screens/abertura-1440-carregando.png), [hud-1440-carregando](screens/hud-1440-carregando.png)
- HUD e arena: [hud-1440-inicio](screens/hud-1440-inicio.png), [hud-1440-combate](screens/hud-1440-combate.png), [hud-1440-primeiro-drop](screens/hud-1440-primeiro-drop.png), [hud-1440-cheio](screens/hud-1440-cheio.png), [hud-1440-nome-longo](screens/hud-1440-nome-longo.png), [hud-360-combate](screens/hud-360-combate.png), [hud-768-combate](screens/hud-768-combate.png), [hud-1024-combate](screens/hud-1024-combate.png)
- Inventário: [inventario-1440-dica](screens/inventario-1440-dica.png), [inventario-1440-cheio](screens/inventario-1440-cheio.png), [inventario-1440-erro](screens/inventario-1440-erro.png), [inventario-360-dica](screens/inventario-360-dica.png), [inventario-768-dica-diagnostico](screens/inventario-768-dica-diagnostico.png), [lixeira-1440-com-itens](screens/lixeira-1440-com-itens.png), [materiais-1440-normal](screens/materiais-1440-normal.png), [bau-1440-vazio](screens/bau-1440-vazio.png)
- Bancada: [bancada-1440-item](screens/bancada-1440-item.png), [bancada-1440-polimento](screens/bancada-1440-polimento.png), [bancada-1440-tempera](screens/bancada-1440-tempera.png), [bancada-1440-ascensao](screens/bancada-1440-ascensao.png), [bancada-1440-reforja](screens/bancada-1440-reforja.png), [bancada-mercador-1440-normal](screens/bancada-mercador-1440-normal.png), [bancada-receitas-1440-normal](screens/bancada-receitas-1440-normal.png), [bancada-360-ascensao](screens/bancada-360-ascensao.png)
- Build: [personagem-1440-normal](screens/personagem-1440-normal.png), [personagem-1440-nome-longo](screens/personagem-1440-nome-longo.png), [skills-1440-normal](screens/skills-1440-normal.png), [skills-arvore-1440-normal](screens/skills-arvore-1440-normal.png), [skills-ia-1440-normal](screens/skills-ia-1440-normal.png), [skills-360-normal](screens/skills-360-normal.png)
- Sistemas: [filtro-1440-personalizado](screens/filtro-1440-personalizado.png), [mapas-1440-cheio](screens/mapas-1440-cheio.png), [ruptura-1440-cheio](screens/ruptura-1440-cheio.png), [opcoes-1440-normal](screens/opcoes-1440-normal.png)
- Erro e morte: [morte-1440-erro](screens/morte-1440-erro.png), [confirmar-1440-modal](screens/confirmar-1440-modal.png), [segunda-aba-1440-erro](screens/segunda-aba-1440-erro.png), [save-1440-current-corrompido](screens/save-1440-current-corrompido.png), [save-1440-tudo-corrompido](screens/save-1440-tudo-corrompido.png), [save-1440-versao-futura](screens/save-1440-versao-futura.png)
- Check-in: [checkin-1440-volta](screens/checkin-1440-volta.png), [checkin-1440-feito](screens/checkin-1440-feito.png)
- Combate em tempo real (60 s): [docs/auditoria/2026-12-10/screens/combate/](screens/combate/) (`1440-00s` a `1440-58s`, `360-00s` a `360-54s`)
- FPS: [fps-horda-cpu1x](screens/fps-horda-cpu1x.png), [fps-pico-cpu1x](screens/fps-pico-cpu1x.png), [fps-pico-cpu4x](screens/fps-pico-cpu4x.png)
- Mock: [mock-abertura-1440](screens/mock-abertura-1440.png), [mock-abertura-360](screens/mock-abertura-360.png)

## 7. Redesign das 5 piores telas

Paleta da SPEC usada em todas: pedra `#1b1424 #2e2440 #4a3d5c #6e5f80 #9a8aa6`; fogo `#6a1a10 #b8361a #f07a24 #ffc04a
#fff2b0`; raridade `#e8e8e8 #5a8cff #ffd84a`; violeta das runas `#c07af0`. Molduras: a `janela.png` (ferro com cantos de
bronze) e a `celula.png` que o jogo já tem. Tipografia: Jacquard 12 em múltiplos de 12 px só em títulos de tela,
Alegreya SC em rótulos e botões, Alegreya no texto, uma fonte pixel tabular nos números.

1. **Abertura e escolha do herói** (Cara de IA 8 → alvo 2). Referência: tela de título e "Load" de Chrono Trigger (herói
   grande, menu numa janela de borda única), seleção de personagem do Hero Siege. Layout: esquerda com logo (Jacquard 96 px,
   `#f07a24` com sombra `#6a1a10` de 4 px, sem brilho difuso), Era e dia, heroína 3× num pedestal de brasa; direita com a
   janela de ferro e os heróis da Era (retrato na célula, nome Alegreya SC 20 px `#e8dcc4`, "parou no Salão da Geada" com a
   zona em `#ffc04a`, nível em Jacquard), vaga livre tracejada, nome como placa gravada (`#0f0b14`, borda `#4a3d5c`, foco em
   `#4a7ae0`) e "Despertar" de ferro em brasa (`#b8361a`, luz `#f07a24`, sombra `#6a1a10`, 48 px). Fundo: tijolo em fiada
   `#2e2440` com rejunte `#1b1424`. **Mock:** `docs/auditoria/2026-12-10/mocks/abertura.html`.
2. **Opções** (8 → 2). Referência: menu "Config" de Chrono Trigger (cada opção uma linha com ícone e estado em
   pixel). Layout: 3 seções em pergaminho escurecido (`#2e2440` com borda de couro `#4a3d5c`): Jogo (critério de
   "Equipar melhorias" como 3 botões de ferro; automações como chave de ferro com brasa acesa `#f07a24`/apagada `#4a3d5c`),
   Tela (tamanho do texto 3 botões, "Reduzir tremidas", números de dano 3 botões), Som (3 trilhos de corrente com losango
   de bronze, passos de 10%, valor em pixel `#ffc04a`), e um bloco "Save" com selo de cera (último save, Salvar, Exportar,
   Apagar em vermelho `#b8361a` com confirmação). Nenhum controle nativo.
3. **Filtro de loot** (7 → 3). Referência: filtro do Torchlight: Infinite (regras como cartas) e o inventário do PoE
   (ícones de tipo). Layout: 4 presets como cartas de couro com ícone (saco, balança, punho, pena) e a regra principal
   numa frase; regras do personalizado como "Se [ícone de raridade] [ícone de tipo] com [afixo] T≤[n] → [Guardar | Vender | Desmanchar]", cada
   peça um botão de ferro com ícone pixel do jogo (baú, moeda de ouro, Cinza Arcana); prévia "nos últimos 20 drops: 3 guardados, 12 vendidos, 5 desmanchados"
   vinda do worker.
4. **Lixeira, Materiais e Baú da Era** (8 → 3). Referência: cofre e bolsa de materiais do PoE e do Hero Siege. Materiais
   em grade de células 64 px com o ícone do material, a quantidade em pixel no canto (`#ffc04a`) e a dica "de onde vem /
   para que serve"; Lixeira como grade de 20 células com o item apagado (alfa 0,5), o que rendeu embaixo e "Desfazer" no
   toque; Baú com abas como lombadas de livro e a grade de 60.
5. **Personagem** (6 → 3). Referência: painel de personagem do Torchlight II (retrato, atributos com botão "+" grande e
   o efeito ao lado) e a folha de status de Chrono Trigger. Layout: retrato da heroína 2× à esquerda; 4 atributos como
   medalhões de bronze com "+" de 44 px e o ganho do próximo ponto em verde; abaixo, 3 blocos (Ataque, Defesa, Ritmo) com
   no máximo 6 números grandes cada, em fonte pixel, e o resto num "Detalhes" recolhido; resistências como 3 escudos
   coloridos (fogo `#f07a24`, frio `#8ab8ff`, raio `#ffc04a`) com a penalidade do Círculo riscada.

## 8. Plano de correção em 3 ondas

### Onda 1 — rápidas (< 1 h cada)

| # | Item | Esforço | Arquivos | Destrava |
| --- | --- | --- | --- | --- |
| W1.1 | Dica do item no tablet em pé (P7.1) + teste 768×1024 e 820×1180 | 45 min | `ui/styles.css:565-574`, `tests/browser/layout.test.tsx` | equipar à mão no tablet |
| W1.2 | 21 nomes de Encantado + teste (P2.4) | 45 min | `i18n/pt-BR.json`, `i18n/en.json`, `tests/ui/format.test.ts` | itens sem chave crua |
| W1.3 | Metas da SPEC no `balance.ts` + tempo para matar comum/raro (P6.1) | 50 min | `scripts/balance.ts`, `src/sim/headless.ts` | simulador passa a acusar o ritmo |
| W1.4 | Orçamento do download inicial (3 MB) no build (Passo 1) | 20 min | `scripts/bundle-budget.ts` | regressão de tamanho barrada |
| W1.5 | `.gitattributes` para snapshots e chave duplicada em `zones.json` | 15 min | `.gitattributes`, `src/data/zones.json:16`, `tests/data.test.ts` | árvore limpa depois do `npm test` |
| W1.6 | Decimal da ficha e segundos do relatório vindos do worker (P7.4) | 30 min | `panels/character.tsx:49`, `ui/hud.tsx:61`, `sim/game.ts` | números consistentes |
| W1.7 | Aviso `tip.start` por dispositivo (P7.3) | 15 min | `i18n/pt-BR.json:810`, `ui/hud.tsx` | texto certo no celular |
| W1.8 | Laboratório só em desenvolvimento (P8.5) | 10 min | `main.tsx:50` | nada de trapaça no build |
| W1.9 | Materiais com ícone (P2.2, parte) e cadeado pixel (P2.5) | 50 min | `ui/kit.tsx:133,197-210`, `assets/glyphs/` | duas telas menos genéricas |
| W1.10 | Barra da Ruptura com Corações forjáveis | 20 min | `panels/league.tsx:29` | leitura certa da meta |
| W1.11 | Apagar `TAB_UNLOCK` identidade | 10 min | `ui/App.tsx:23-27` | código morto |
| W1.12 | CI mínimo (typecheck, lint, test, build, balance curto) | 45 min | `.github/workflows/ci.yml`, `docs/ARQUITETURA.md` | portão para tudo o que vem |

### Onda 2 — médias (até 1 dia cada)

| # | Item | Esforço | Arquivos | Destrava |
| --- | --- | --- | --- | --- |
| W2.1 | Save ilegível em quarentena + tela de aviso + exportar (P8.1) | 1 dia | `persist/save.ts`, `worker/sim.worker.ts`, `ui/App.tsx` | fim da perda de save |
| W2.2 | Aviso visível de backup usado (P8.2) | 2 h | `worker/sim.worker.ts`, `ui/hud.tsx` | jogador sabe o que perdeu |
| W2.3 | Error boundary por janela (P8.3) | 3 h | `ui/kit.tsx`, `ui/App.tsx` | painel quebrado não derruba o jogo |
| W2.4 | Ritmo: vida de monstros e chefes com o simulador e as personas (P6.1) | 1 dia | `data/monsters.json`, `data/zones.json` | combate com peso |
| W2.5 | Economia: drops de material e drenos (P6.2) | 1 dia | `data/economy.json` | Pedra e Primoroso voltam a ser raros |
| W2.6 | Legibilidade do pico: camada da heroína, limite de "BLQ", avisos e cartão de morte fora da arena (P3.1) | 1 dia | `render/arena.ts`, `render/numbers.ts`, `ui/styles.css`, `ui/hud.tsx` | espetáculo legível |
| W2.7 | Kit de controles de jogo e fontes únicas (P2.2, P2.3) | 1 dia | `ui/kit.tsx`, `ui/styles.css`, painéis | fim dos controles nativos |
| W2.8 | Abertura nova a partir do mock (P2.1) | 1 dia | `ui/App.tsx`, `ui/panels/character.tsx`, `ui/styles.css` | primeira impressão |
| W2.9 | Elite com aura, morte por tipo e plano de juice 2–5 e 8–10 (P3.2, P4B.1) | 1 dia cada bloco | `render/arena.ts`, `audio/sfx.ts` | cada abate pesa |
| W2.10 | Check-in em 5 toques: tela de volta, "Forjar o recomendado", "Limpar a bolsa" (P7.2, P4.4) | 1 dia | `sim/game.ts`, `bridge/snapshots.ts`, `ui/` | sessão curta de verdade |
| W2.11 | Celular: arena maior, trilha em uma linha, objetivo livre, avisos recolhidos (P7.3) | 1 dia | `ui/layout.ts`, `ui/styles.css`, `ui/frame.tsx` | jogar em pé |
| W2.12 | Cobertura de UI ≥ 70% e limites no Vitest (Passo 0) | 1 dia | `tests/ui/panels/*`, `vitest.config.ts` | refatorar telas sem medo |
| W2.13 | Números do combate para `data/` (P8.4) | 0,5 dia | `sim/combat.ts`, `sim/game.ts`, `data/progression.json`, `data/schemas.ts` | balancear sem código |
| W2.14 | Filtro com tipo e afixo (P5.2) | 0,5 dia | `panels/filter.tsx` | RF-12 completo |
| W2.15 | Download inicial < 3 MB: atlas sob demanda, janelas em `import()` (Passo 1) | 1 dia | `render/zoneArt.ts`, `ui/App.tsx`, `vite.config.ts` | < 3 s no 4G |
| W2.16 | Segunda aba assume sozinha (P8.6) | 2 h | `main.tsx`, `persist/lock.ts` | menos "travado" |
| W2.17 | Renomear "Árvore da Brasa" da classe e "Exilado" (P5.1) | 2 h | `i18n/*.json`, `data/items.json` (só nomes) | glossário limpo para a Fase 2 |

### Onda 3 — estruturais

| # | Item | Esforço | Arquivos | Destrava |
| --- | --- | --- | --- | --- |
| W3.1 | Conteúdo depois dos 15 min: abrir Círculos I–X nas zonas 1–2 ou Arauto alcançável (P6.3) | 3–5 dias | `data/flags.json`, `data/zones.json`, `sim/game.ts`, `ui/panels/maps.tsx` | 10 h de jogo na versão |
| W3.2 | Sistema de reações em cadeia (4B.3) | 1–2 semanas | `sim/chains.ts`, `sim/combat.ts`, `data/triggers.json`, `render/arena.ts`, `audio/sfx.ts` | satisfação de assistir |
| W3.3 | Progresso offline mínimo + relatório da volta (P4.3) | 3–4 dias | `worker/sim.worker.ts`, `sim/game.ts`, `ui/` | o idle vale a pena |
| W3.4 | Automação para quem está ausente (P4.3) | 2 dias | `sim/onboarding.ts`, `data/onboarding.json` | progresso sem cliques |
| W3.5 | Redesign das telas secundárias (seção 7: Opções, Filtro, Lixeira/Materiais/Baú, Personagem, morte, modal, trava) | 1 semana | `ui/panels/*`, `ui/kit.tsx` | cara de jogo em todas as telas |
| W3.6 | `docs/SPEC.md` consolidado (heroína A1, luz, atributos, orçamento, glossário) (P3.3) | 1 dia | `docs/` | uma fonte da verdade |
| W3.7 | Service worker do PWA (P8.7) | 2 dias | `public/`, `main.tsx` | jogar offline |
| W3.8 | Medir em notebook com GPU integrada e celular intermediário (FPS, RAM) | 0,5 dia + aparelhos | `scripts/auditoria/bench`, `scripts/auditoria/perf-mem.ts` | metas RNF-03/04 confirmadas |
| W3.9 | axe-core e vídeo no roteiro de ponta a ponta (precisa aprovar dependências) | 0,5 dia | `package.json`, `scripts/auditoria/play.spec.ts` → `tests/e2e/` | Playwright da SPEC no CI |
| W3.10 | Kit HD do Covil da Ruptura (P3.4) | 2–3 dias | `art/prompts/`, `src/assets/rooms/` | recompensa com cara de recompensa |

## 8b. Roteiro de to-dos

Lista para marcar, na ordem sugerida (cada item aponta o problema e o item do plano).

**Antes de qualquer coisa (proteger o jogador)**
- [ ] Save ilegível vai para quarentena, com tela de aviso e exportar (P8.1 · W2.1)
- [ ] Dica do item dentro da tela no tablet em pé + teste 768/820 (P7.1 · W1.1)
- [ ] 21 nomes de Encantado + teste de textos (P2.4 · W1.2)
- [ ] CI mínimo rodando typecheck, lint, testes, build e balance curto (W1.12)

**Medir certo antes de mexer em números**
- [ ] `balance.ts` com as metas da SPEC e tempo para matar por tipo (P6.1 · W1.3)
- [ ] Orçamento do download inicial no build (W1.4)
- [ ] Responder as perguntas 1, 2, 3 e 6 da seção 9

**Balanceamento e conteúdo**
- [ ] Vida de monstros e chefes até as metas (P6.1 · W2.4)
- [ ] Drops de material e drenos de ouro e Cinza (P6.2 · W2.5)
- [ ] Conteúdo depois dos 15 min (P6.3 · W3.1)
- [ ] Automação para quem está ausente (P4.3 · W3.4)

**Sensação de jogo**
- [ ] Heroína legível no pico, avisos e cartão de morte fora da arena (P3.1 · W2.6)
- [ ] Morte com "pop", escalonamento por tipo e elite com aura (P4B.1, P3.2 · W2.9)
- [ ] Contador de combo com tom subindo e recuo no acerto (plano de juice 4 e 5)
- [ ] Sistema de reações em cadeia (W3.2)

**Telas**
- [ ] Kit de controles de jogo e fontes únicas (P2.2, P2.3 · W2.7)
- [ ] Abertura nova (P2.1 · W2.8)
- [ ] Check-in em 5 toques com tela de volta (P7.2 · W2.10)
- [ ] Celular: arena maior e HUD enxuto (P7.3 · W2.11)
- [ ] Opções, Filtro, Lixeira/Materiais/Baú e Personagem redesenhados (seção 7 · W3.5)

**Qualidade e plataforma**
- [ ] Error boundary por janela (P8.3 · W2.3)
- [ ] Cobertura de UI ≥ 70% (W2.12)
- [ ] Números do combate em `data/` (P8.4 · W2.13)
- [ ] Download inicial < 3 MB (W2.15)
- [ ] Rápidas restantes: W1.5 a W1.11
- [ ] `docs/SPEC.md` consolidado (W3.6)
- [ ] Medir GPU integrada e celular (W3.8)

## 9. Perguntas em aberto

1. Para a versão ter mais que 15 min: abrir os Círculos I–X nas zonas 1 e 2 (proposta do playtest), baixar o Arauto da Ruptura para o nível desta versão, ou abrir a zona 3?
2. As metas de ritmo continuam as da SPEC (chefe 30–60 s, mapa 2–4 min, dreno 80–90%) ou o simulador do projeto (chefe 20–75 s, mapa 80–260 s, dreno ≥ 30%) passa a ser a meta oficial?
3. Progresso offline (RF-27) entra antes da Fase 2, ao menos como estimativa com relatório da volta?
4. Com a aba escondida ou sem comando por 2 mapas, a automação pode gastar pontos e equipar sozinha mesmo antes de o guia liberar?
5. A heroína A1 (sem ciano) e a luz lisa das salas HD viram oficiais na SPEC?
6. Orçamento de download inicial: 2 MB (prompt), 3 MB (DECISOES) ou só o total de 6 MB?
7. Posso adicionar `axe-core` e baixar o ffmpeg do Playwright na próxima auditoria (vídeo e acessibilidade)?
8. Os nomes "Árvore da Brasa" (para a árvore da classe), "Exilado" e "Raro" (monstro) mudam agora ou ficam para a Fase 2?
9. Quer que eu crie `docs/SPEC.md` consolidando design + decisões?
10. O laboratório deve sumir do build de produção ou continuar com `?lab=1` para testes do usuário?

## 10. Comparação com a avaliação anterior

Não havia `docs/AUDITORIA.md`. A referência mais próxima é o teste jogando de 2026-12-09 (`docs/playtest-2026-12-09.md`):

| Item do teste anterior | Hoje |
| --- | --- |
| Desequipar sem botão / comando recusado em silêncio | **melhorou**: "Desequipar" existe e o erro vira aviso ("Inventário cheio" em `inventario-*-erro.png`) — mas o painel some em 761–900 px (P7.1) |
| Objetivo apontava para conteúdo trancado | **melhorou**: "Campanha desta versão vencida. Fortaleça o herói…" |
| Menu sem selos | **melhorou**: selos vindos do worker |
| Versão acaba em 15 min, nada muda por horas | **igual** (13,5–14,6 min; nível 15 com monstros nível 4) |
| Build inicial forte demais, 0 mortes | **igual** (0–0,67 mortes/h; chefe em 6 s) |
| Ruptura sem saída (Arauto 44) | **igual** (1.529 Lascas paradas no estado cheio) |
| Recursos parados (25 mil de ouro, 29 Óleos…) | **igual, maior na campanha** (1,1–1,9 M de ouro e milhares de materiais em 30 h) |
| Bolsa enche de lixo | **igual** para quem não clica (60/60 em 3 h) |
| Tela inicial é formulário | **igual** (P2.1) |
| Zona 2 com arte antiga (círculos roxos) | **melhorou** no Salão (kit HD); **igual** no Covil da Ruptura (P3.4) |
| Ícone de Opções escuro | **igual** (engrenagem ainda escura no menu) |
| Download inicial 2,58 MB (PROGRESSO, zona 2) | **piorou**: 3,23 MB |
| Avanço automático ignorava checks | **melhorou**: espera os checks (`awaitChecks`) |

---

## Comandos executados

| # | Comando | Resultado |
| --- | --- | --- |
| 1 | `npm ci` | ok (31,6 s, 0 vulnerabilidades) |
| 2 | `npm run typecheck` | ok |
| 3 | `npm run lint` | ok, 0 avisos |
| 4 | `npx vitest run --project unit --coverage …` | 388/388; cobertura 78,1% (sim 88,2%, UI 44,2%); **regravou 3 snapshots com LF (restaurados com `git checkout`)** |
| 5 | `npm run build` | ok; download inicial 3.231,8 KB |
| 6 | `CI=true npx vitest run --project browser tests/browser/layout.test.tsx` | 6/6 |
| 7 | `npm run test:browser` | **cancelado** (a vitrine grava em `art/raw/`) |
| 8 | `npx tsx scripts/balance.ts 10 1 all` e `… 10 3 all` | "dentro das metas" para as 3 builds (metas frouxas, P6.1) |
| 9 | `bash scripts/auditoria/run-sims.sh` (`scripts/auditoria/ttk.ts`, 12 rodadas) | ok; resumo em `docs/auditoria/2026-12-10/logs/08-sim-resumo.txt` |
| 10 | `node scripts/auditoria/i18n-keys.mjs` | 0 chaves literais ausentes; EN 3% |
| 11 | `npx tsx scripts/auditoria/play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao` | 3 falhas, todas em 768 px (P7.1); 0 erros de console; mais 4 avisos do próprio roteiro ("janela Ruptura não está no menu": a aba só abre depois do Salão, esperado). A 1ª execução parou ao pedir vídeo (ffmpeg ausente) e foi refeita sem vídeo |
| 12 | `npx tsx docs/auditoria/2026-12-10/diagnosticos/debug-768.ts` | botão "Equipar" em x = −297 |
| 13 | `npx vitest run --config scripts/auditoria/vitest.config.ts` | 9 passam, 1 falha (P2.4) |
| 14 | `npx tsx scripts/auditoria/save-downgrade.ts` | save "Original" apagado (P8.1) |
| 15 | `npx tsx scripts/auditoria/bench/run.ts` | 6 cenários sem erro de jogo (1 aviso 404 do favicon da página do banco) |
| 16 | `npx tsx scripts/auditoria/perf-mem.ts 10` | 10 min: aba 267 MB, GPU 148 MB, FPS 144 (limite do monitor), sem crescimento depois do minuto 3; segundo plano não medido (a aba seguiu "visible") |
| 17 | `npx tsx scripts/auditoria/mock-shot.ts` | capturas do mock |
| 18 | `npx tsx docs/auditoria/2026-12-10/diagnosticos/ruptura-cedo.ts` | hipótese descartada (aviso da Ruptura só depois da aba) |
