# Quadro de frentes

Pedido do usuário em 2026-12-10: "vamos passar a controlar por aqui... você é tipo o chefe, analisa o que precisa
ajustar e delega pra outras num fluxo organizado".

- **Coordenação:** a sessão "Auditoria de protótipo IDLE ARPG" (`local_26e0983a-1529-4a4f-afe9-0c65bccd95e2`,
  branch `claude/idle-arpg-prototype-audit-5f2def`). Ela analisa, delega, confere e integra; não escreve código do
  jogo. Só ela edita este quadro.
- **Regras de branch e integração:** `docs/FLUXO-GIT.md`.
- **Evidências e prioridades:** `docs/auditoria/2026-12-10-diversao/DIVERSAO.md` e `ADENDO-unicos-loja-pocoes.md`.
- **Como as frentes trabalham:**
  - cada frente é uma sessão numa worktree própria;
  - cada parte termina com commit no seu branch e um relatório para a coordenação;
  - a coordenação revisa, faz o rebase quando precisa e integra com `node scripts/git/integrar.mjs`;
  - as frentes não integram no `master` sozinhas.

## Frentes

| # | Frente | Itens (achados) | Arquivos principais | Depende de | Sessão / branch | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| F0a | Telas e identidade (atmosfera, ícones) | itens 4, 7 e 10 do PROGRESSO | `src/ui`, `src/render/atmosphere.ts`, `room.ts`, `src/assets` | — | Idle ARPG browser game; ícones de talento em `claude/f0a-icones` | **feita e integrada**: atmosfera e ícones de skill até `40bc227`; 20 ícones de talento e 4 glifos refeitos em `cf39d7b` |
| F0b | Skills novas do Guerreiro | S2, D7 | `combat.ts`, `skills.ts`, `slots.ts`, `arena.ts`, `classes.json`, `presets.json`, save | — | Mais variedade de skills do Guerreiro, na pasta principal (fluxo antigo) | **feita**: `87ee534` e `bdefd73` no `master` (488 testes) |
| F1 | Economia, objetivo e lojinha | D3, D4, D5, lojinha (adendo, seção 2) | `economy.ts`, `economy.json`, `events.json`, `src/sim/events/`, `snapshot.ts` (objetivo), Mercador da Bancada | — | F1: Economia, objetivo e lojinha (`local_8bb2f0bd-4b54-4d98-b4a8-987743b03752`), `claude/f1-economia-2b8bf0` | parte 12 **integrada** (`d8a1f12`, Cinza no fim de 10 h 25–1.448); agora o **mapa 1** (P0: HUD explica o que falta; Pátio de 8 a 12 min); depois ouro parado e desmanche |
| F2 | Especificação de únicos e gatilhos (só documento; entregue em `cc19baf`, trocando o nome para Abrasado) | S3, D9, únicos (adendo, seção 1) | `docs/` | — | F2: Especificação de únicos e gatilhos (`local_f8da6b2a-f4d9-4ba3-8bad-48a496c7531d`), `claude/f2-spec-unicos-da7a14` | em andamento |
| F3 | Legibilidade e peso dos golpes | P3.1 da 1ª auditoria; crítico, elite e raro | `src/render`, `src/audio` | — | F3: Efeitos e legibilidade da arena (`local_38583a47-32dd-45e6-9434-e5cd1e62196c`), `claude/f3-efeitos-eb7c22` | integrada até a parte 6; **parte 7 aberta**: explosões da cadeia em pixel art (FLUX local), números juntos por alvo, heroína legível no pico |
| F4 | Combate: A poções e balanceamento → B gatilhos e horda → C variedade (regra por Círculo, golpes de chefe, doenças na heroína e Antídoto) | P1, P2 (poções), S1, S3, S4, D1 | `combat.ts`, `stats.ts`, `zones.json`, `monsters.json`, `config.json` | parte A (poções e balanceamento pós-skills) livre; parte B (gatilhos e horda) espera a spec F2 aprovada | F4: Combate, parte A (`local_f6434767-e9dc-4713-ad54-607be43f3a28`), `claude/admiring-taussig-9b603d` | A, B e presente **integrados**; a medida dos abates em massa estava quebrada (corrigida em `f651ade`; a meta já era batida, ~3 por mapa de 30 a 60 min); parte C: regra por Círculo, golpes de chefe, doenças |
| F5 | Únicos (implementação) | D9, S3, D2 | `items.ts`, `loot.ts`, `uniques.json`, `stats.ts`, ícones | gatilhos da F4 (nome Abrasado e Fase 1 decididos) | F5: Itens únicos Abrasados (`local_34453eb2-d9f1-4e1b-a7ab-d9741182683d`), `claude/f5-abrasados-ed9054` | integrada (`2319213`); agora **implícitos por base** (arma com resistência) e diluição dos pools; depois as regras do **Crisol** |
| F6 | Fervor do mapa (Fase 1; a bênção de 1 entre 3 ficou para a Fase 2); salas variadas (rebase para o save 16); depois a **sala de enxame** (2026-12-11) | D2, D8 | `zones.json`, `game.ts`, janela Mapas | F4 parte B (densidade) e F1 integradas | F6: Fervor do mapa (`local_6ff2e0d9-0af9-4150-8de0-86178880e30e`), `claude/f6-fervor-dec654` | integrada; agora **proposta de salas variadas** (`docs/proposta-salas.md`, sem código) |
| F8 | Arte e identidade: abertura (parte 4), lâmina das Lâminas Espectrais, marca em brasa no chão (parte 3) | identidade visual, P2.x da 1ª auditoria, pendência da F0b | tela de abertura em `src/ui`, `src/assets`, `art/prompts`; parte 3 em `room.ts` e `arena.ts` | parte 3 liberada (F0a no master); combina `arena.ts` com a F3 | F8: Arte e identidade (`local_819ed5cd-6ace-4f08-8fd2-ca47db8d938a`), `claude/f8-arte-identidade-d1d016` | lâmina, marca e os 4 emblemas de atributo **integrados** (`0d3aa21`); abertura (`072bf29`) espera a base da F10 |
| F10 | Interface nova (UI/UX) pela estrutura aprovada: base (fontes, avisos, acessibilidade da F9), Tela do Herói, Equipamento como o esqueleto; depois as outras telas, uma por vez, com aprovação do usuário | `UI.md` e `prototipo-equipamento/` em `docs/auditoria/2026-12-10-ui/` | `src/ui`, `styles.css`, `App.tsx` | — | F10: Interface nova (`local_0886d554-b761-4e69-899b-80e6457230c3`), `claude/f10-interface-a49259` | Equipamento e Atributos integrados; **Skills pronta** (falta P0: ponto sem destino e bolsa); Talentos **em espera** pela árvore nova da F11 |
| F10b | Interface nova: Bancada (forja) e Mercador | esqueletos aprovados | painéis próprios | F10 (arquivos compartilhados) | F10b (`local_50a67c4d-095a-4fe8-b3ae-6fa7f800572a`), porta 5181 | Bancada integrada; **Mercador** retomado; depois a tela do Crisol (esqueleto em aprovação) |
| F10c | Interface nova: Mapas, Filtro e Opções | esqueletos aprovados | painéis próprios | F10 (arquivos compartilhados) | F10c (`local_343ab119-d143-4728-9da3-32ebdcc20fba`), porta 5182 | Mapas aprovado; rebase com conflito de código (App, heroScreen, styles) devolvido à F10c; depois Filtro e Opções |
| F11 | Escala: árvore de 60 a 80 nós, Votos, curva de poder; alavanca (a) vida dos monstros a partir do nível ~15; depois o **gatilho cedo** na árvore (2026-12-11) | `docs/analise-teste-2026-12-10.md` item 4 | `classes.json`, `skills.ts`, `stats.ts`, `scripts/escala.ts` | F5 (afixos) | F11: Escala (`local_1a253a2a-61e9-492b-bf18-af7446abbafd`), `claude/f11-escala…` | **proposta** da árvore e medida da curva; para antes de código, esqueleto de Talentos novo |
| F13 | Insígnias: famílias, regras em palavras, dependências e prévia em três números (simulação) | `docs/analise-insignias-2026-12-11.md` (A–D) | `insignias.json`, `skills.ts`, `snapshot.ts`, `game.ts` (setInsignia) | F11 (mexe em `skills.ts`) | F13 (sessão nova) | aberta 2026-12-11; tela pela F10 depois do esqueleto aprovado; prateleira (E) na F1; efeitos (F) na F3b |
| F9 | Acessibilidade (entra na F10): contraste, alvo dos "+", atalhos de uma tecla, movimento reduzido, regiões, foco do Fechar | A1–A6 de `docs/auditoria/2026-12-10-acessibilidade/ACESSIBILIDADE.md` | `src/ui`, `styles.css`, `App.tsx`, `skills.tsx` | F0a integrada (`styles.css`, `frame.tsx`) | — | aguardando |
| F7 | Fechar a Fase 1 | download < 3 MB, P8.4, revisão | vários | todas | — | fim |
| R | Reauditoria e nova medição de diversão | comparação com 2026-12-10 | `docs/auditoria/2026-12-10-reauditoria/` | F0a e F0b integradas (ok) | Reauditoria completa do master (`local_034d6680-504f-4b00-9566-59ed66f89fd6`), `claude/determined-morse-0df8db` | **feita** e integrada (`b5f23e4`, `docs/auditoria/2026-12-10-reauditoria/`); a F1 ficou para a próxima rodada |

## Combinado com o usuário

- Quando a interface nova fechar uma versão de testes jogável (todas as telas aprovadas implementadas no master, testes verdes), avisar o
  usuário para testar e validar tudo no jogo (pedido de 2026-12-10: "Assim que fechar uma versão de testes com a interface nova me avise").

## Decisões que esperam o usuário

- **Som e música (polimento final)** (2026-12-11), análise em `docs/analise-som-musica-2026-12-11.md`: ACE-Step local (grátis, MIT) e Furnace para a música; ElevenLabs pago (ou bibliotecas CC0) para os efeitos com corpo; skill `game-audio` nova. Pergunta ao usuário só quando chegar a hora.
- **Lore** (`docs/lore.md`, do usuário, 2026-12-11): para implementar no futuro (diálogos pela seção "Ganchos"). Ponto do glossário: "a Juramentada" esbarra na regra que já trocou Juramento e Jurado por causa do Ashensfall; alternativas: a Prometida (liga à Terra da Promessa), a Marcada.
- **Planos do online (Fase 3)** (2026-12-11), análise em `docs/analise-online-2026-12-11.md`: ordem das etapas (Liça offline contra Ecos já na Fase 2?), mercado para todos ou escolha "negociar ou achar sozinho", nomes provisórios. Nada disso entra antes da revisão da Fase 1.
- **Classes novas (Fase 2)** (2026-12-11), análise em `docs/analise-classes-2026-12-11.md`: ordem Mago → Caçador (arco e adagas) → Flagelante (aprovado; Necromante e lacaios para depois, pedido do usuário) depois de uma preparação que tira o Guerreiro do motor; assinaturas e especializações do design; herói próprio por classe ou a mesma heroína.
- **Windows e lojas (futuro)** (2026-12-11), análise em `docs/analise-lojas-2026-12-11.md`: Electron para a Steam, Capacitor para Play Store e App Store, itch.io para teste público; mercado da Steam só para materiais e cosméticos na Fase 3 (afixos se perdem na troca); esperam o usuário: preço, loja primeiro, Capacitor ou TWA, marca "Oathbrand".

Decididas em 2026-12-10:
- **escala antes de fechar a Fase 1** ("Sim, antes"): Votos, árvore maior (F11) e o recombinador **Crisol** (esqueleto `prototipo-crisol/`, em aprovação);
- **pilar: a build explodindo a tela** é meta do jogo (estouro em massa grande e legível); relatório da volta adiado para depois;
- tela de **Atributos implementada aprovada** ("Sim, aprovada");
- esqueleto do **Mercador aprovado** ("Sim, aprovado"); esqueleto dos **Mapas aprovado** ("Sim, aprovado"); esqueleto do **Filtro aprovado** ("Sim, aprovado"); esqueleto das **Opções aprovado** ("Sim, aprovado"): os 9 esqueletos aprovados;
- esqueleto da **Bancada aprovado** ("Sim, aprovada"): a Bancada fica só com a forja, e o **Mercador vira tela própria** no trilho
  (estoque, Errante, aposta, trocas, desmanche em massa); próximo esqueleto: Mercador;
- esqueleto de **Talentos aprovado** ("Ficou bom", com o ajuste dos selos colados e da árvore encostando nos números, feito);
- Equipamento implementado **aprovado**; F5 (Abrasados) e F6 (Fervor) abertas; a F3 desenha as cadeias; cadeias antes das 3 h por
  uma Insígnia de cadeia de presente por volta da 1ª hora; nomes provisórios da F1 ficam; a regra da tarefa parada fica; garantia de
  Primoroso na aposta ligada; próximo esqueleto: Talentos ("1 aprovado, 2 sim, 3 a primeira, 4 como recomendado, 5 pode");
- esqueleto de **Skills aprovado** ("Sim, aprovada", depois do ajuste de trocar a skill e redistribuir); a F10 faz depois de Atributos;
  os esqueletos abrem pelo servidor `prototipos-ui` (porta 5190), porque o app mostra HTML de fora do projeto sem script;
- esqueleto da tela de **Atributos aprovado** ("Gostei da tela de Atributos"): `docs/auditoria/2026-12-10-ui/prototipo-atributos/`;
  a F10 faz depois do Equipamento; a F8 desenha os 4 emblemas;
- cada tela nova da interface começa por um esqueleto clicável em HTML, como o do Equipamento, que o usuário aprova
  antes de a F10 escrever o código (pergunta do usuário: "vai gerar em html antes igual essa?"); a coordenação monta os
  esqueletos em `docs/auditoria/2026-12-10-ui/` enquanto a F10 faz a base;
- **estrutura nova da interface aprovada** ("Sim, é esse"), pelo esqueleto `docs/auditoria/2026-12-10-ui/prototipo-equipamento/`:
  uma Tela do Herói em tela cheia no lugar das janelas soltas, a heroína grande com os espaços em volta do corpo, três números
  grandes com prévia, baú, fornalha, ação direta (arrastar, dois cliques, botão direito) e nada de botão com verbo, lista ou
  rolagem. Trocar só a pele (moldura e cor) foi rejeitado: "só mudou a cor, a UI/UX continua a mesma coisa";
- a raridade nova se chama **Abrasado** ("Jurado" chocava com o Ashensfall); F2 e F1 avisadas; as três decisões pequenas
  da especificação ficam "sim" (Polimento em Abrasado, efeito `grant`, aposta só dá os do Arauto depois de achados);
- Fervor do mapa na Fase 1; a bênção de 1 entre 3 fica para a Fase 2 (os Jurados já trazem escolha e crescimento);
- partes 3 e 4 da identidade visual entram na fila (F8), com ~25–50 gerações do PixelLab para a abertura;
- os únicos entram na Fase 1 (avisadas F2 e F1); o nome Jurado, decidido antes, foi trocado por Abrasado;
- a aposta com ouro no Mercador entra (parte 8 da F1);
- as metas de diversão da seção 8 do parecer são metas do projeto (`docs/DECISOES.md`).

## Portas do servidor de desenvolvimento

Uma porta por frente, para os saves de versões diferentes não se misturarem (ver `docs/FLUXO-GIT.md`).

| Porta | Configuração | Quem usa |
| --- | --- | --- |
| 5173 | `oathbrand-dev` | pasta principal (o usuário jogando o `master`) |
| 5174 | `oathbrand-dev-2` | ícones de talento (sessão de telas, `claude/f0a-icones`) |
| 5175 | `oathbrand-dev-3` | F1 economia |
| 5176 | `oathbrand-dev-4` | F4 combate |
| 5177 | `oathbrand-dev-5` | F8 arte |
| 5178 | `oathbrand-dev-6` | F10 interface (quando abrir) |
| 5179 | `oathbrand-dev-7` | F3 efeitos |
| 5190 | `prototipos-ui` | esqueletos de tela em HTML (`docs/auditoria/2026-12-10-ui/`), servidor estático |

As configurações 5176–5179 estão no branch da coordenação; uma frente que ainda não tem a sua roda
`npm run dev -- --port <porta> --strictPort` pelo terminal ou traz o `.claude/launch.json` no próximo rebase.

## Pendências herdadas da F0b

- Arte da lâmina das Lâminas Espectrais ainda feita por código (frente de arte, depois da F0a).
- No modo versão, o Redemoinho de Sangue chega ao nível 30 em 2,9–3,5 h (meta 4–6 h): F4, parte A.
- O Martelo da semente 3 fica preso nos checks de resistência do Círculo VII: F4, parte A.

## Registro

- 2026-12-10: a interface nova foi dividida em três sessões, a pedido do usuário ("Sim, em paralelo"): F10 (Skills, Talentos),
  F10b (Bancada, Mercador) e F10c (Mapas, Filtro, Opções). Previsão da versão de testes: ~1 dia.

- 2026-12-10: F10 partes 1–3 integradas (`80efb78`, 798 testes e 99 de navegador), por uma worktree temporária para não mexer na
  worktree dela, que já fazia Atributos. O teste de toque da bolsa falhou uma vez com a máquina carregada e passou depois: a F10 vai
  torná-lo estável.

- 2026-12-10: F4 parte B integrada (`4b0a248`, 747 testes e 67 de navegador). Pico com CPU 4×: 1% pior 84 → 66 fps, ainda acima de
  60. Cadeias de 3+ elos e abates de 10+ em 1 s só batem a meta depois de 3 h. Ficam livres: F5 (únicos), F6 (Fervor) e
  o desenho de `trig` e `chain` na arena (F3).

- 2026-12-10: integrados F3 (`fa0d644`, 704 testes, 67 de navegador), F1 parte 10 (`9821619`) e os emblemas da F8 (`0d3aa21`, 710
  testes). F4 parte B segue no branch, com o texto da Insígnia do Trovão corrigido.

- 2026-12-10: F0a encerrada: ícones de talento integrados (`cf39d7b`, 665 testes; vitrine adiada porque a F3 mede FPS na GPU).

- 2026-12-10: integrados F4 parte A (`42cf058`: poções e balanceamento, save 11), F1 parte 9 (`4ee6e7c`), F8 lâmina e
  marca (`6a2253a`, a abertura ficou no branch) e a reauditoria (`b5f23e4`); 662 testes e 59 de navegador. Achados da
  reauditoria distribuídos: R1 (toque na bolsa, crítico) na F10, R7 (FPS com CPU 4×) na F3, R4 (backup do save) na F1.
  Ritmo até o nível 30 (Redemoinho 3,5 h, Muralha 3,6–3,9 h) reajustado no fim da parte B da F4, numa medição só.

- 2026-12-10: F1 integrada no `master` (`28ad4bf`, 13 commits: objetivo, bolsa, Covil, trocas, lista de compras, estoque,
  Mercador Errante, Avivar o Calor e aposta; save 10; 590 testes, 55 de navegador, build e orçamento ok). Dreno de ouro
  ainda fora de 80–90% em 4 de 6 corridas: sobra ouro depois do Círculo X, o que pede conteúdo da Fase 2, não outro
  gasto. Parte 9 da F1: os Círculos sobre o Pátio nunca dão Primoroso (`rollRarity` usa o teto da zona base). F3, F4,
  F8, F10 e a reauditoria pararam no limite de uso e foram retomadas; as que mexem no save renumeram para a 11.

- 2026-12-10: as sessões antigas terminaram; o branch da coordenação entrou no master por `scripts/git/integrar.mjs`
  (`1503936`: fluxo, quadro, portas, pareceres e ferramentas; 498 testes, build e orçamento ok). Frentes avisadas para
  `git rebase master`; F1 renumera o save para a versão 10.

- 2026-12-10: quadro criado; F1 e F2 abertas a partir de `d2cca5d`; as sessões F0a e F0b foram avisadas para terminar,
  commitar no `master` e avisar a coordenação com o hash. F3, F4 e F5 esperam as frentes F0 porque mexem em `arena.ts` e
  `combat.ts`, que estão com mudanças grandes ainda sem commit.
- 2026-12-10: a F4 perguntou sobre o Antídoto; a heroína não sofre doença hoje (`src/sim/ailments.ts` só nos monstros). Decisão da
  coordenação: Antídoto e gatilhos de doença saem da parte A e entram na C, junto com as doenças na heroína e a regra por Círculo.
- 2026-12-10: análise de UI/UX (`docs/auditoria/2026-12-10-ui/UI.md`), combinada com a sessão de telas: 5 causas medidas,
  direção "uma âncora, o resto em silêncio", protótipo do HUD antes e depois; frente F10 proposta (inclui a F9).
- 2026-12-10: auditoria de acessibilidade feita (`docs/auditoria/2026-12-10-acessibilidade/`): 0 críticos, 2 sérios
  (contraste e alvo dos "+"), atalho de uma tecla (nível A). Correção na F9, depois da F0a.
- 2026-12-10: F0b terminou (`87ee534`, `bdefd73`); `combat.ts` livre, F4 parte A aberta. F3 segue esperando a F0a
  (`arena.ts`, `room.ts`, `rooms.json`, `snapshot.ts`, `snapshots.ts` e `schemas.ts` ainda sem commit na pasta principal).

## Pendência de navegador (pausa da F8, 2026-12-11)

- Resolvido: o Filtro passou no `test:browser` junto com a integração das Opções (8a1be80).

## Versão de teste para o usuário (2026-12-11, usuário: "sem pressa, quero uma versão divertida")

Não sai versão parcial. A versão só vai para o usuário com tudo abaixo no master, conferido pela coordenação jogando e medindo:

- [ ] Pátio mais curto e com o motivo à vista no HUD (F1 parte 13)
- [ ] Salas variadas e sala de enxame com o Elite Conjurador (F6), com o visual da F3b
- [ ] Árvore nova, Votos e gatilho cedo (F11), com os ícones da F8, e a tela de Talentos (F12)
- [ ] Visuais dos Votos e das cadeias agrupadas (F3b)
- [ ] Insígnias: simulação (F13), arte do medalhão (F8), esqueleto aprovado, tela (F10) e prateleira (F1)
- [ ] Telas: Filtro e Opções (F10c), Crisol (F10b), Mercador Errante (F10b)
- [ ] Teste de toque estável (F10)
- [ ] Coordenação: jogar 30–60 min no navegador (parado e ativo), `npm run personas`, `diversao.ts` (cadeias e abates em massa na 1ª hora) e `npm run test:all` limpos; só então avisar o usuário

## Fechamento da Fase 1 (plano, 2026-12-11; usuário: "revisar tudo simular, voce jogar, audotria e etc")

Depois da versão divertida e do retorno do usuário sobre ela. Nada de sistema novo a partir daqui, só correção e ajuste.

1. **Rodada do usuário**: ele joga a versão divertida; a coordenação transforma o retorno em itens e distribui. Repete até ele aprovar a diversão.
2. **Escopo congelado**: o que não entrou vai para a lista da Fase 2 (classes, Liça offline, glifos etc.).
3. **Balanceamento final**: `npm run balance` 10 h nas sementes 1–4 para todas as builds, `ttk.ts`, `npm run personas`, `diversao.ts`. Metas do design, sem exceção escondida. Já se sabe (F6, 2026-12-11) que o dreno de ouro está abaixo de 80% e que, em algumas sementes, chefe e monstros ficam fora do tempo.
4. **Reauditoria completa** numa sessão separada (skill `auditoria`): mede e não corrige; compara item a item com `docs/auditoria/2026-12-10`; 4 larguras, FPS no pico, memória em sessão longa, save corrompido, segunda aba, acessibilidade (axe), "cara de IA" tela a tela, cobertura.
5. **Correções** pelas frentes de cada área, e depois **reauditoria** só dos itens corrigidos.
6. **A coordenação joga 2–3 h**, com save novo, parado e ativo, no computador e no celular, anotando tudo que incomoda.
7. **Plataforma**: `npm run test:all`, build dentro do orçamento, PWA abrindo offline, migração de save, `docs/PROGRESSO.md` e `docs/ARQUITETURA.md` em dia.
8. **Parar e pedir a revisão do usuário** (regra do CLAUDE.md), com um relatório: o que a Fase 1 entrega, números medidos contra as metas, dívidas conhecidas e a proposta da Fase 2 (classes Mago, Caçador e Flagelante, Liça offline, preparação para o online).

## Fila de integração (2026-12-11, tarde)

Master em aa5dd35. Entraram desde 613a008: F3b selo único + enxame estável (64afb43), F10 câmera do chefe em pé (21ec7fe),
F8 lote A efeitos (eb3b754), F3 seta nítida fora de 4× (af9dfea), F3 sons da forja + F10b revelação da forja (aa5dd35).
Esperando:
1. F8 lote B `claude/f8-lote-b` (32e241d): Mercador aprovado; refazendo o poço (pedra fria, sem runas em volta) e o trono (maior, perto do meio do Salão; cores fundidas no trono, não no kit).
2. F3 tabela de camadas da game-feel (golpe, crítico, mortes, chefe, nível, forja) e buracos da primeira hora.
Intermitente sem causa achada: layout.test.tsx "covil-chefe em 360" falhou uma vez sob carga (F10b não reproduziu em 9 rodadas); se voltar, mandar a linha da asserção à F10.
Depois: lote C da F8 (nove-fatias de botões, avisos, modal, faixa de morte; aprovar antes/depois em 3 telas), jogar 30–60 min, personas, diversao.ts, test:all, avisar o usuário.

## 2026-12-12 — versão divertida entregue (master 1e950f67)
- Reauditoria 12/12 (`docs/auditoria/2026-12-12/AUDITORIA.md`): único bloqueio N1 (Equipamento em tela baixa) corrigido; onda 1 (N2 download 4,6→3,4 MB, N3 1º item aos ~5 s, N4 aviso fora da barra de skills) e pico (1% pior 15–16 ms) no master.
- Checagens no 1e950f67: typecheck ok, build no orçamento, 2597 testes + 1 falha esperada, personas 8 sementes sem mortes (Pátio 7 min, campanha 17 min).
- Esperando o usuário: tensão (F4 parte C antes do teste ou aviso), opção B do ouro, telemetria local, "Jogar" a cada carga.
- Para depois do teste: só T5 na versão (tiers), prateleira do Mercador ≤ 1366, axe-core, cores dos monstros comuns, abas com peça de botão, dicas tingidas, celular densidade ≥ 2,5.

## 2026-12-14 — pedidos do usuário entregues (master 2b504f36, no site)

- **Mapas (F10c):** poço vira dez Degraus (direção A); clique, foco e dourado certos em seis telas; "Tentar mesmo assim" com aviso de risco; abas da Bolsa e ramos dos Talentos com setas; painel de destino sem nada atrás do botão e sem texto cortado. axe sem violações (injetado no jogo; o `@axe-core/cli` não casa com o Chrome 158).
- **Entrar direto (F8):** um herói vai à arena; zero, à criação; dois ou mais, à lista. Volta: Opções → Heróis da Era → Ir para a abertura.
- **Aviso de modo (F10b):** "Como você quer jogar?", lembrete em 3 sessões com "Não mostrar de novo", Opções → Automações; save 23. Em "Sozinha" o botão de melhorias vira "Veste no fim do mapa".
- **Comparação de itens (F10):** lado a lado, efeito por skill da barra e no aguentar, vetos da troca automática (`config.json → compare`), cadeado na peça vestida; um só "Fechar", cadeados nomeados, rótulos no computador.
- **Pendente (menor):** em 1024×768 a comparação "parece melhor, mas piora" rola ~139 px por dentro (caber pede outro arranjo, decisão de desenho); ícones de ouro e bigorna do kit em escala quebrada (borrados).
