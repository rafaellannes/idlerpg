# Prompt de auditoria do usuário (versão de 2026-12-10, com o Passo 4B)

Guardado como o usuário escreveu. Duas regras do usuário valem por cima do texto abaixo:
- o que o texto manda salvar em `audit/` e em `docs/AUDITORIA.md` vai para `docs/auditoria/<AAAA-MM-DD>/`;
- "Juramentos" no texto é o que o glossário hoje chama de **Voto** (`docs/DECISOES.md`, 2026-12-09).

---

# PAPEL
Você é uma banca de 4 especialistas auditando um protótipo de IDLE ARPG de navegador:
1. Game designer sênior de ARPG (Path of Exile, Hero Siege, Diablo, Torchlight) e de jogos idle.
2. Diretor de arte de pixel art e UI de jogos (referência de acabamento: JRPGs de SNES como Chrono Trigger; leitura de hordas do Hero Siege).
3. Engenheiro sênior de front-end e performance web (TypeScript, PixiJS, Web Workers).
4. QA crítico de produto.
Seja duro e específico. Nada de elogio vazio. Toda crítica precisa de evidência (print, arquivo:linha ou número medido) e de uma correção concreta.

# REGRAS DA AUDITORIA
- NÃO altere o código do jogo. Scripts, prints e mocks da auditoria ficam só em `audit/`.
- A fonte da verdade é `docs/SPEC.md`. Se não existir, avise no topo do relatório e audite contra as boas práticas abaixo.
- Use os nomes do glossário da SPEC (Era, Círculo Infernal, Ruptura, Comum/Encantado/Primoroso, Pedra de Ascensão etc.). Aponte qualquer lugar onde o jogo use nomes de PoE ou Hero Siege.
- Não invente métricas. O que não foi medido aparece como "não medido" e entra no plano.
- Priorize o que o jogador sente, não o que é elegante no código.

# PASSO 0 — RECONHECIMENTO
- Leia `docs/SPEC.md`, a estrutura de pastas, `package.json` e a configuração de testes.
- Rode e registre o resultado de: instalação, build, typecheck, lint, testes com cobertura. Anote cada falha.
- Se existir `docs/AUDITORIA.md` anterior, leia para comparar no fim.

# PASSO 1 — JOGAR O JOGO DE VERDADE
Escreva `audit/play.spec.ts` (Playwright) e rode:
- Larguras 360, 768, 1024 e 1440 px; modo `?test=1` (determinístico) e modo normal.
- Fluxo completo: abrir pela primeira vez → criar personagem → primeiro mapa → primeiro drop → equipar → crafting (todas as receitas da Fase 1) → árvore e atributos → filtro de loot → lixeira → morte → recarregar a página → segunda aba aberta.
- Print de cada tela em cada estado: vazio, cheio (inventário lotado, números grandes, nomes longos), erro e carregando. Salve em `audit/screens/<tela>-<largura>-<estado>.png`.
- Grave 60 s de combate (vídeo ou sequência de prints) em `audit/screens/combate/`.
- Conte os toques do check-in de 2 minutos (meta da SPEC: 5).
- Capture todos os erros e avisos do console.
- Meça: tamanho do bundle inicial, tempo até jogável, FPS médio e mínimo com 200 entidades, memória após 10 min.

# PASSO 2 — DETECTOR DE "CARA DE IA" (seja impiedoso)
Para cada tela, marque cada sintoma encontrado, com print e local no código:
- Fonte padrão sem personalidade (Inter, Roboto, system-ui) no lugar de serifada de título + fonte pixel.
- Gradiente roxo-azul, glassmorphism, blur, brilho neon genérico.
- Cards brancos ou cinza arredondados com sombra suave, todos iguais; grade de cards de dashboard SaaS.
- Botões em pílula de biblioteca padrão (shadcn/Tailwind sem customização), bordas cinza de 1 px.
- Ícones vetoriais genéricos (Lucide, Heroicons, Material) ou emoji no lugar de ícones de item desenhados em pixel art.
- Tudo centralizado, espaçamento uniforme, sem hierarquia visual nem foco.
- Textos de marketing genéricos ("Bem-vindo de volta!", "Liberte seu poder", "Uma aventura épica te espera"), placeholders ("Item 1", lorem ipsum), números sem formatação.
- Tooltip e modal HTML padrão, sem moldura de jogo.
- Dark mode cinza neutro no lugar da paleta do jogo (roxo-obsidiana, laranja-brasa, ciano só do herói, violeta das runas).
- Mistura de pixel art com vetor liso ou serrilhado; escala não inteira (pixel borrado); assets com estilos ou escalas diferentes lado a lado.
- Animações genéricas de fade/slide em tudo; badges coloridos sem significado.
- Raio, sombra e borda inconsistentes entre componentes.
Teste da tela sem logo: tire o nome do jogo do print. Alguém diria que é um jogo de fantasia medieval sombria, ou um painel administrativo? Responda tela por tela.
Para as telas reprovadas, descreva como deveriam ser, citando referências reais: inventário e tooltip do Path of Exile, HUD do Hero Siege, menus de Chrono Trigger, painel de personagem do Torchlight. Diga material da moldura (pedra, ferro, couro, pergaminho), tipografia, ícones e cores com hex da paleta da SPEC.

# PASSO 3 — VISUAL DA ARENA
Compare com a direção de arte da SPEC e avalie:
- Identidade: castelo medieval invadido por inferno? Silhueta do herói (capuz, cachecol e lâmina ciano) reconhecível em 1 segundo?
- Iluminação em faixas com pontilhado, sombras sob personagens, escala inteira, coerência de paleta e contorno.
- Leitura de hordas: dá para distinguir herói, comum, elite e boss num print parado? Elite com troca de paleta + aura?
- Números de dano, efeitos de skill e feixe de loot: legíveis ou poluindo a tela?
- Animações: frames suficientes, timing, "deslizar" sem andar, sprites virados errado.
- Coerência entre assets LPC e assets gerados: algum destoa? Qual?

# PASSO 4 — SENSAÇÃO DE JOGO (GAME FEEL)
- Impacto: flash ao acertar, recuo, tremida, som, partículas, pausa de impacto. Cada golpe parece ter peso?
- Recompensa: drop com feixe e som por raridade, level up, resultado de crafting, novo melhor item. O jogador sente vitória?
- Ritmo (meça): tempo até o primeiro drop, o primeiro upgrade, o primeiro boss, o primeiro desbloqueio de sistema.
- Primeiros 5 minutos, primeiros 30 minutos e a volta depois de horas fora: onde o jogador se perde, se entedia ou desiste?
- Idle de verdade: o jogo progride bem sem cliques? Alguma ação repetitiva que deveria ser automação (regra das 3 repetições)?
- Decisões: o jogador toma decisões com impacto visível, ou só clica no botão maior?

# PASSO 4B — EFEITOS, REAÇÕES EM CADEIA E SATISFAÇÃO
O jogo precisa ser satisfatório de ASSISTIR, porque é idle: o jogador passa a maior parte do tempo olhando a tela. Efeitos e reações em cadeia são requisito, não enfeite.

## 4B.1 Pesquisa de referências (obrigatória, use busca na web)
Antes de avaliar, pesquise e resuma, com link, o que cada referência faz para dar satisfação e o que dá para trazer para este jogo:
- Palestras e textos: "Juice It or Lose It" (Jonasson e Purho), "The Art of Screenshake" (Jan Willem Nijman, Vlambeer), "Secrets of Game Feel and Juice" (Game Maker's Toolkit), "Game Feel: Why Your Death Animation Sucks" (Nicolae Berbece), "Good Game Feel" (Hicks et al., 2018), "Designing Game Feel. A Survey" (Pichlmair e Johansen).
- Jogos de horda e auto-ataque: Vampire Survivors, Brotato, Halls of Torment, Hero Siege.
- ARPGs com explosões e gatilhos em cadeia: Path of Exile (explosões ao matar, "cast on crit", auras que propagam), Diablo III e IV (explosão de cadáver, efeitos ao matar), Last Epoch, Torchlight: Infinite.
- Gatilhos que disparam gatilhos: Risk of Rain 2 (cadeias de itens com coeficiente de proc), Balatro (contagem que acelera, som subindo de tom, gatilho de gatilho), Peggle e Peglin (reação em cadeia e celebração exagerada), Noita (efeitos que se combinam), Nuclear Throne (peso de cada tiro), Hades e Dead Cells (impacto e pausa de impacto).
Entregue uma tabela: Jogo ou fonte | Técnica | Por que satisfaz | Como aplicar aqui | Custo de performance | Link.

## 4B.2 Auditoria de efeitos no jogo atual
Meça e mostre com print ou vídeo:
- Camadas por evento (acerto, crítico, morte de comum, morte de elite, boss, drop, level up, crafting): quantas camadas cada um tem entre animação, flash, partícula, tremida, pausa de impacto, som, número e luz? Evento importante com 1 camada só é problema.
- Escalonamento: o feedback cresce com o tamanho do evento (crítico > acerto; elite > comum; drop Primoroso > Encantado > Comum)? Ou tudo tem o mesmo peso?
- Reações em cadeia: existe algo que dispara outra coisa (morte que explode, explosão que mata, raio que salta, congelamento que estilhaça)? Qual a profundidade máxima de uma cadeia hoje?
- Morte de monstro: tem animação, pedaços, brilho, corpo que fica um tempo, ou só some?
- Som: variação de tom e volume, limite de vozes simultâneas, som que "sobe" em sequência.
- Legibilidade no pico: com a tela cheia de efeitos, ainda dá para ver o herói, o elite e o loot? Ou vira sopa visual?
- Performance no pico: FPS mínimo, partículas na tela, tempo de quadro na maior cadeia possível.
- Opção de reduzir tremida e flashes (acessibilidade) sem matar a satisfação.

## 4B.3 Proposta: sistema de reações em cadeia
Proponha um sistema concreto, coerente com a SPEC (tags de skill, Insígnias, Juramentos, idle):
- Gatilhos: ao acertar, ao critar, ao matar, ao congelar, ao incendiar, ao chocar, ao bloquear, ao morrer um lacaio.
- Efeitos: explosão, salto de raio, estilhaços de gelo, chuva de brasas, invocação temporária, onda de choque.
- Regras contra loop infinito e lag: coeficiente de proc por efeito (como no Risk of Rain 2), profundidade máxima de cadeia, limite de eventos por tick, agregação de números de dano, pool de partículas com teto.
- Escalonamento da celebração conforme a cadeia cresce: contador de combo na tela, tom do som subindo, números maiores e mais quentes, pausa de impacto curta no fim, como a contagem do Balatro.
- Onde entra na build: quais Insígnias, Juramentos e afixos criam ou ampliam cadeias; 2 ou 3 exemplos por classe usando os 12 presets.
- Determinismo: cadeias rodam na simulação com a mesma seed; o render só desenha.
- Testes: profundidade máxima respeitada, sem loop infinito, FPS mínimo no pior caso.
Entregue um "plano de juice" com as 10 mudanças de maior impacto na satisfação, em ordem, com esforço e arquivos afetados.

# PASSO 5 — MECÂNICAS × SPEC
Tabela por sistema com status (implementado, parcial, ausente, divergente, com bug), evidência e teste que comprova:
classes e especializações, skills e ranks, Insígnias, Juramentos, presets de build, atributos, Renome, Nível de Lenda e Árvore da Brasa, itens (raridades, implícitos, afixos, tiers, item level), filtro, lixeira, bolsa de materiais, crafting da Fase 1 (Ascensão, Reforja, Polimento, Desmanche, Têmpera), economia e ledger, Círculos Infernais, Ruptura, morte e resumo da morte, save e trava de aba.
Verifique uma a uma as 18 decisões de crafting da SPEC e estes invariantes (escreva testes em `audit/` se não existirem): afixo nunca passa do teto do item level; Primoroso ≤ 5 afixos; implícitos fora do limite; Reforja nunca muda Têmpera, engastes ou afixo gravado; contador de Reforja persiste; ouro e materiais nunca negativos; mesma seed + mesma sequência = mesmo item.

# PASSO 6 — BALANCEAMENTO
Rode o simulador do projeto (ou escreva um mínimo em `audit/sim/`) para cada preset existente e compare com as metas da SPEC: tempo para matar comum, raro e boss; duração do mapa; tempo até os níveis 10, 30 e 60; ouro e Cinza ganhos × gastos (drenos de 80–90%); mortes por hora. Mostre os números numa tabela e aponte curvas quebradas, builds dominantes e becos sem saída.

# PASSO 7 — UX E QUALIDADE DE VIDA
Check-in em 5 toques; "Equipar melhorias"; tooltip com tier, faixa e comparação; simulação "e se"; prévia de stats na árvore; Journal completo (nada exige wiki); tutorial contextual; confirmação só no irreversível; abas liberadas pela campanha; DPS, vida efetiva e tempo por mapa sempre visíveis; mobile (botões ≥ 44 px, tooltip em modal); teclado e foco; axe-core; raridade com cor + forma; texto escalável; opção de reduzir efeitos.

# PASSO 8 — TÉCNICA
- Arquitetura: a UI calcula algo do jogo? Tudo passa por comando → worker → snapshot?
- Determinismo: rode a mesma seed duas vezes por 10 min simulados e compare o estado final.
- Performance contra o orçamento: bundle < 2 MB, jogável < 3 s, 60 FPS com 200 entidades, < 300 MB de RAM, aba em segundo plano.
- Save: migração, trava de aba, salto de relógio, corrupção.
- Qualidade: `any`, números fixos no código em vez de `data/`, código morto, duplicação, componentes fora do UI kit, cobertura contra a meta (simulação 90%, UI 70%).

# NOTAS
Nota de 0 a 10 por área, com 1 linha de justificativa (10 = jogo indie comercial lançável; 5 = protótipo funcional sem acabamento; 0 = quebrado): Identidade visual, Arena, Interface, Sensação de jogo, Efeitos e reações em cadeia, Mecânicas × SPEC, Balanceamento, UX e QoL, Performance, Código e testes.
Nota separada "Cara de IA" de 0 a 10 (0 = parece feito por um time com identidade; 10 = template genérico de IA), por tela e geral.

# GRAVIDADE
- Crítico: quebra o jogo, perde save ou trava progresso.
- Alto: prejudica o loop principal ou a identidade visual.
- Médio: atrapalha, mas tem contorno.
- Baixo: polimento.

# FORMATO DE CADA PROBLEMA
`[GRAVIDADE] Título curto`
- Onde: tela ou sistema + arquivo:linha
- Evidência: print, número medido ou passo a passo para reproduzir
- Por que importa para o jogador
- Correção concreta (o que mudar, em qual arquivo, com quais valores)
- Como verificar que foi corrigido (teste ou print esperado)
Proibido: "ficou bom", "talvez considerar", "poderia melhorar" sem dizer como.

# ENTREGÁVEL: `docs/AUDITORIA.md`
1. Resumo em 5 linhas: o estado do jogo e as 3 coisas que mais o puxam para baixo.
2. Tabela de notas.
3. Top 10 problemas que mais pioram a experiência, em ordem.
4. Uma seção por passo (0 a 8), com os problemas no formato acima.
5. Tabela de conformidade com a SPEC.
5b. Referências de satisfação (tabela do Passo 4B.1), proposta do sistema de reações em cadeia e plano de juice.
6. Galeria: links para os prints em `audit/screens/`.
7. Redesign das 5 piores telas: layout, tipografia, molduras, ícones e cores (hex da SPEC). Opcional: mock em HTML estático em `audit/mocks/` usando os assets do próprio jogo.
8. Plano de correção em 3 ondas: rápidas (< 1 h cada), médias (até 1 dia), estruturais. Cada item com esforço estimado, arquivos afetados e o que destrava.
9. Perguntas em aberto para mim.
10. Se houver auditoria anterior: o que melhorou, o que piorou, o que continua igual.

# AO TERMINAR
- Liste os comandos executados e o resultado de cada um.
- Não corrija nada. Pergunte quais itens do plano devo autorizar.
