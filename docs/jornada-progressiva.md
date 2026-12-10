# Jornada progressiva: análise da primeira hora (2026-12-09)

Pedido do usuário:
- "a mecânica pode ser colocada em uma área intermediária, não logo de início; de início tem que ser progressivo
  para o jogador entender como equipar, como melhorar, distribuir os pontos na build";
- "precisa analisar muito melhor".

Esta análise substitui a lista "Prioridades de mecânica" anterior, que olhava sistemas e números e não a
experiência de quem joga pela primeira vez.

## Método

- **Skill do projeto:** `arpg-balance`, carregada antes da análise. Na conta do usuário não há skill de game
  design ou de teste de jogo (busca sem resultado), e skill de terceiros só entra depois de ler e conferir a licença.
- **Medições sem tela** (roteiros em `art/raw/playtest/`, rodar com `npx tsx <arquivo>`):
  - `primeiras.ts`: quando acontece cada "primeira vez" na jornada, com a automação ligada e desligada.
  - `iniciante.ts`: iniciante que não mexe em nada, com a automação desligada.
  - `fatia.ts`: 3 h sem cliques nesta versão.
- **Navegador em modo de teste:** a sessão do relatório `docs/playtest-2026-12-09.md`.
- **Pesquisa de primeira experiência (FTUE)** em referências de idle, ARPG e design de tutorial. Fontes no fim.

## O que acontece hoje (seed 1)

### Linha do tempo das primeiras vezes

| Momento | Automação ligada (padrão) | Automação desligada |
| --- | --- | --- |
| 1º item na bolsa / 1º Encantado | 0,0 min | 0,0 min |
| 1º Primoroso | 0,9 min | 0,9 min |
| Pátio vencido (abre Skills) | **0,9 min** (um mapa só) | 0,9 min |
| 1º material de crafting | 1,6 min | 1,7 min |
| Nível 2 (1º ponto) | 1,9 min | 2,1 min |
| Salão vencido (abre Filtro, Ruptura, Bancada) | **5,9 min** | não vence em 1 h |
| 1ª Insígnia | 7,3 min | 7,6 min |
| 1ª morte | — | 6,4 min |
| Bolsa cheia | 35 min | 16 min |

### Iniciante que não mexe em nada, com a automação desligada (1 h)

- Usa só a arma inicial: 1 de 10 peças equipadas, com 58 melhorias paradas na bolsa.
- Acumula 35 pontos de atributo e 8 de skill.
- Morre 16 vezes, num vaivém entre o Pátio e o Salão.
- O jogo pede atenção (selos no menu), mas não diz o que fazer.

### Como o jogo ensina hoje

- **Automação desde o minuto 1.** "Equipar melhorias" e "Alocar pontos pelo preset" vêm ligados
  (`settings.autoEquip`, `autoAllocate`). A primeira dica diz "Itens melhores são equipados sozinhos".
- **Seis dicas, só texto.** Uma para cada janela que abre, sem pedir nenhuma ação nem apontar onde clicar.
- **Desbloqueio por zona vencida, não pelo momento em que faz sentido:**
  - a aba Skills só abre depois do Pátio, embora os pontos de skill cheguem no nível 2;
  - a Bancada abre depois do Salão, quando esta versão já terminou;
  - o Filtro chega na mesma hora que a Bancada e a Ruptura.
- **Raridades sem degrau.** O Primoroso cai no primeiro minuto, então o jogador não aprende a escada Comum →
  Encantado → Primoroso.

## Diagnóstico

1. **Nada é aprendido fazendo.** Com a automação ligada, o jogador nunca precisa equipar, ler um afixo nem
   distribuir ponto.
   - Contradiz o próprio design: "se o jogador repete uma ação 3 vezes, ela vira botão ou automação". A
     automação vem **depois** da repetição, não antes.
   - As referências dizem o mesmo:
     - mostrar o sistema quando ele passa a importar (revelação progressiva);
     - ensinar fazendo, não lendo;
     - automatizar só depois que o jogador entendeu a tarefa.
2. **Tudo chega junto.** Oito sistemas aparecem em 7 minutos (equipar, raridades, skills, pontos, materiais,
   Filtro, Bancada, Ruptura, Insígnia).
   - Referências de idle alertam contra ensinar tudo de uma vez; o próprio AdVenture Capitalist cita o peso
     de ensinar num idle.
   - O PoE espalha as gemas pelo ato 1, uma recompensa por chefe ou missão.
3. **O portão de dificuldade já existe, mas está escondido.** Sem equipar e distribuir, o herói não passa do
   Salão. É o momento natural de ensinar, só que a automação ligada o apaga.
4. **Conflito com uma lição da skill `arpg-balance`.** A skill diz: "pontos não gastos e itens não equipados matam
   o herói idle; automações ligadas por padrão". A saída é liberar a automação **cedo**, logo depois do jogador
   fazer a ação à mão algumas vezes, e manter o Pátio indulgente. O herói nunca fica preso morrendo, e o jogador
   aprende antes.

## Proposta: zonas 1 e 2 viram "Fundamentos"; as mecânicas novas vão para a área intermediária

Princípios:
- um sistema novo por vez;
- cada um ensinado por uma ação guiada (o ícone do menu pulsa e o alvo ganha destaque);
- cada um com uma recompensa ligada a ele;
- a automação libera depois de 2 ou 3 repetições à mão;
- nada abre antes de ter uso.

| Quando | O jogador aprende | Como (ação guiada) | Abre / libera |
| --- | --- | --- | --- |
| Pátio, 1º mapa | o herói luta sozinho; poção | dica curta sobre a barra e a poção | — |
| 1º drop garantido (Comum, melhor que o equipado) | **equipar** | "Novo item! Abra a bolsa (I)": o ícone pulsa, o item ganha seta e o texto diz "clique direito para equipar" | — |
| Nível 2 | **distribuir atributos** | "+5 pontos: abra Personagem (C)": os emblemas pulsam, e "+1 em Força" mostra o ganho | — |
| 1º ponto de skill | **subir rank de skill** | a aba Skills abre agora; o próximo rank da skill principal fica em destaque, e a dica do rank 5 diz o que muda | Skills |
| Depois de 3 equipadas à mão | — | "Você equipou 3 vezes: o herói pode fazer isso sozinho no fim de cada mapa" | botão "Equipar melhorias" e opção automática |
| Depois de 2 distribuições à mão | — | idem, para pontos (preset da build) | alocação automática |
| Chefe do Pátio (~10–15 min, 3–4 mapas) | chefe pede equipamento | checks visíveis na janela de Mapas | Salão; 1º Encantado garantido |
| Salão, 1º Encantado | **ler modificadores e comparar** | dica do item com afixo, tier e faixa; a comparação lado a lado já existe | — |
| 1ª Pedra de Ascensão | **melhorar item** | a Bancada abre com o item azul pré-escolhido: "Ascensão: azul vira amarelo e ganha um afixo" | Bancada |
| Bolsa a 75% | **filtrar o loot** | "A bolsa está enchendo: o Filtro decide o que guardar" | Filtro |
| Chefe do Salão (~45–60 min) | **Insígnias** | 1ª Insígnia garantida e encaixe guiado na skill principal | fim dos Fundamentos |

**Área intermediária** (zona 3 em diante; aqui entram as mecânicas):
- estados elementais com marca no monstro e resistências por família (o espectro resiste a frio...);
- raros com placa e afixos visíveis;
- Ruptura;
- modificadores de mapa;
- efeitos visíveis das Insígnias;
- loot que mexe na skill.

Os Círculos Infernais vêm depois da campanha, como no design. Até lá, **o limite desta versão vale como
"Fundamentos"**: o critério de pronto é que um jogador novo aprenda os oito pontos acima em 45 a 60 min, sem ler
nenhum texto longo e sem nenhum sistema sem explicação.

## O que muda no projeto

1. **Motor de passos guiados, guiado por dados** (`src/data/onboarding.json`):
   - cada passo tem gatilho, alvo a destacar, condição de conclusão e recompensa;
   - o progresso fica no save; o worker decide, a interface só destaca o que o snapshot manda.
2. **Ritmo dos Fundamentos** (dados; balanceamento liberado pelo usuário para isto):
   - Pátio em 3–4 mapas;
   - escada de raridade: só Comum no 1º mapa, Encantado depois do 1º chefe, Primoroso raro no Salão;
   - drops garantidos de ensino;
   - Bancada e Filtro abrem pelo gatilho, não pela zona.
3. **Automação que se conquista:** `autoEquip` e `autoAllocate` começam travadas e destravam pela contagem de
   ações manuais. Os saves antigos mantêm tudo destravado (migração).
4. **Telas:** o rework segue a ordem dos passos, porque cada passo precisa da sua tela legível:
   - inventário e dica do item;
   - Personagem com emblemas;
   - Skills com a árvore;
   - Bancada com o item no centro.
5. **Teste por persona**, repetido a cada mudança:
   - (a) novato passivo e (c) experiente com automação ligada, pelo simulador;
   - (b) novato que segue as dicas, por roteiro no navegador.
   Mede o tempo de cada marco, as mortes, o tempo preso e os sistemas sem explicação.

## Implementado (2026-12-09)

- **Motor de passos:**
  - `src/data/onboarding.json` (esquema em `src/data/schemas.ts`) e `src/sim/onboarding.ts`;
  - progresso no save, versão 2, com migração: quem já jogava fica com tudo liberado;
  - o snapshot manda `guide` e `automation`;
  - o balão fica no canto de baixo, com a seta no ícone da janela; o alvo pulsa dentro da janela (classe
    `guia-<passo>`);
  - "Já conheço ARPG" libera tudo (o simulador de balanceamento usa isso).
- **Passos:**
  - equipar (até 3 peças à mão, e aí libera a automação);
  - atributos (2 distribuições);
  - Skills (abre no 1º ponto e termina no 1º rank à mão);
  - Bancada (1ª Pedra de Ascensão, depois do Pátio e a partir do nível 4);
  - Filtro (bolsa a 75%);
  - Insígnia (a 1ª vitória no Salão dá uma que cabe na skill principal).
- **Automação conquistada:**
  - "Equipar melhorias" automático libera com 3 equipadas à mão;
  - "Alocar pontos" automático libera com 2 distribuições de atributo **e** 1 rank de skill à mão, para não pular
    o passo de Skills;
  - em Opções e em Skills, a opção aparece travada com a contagem.
- **Ritmo:**
  - o Pátio tem 4–5 salas, com 3–4 grupos por sala;
  - o chefe vem no 5º mapa (antes, o mapa termina numa "Saída");
  - o Pátio não dá Primoroso.

### Medição por persona (`scripts/playtest/jornada.ts`, antes `art/raw/playtest/personas.ts`; 40 min, seeds 1 e 3)

| Marco | Antes (todos) | Novato guiado | Veterano (pula) |
| --- | --- | --- | --- |
| Equipar (3 à mão) / automação | automático no minuto 0 | 0,6–4,3 min | — |
| Skills | 0,9 min (com o Pátio) | 2,4–3,1 min | — |
| Pátio vencido | 0,9 min | 5,9–6,4 min | 5,5 min |
| Atributos (2) / alocação automática | automático | 6,3–7,2 min | — |
| Bancada | 5,9 min (com o Salão) | 10–12 min | — |
| Salão vencido | 5,9 min | 20–21 min (2 mortes no começo) | 9,6 min (0 mortes) |
| Filtro | 5,9 min | 30–32 min | — |

O novato passivo (não mexe em nada) continua morrendo no Salão e fica com 1 peça equipada. O balão e o selo do
menu dizem o que fazer, e "Já conheço ARPG" libera tudo. Fica a avaliar se, depois de N mortes sem agir, o balão
deve oferecer "Equipar melhorias" num clique (já existe no HUD).

**Ainda não feito:**
- o Salão leva 20 min para o guiado (a meta era 45–60) e o Filtro chega aos 30 min;
- o ajuste fino fica para o balanceamento (decisão do usuário: "pode ser ajustado depois").

## Fontes

- Revelação progressiva e ensinar fazendo:
  - [Acagamic, Progressive Disclosure](https://medium.com/the-acagamic-tip-tuesday/the-acagamic-tip-tuesday-11-progressive-disclosure-e3822dac00a)
  - [Game Developer, Teaching game mechanics: a hierarchy of learning](https://www.gamedeveloper.com/design/teaching-game-mechanics-a-hierarchy-of-learning)
  - [Game Developer, Immediate feedback in tutorials](https://www.gamedeveloper.com/design/how-to-make-game-tutorials-better-immediate-feedback)
- Idle:
  - [lições do AdVenture Capitalist](https://www.globalgamesforum.com/ctv/idle-game-design-lessons-from-developing-adventure-capitalist)
    (não ensinar tudo de uma vez; o peso de ensinar num idle)
  - [Subpixel, 10 regras](https://www.patreon.com/Subpixel/posts/10-rules-for-160530914)
  - [automação depois de entender a tarefa](https://www.seeles.ai/resources/blogs/how-to-build-resource-automation-for-an-original-game-inspired-by-forager-with-ai)
- Primeira experiência:
  - [Unity, 10 FTUE tips](https://unity.com/how-to/10-first-time-user-experience-tips-games)
  - [Meta, onboarding e progressão](https://developers.meta.com/horizon/blog/growth-insights-series-best-practices-user-onboarding-recall-progression/)
- ARPG: no PoE, as gemas vêm por recompensa de chefe e missão ao longo do ato 1
  ([Maxroll, campanha](https://maxroll.gg/poe/getting-started/campaign-guide)).
