# Retenção e "efeitos de dopamina" — o que fazer e o que nunca fazer

Pesquisa feita em 2026-12-09 a pedido do usuário. Objetivo: o jogador sentir prazer, curiosidade e progresso,
sem usar padrões enganosos. Regra-mãe: **recompensar o tempo jogado, nunca punir a ausência nem vender sorte**.

## O que a evidência sustenta

| Princípio | O que diz | Implicação no Oathbrand |
| --- | --- | --- |
| Erro de previsão de recompensa (Schultz) | Dopamina responde à diferença entre esperado e recebido; recompensa 100% prevista não gera sinal; pistas de possível recompensa disparam resposta antes do resultado | Drops imprevisíveis + **antecipação visível** (o feixe "carrega" antes de revelar o Primoroso); surpresas boas raras (T1, Anel da Ruptura) |
| Reforço em razão variável | Recompensas variáveis seguram mais que fixas (drops, críticos) | Já é o núcleo do loot; o freio ético é a **proteção contra azar** (pity) e chances visíveis |
| Juice / game feel | Retorno multissensorial (imagem, som, peso); hit stop curto; tremida 0,1–0,3 s; excesso atrapalha a leitura | Números de dano, faíscas, tremida curta, hit stop em crítico grande e morte de chefe; som por raridade; opção "reduzir efeitos" |
| Gradiente de meta + progresso dotado | Motivação cresce perto do fim; começar com algum avanço aumenta a persistência; barras segmentadas funcionam melhor | Barra de XP em segmentos com brilho perto do fim; objetivo atual sempre visível com barra (Lascas 63/100) |
| Zeigarnik (tarefas inacabadas) | Lembramos mais do que ficou pela metade; fácil de abusar | Só de forma honesta: "próximo objetivo" à vista; **sem** contagem regressiva para gerar ansiedade |
| Autodeterminação (autonomia, competência, vínculo) | Lente da pesquisa para separar engajamento saudável de manipulação | Decisões fortes de build (autonomia), checks que explicam o que falta (competência), Era com outros jogadores na Fase 3 (vínculo) |

## Contrato ético (vale para toda fase, inclusive monetização)

1. **Nunca vender aleatoriedade** (caixa de loot, roleta, gacha) nem poder, QoL ou classe. Só cosmético, sem sorte.
2. **Nunca punir ausência**: sem sequência diária que zera, sem recurso que apodrece, sem "volte em 2 h ou perde".
   Progresso offline rende menos que jogar (75%), mas nunca zero. Bônus diários, se existirem, **acumulam** (até 3).
3. **Chances visíveis**: a bancada já mostra pool de afixos e chance por tier; o Journal mostrará chance de drop.
4. **Proteção contra azar** em todo drop raro que importa (já existe para Pedra, Martelo e Primoroso).
5. **Sem FOMO artificial**: a zona bônus gira a cada 30 min, mas o jogo não avisa "corra"; a Era dura 8–12 semanas
   e tudo vai para a Crônica.
6. **Notificações**: no máximo 2 por dia, desligadas por padrão, só de coisa útil (inventário cheio, chefe vencido).
7. **Bom ponto de parada**: o resumo de fim de mapa e o relatório de retorno dizem o que aconteceu e o que dá para
   fazer — não empurram para "só mais um".
8. **Acessibilidade**: tremida, flash e som com controle; raridade com cor + forma + som.

## Lista priorizada

### Fase 1 (agora, arena e UI)

- [ ] **Revelação do Primoroso com antecipação**: faíscas convergem por ~0,3 s, depois o feixe explode + som próprio.
      Encantado: feixe azul + som curto. Comum: discreto. Afixo T1/T2 no drop → estrela extra.
- [ ] **Som sintetizado (WebAudio)**: acerto (tom varia), crítico, abate, drop por raridade, subida de nível,
      desbloqueio, Renome. Volume por categoria (geral, efeitos, loot) e mudo.
- [ ] **Hit stop** de ~70 ms em morte de chefe e drop Primoroso; tremida curta em crítico. Desligável.
- [ ] **Contador de abates em sequência** ("x12") sobre o herói durante limpezas rápidas; some em 2 s.
- [ ] **Números escalonados**: crítico maior e com "pulo"; golpe que tira muita vida em dourado.
- [ ] **XP em segmentos** com brilho acima de 90%; subida de nível com coluna de luz e fanfarra.
- [ ] **Objetivo sempre visível com barra** (zona/chefe atual, Lascas x/100, próximo Círculo).
- [ ] **Resumo de fim de mapa** não bloqueante: abates, XP, ouro, itens e o **melhor drop** em destaque.
- [ ] **"Equipar melhorias"** com selo de quantas há e o DPS/vida efetiva subindo animado ao equipar.
- [ ] **Revelação na bancada**: afixos novos da Reforja/Ascensão aparecem um a um com a cor do tier; T1 brilha.
- [ ] **Primeira vitória contra chefe (Renome)**: aviso dourado no canto, nunca janela que trava.

Etapa do inventário (pesquisa de 2026-12-09: apresentação do loot e leitura da bolsa):

- [x] **Raridade em camadas, sem gritar**: o miolo da célula ganha a cor da raridade e uma linha fina; só o
      Primoroso tem brilho por fora ("se tudo grita, nada importa"). Ícone com luz atrás para lâmina escura não
      sumir no fundo escuro.
- [ ] **Célula pequena com pouco selo**: no máximo nível do item, Têmpera e a seta de melhoria; o resto vai para a
      dica (reclamação recorrente de jogadores de ARPG com selos empilhados em ícone pequeno).
- [ ] **Seta de melhoria igual em todo lugar**: o mesmo ▲ verde na bolsa, na bancada, na dica e no chip de drop da
      Crônica; comparação lado a lado ao passar o mouse (já existe na dica), números vindos do worker.
- [ ] **Coleta que se sente**: faísca do drop voando para a bolsa e som curto por raridade (o "baú que não parece
      diferente" é a queixa mais citada em devlogs).

Etapa dos monstros (pesquisa de 2026-12-09: morte como recompensa e leitura do golpe):

- [x] **Golpe que se lê antes de acertar**: a animação de ataque começa junto com a preparação do golpe na
      simulação, virada para a heroína (o jogador vê o que vem antes do dano).
- [x] **Morte como recompensa**: o corpo toca a queda (osso desmontando, diabrete virando cinza, carcereiro
      desabando) e some depois de um instante, em vez de sumir no quadro da morte.
- [ ] **Queda para longe do golpe**: escolher o lado da morte pela direção de onde veio o golpe (hoje usa para
      onde o monstro olhava) e variar entre 2 animações de morte por tipo, para não repetir sempre a mesma.
- [ ] **Som de preparação** dos golpes fortes do chefe (o mangual erguido), junto com a animação.

Etapa das salas (pesquisa de 2026-12-09: variedade de cenário e marcos):

- [x] **Mesma planta, sala diferente**: a montagem pelo kit sorteia lajes, blocos 2×2 e o espelho das muralhas pela
      semente da sala, então os 9 modelos de `rooms.json` não se repetem iguais (evita a fadiga de cenário).
- [ ] **Marco por zona** (sala de destaque feita à mão no meio das sorteadas, como nos jogos com níveis gerados):
      no Pátio, o tronco de prisioneiros e o portão de grade da pintura do kit; ajuda a lembrar "onde estou" e quebra
      a monotonia. Ordem fixa entrada → miolo → chefe já existe.
- [ ] **Re-tema barato ao avançar**: segunda camada de decoração trocando o clima (mais brasa, mais ossos) a cada
      Círculo Infernal, para o jogador sentir território novo sem um kit novo por Círculo.

### Primeira hora: jornada progressiva (2026-12-09)

- [ ] **Um sistema por vez, ensinado fazendo:** ação guiada com destaque no alvo, e não parágrafo. A recompensa vem
      ligada ao sistema que acabou de ser ensinado. Detalhes e fontes em `docs/jornada-progressiva.md`.
- [ ] **Automação conquistada:** libera depois de 2 ou 3 repetições à mão (regra do design). É um marco que o
      jogador sente, e não um padrão que apaga o aprendizado.
- [ ] **Lembrar sem repetir:** o passo já feito não volta. O selo do menu lembra o que está pendente, e quem
      volta de uma pausa recebe uma dica curta sobre o sistema pendente (fonte: Meta, sobre recordar o aprendido).
- Contrato ético: nada de tutorial que trava o jogo nem de pressa artificial; pular passos é sempre possível
  (opção "já conheço ARPG").

### Ritmo da primeira hora (etapa de balanceamento, 2026-12-10)

- [x] **Primeira vitória cedo e sem morte**: subida de nível no fim do 1º mapa (2,7–3,2 min) e 2 mapas de aprendizado
      sem elite nem raro. Fontes: começar fácil para o jogador vencer cedo (Unity, FTUE) e limiares de nível baixos no
      começo (GameAnalytics, ajuste de idle); o primeiro ganho rápido com retorno visual é o que segura quem experimenta
      um idle (comentário de jogador no itch.io).
- [x] **Sem pressa artificial e sem tutorial pesado**: tutorial lento é o maior ponto de abandono medido pela
      devtodev; aqui o ritmo veio das metas do design (mapa de 2–4 min) e não de espera forçada.
- [x] **Quem não mexe não fica para trás**: as automações ligam com aviso depois de 2 mapas parados.
- [ ] **Medir onde o jogador sai**: funil por passo da primeira hora (devtodev, Unity) quando houver telemetria de
      playtest; hoje as personas do simulador fazem esse papel.

### Variedade de skills (etapa das skills novas, 2026-12-10)

- **Uma habilidade nova por marco, não tudo de uma vez**: gating é a ordem em que mecânicas aparecem, e mostrar tudo
  junto afasta o jogador; o Infamous distribui poderes "em doses medidas" e reajusta a ordem conforme a mecânica muda.
  Aqui: área no nível 2, buff ao vencer o Pátio, suprema ao chegar ao Salão (cada vaga é um "presente" do marco, como
  as gemas por chefe do PoE).
- **Escolha sem medo de errar**: as 3 skills da vaga chegam no rank 1 e o rank comprado volta de graça. Experimentar
  não custa nada, então a escolha é exploração, não armadilha (contrato ético: nada de punir a curiosidade).
- **Novidade que se vê**: cada skill nova muda o que acontece na tela (salto em arco, revide, rubor da Febre, brasa da
  Marca), não só um número.
- A fazer: medir se o jogador troca de skill quando a vaga abre (telemetria local) e se volta para testar as outras.

### Telas de informação (etapa da revisão das telas, 2026-12-09)

- [ ] **Selo de "algo a fazer" com o tipo**: ponto livre, Insígnia sem uso, item melhor na bolsa. Um ponto vermelho
      genérico não diz o que é (queixa registrada no feedback do Minecraft); o selo leva o ícone do tipo e some quando
      o jogador vê a coisa (passa o mouse no item, abre a vaga), não só ao abrir o menu. Sem contagem crescente que
      pressione e sem selo em loja.
- [ ] **Marca de "novo" na bolsa** até o jogador olhar o item; seta verde nos itens melhores que o equipado.
- [ ] **Prévia antes de confirmar** (nó da árvore, rank de skill, Insígnia): o jogador vê o ganho de DPS/vida antes
      de gastar; a decisão fica informada, não impulsiva.

### Endgame com juice (pesquisa de 2026-12-09; detalhes em `docs/endgame-juice.md`)

- [ ] **Juice como escolha:** o jogador deixa o mapa mais carregado em troca de mais loot e XP, e a recompensa
      aparece antes de entrar. É o "juicing" do PoE e os degraus do Torchlight. Aqui: Fervor do mapa 0–10.
- [ ] **Número que só sobe:** recorde de Fervor por Círculo mede a build, como a Corrupção do Last Epoch e as
      subdificuldades das Zonas Satânicas do Hero Siege. O modo automático empurra até a borda sem passar dela.
- [ ] **Alternância domínio e tensão** (Vampire Survivors): o degrau novo aperta e a build cresce até a sala
      morrer junta. A sensação de competência é o que segura o jogador, não a pressa.
- [ ] **O momento "a sala morreu junta":** sequência grande, estouro em cadeia, loot voando para a heroína e pausa
      curta. Exagerar só esse momento ("Juice it or lose it"), tudo desligável.
- [ ] **Força da build visível:** tempo para limpar a sala, abates por minuto e recorde. O jogador vê o upgrade
      mudar o número.
- Contrato ético: juice nunca obrigatório, sem cronômetro de FOMO, o automático só sobe até onde a build aguenta.

### Fase 2

- [ ] Relatório de retorno (progresso offline) como "abrir o saque": itens revelados do melhor para o pior.
- [ ] Coleção/descobertas: primeira vez que cai cada base, cada afixo T1, cada chefe (Journal).
- [ ] Desafios da Era opcionais com recompensa cosmética; tarefas que acumulam (nunca expiram no dia).
- [ ] Telemetria local de "seca": tempo entre Primorosos e entre itens que melhoram a build; o simulador falha se
      a maior seca passar do limite.

### Fase 3

- [ ] Vínculo: grupo, mercado, ranking da Espiral — com as mesmas regras éticas.

## Fontes

- Endgame com juice (2026-12-09): [The Conversation, Vampire Survivors](https://theconversation.com/vampire-survivors-how-developers-used-gambling-psychology-to-create-a-bafta-winning-game-203613), [Maxroll, escaravelhos do PoE](https://maxroll.gg/poe/resources/scarabs), [Icy Veins, Empowered Monoliths](https://www.icy-veins.com/last-epoch/empowered-monolith-of-fate-overview-for-last-epoch), [planilha do Hero Siege, Zonas Satânicas](https://docs.google.com/spreadsheets/d/1xqcx3A83f7S37XAHMGFNF8TzZFHaE-dTVBav8LZRn-w/edit), [Maxroll, Netherrealm](https://maxroll.gg/torchlight-infinite/resources/progressing-the-netherrealm).

- Schultz, sinal de erro de previsão de recompensa: https://pmc.ncbi.nlm.nih.gov/articles/PMC4826767 e
  https://www.pdn.cam.ac.uk/system/files/documents/2015-schultz-physiolrev.pdf
- Preferência por recompensa variável em jogos (MIT): https://people.csail.mit.edu/dkao/pdf/kao2012rewardpreference.pdf
- Lewis-Evans, GDC 2017, psicologia de recompensas: https://shacknews.com/article/99219/gdc-2017-epic-games-ben-lewis-evans-on-player-psychology-and-rewards
- Selos de notificação: ponto quando o número não importa, some ao ver o conteúdo, variante discreta para o que não
  é urgente (Ant Design, https://ant.design/components/badge ; Microsoft, https://learn.microsoft.com/th-th/windows/apps/design/controls/info-badge );
  ponto genérico não diz o tipo (feedback do Minecraft,
  https://feedback.minecraft.net/hc/en-us/community/posts/45038926437517-Improve-Chat-Notification-Clarity-in-Party-Main-Menu ).
- Juice e legibilidade (arXiv): https://arxiv.org/pdf/2011.09201 ; impacto, hit stop e som (U. Washington):
  https://faculty.washington.edu/zkwen/articles/lin22features.pdf
- Som de drop raro no Diablo original: https://mein-mmo.de/en/fathers-of-diablo-explain-how-they-invented-loot-in-video-games-that-makes-us-addicted,670631
- Progresso dotado (Nunes e Drèze, 2006): https://msbfile03.usc.edu/digitalmeasures/jnunes/intellcont/Endowed%20Progress%20Effect-1.pdf
- Ética em idle games e retenção: https://www.gameanalytics.com/blog/how-to-keep-players-engaged-and-coming-back-to-your-idle-game ,
  https://par.nsf.gov/servlets/purl/10174274
- Raridade como camada de design (cor, brilho, moldura, ênfase do drop; não exagerar):
  https://app.studyraid.com/en/read/100671/4507956/handling-item-rarity-and-visual-tiers
- Legibilidade do inventário com selos empilhados (fórum do Diablo IV):
  https://us.forums.blizzard.com/en/d4/t/inventory-item-visual-clarity-is-a-growing-issue/177655
- Logística do loot em ARPG: https://www.gamedeveloper.com/design/the-devil-is-in-the-details-of-action-rpgs---part-one-the-logistics-of-loot
- Morte como espetáculo e queda pela direção do golpe (PC Gamer): https://pcgamer.com/the-dark-art-of-creating-gorgeous-death-animations
- Telegrafar golpes inimigos: https://gamedeveloper.com/design/enemy-attacks-and-telegraphing
- Salas feitas à mão como marcos entre salas sorteadas (Minecraft Dungeons): https://www.minecraft.net/en-us/article/the-road-dungeons
- Marcos como chamada à ação: https://arxiv.org/html/2509.19030v1
- Seta de melhoria e comparação por cor (devlog): https://caprog.itch.io/emoji-battle-clicker/devlog/1029688/inventory-ui-improvements-equipment-quality-of-life-improvements
- Primeira experiência (FTUE): https://unity.com/how-to/10-first-time-user-experience-tips-games
- Ajuste de idle (limiares do começo): https://www.gameanalytics.com/blog/how-to-make-an-idle-game-adjust
- Tutorial e abandono: https://www.devtodev.com/resources/articles/how-to-optimize-your-game-tutorial
- Primeiro ganho rápido num idle (comentário de jogador): https://itch.io/post/15616223
- Gating e ordem das mecânicas: https://www.gamedeveloper.com/design/examining-gating-in-game-design ,
  https://www.gamedeveloper.com/design/the-use-of-gameplay-progression-in-game-design
- Poderes em doses medidas (Infamous): https://gamedeveloper.com/game-platforms/interview-the-meticulous-pacing-of-i-infamous-i-
- Padrões enganosos e autodeterminação: https://eprints.bournemouth.ac.uk/42451/1/PACMHCIv10i7-4290.pdf ,
  https://policyreview.info/articles/news/unmasking-dark-patterns-video-games/1739

## Etapa da economia e da lojinha (2026-12-10, frente F1)

Referências desta etapa (pesquisa do adendo da auditoria de diversão, `docs/auditoria/2026-12-10-diversao/ADENDO-unicos-loja-pocoes.md`):
vendedores e aposta do PoE 2 ([vendedores](https://poe2wiki.net/wiki/Vendor), [aposta](https://poe2wiki.net/wiki/Gambling)),
Curiosidades do Diablo 4 ([Icy Veins](https://icy-veins.com/d4/guides/curiosities-guide); o vendedor virou a melhor fonte de
itens, [Mein-MMO](https://mein-mmo.de/en/diablo-4-a-vendor-is-now-the-best-place-for-really-good-loot-expert-fears-a-nerf,1184750))
e sumidouros de moeda do PoE ([análise](https://saschb2b.github.io/game-mechanics/games/path-of-exile/crafting-and-currency)).

- [x] **Estoque que renova por mapas jogados, nunca pelo relógio**: não pune quem fica fora e não cria "volte antes que acabe".
- [x] **Troca com taxa fixa e visível**: o jogador vê exatamente o que dá e o que recebe; nada de sorteio escondido.
- [x] **Aviso único em vez de aviso repetido** (bolsa cheia): a conta fica na bolsa; o aviso amarelo a cada minuto era castigo.
- [x] **Objetivo com gradiente de meta**: o que falta em números (tem/precisa) e barra de mapas até avançar; metas curtas
      quando há o que fazer, em vez de um texto parado por horas.
- [x] **Automação que se liga quando a tarefa fica parada**, com aviso e desligável (Coração, lista de compras): o recurso
      deixa de empilhar sem o jogador perder a escolha.
- [ ] **Mercador Errante**: as ofertas acabam com o mapa (2–3 min). O aviso não fala em prazo e a lista de compras compra
      pelas regras do jogador, mas vale observar no teste com pessoas se isso cria pressa. Se criar: manter as ofertas até o
      fim do mapa seguinte.
- Contrato ético: a aposta com ouro (sorte por ouro do jogo, com chance à vista) continua fora até o usuário decidir.
- [x] **Aposta com ouro decidida pelo usuário (2026-12-10) e feita na F1, parte 8**: só ouro ganho no jogo, chance de cada
      raridade à vista antes de apostar, limite por área que renova por mapas, a automação nunca aposta. A proteção contra azar
      para o Primoroso da aposta (item 4 do contrato) entrou na parte 11: a 20ª aposta seguida sem ele é garantida, e o
      Mercador mostra quantas faltam. Contraste com o Hearthstone, cuja garantia de lendário em 40 pacotes existe mas o
      jogo não mostra: aqui o contador fica à vista. O Abrasado na aposta já nasce com a dele (`gamble:unique`).
- [x] **Material que não empilha (F1, parte 12)**: material aos milhares tira o peso da escolha de forja (regra da
      `arpg-balance`). No Diablo III o desmanche dos itens brancos é a grande fonte de Partes Reutilizáveis, e os destinos
      para o que sobra são trocas 1:1 no Cubo de Kanai (com taxa de Sopro da Morte) e uma Reforja que custa 50 de cada
      material ([Maxroll](https://maxroll.gg/d3/resources/kanais-cube),
      [Icy Veins](https://icy-veins.com/d3/kanais-cube-guide)). No Last Epoch, o Potencial de Forja depende do nível da área
      de onde o item veio, e afixo de tier alto custa mais ([Maxroll](https://maxroll.gg/last-epoch/resources/beginner-crafting-guide),
      [Icy Veins](https://www.icy-veins.com/last-epoch/crafting-guide)). Aqui a Têmpera e o Afinar passaram a custar Cinza pelo
      nível do item, um pouco mais rápido do que o desmanche rende: a Cinza continua sendo a escolha do que forjar até o fim
      do Ato, em vez de virar número parado.
- [x] **Primeira área curta, com o porquê à vista (F1, parte 13; teste do usuário: "presos no mapa 1 sem entender")**:
      objetivo que diz o que falta, com números, e o que fazer agora (gradiente de meta com ação, não só a meta). O PoE 2
      passou a garantir um Raro na primeira morte de cada chefe da campanha e chamou isso de proteção contra azar, depois da
      queixa de jogadores novos e veteranos sobre o loot ([GamesRadar](https://www.gamesradar.com/games/action-rpg/path-of-exile-2-devs-know-the-action-rpg-is-not-rewarding-enough-so-a-patch-is-making-rare-monsters-less-stingy-and-introducing-unlucky-drop-protection-for-the-truly-unfortunate),
      [Mobalytics, 0.2.0g](https://mobalytics.gg/poe-2/guides/0-2-0-g-patch-notes)); o Last Epoch acelera a experiência de
      quem está abaixo do nível da área ([Sportskeeda](https://sportskeeda.com/mmo/5-last-epoch-beginner-tips-first-playthrough)).
      Aqui o Pátio garante uma peça para espaço vazio a cada mapa e dá experiência em dobro: a heroína sai dele aos 11–12 min em média (7 a 15)
      em vez de ficar até 24 min repetindo a mesma sala. A garantia é visível como drop do mapa, não um sorteio escondido.

## Etapa da interface nova (2026-12-10, frente F10)

Referências desta etapa: a reforma das dicas do Last Epoch ([fórum](https://forum.lastepoch.com/t/overhauling-tooltips-to-better-present-information/16076)),
a prévia do PoE 2 com o inventário mais claro ([PC Gamer](https://pcgamer.com/path-of-exile-2-preview)) e o equilíbrio
entre informação e expressão na UI ([Game Developer](https://www.gamedeveloper.com/design/-ux-design-balancing-information-and-its-expressiveness---analysis-of-ui-information-presentation-of-games)).

- [x] **Retorno imediato ao equipar** (som, brilho no espaço e na heroína, número que rola até o valor novo): a recompensa
      do drop termina no corpo da heroína, não numa lista.
- [x] **Prévia antes de decidir** (os três números mostram quanto mudam ao passar o mouse; marca de melhor na bolsa): a
      escolha é informada, sem tentativa e erro.
- [x] **Um aviso por vez, histórico na Crônica**: menos interrupção; nada se perde.
- Contrato ético: nenhuma marca de "novo" ou de "melhor" pisca sem parar para puxar o clique; a marca de novo some ao
      passar o mouse e nada na tela tem prazo.

## Etapa da Bancada nova (2026-12-10, frente F10b)

Referências desta etapa: o Forging Potential do Last Epoch, em que cada peça tem um orçamento de forja à vista e o pedido
de quem joga é ver a faixa do gasto antes de usar ([fórum, mudanças da 0.8.4](https://forum.lastepoch.com/t/crafting-changes-coming-to-eternal-legends-update-0-8-4/45597),
[guia da Maxroll](https://maxroll.gg/last-epoch/resources/beginner-crafting-guide)); a revisão sobre "juice" e sensação
de competência, que mostra que o retorno amplificado ajuda, mas em excesso atrapalha a leitura
([arXiv 2011.09201](https://arxiv.org/pdf/2011.09201)); e o conselho de manter a interface limpa justamente
nos jogos com muito retorno ([Game Developer](https://gamedeveloper.com/design/6-mistakes-that-ll-drain-the-juice-out-of-your-game)).

- [x] **Orçamento à vista antes de usar**: o Calor em gomos com o que o próximo uso pode gastar listrado (o teto da faixa
      do worker), como o pedido dos jogadores do Last Epoch; peça fria diz o que fazer (Avivar, com o preço).
- [x] **Prévia onde não há sorteio, resultado onde há**: a Têmpera mostra o ganho nos três números antes de usar; as
      ferramentas que sorteiam mostram ▲/▼ nos três números depois, por 2,6 s, e os afixos que mudaram piscam em dourado.
- [x] **Golpe curto e legível**: faíscas e brilho na peça por menos de 0,6 s, nada que cubra a carta; "Reduzir tremidas"
      e o movimento reduzido do sistema desligam tudo.
- Contrato ético: a Bancada não tem sorteio pago com dinheiro real, nem "quase acertou", nem chance escondida: a chance de
  cada valor subir no Polimento fica ao lado do afixo, e o custo aparece antes do clique.

## Etapa do Mercador (2026-12-10, frente F10b)

Referências desta etapa: o que um regulamento transparente de sorteio precisa mostrar (chance base por raridade, garantia,
se o contador passa de uma área para outra, contador à vista; [dotgg](https://dotgg.gg/how-gacha-games-tcg-packs-and-loot-boxes-really-calculate-your-odds/));
a crítica ao Arknights: Endfield por moedas confusas e chances escondidas ([GamesRadar](https://www.gamesradar.com/games/action-rpg/arknights-endfield-lead-says-good-gacha-systems-dont-impact-the-players-ability-to-enjoy-the-gameplay-and-endfield-is-trying-to-fix-its-confusing-gacha/));
e a associação entre gasto em caixa de sorteio e jogo problemático, que vale como limite ético mesmo sem dinheiro real
([Wikipedia, Loot box](https://Www.Wikipedia.org/wiki/Lootbox)).

- [x] **Chance à vista antes de apostar**: as barras de cada raridade são a mesma tabela do sorteio, por espaço (com a linha
      do Abrasado quando ele pode sair), e a garantia de Primoroso aparece em gomos com "garantido em N".
- [x] **Giro curto, sem "quase"**: a peça gira 0,9 s entre as cores e para na raridade que o worker já sorteou; não há
      animação de quase-acerto nem som de perda.
- [x] **Rendimento à vista no desmanche**: o lote diz quantas peças e quanta Cinza rende antes de confirmar.
- Contrato ético: a aposta é só com ouro do jogo, com limite por área e por renovação; a lista de compras nunca aposta; nada
  no Mercador tem prazo de relógio (o estoque renova por mapas; o Errante, desde 2026-12-11, fica 3 mapas).

### Mercador Errante por 3 mapas (2026-12-11)

Referências: a crítica ao FOMO como tática abusiva ([Game Developer](https://www.gamedeveloper.com/design/how-video-games-abuse-the-fear-of-missing-out))
e a distinção entre conteúdo que expira (problema de agenda) e conteúdo que expira e só se completa pagando (problema de
monetização), com timers e diárias tirando do jogador o controle da agenda ([CoinGate](https://coingate.com/gift-cards/articles/article/fomo-in-games-how-live-service-design-keeps-you-spending)).

- [x] **Prazo contado em mapas, não em relógio**: quem fecha o jogo não perde nada; o prazo só anda jogando, e o idle continua
      contando (por isso 3 mapas e não 1: o problema era o Errante sumir antes de o jogador ver).
- [x] **Marca parada**: o número de ofertas fica aceso no botão do Mercador, sem piscar nem pulsar; o aviso aparece uma vez.
- [x] **Sem pressão de compra**: as ofertas são só ouro do jogo, a lista de compras automática pode comprar por quem não olha.

### Prateleira de Insígnias na tela: escolha por rodada (2026-12-11)

Referências: escolher 1 entre 3 é o padrão dos roguelikes, e a escolha só pesa se cada opção tem custo e consequência que o
jogador enxerga ([Slay the Spire: Player control](https://buymeacoffee.com/lunajavier/slay-spire-player-control)); escolha
com sentido é a que o jogador acredita que muda algo de que ele gosta, com informação bastante para decidir
([Game Developer, ilusão de escolha](https://gamedeveloper.com/design/illusion-of-choice-is-better-than-choice-choices-and-illusions-as-narrative-mechanics));
opções demais tiram a variedade em vez de dar ([Game Developer, quando a escolha atrapalha](https://gamedeveloper.com/design/when-choice-is-bad-finding-the-sweet-spot-for-player-agency)).

- [x] **Uma por rodada, entre três**: uma oferta de cada família por mapa; levar uma apaga as outras até o próximo mapa (o
      custo da escolha é a que ficou), e perder a rodada não perde nada (o drop continua dando todas).
- [x] **Informação para decidir**: cada oferta diz o que faz e "Cabe em" pelas skills da barra (do worker, a mesma regra dos
      encaixes); a que não cabe em nenhuma diz isso em vez de esconder.
- [x] **Sem relógio**: a rodada é o mapa jogado; nada pisca nem conta tempo.
- [x] Medir com `npm run personas` se a escolha muda o que a heroína encaixa na 1ª hora: com a regra "prateleira" da lista
      de compras (abaixo), Insígnias encaixadas aos 60 min 1,0 → 1,6 (parado) e 1,0 → 2,3 (ativo).

### Lista de compras na prateleira: automação que escolhe como o jogador escolheria (2026-12-11)

Referências: nos incrementais a automação de compra é conquistada e tem regra visível que o jogador liga, desliga e
ajusta (os autocompradores do Antimatter Dimensions vêm dos desafios e cada um tem o seu interruptor); a automação que
gasta sem critério tira a escolha em vez de poupar clique. Aqui a regra é a mesma informação que a tela mostra: a prévia
do worker.

- [x] **Regra que se lê**: a ficha "Insígnia da prateleira que rende +10%" na lista de compras, com o texto inteiro no
      título (uma por rodada, preço, parte do ouro, encaixe vazio ou no lugar da atual).
- [x] **Mesmo critério da tela**: só leva a que a prévia (`gainOf`) diz que melhora uma skill da barra em ≥ 10%; já encaixa e
      avisa o que encaixou onde.
- [x] **Não compete com o essencial**: divide a verba do estoque (nunca gasta os 20% guardados); na 1ª hora a forja perdeu
      1,6% (parado) e 4% (ativo) do ouro, e Martelo e Óleo nem antes nem depois são comprados nessa hora.

## Etapa do Fervor do mapa (2026-12-10, frente F6)

Referências desta etapa: a Corrupção dos Monólitos do Last Epoch, que sobe vida e dano dos monstros junto com XP e raridade,
sem teto ([Maxroll](https://maxroll.gg/last-epoch/monolith/empowered-guide), [Icy Veins](https://www.icy-veins.com/last-epoch/empowered-monolith-of-fate-overview-for-last-epoch));
as Fendas Maiores do Diablo 3, em que quem "empurra" o nível e quem farma rápido escolhem coisas diferentes e passar 3 níveis
do confortável vira morte ([Maxroll](https://maxroll.gg/d3/resources/greater-rifts), [Icy Veins](https://icy-veins.com/d3/how-to-run-greater-rifts-efficiently-guide));
e o estudo de dificuldade escolhida contra ajuste automático (Smeddinck et al., CHI 2016,
[PDF](https://www.cs.mcgill.ca/~jeromew/data/COMP766/CHI2016/p5595-smeddinck.pdf)): o ajuste que o jogador faz preserva a
sensação de autonomia; o automático tira controle, mas não piora a experiência no geral.

- [x] **Escolha com troca, recompensa à vista**: a janela de Mapas diz o que cada ponto dá (grupos, raros, ondas, itens,
      raridade, XP) e quanto sobem os checks, antes do mapa.
- [x] **O automático é a rede, a escolha é do jogador**: no modo avançar o Fervor sobe sozinho só até onde a build passa nos
      checks, e o recuo por mortes desce 1 ponto; escolher à mão desliga o automático, e uma chave o liga de volta (nada se perde).
- [x] **Número que só sobe**: recorde de Fervor por Círculo guardado no herói (telemetria local; o painel "Força da build"
      vem depois).
- [x] **Sem castigo para quem fica parado**: Fervor 0 é o jogo de antes; o automático nunca passa do que a build aguenta.
- Contrato ético: nada de cronômetro ou de bônus que some; o Fervor não custa recurso e não tem prazo.

## Etapa dos Abrasados (2026-12-10, frente F5)

Referências desta etapa, além das da especificação (`docs/especificacao-unicos-gatilhos.md`: PoE 2, Last Epoch, Diablo 4):
a [mitigação de azar do Old School RuneScape](https://oldschool.runescape.wiki/w/Bad_luck_mitigation) (chance que sobe perto
do limite e proteção contra repetidos, para cada peça sair ao menos uma vez) e a discussão de que um contador de garantia à
vista também é um empurrão para continuar gastando ([pity system, G2A](https://www.g2a.com/news/glossary/what-is-a-pity-system-in-gaming-how-guaranteed-pulls-and-drop-protection-work/);
[GameDev.net](https://gamedev.net/news/3360-stop-bad-rng-build-a-pity-system/)).

- [x] **Chance à vista e garantia**: os Círculos mostram "X% por vitória agora · garantido em até N vitórias" por chefe, e o
      Mercador mostra a linha do Abrasado e "garantido em até N apostas", pelas mesmas funções do sorteio.
- [x] **Proteção contra azar que acompanha o jogador**: os dois chefes dos Círculos dividem o contador, então trocar de zona
      não zera nem divide a espera (antes: até 3,3 h sem Abrasado). Maior intervalo medido: 2,18 h.
- [x] **Proteção contra repetidos (newBias)**: o que falta no Registro pesa o dobro, como a proteção de jóias do OSRS.
- [x] **Nada se perde**: o Abrasado nunca vai para a lixeira nem é vendido pela automação; o Registro fica fora da Era.
- [x] **Recompensa média nos desertos**: o despertar (500, 2.000, 6.000 abates) é determinístico, com barra na carta.
- [ ] **Contador de aposta como empurrão**: "garantido em até N apostas" pode puxar para apostar o ouro todo. Fica aceitável
      porque é ouro ganho no jogo, com limite por área que renova por mapas; observar no teste com pessoas.

## Etapa da escala da build (2026-12-10, frente F11; proposta, sem código no jogo)

Referências desta etapa: as árvores do Last Epoch ([Passives](https://lastepoch.fandom.com/wiki/Passives): nós com vários
pontos, travados por pontos gastos na árvore) e do Path of Exile ([Keystone](https://www.poewiki.net/wiki/Keystone): "uma
regra com um lado bom e um ruim"), lidas para `docs/proposta-arvore.md`; e o efeito do gradiente da meta (Kivetz, Urminsky e
Zheng, *The Goal-Gradient Hypothesis Resurrected*, Journal of Marketing Research, 2006): quem vê quanto falta acelera
perto da meta.

- [ ] **Meta de médio prazo à vista**: cada ramo mostra "pontos neste ramo: 14/22 para o Voto" (gradiente da meta), e o
      Voto chega entre 2 e 3 h, onde a curva de poder de hoje achata (medido com `scripts/escala.ts`).
- [ ] **Escolha com troca, não "+5%"**: notável a cada 5 a 8 pontos com uma regra nova, e Voto com ganho "mais" e fraqueza
      que aparece na ficha antes da compra (prévia "e se" do worker).
- [ ] **Nenhum ponto inútil**: 6 raízes úteis no nível 2, pontos de Talento separados dos de skill (decisão D1 pendente).
- Contrato ético: o reset da árvore continua barato e nada na árvore custa dinheiro ou tempo de espera; o Voto que se arrepende
  volta no reset.

## Etapa das salas (2026-12-10, frente F6)

Referências desta etapa (`docs/proposta-salas.md`, seção 2):
- salas especiais que se anunciam pela porta, no Binding of Isaac ([wiki](https://bindingofisaacrebirth.wiki.gg/wiki/Rooms));
- objetivo sorteado por eco, mostrado antes de entrar, no Last Epoch ([Maxroll](https://maxroll.gg/last-epoch/monolith/beginner-guide));
- moldes à mão com peças que variam, no Spelunky ([Kazemi](https://tinysubversions.com/spelunkyGen2/)).

O que entrou:
- [x] **A repetição ganha propósito**: preso numa área, cada mapa traz um objetivo pequeno que a heroína cumpre sozinha;
      sem prazo, e não cumprir não custa nada.
- [x] **Chance à vista**: a recompensa do objetivo é sorteada, e a rota mostra as três possibilidades com a chance de cada uma
      e a barra da Pedra (item 3 do contrato).
- [x] **Surpresa anunciada**: as salas especiais aparecem na rota antes de a heroína chegar; nada de armadilha escondida.
- Contrato ético: a emboscada prende a heroína na sala, mas o recuo por mortes vale ali como em qualquer sala, e quem fica
  parado não perde nada.
- Sala de enxame (2026-12-11): o estouro em massa é o momento de recompensa que o usuário apontou ("a build explodindo a tela"); é anunciada na rota, não tem prazo nem castigo por perder e o drop vem do Conjurador, à vista.
## Etapa do visual dos Votos (2026-12-11, frente F3b)

Referências desta etapa: o padrão "carregar e liberar" do catálogo de *game juice*
([Charge and release](https://gamejuice.pages.dev/patterns/charge-and-release): a antecipação aumenta o valor percebido da
liberação, a liberação cresce com a carga, e **entregar pouco depois de uma carga forte é pior do que não carregar**); o
princípio de antecipação aplicado a jogo ([Adding weight, part 2: anticipation](https://gamedeveloper.com/design/adding-weight-to-your-game-design-part-2-anticipation));
e o levantamento sobre *juice* de Pichlmair e Johansen ([arXiv 2011.09201](https://arxiv.org/abs/2011.09201)): feedback
demais esconde o que importa na mecânica, então a carga precisa continuar legível.

- [x] **Carga à vista o tempo todo** (Pira Adormecida): cada abate deixa uma brasa no chão, apagada no começo e cada vez
      mais viva; perto do teto (75%) as brasas soltam faíscas. Quem joga vê a pira encher sem abrir tela nenhuma (gradiente
      da meta da etapa anterior, agora no chão da arena).
- [x] **A liberação nunca entrega pouco**: a detonação é sempre o tratamento completo (inspiração de 0,14 s com as brasas
      acendendo brancas, colunas de fogo do centro para fora, onda, clarão, pausa, tremida, "×N" das brasas e som próprio),
      fora da regra relativa do estouro em massa, que podia rebaixá-la a "médio".
- [x] **Cadeia que cresce até o fim**: os 8 elos da Ruína em Cadeia têm cor, tamanho e tom próprios (o 8º é azul, a chama
      mais quente), para o elo mais fundo valer mais que o 4º.
- [x] **Escolha visível no corpo**: cada Voto deixa uma marca discreta e permanente na heroína (a decisão de build aparece
      na arena, não só na ficha).
- Contrato ético: nenhum efeito novo esconde a heroína nem pisca forte ("Reduzir tremidas e flashes" para o pulso, o reflexo
      e as faíscas; a intensidade dos efeitos apaga as brasas só até a metade, porque elas são informação).

### Horda legível: How Many Dudes? (referência do usuário, 2026-12-11; só nota, sem código)

Fonte: página da Steam (app 3934270: descrição, trailer e 10 capturas) e a [entrevista na Kotaku](https://kotaku.com/how-many-dudes-crashlands-butterscotch-shenanigans-interview-2000652567).
Roguelike autobattler de esquadrão (Butterscotch Shenanigans, 2026) em que centenas de unidades brigam numa arena redonda.
O que mantém a tela legível com 200+ unidades e sangue:

- **A pergunta do jogo é um número.** Antes da luta, o cartão mostra os dois lados contados ("269 Gansos-canadenses" contra
  "10 Panteras"). Na luta, o HUD conta "53/101 Caras" e tem uma barra de vida por tipo de unidade, com o ícone e a
  contagem. O número é o gancho e o placar ao mesmo tempo.
- **Contorno escuro grosso em toda unidade** e uma cor de massa por tipo (os bebês laranja, os vikings vermelhos, os
  alienígenas verdes). A multidão se lê como manchas de cor separadas, não como indivíduos, e o golpe é uma estrela branca
  que aparece em qualquer uma delas.
- **O chão guarda a luta.** As poças de sangue (vermelho saturado sobre um chão claro e liso) ficam a rodada inteira. Na
  rodada 69 o chão é o registro de onde a briga foi mais feia, sem nenhum texto.
- **Um evento grande fica em cima da multidão, não sobre ela.** A explosão "cogumelo" sobe acima do bolo de unidades, e
  um anel vermelho no chão marca a área. As unidades embaixo continuam desenhadas e contornadas.
- **Onde difere de nós:** eles não têm uma heroína para achar: a câmera é fixa, todas as unidades valem igual e o jogador
  só assiste ao esquadrão. Também usam um chão claro e liso com arte vetorial cartunesca e cores chapadas. Nós usamos pixel
  art 16 px em salas escuras, com uma personagem que precisa ficar visível em qualquer quadro. Logo, contraste de valor
  (claro sobre escuro) e não de matiz, e nada de cobrir o centro.

Ideias concretas para o Oathbrand (propostas para a coordenação, em ordem de custo):

1. **Contagem na sala de enxame** (UI, barato): no trilho das salas, "Crias 28/52" com o ícone, no lugar do "faltam N";
   o cartão da sala (onda e leitura antes da luta) diz o total que vem. O "×N" do fim continua na arena. Os números vêm do
   quadro (a F6 já manda `brood` com `n`); a UI só mostra.
2. **Manchas que ficam no chão até a sala acabar** (arena): cada morte deixa uma mancha pequena na cor do monstro (osso
   cinza, icor violeta das crias, brasa dos demônios, sangue). Elas ficam na camada do chão, por baixo das sombras, num pool
   com teto (~120, as mais velhas saem primeiro) e apagam na troca de sala. No chão escuro: valor médio-claro com borda
   mais escura, para ler sem brilhar. "Reduzir efeitos" corta para a metade. O estouro grande deixa uma mancha maior no
   centro, como marca do recorde.
3. **Contorno de 1 px nos monstros de horda** (pipeline de arte): conferir nas capturas de densidade (cena `pico`) se os
   sprites dos comuns já têm a borda escura do PixelLab. Onde não tiverem, assar o contorno no atlas (`personagem.mjs`),
   nunca com filtro em tempo real (custo com 200 monstros). Os comuns mantêm um matiz por família, para a horda virar
   manchas de cor separadas.
4. **Estouro em massa que sobe** (arena): o completo ganha uma coluna ou nuvem que sobe acima do bolo, mais um anel no
   chão marcando a área, em vez do clarão redondo sobre o centro. A heroína e os corpos continuam visíveis embaixo,
   e o tamanho do evento se lê pela altura.
5. **Barra da horda por tipo** (UI, só se a 1 não bastar): na sala de enxame, uma barra fina como a do chefe, "Conjurador"
   mais "Crias", com o número, para quem joga parado ler o progresso da sala de longe.


### Revelação da forja: um a um, com o melhor brilhando mais (F10b, 2026-12-11)

Referências: o resultado de uma ação que custa recurso vale mais quando chega em partes, com antecipação curta e o tamanho
do evento lido pelo efeito ("Juice it or lose it", Jonasson e Purho, GDC Europe 2012); abrir pacote no Hearthstone revela
carta a carta e a raridade alta tem brilho e som próprios. O contrato ético vale: a espera é curta e sempre pode ser pulada.

- [x] **Um a um, curto**: 150 ms por afixo, na ordem da carta; clique ou tecla mostram tudo.
- [x] **O melhor se destaca**: o T1 tem flash, borda dourada e o som `forgeT1` (que toca também com movimento reduzido).
- [x] **Antes e depois**: a linha troca no lugar; o mesmo afixo mostra o tier e o número de antes riscados.
- [x] **Sem cobrar paciência de quem pediu calma**: movimento reduzido mostra tudo na hora.

### Prateleira de Insígnias (F1, 2026-12-11)

Escolha em vez de sorteio na compra, preço à vista, sem relógio: as ofertas mudam por mapa jogado, nunca pelo tempo, e
perder uma oferta não perde nada (o drop continua dando todas). As três famílias aparecem na 1ª hora, uma de cada vez.
