# Análise do teste do usuário (2026-12-10)

O que o usuário viu jogando, as causas achadas no código e nos dados, e o que fazer. Números: dados em `src/data`,
medição de diversão de hoje (`docs/auditoria/2026-12-10-diversao-2/`, 8 corridas de 10 h).

## 1. Defeitos que travam o teste (P0)

### 1a. "A gente ganha o ponto mas não consegue distribuir"
- **Causa.** Skills e Talentos dividem os mesmos pontos (1 por nível). O rank máximo das skills é `1 + piso(nível / 4)`
  (`classes.json → skillRankCap`), então no nível 3 nenhuma skill passa do rank 1. O ponto **só** pode ir para os Talentos.
  Os nós do primeiro nível da árvore estão abertos desde o nível 0.
- **O que piora.** O tutorial (`onboarding.json`, passo `skills`) aponta para a tela de **Skills** assim que há ponto. A tela
  diz "Clique na próxima marca para subir o rank", e a marca está trancada ("Rank 2 abre no nível 4").
- **Correção.** Quando nenhum rank pode subir, a tela de Skills diz o motivo e leva aos Talentos ("Rank 2 no nível 4.
  Gaste o ponto em Talentos", com botão). O tutorial aponta para onde o ponto pode ser gasto. Teste: no nível 3, com 1
  ponto, o caminho até gastar tem no máximo 2 cliques. **Frente: F10** (tela) **+ quem cuida do tutorial**.

### 1b. "Ficamos muito tempo presos no mapa 1 sem entender por que não podemos avançar"
- **Medido.** O Pátio (z1) dura **15 a 24 min** e de **10 a 15 mapas**, nas 8 corridas. É a mesma zona, a mesma arte e o
  mesmo formato de sala.
- **Causa.** Para avançar, são preciso 8 mapas limpos (`config.autoProgress.advanceAfter`) e passar nos checks do Salão:
  vida 260, DPS 28 (× 0,8 = 22,4). Com a heroína no nível 3, com DPS 11 e vida 125–163, ela não passa. **Nada no HUD diz
  isso.** Só a tela de Mapas mostra os números.
- **Correção.**
  1. O objetivo do HUD diz o que falta: "Para o Salão: DPS 11/22 · Vida 163/260 · equipe a arma nova ou suba a Têmpera".
  2. O Pátio deve terminar em **8 a 12 min** (meta da jornada progressiva: um sistema novo a cada poucos minutos). As
     alavancas são `advanceAfter` só no z1, os checks do z2 e os drops garantidos no z1. Medir com `npm run personas`.
  3. O chefe do Pátio, que hoje aparece a partir do mapa 5 (`bossFromMap`), vira o marco: vencê-lo abre o Salão.
- **Frente: F1** (objetivo e economia; já cuida do objetivo do HUD).

### 1c. "Achei o espaço de inventário pequeno, tem scroll"
- Na tela de Equipamento, com 2000 × 1077, a bolsa ocupa uma faixa de ~100 px com uma fileira só, enquanto a heroína tem
  metade da tela vazia ao redor. As 60 vagas precisam caber sem rolagem no computador (pelo menos 1366 × 768), com rolagem
  só no celular. **Frente: F10.**

## 2. Afixos: "vi uma arma com resistência a fogo"

- **Causa.** Não é afixo, é **implícito**. Os implícitos são sorteados de um pool por tipo de peça (`affixes.json →
  implicits`), e não fixados pela base. Numa arma: dano físico 45%, resistência a fogo 18%, a frio 18%, a raio 18%.
  **55% das armas nascem com uma resistência.** Nos jogos de referência, o implícito é a identidade da base (adaga: crítico;
  machado: dano; anel de rubi: resistência a fogo).
- **Os afixos explícitos estão certos.** Nenhuma resistência na arma, nada de vida na arma, bloqueio só no escudo,
  velocidade de movimento só na bota.
- **Diluição** (vale para a forja e para o recombinador):
  - Amuleto: 41 afixos possíveis, de 1% a 7% cada.
  - Arma: 28 afixos, 8 deles de penetração ou chance de ailment, a 2% cada.
  - Achar o que a build quer é loteria, e a forja de receitas fixas sofre com isso.
- **Correção.**
  1. Implícito por base (`items.json`, cada base com o seu implícito, como o `fixedImplicits` que o anel da Ruptura já usa).
  2. Arma sem resistência.
  3. Revisar o pool inteiro por peça com a regra de panorama: o que cada peça "é" (arma: dano; armadura: defesa; joia:
     utilidade e resistência).
  4. Teste de propriedade: nenhum item gerado tem estatística fora da lista da peça, implícito incluído.
- O save não muda de forma: os afixos guardam percentil e o implícito novo vem da base. Itens antigos podem manter o
  implícito velho (saves descartáveis).
- **Frente: F5** (itens e Abrasados, livre).

## 3. Salas todas iguais (P2)

- **Medido.** O Pátio tem 7 desenhos de sala, todos no mesmo retângulo de 20 × 12, com entrada à esquerda e saída à
  direita. Em 20 min de Pátio, a heroína passa por 50 a 75 salas. Os eventos de mapa existem: altar 20%, cofre 15%,
  mercador 12% e Ruptura 35% por mapa. Mas eles não mudam a sala.
- **Referências.** Os geradores bons juntam peças fixas em ordem variada e guardam salas raras e reconhecíveis (cofre,
  altar, sala de objetivo) como marco. Sorteio puro parece artificial e cansa.
  [Giant Bomb](https://giantbomb.com/randomly-generated-dungeons/92-167/);
  [Minecraft Dungeons, peças fixas e aleatórias](https://www.minecraft.net/en-us/article/the-road-dungeons);
  [masmorras estruturadas](https://c0mpiling.bearblog.dev/procedural-generation-part-1-structured-dungeons/).
- **Proposta.**
  1. **Formas:** corredor estreito, sala redonda (arena), L, duas câmaras com porta no meio, ponte sobre lava.
  2. **Salas especiais** com cara própria: o cofre numa câmara trancada, o altar num nicho iluminado, a emboscada de elite
     com portas que fecham, e o tesouro do chefe. São raras e anunciadas.
  3. **Modificador do mapa visível** no mapa e no chão: "escuro", "horda", "cinzas ardentes".
  4. **Variedade por zona:** cada zona com uma peça marcante só dela.
  5. **Quando não dá para avançar**, o mapa repetido oferece um objetivo pequeno, como "mate o elite marcado" ou "abra o
     cofre", para que repetir tenha propósito.
- **Frente:** primeiro uma proposta com medida e esboço, sem código (**F6**, livre). A arte das peças vai para a F8.

## 4. Escala: "temos poucas maneiras de escalar"

**Inventário do que existe hoje:**

| Eixo | Hoje |
| --- | --- |
| Afixos | 61, todos "aumentado" (somam entre si) |
| Skills | 12, rank até 10 (+3 dos itens) |
| Árvore de Talentos | **20 nós, 61 pontos, 6 notáveis, 0 Votos** |
| Insígnias | 17 |
| Gatilhos (cadeias) | 6 regras |
| Abrasados | 8 |
| Forja | Têmpera 0–5, receitas fixas |

O design (`docs/design.md`) promete que os multiplicadores "mais" (que multiplicam em vez de somar) vêm dos Votos, das
especializações e das Insígnias. **Os Votos não existem.** Sem "mais", a build cresce em linha: cada peça nova soma um
pouco e nada muda a forma de jogar. É por isso que o estouro cresce pouco antes de 3 h.

**Como escalar (propostas, por ordem de impacto):**
1. **Votos na árvore** (3 a 5 para a classe): troca grande com fraqueza visível. Exemplos: "as cadeias não têm teto de
   profundidade, mas a vida cai 30%"; "todo abate acumula brasa; nada explode até a Fúria". É o que dá "mais".
2. **Árvore maior** (abaixo).
3. **Conversão e gatilhos que escalam:** físico → fogo, número de saltos da cadeia por notável, explosão que herda parte
   do excesso de dano.
4. **Abrasados que definem a build**, e não só números maiores.
5. **Medir a escala:** uma curva de poder no simulador (DPS × abates por minuto por hora de jogo, por build), com metas:
   crescer mais rápido entre 1 h e 3 h, e as 3 builds com curvas parecidas e formas diferentes.

### 4a. Árvore maior ("para não ganhar pontos inúteis")
- **Hoje:** 20 nós e 61 pontos; a árvore fecha por volta do nível 60, e cada ponto quase sempre "+5% de algo".
- **Referências:** o Last Epoch pede 113 pontos no total por personagem (1 por nível + missões), numa árvore base e de
  maestria por classe, além das árvores por skill
  ([Sportskeeda](https://sportskeeda.com/mmo/all-last-epoch-quests-passive-point-rewards-explored);
  [Icy Veins](https://www.icy-veins.com/last-epoch/passive-points)).
  Path of Exile tem uma árvore enorme e compartilhada.
- **Proposta:** **60 a 80 nós** em 3 ramos (Sangue, Ferro, Fúria) com sub-ramos por arquétipo (cadeia de explosões,
  sangramento, muralha, crítico). Cada 5 a 8 pontos chegam a um **notável** que muda algo. Os **Votos** ficam nas pontas.
  Não dá para pegar tudo: no nível 100 o jogador tem ~100 pontos para ~180 de árvore, então escolher importa.
- **Regra da casa:** a tela de Talentos aprovada foi feita para 20 nós. A árvore maior precisa de um **esqueleto HTML
  novo** antes do código.

### 4b. Recombinador na forja ("escolher 2 ou 3 itens, selecionar os atributos com chance de vir e rolar os outros")
- **Referência:** o Recombinador do Path of Exile (liga Sentinel, 2022). Junta 2 itens; a base sai de um dos dois (50%);
  cada modificador tem chance de passar; o resto se perde
  ([poewiki](https://www.poewiki.net/wiki/Recombinator); [poedb](https://poedb.tw/Recombinator)). Lá, a falha destrói
  os dois itens, e o jogador não escolhe os modificadores.
- **A nossa versão** (contrato ético: chance à vista, sem sorteio escondido):
  1. Escolher 2 ou 3 itens **da mesma peça**; um deles é a base (o jogador escolhe).
  2. Marcar os afixos que quer manter. Cada marcado tem chance à vista, menor quanto mais se marca (por exemplo 1
     marcado: 85%; 2: 65% cada; 3: 45% cada; 4: 30%). Os não marcados são sorteados de novo no pool da peça.
  3. Custo: os itens usados + Cinza Arcana. Nunca destrói tudo: no pior caso sai um item com os afixos novos.
  4. A tela mostra antes: a chance de cada afixo e a chance de sair com todos.
- **Por que encaixa:** dá destino aos itens bons que não servem sozinhos (hoje vão para a Cinza), dá meta de caça ("preciso
  de outro anel com resistência a frio") e consome itens e Cinza, o problema que a F1 acabou de atacar.
- **Depende de** reduzir a diluição (item 2): com 41 afixos no amuleto, o "rolar os outros" é loteria pura.
- **Nome** (o glossário não pode usar "Recombinator"): sugestões "Crisol", "Fundição" ou "Fusão de Brasa".
- **Caminho:** primeiro o esqueleto HTML da tela, depois as regras na simulação, depois as medidas (quantos itens e
  quanta Cinza por mês de Era).

### 4c. Acumular e liberar (detalhe da ideia anterior)
- **O que é:** durante a Fúria Desencadeada (suprema), por 4 a 6 s, as mortes não somem: cada inimigo morto vira uma
  **marca de brasa** no chão, e o excesso de dano do golpe que o matou fica guardado nela. No fim, tudo detona junto. Cada
  marca explode em área com dano igual a uma parte do que guardou, e quem morre nessa explosão também detona (cadeia, com
  o teto de profundidade que já existe).
- **Escala com a build:** mais abates na janela = estouro maior; mais dano = mais excesso guardado; os nós e o Voto da
  árvore aumentam a duração, a parte guardada ou a profundidade da cadeia. É o tempo comprimido da volta à aba, de
  propósito e uma vez por recarga.
- **Teste antes de decidir:** a simulação mede o tamanho do estouro da suprema por hora de jogo (meta: o maior estouro do
  mapa, acima do p90 de hoje: 13 na primeira meia hora, 35 entre 3 h e 6 h, 51 a 54 depois de 6 h) e o banco "pico" mede
  o desempenho.
- Depende da F3 (estouro relativo) e de um dono de simulação. Proposta para depois das telas, junto com os Votos.

## 5. Frentes e andamento

| Frente | Estado | Próximo |
| --- | --- | --- |
| F10 Tela do Herói | Equipamento e Atributos no master; **Skills pronta** (bate com o esqueleto); ações da carta viraram ícones; toque lento corrigido | ponto sem destino (1a), bolsa (1c), depois Talentos |
| F10b Bancada e Mercador | Bancada no master; Mercador em andamento, parado no limite de uso | retomar o Mercador |
| F10c Mapas, Filtro e Opções | **Mapas integrando agora**; falta a chave do Fervor atrás do botão em 1366 | chave, depois Filtro e Opções |
| F3 Efeitos | parte 7 parada no limite de uso | retomar: estouro relativo, recorde, crédito |
| F4 Combate | parte C sem solução (sustos, parte do Fervor, ritmo do nível 30) | retomar com o que mediu |
| F1 Economia | **Cinza integrando agora** (fim de 10 h: 25–1.448, antes 1.777–8.872) | mapa 1 (1b); depois ouro e desmanche |
| F8 Arte | **marca do chão aprovada, integrando agora**; abertura espera a F10 | abertura depois das telas |
| F5 Abrasados | no master | implícitos e afixos (2) |
| F6 Fervor | no master | proposta de salas (3) |

## 6. Prioridades

1. **P0, agora** (trava o seu teste): ponto sem destino (F10), mapa 1 explicado e mais curto (F1), bolsa (F10).
2. **P1, fecha a interface:** Skills, Talentos, Mercador, Filtro e Opções; implícitos por base (F5).
3. **P2, diversão:** estouro relativo (F3), parte C do combate (F4), proposta de salas (F6).
4. **P3, escala** (decisão sua: antes ou depois de fechar a Fase 1): Votos + árvore maior, recombinador, acumular e
   liberar na suprema. Cada um começa por esqueleto HTML ou proposta medida, antes do código.
