# Prompt — Idle ARPG de Ligas (PoE + Hero Siege) no navegador

Dec 9, 2026 · @Rafael

## Como usar

Cole o bloco da seção **O prompt** num agente de código (Claude Code, Cursor etc.) para gerar o MVP. Antes do prompt ficam as definições do jogo, a análise PoE × Hero Siege e os requisitos; depois dele, a referência pesquisada de mecânicas originais (só consulta, o jogo não copia tudo).

O jogo proposto: idle ARPG de temporadas (ligas), combate automático, loot e crafting estilo Path of Exile, progressão e visual pixel art estilo Hero Siege, rodando 100% no navegador.

## Definições do jogo

Um idle ARPG de temporadas, com a profundidade de build do Path of Exile cortada pela metade e o ritmo, o loot colorido e a pixel art do Hero Siege. O jogador decide; o herói luta sozinho.

| Item | Definição |
| --- | --- |
| Nome | Provisório, a definir (codinome "Ashbound") |
| Gênero | Idle ARPG / incremental com loot |
| Plataforma | Navegador (desktop e mobile), instalável como PWA |
| Modo | Single-player, save local, temporadas com ladder (ladder online só na fase 3) |
| Visual | Pixel art top-down, dark fantasy com cores de raridade fortes |
| Público | Quem gosta de ARPG mas não tem tempo para jogar 3 h seguidas |
| Sessão típica | Check-in de 2–5 min (coletar, equipar, craftar) e sessões de 20–40 min de build |
| Monetização | Em aberto (ver decisões em aberto) |

**Pilares** (toda feature precisa servir pelo menos um):

1. **Caçar loot** — todo mapa tem chance real de um drop que muda a build.
2. **Build com poucas decisões fortes** — menos nós e números, cada escolha com impacto visível.
3. **Progresso sempre** — online ou offline, o personagem nunca para.
4. **Temporada nova, motivo pra voltar** — uma mecânica nova e um recomeço a cada temporada.

**O que o jogo não é:**

- Não exige reflexo, mira ou clique repetido.
- Não tem 1.500 nós de árvore, 6-link ou dezenas de orbs.
- Não tem troca entre jogadores no MVP (todo mundo é "solo self-found").

**Loop principal:**

1. Escolher zona ou mapa e as opções do encontro de liga.
2. Herói limpa ondas e o boss sozinho.
3. Loot passa pelo filtro: guarda, vende ou desmancha automaticamente.
4. Jogador equipa, crafta, gasta pontos.
5. Herói fica mais forte → tier de mapa maior → loot melhor.

**Meta loop:** campanha (5 atos, uma dificuldade) → Atlas e mapas → temporada termina → personagem vai para o modo permanente → nova temporada começa do zero.

## Análise PoE × Hero Siege: o meio-termo

Regra geral: a estrutura vem do Hero Siege (classes com árvore própria, atos × dificuldades, crafting por receitas) e a profundidade de build e endgame vem do PoE, cortada para caber em telas de idle.

| Sistema | Path of Exile | Hero Siege | Decisão (meio-termo) | Por quê |
| --- | --- | --- | --- | --- |
| Classes | 12 classes, 3 ascendências cada no PoE2 | Mais de 17 classes, cada uma com árvores de talento próprias | 4 classes no lançamento; cada uma escolhe 1 de 2 especializações no nível 30 | Poucas classes bem feitas, conteúdo novo a cada temporada |
| Habilidades | Gemas soltas + até 5 suportes por skill | Skills vêm da árvore da classe | Skills vêm da árvore da classe; 4 slots ativos; cada skill aceita 2 runas de suporte que dropam | Mantém o "modificar skill" do PoE sem gerenciar gemas |
| Árvore passiva | Árvore compartilhada gigante | Árvore por classe + Incarnation após nível 100 | Árvore da classe (\~40 nós) + Hero Level infinito depois do nível 100: cada Hero Level dá 1 ponto na Árvore de Encarnação (\~120 nós, 6 keystones) e vale para todos os personagens da temporada | Keystones dão o "momento PoE" sem 1.500 nós; no Hero Siege havia reclamação de Hero Level não compartilhado entre personagens |
| Atributos | FOR/DES/INT vêm da árvore e itens | Pontos distribuídos por nível | 4 atributos (FOR, DES, INT, VIT), 5 pontos por nível, reset com ouro | Decisão simples e reversível |
| Defesas | Vida, ES, armadura, evasão, bloqueio, 4 resistências | Mais simples | Vida, armadura, esquiva, 3 resistências (fogo, frio, raio) com teto de 75% | Resistência vira objetivo claro de equipamento |
| Raridades | Normal, Mágico, Raro, Único | Normal, Superior, Raro, Lendário, Mítico, Satânico, Angélico, Profano | Só 3: Normal (branco), Mágico (azul), Raro (amarelo). Diferente do PoE, o Normal já vem com 1–2 afixos básicos | Fácil de ler; nenhum drop é lixo puro; o brilho vem do tier dos afixos e das estrelas |
| Modificadores | Prefixo/sufixo, até 6 mods, tiers por item level | Stats aleatórios mais simples | Normal: 1–2 afixos básicos (vida, armadura, dano, resistência). Mágico: até 3. Raro: até 5. Sem divisão prefixo/sufixo. Tiers T1–T5 visíveis; item level limita o tier | Tooltip legível no celular |
| Crafting | Dezenas de orbs | Sockets, runas, upgrade de estrelas, desmanche em cristais | Estilo Hero Siege: bancada de receitas fixas (3 runas ou gemas iguais = 1 do nível acima; runas + gema + item branco = sockets), gemas engastadas, runewords, desmanche em cristais, estrelas 0–5 sem quebrar. Só 3 orbs: Elevação (sobe 1 raridade), Reforja (rerrola os afixos), Polimento (rerrola os valores) | Receita visível = resultado previsível; o crafting do PoE é complexo demais para idle |
| Economia | Orbs como moeda, sem ouro | Ouro + mercado entre jogadores | Ouro é a moeda principal (vendedor, receitas, estrelas, reset); orbs, runas, gemas e cristais são materiais; sem troca no MVP | Sem backend e sem economia para balancear |
| Inventário | Grade com itens de tamanhos diferentes | Grade | Cada item ocupa 1 slot; 60 slots + baú com abas | Grade "tetris" atrapalha idle |
| Filtro de loot | Filtro externo detalhado | Filtro no jogo | Filtro no jogo com presets + auto-vender e auto-desmanchar | Essencial para quem não está olhando |
| Progressão | Campanha → Atlas | Atos em 4 dificuldades → Wormholes, Zonas Satânicas | Campanha de 5 atos numa dificuldade só, curta e pulável a partir do 2º personagem da temporada → Atlas simples (Waystones T1–T10, sem torres) + Wormhole infinito + Zona Satânica, onde o jogador escolhe o nível de dificuldade (I–X) | Hero Siege cortou o Pesadelo para reduzir repetição; a campanha longa do PoE2 é uma das reclamações mais comuns |
| Mecânica de liga | Encontros complexos em tempo real | Mecânica sazonal que vira permanente | Evento automático no mapa com 1 escolha do jogador antes ou depois | Mantém decisão sem exigir atenção ao vivo |
| Relíquias | Não tem | Relíquias orbitam ou seguem o herói | 3 slots de relíquia com nível | Coleção + efeito visual barato |
| Mercenário | Não tem (PoE1 teve em liga) | Companheiro com equipamento e árvore | Fora do escopo inicial; depois: 1 mercenário, 3 tipos, arma + armadura, sem árvore | Profundidade extra com pouca UI |
| Frascos/poções | Frascos com cargas | Poções com cooldown | Poção de vida automática + 2 slots de buff com regra configurável | IA cuida disso |
| Morte | Perde XP | Perde pouco, Hardcore opcional | Reinicia o mapa; só perde 10% do XP do nível a partir da Zona Satânica IV; Hardcore só na Fase 3 | Punição leve para idle |
| Temporadas | Cerca de 3 meses | Cerca de 4 meses | 8–12 semanas; mecânica entra no modo permanente depois | Ritmo de conteúdo viável para time de 2–3 pessoas |

Fontes desta tabela: [Mobalytics PoE2 classes](https://mobalytics.gg/poe-2/guides/screamhearts-class-and-ascendancy-guide), [Mobalytics gemas](https://mobalytics.gg/poe-2/guides/skill-gem-system), [Hero Siege fórum PoE](https://webcdn.pathofexile.com/forum/view-thread/2908178), [Mobalytics Hero Siege XP](https://mobalytics.gg/gamebase/guides/hero-siege-fastest-xp-farm-guide), [RAWG Hero Siege](https://rawg.io/games/hero-siege), [U4N crafting Hero Siege](https://www.u4n.com/index.php/news/hero-siege-crafting-recipes.html), [U4N moedas Hero Siege](https://www.u4n.com/index.php/news/list-of-hero-siege-currency-items.html), [Steam Hero Siege](https://store.steampowered.com/appofficialsite/269210).

## Nomes do jogo

Tema dos nomes: castelo medieval tomado por cinzas e inferno. Os termos vêm de forja, heráldica e Dante, e nenhum copia o nome de PoE, Hero Siege ou Torchlight. As seções de análise mantêm os nomes originais quando comparam os jogos; o prompt e o jogo usam só estes.

### Sistemas

| Referência | Nome no jogo | EN | Ideia |
| --- | --- | --- | --- |
| Liga / temporada | Era | Age | "A Era da Cinza", "A Era do Gelo" |
| Standard / permanente | Crônica | Chronicle | Onde as Eras terminadas ficam registradas |
| Zona Satânica (nível I–X) | Círculo Infernal I–X | Infernal Circle | Os círculos de Dante; escolher o Círculo é escolher a dificuldade |
| Atlas | Carta das Cinzas | Ashen Chart | Mapa-múndi queimado que se revela |
| Waystone | Selo de Mapa (T1–T10) | Map Seal | Selo de cera que abre um mapa |
| Wormhole | Espiral | The Spiral | Descida sem fim |
| Hero Level | Nível de Lenda | Legend Level | Depois do nível 100 |
| Árvore de Encarnação | Árvore da Brasa | Ember Tree | Alimentada pelo Nível de Lenda |
| Keystone | Voto | Vow | Regra forte com preço, tom de cavalaria (era "Juramento"; trocado por coincidir com o Ashensfall) |
| (Voto do guerreiro) | Pacto de Sangue | Blood Pact | Mais dano de acerto e cura no abate; poção fraca, sem regeneração |
| (Voto do guerreiro) | Ruína em Cadeia | Chain Ruin | Cadeias de gatilho até 8 elos sem perder chance; menos vida ("Estopim" é Insígnia) |
| (Voto do guerreiro) | Bastião | Bastion | Teto de bloqueio 75% e mais armadura; ataque mais lento |
| (Voto do guerreiro) | Mão Firme | Steady Hand | Mais dano de acerto; nunca critica |
| (Voto do guerreiro) | Pira Adormecida | Dormant Pyre | Abates viram brasas que a suprema detona juntas (acumular e liberar) |
| Fama (Torchlight) | Renome | Renown | Já era nosso |
| Runa de suporte da skill | Insígnia | Sigil | Modifica a skill por tag |

### Mecânicas de liga (dentro do mapa)

| Referência | Nome no jogo | EN | Como aparece | Recompensa própria |
| --- | --- | --- | --- | --- |
| Breach | Ruptura | Rupture | Mão de brasa que abre um círculo | Lascas de Ruptura (100 = Coração da Ruptura, chave de boss), Anéis da Ruptura |
| Abyss | Cicatriz | Scar | Racha que corre pelas salas até os Poços; a sala bônus no fim é a Cripta da Cicatriz | Joias da Cicatriz |
| Delirium | Bruma | Gloom | Névoa que pesa a cada kill | Lágrimas de Bruma |
| Ritual | Altar Rubro | Crimson Altar | Altar que devolve os mortos | Oferenda (moeda da loja do altar) |
| Essence | Âmbar | Amber | Elite preso em âmbar | Âmago (afixo garantido) |
| Legion | Hoste Petrificada | Petrified Host | Exército de pedra congelado no tempo | Emblemas da Hoste |
| Harbinger | Invocador Pálido | Pale Summoner | Chefe que só cai quando as ondas caem | Lascas de orbe |
| Strongbox | Cofre Selado | Sealed Coffer | Baú com guarda | Itens |
| Shrine | Santuário | Shrine | Buff temporário | Buff |
| Rogue Exile | Renegado | Renegade | Herói inimigo | Itens |

### Itens, raridades e crafting

| Referência | Nome no jogo | EN | Função |
| --- | --- | --- | --- |
| Normal | Comum (branco) | Common | 1–2 afixos básicos |
| Magic | Encantado (azul) | Enchanted | Até 3 afixos |
| Rare | Primoroso (amarelo) | Exquisite | Até 5 afixos |
| Orbe de elevação | Pedra de Ascensão | Ascension Stone | Sobe 1 raridade e adiciona 1 afixo |
| Orbe de reforja | Martelo de Reforja | Reforge Hammer | Rerrola os afixos |
| Orbe de polimento | Óleo de Polimento | Polishing Oil | Rerrola os valores dentro do tier |
| Satanic Crystal / desmanche | Cinza Arcana | Arcane Ash | Material do desmanche |
| Estrelas | Têmpera 0–5 | Temper | Melhoria de forja |
| Runas de socket | Glifos | Glyphs | Vão nos engastes |
| Runeword | Inscrição | Inscription | Glifos na ordem certa num item Comum |
| Sockets | Engastes | Settings | Recebem glifos ou gemas |
| Crafting dirigido | Gravação | Engraving | Escolhe 1 afixo e trava |
| Relíquias | Relíquias | Relics | Nome genérico, mantido |

## Crafting: análise completa

O crafting tem uma bancada só, receitas fixas e visíveis no Journal, e três ferramentas de forja. A revisão achou 18 pendências: regras que o doc deixava em aberto ou que se contradiziam. Todas foram decididas abaixo.

### Peças do sistema

| Peça | Vem de | Serve para | Fase |
| --- | --- | --- | --- |
| Pedra de Ascensão | Drop raro, boss | Comum → Encantado → Primoroso; em Primoroso com espaço, adiciona 1 afixo | 1 |
| Martelo de Reforja | Drop raro, boss | Rerrola os afixos | 1 |
| Óleo de Polimento | Drop raro | Rerrola os valores dentro do tier | 1 |
| Cinza Arcana | Desmanchar itens | Têmpera | 1 |
| Têmpera 0–5 | Cinza + ouro | +4% por nível nos stats base do item | 1 |
| Glifos (12, em 3 faixas) | Drop; faixa alta só no Círculo VI+ | Engastes e Inscrições | 2 |
| Gemas (5 tipos × 4 qualidades) | Drop | Engastes (stats) e receita de engaste | 2 |
| Âmago | Âmbar | Comum → Encantado com 1 afixo garantido | 2 |
| Joias da Cicatriz | Cicatriz | Engastes de joia na Árvore da Brasa | 2 |
| Lágrimas de Bruma | Bruma | Gravar um nó notável no amuleto | 2 |
| Gravação | Bancada (custo alto) | Escolher 1 afixo e travar | 2 |

### Receitas

| Receita | Entrada | Resultado | Custo |
| --- | --- | --- | --- |
| Ascensão | Item + Pedra de Ascensão | Raridade +1 e 1 afixo novo | Ouro baixo |
| Reforja | Item Encantado ou Primoroso + Martelo | Afixos novos (mantém Têmpera, engastes e afixo gravado) | Ouro que sobe a cada uso no mesmo item |
| Polimento | Item + Óleo | Valores novos dentro do mesmo tier | Ouro baixo |
| Desmanche | Qualquer item | Cinza (mais por raridade e item level; item temperado devolve 50% da Cinza investida) | Grátis |
| Têmpera | Item + Cinza + ouro | Têmpera +1 (nunca falha) | Cinza 10 × nível alvo + ouro |
| Glifo superior | 3 glifos iguais | 1 glifo do nível acima, só dentro da mesma faixa | Ouro |
| Gema superior | 3 gemas iguais | 1 gema da qualidade acima | Ouro |
| Engastar | 2 glifos médios + 1 gema perfeita + item Comum | 1–3 engastes | Ouro |
| Inscrição | Item Comum com engastes + glifos na ordem | Item com efeito da Inscrição | Ouro |
| Remover | Item engastado + ouro | Glifo ou gema de volta; Inscrição desfeita devolve os glifos | Ouro |
| Essência | Item Comum + Âmago | Encantado com o afixo do Âmago | Ouro |
| Gravação | Item Primoroso + material raro | 1 afixo escolhido, travado | Alto, 1 vez por item |

### Pendências encontradas e decisões

| # | Pendência | Decisão |
| --- | --- | --- |
| 1 | Os afixos básicos do Comum contam no limite? | Não. Viram afixos implícitos e ficam fora do limite de 3/5 |
| 2 | O que a Ascensão faz com os afixos? | Mantém os que existem e adiciona 1; em Primoroso com espaço, só adiciona |
| 3 | Inscrição em item com afixos? | Só em item Comum; os implícitos ficam |
| 4 | Glifo e gema no mesmo item? | Sim, misturados; Inscrição usa só glifos |
| 5 | Reforja apaga Têmpera ou engastes? | Não; Reforja só mexe nos afixos não gravados |
| 6 | Têmpera escala o quê? | Só stats base (dano da arma, armadura), +4% por nível; não multiplica afixos, para não explodir números |
| 7 | Contador da Reforja zera? | Nunca; fica salvo no item |
| 8 | Desmanchar item temperado perde tudo? | Devolve 50% da Cinza investida |
| 9 | Onde equipar Joias da Cicatriz? | 3 engastes de joia na Árvore da Brasa, liberados nos Níveis de Lenda 1, 10 e 25 |
| 10 | O que as Lágrimas de Bruma gravam? | 1 nó notável da Árvore da Brasa no amuleto, sem gastar ponto; 1 por amuleto |
| 11 | Âmago em item Primoroso? | Não funciona; só Comum → Encantado |
| 12 | Polimento mexe no afixo gravado? | Mexe no valor; só o tipo fica travado |
| 13 | Gravação vincula o item (lição do Torchlight: Infinite)? | Não; o item segue negociável |
| 14 | Como se ganha engaste em item Encantado ou Primoroso? | Engaste só é criado em Comum; Encantado e Primoroso podem cair com engaste (raro) |
| 15 | Glifo baixo vira alto? | Não; o upgrade fica dentro da faixa, como as runas altas do Hero Siege |
| 16 | A Cinza da Fase 1 servia para quê, se a Têmpera era Fase 2? | Têmpera passa para a Fase 1 (dreno de Cinza e ouro já no MVP) |
| 17 | O que são as "receitas básicas" da Fase 1? | Ascensão, Reforja, Polimento, Desmanche e Têmpera |
| 18 | O servidor consegue validar um item craftado? | Sim: cada ação usa RNG com seed do item + contador de ações, e o servidor refaz a sequência |

### Regras de tela e QoL

- Preview mostra o pool de afixos com chance por tier e o teto de tier imposto pelo item level.
- Confirmação só quando a ação destrói algo difícil de refazer: Reforja em item com Têmpera 3+ ou gravado, e Desmanche de item temperado.
- "Fazer todas" vale para receitas de combinar (glifos e gemas) e para desmanche em lote; nunca para Reforja.
- Journal mostra todas as receitas desde o início.
- Proteção contra azar cobre Pedra de Ascensão, Martelo e glifos da faixa alta.

### Testes do crafting

- Invariantes (fast-check): afixo nunca passa do teto do item level; Primoroso nunca passa de 5 afixos; Reforja nunca altera Têmpera, engastes ou afixo gravado; ouro e materiais nunca ficam negativos; mesma seed + mesma sequência = mesmo item.
- Golden tests das receitas: cada receita com entrada fixa gera saída fixa.
- Economia: o simulador mede ouro e Cinza ganhos × gastos por hora; drenos precisam ficar entre 80% e 90% no endgame.

## Torchlight: simplificação e qualidade de vida

O Torchlight é lembrado como um Diablo com melhorias de qualidade de vida e um visual mais leve ([AnandTech](https://forums.anandtech.com/threads/the-patient-gamer-torchlight-2.2579228)). O Torchlight: Infinite é a versão atual, com temporadas e mercado, e serve de exemplo do que fazer e do que evitar.

| Mecânica | Como é no Torchlight | O que levamos |
| --- | --- | --- |
| Mascote que vende o loot | No TL2 o mascote vai à cidade vender itens e volta com poções, sem interromper a exploração ([GOG](https://www.gog.com/en/game/torchlight_ii?page=3)) | Já temos auto-vender; um mascote cosmético pode "carregar" o loot na tela para dar cara à automação (Fase 2) |
| Baú compartilhado | TL2 tem baú compartilhado entre todos os personagens ([Gaming Nexus](https://www.gamingnexus.com/Article/Torchlight-II/Item3692.aspx)) | Baú da temporada compartilhado entre os personagens |
| Fama | Matar mini-bosses, bosses e fazer quests dá fama, que rende pontos de skill extras ([Gameranx](https://gameranx.com/?p=9448)) | **Renome**: primeira vitória contra cada boss dá 1 ponto de skill extra. Recompensa explorar sem grind |
| Raridades simples | Normal, mágico, raro, set e único, cada um com uma cor ([GameBanshee](https://gamebanshee.com/acw)) | Confirma o esquema de 3 raridades; sets e únicos ficam como decisão em aberto |
| Encantamento arriscado | Sistema de encantamento forte, mas arriscado ([GameIndustry](https://www.gameindustry.com/?p=12135)) | Evitamos: estrelas nunca quebram o item |
| Guias e filtro no jogo | TL Infinite traz guias de build, filtro de loot e crafting amigável dentro do jogo ([VaporLens](https://vaporlens.app/app/1974050/torchlight_infinite.md)) | Presets de build prontos por classe e filtro com presets (Fase 1) |
| Crafting dirigido | TL Infinite deixa escolher o afixo desejado pagando material, mas desfazer custa caro ([Game Developer](https://www.gamedeveloper.com/press-release/torchlight-infinite-now-available-worldwide-on-pc-mobile)) | Receita de Fase 2: gravar 1 afixo escolhido num item Raro, uma vez por item |
| Mercado sem taxa | TL Infinite tem mercado entre jogadores sem taxa ([Arc Games](https://www.arcgames.com/it/corp-news/detail/11525563-play-to-win%2C-in-this-true-loot-based-arpg%21)) | Referência para a Fase 3; com taxa pequena como dreno de ouro |

**O que evitar (reclamações do TL Infinite):**

- Mascotes por gacha que dão poder, vistos como pay-to-win ([VaporLens](https://vaporlens.app/app/1974050/torchlight_infinite.md)). Regra: monetização nunca vende poder.
- Crafting de endgame que vincula o item e impede revender ([Steam](https://steamcommunity.com/app/1974050/discussions/0/507318376365873924)). Regra: se um item ficar vinculado, a tela avisa antes.
- Pedidos de um vendedor para trocar material vinculado e de mais vagas no mercado ([Steam](https://steamcommunity.com/app/1974050/discussions/0/4631484684916845288)). Regra: sempre existe uma saída para material sobrando (vendedor de materiais).

## Economia

No começo a economia é single-player e simples: ouro, materiais e um vendedor. Mas o código já nasce com a estrutura de uma economia online, para o mercado entrar na Fase 3 sem reescrever nada.

### Moedas e materiais

| Recurso | Fonte | Gasto (dreno) |
| --- | --- | --- |
| Ouro | Drop, venda de itens, recompensa de boss | Receitas, estrelas, reset de árvore, vendedor, taxa do mercado (Fase 3) |
| Cristais | Desmanchar itens | Estrelas |
| Runas e gemas | Drop | Sockets, runewords, receitas de combinar |
| Orbs (Elevação, Reforja, Polimento) | Drop raro, boss | Crafting |
| Fragmentos de liga | Evento da temporada | Chave de boss da liga |

Regra de equilíbrio: no endgame os drenos devem consumir 80–90% do ouro que entra, para o ouro não perder valor. Custo de reforja sobe a cada uso no mesmo item.

### Estrutura para crescer (já na Fase 1)

- **Item como entidade:** id único, origem (seed, mapa, data), temporada e flag `negociavel` ou `vinculado`.
- **Livro-razão (ledger):** todo ganho e gasto de ouro e material vira um evento registrado (tipo, quantidade, origem). Serve hoje para telemetria e depois para auditoria e anti-fraude.
- **`EconomyService` como interface:** vender, comprar, pagar receita. Hoje roda local; na Fase 3 a mesma interface chama o servidor.
- **Preços em dados:** tabela de preços do vendedor e custos de receita em arquivo, nunca no código.
- **Economia separada por temporada:** cada temporada tem seu baú e seu ouro; no fim, tudo migra para o modo permanente.
- **Geração de item reproduzível pela seed:** o servidor consegue conferir se um item é legítimo.

### Fases

| Fase | Economia |
| --- | --- |
| 1 | Ouro + materiais, vendedor fixo, receitas com custo, ledger local |
| 2 | Vendedor de materiais com preço que reage ao estoque (troca material sobrando por outro), Renome, crafting dirigido |
| 3 | Mercado assíncrono entre jogadores no backend (Laravel + PostgreSQL), taxa pequena como dreno, validação do item pela seed, limite de anúncios por jogador |

No Hero Siege a troca é parte central da progressão ([Steam](https://store.steampowered.com/appofficialsite/269210)), mas mercado eficiente e loot empolgante se anulam ([fórum PoE](https://www.pathofexile.com/forum/view-thread/2770360)). Por isso o mercado entra só na Fase 3, e a temporada pode ter modo sem troca.

## Mecânicas de liga: prioridade

Só entram mecânicas que acontecem dentro do mapa, sem portal, sem outra instância e sem tela de carregamento. No idle isso importa mais que no PoE: o herói resolve tudo sozinho no mesmo lugar, e o jogador só faz a escolha do evento.

| Prioridade | Mecânica | Como é no PoE | Versão idle | Recompensa | Fase |
| --- | --- | --- | --- | --- | --- |
| 1 | Breach | Mão roxa abre um círculo que se expande cheio de monstros ([PC Gamer](https://www.pcgamer.com/games/rpg/path-of-exile-2-dawn-of-the-hunt-endgame)) | Círculo cresce com kills; escolha: entrar ou não | Fragmentos (100 = chave de boss), anéis | 1 |
| 2 | Abyss | Fendas se espalham pelo mapa e levam a poços que soltam monstros, inclusive raros; demorar fecha o poço ([PoE Wiki](https://www.poewiki.net/wiki/Abyss)) | Fenda percorre as salas; cada poço fechado deixa o próximo mais forte; baú abissal no último | Joias abissais, material de crafting | 2 |
| 3 | Delirium | Névoa com timer que aumenta dificuldade e recompensa | Névoa cobre o mapa; escolha: quanto tempo ficar | Emoções para instilar em amuleto | 2 |
| 4 | Ritual | Altar ressuscita os monstros mortos no círculo; vencer dá Tributo | Altar na sala; escolha: qual recompensa comprar com Tributo | Loja rotativa | 2 |
| 5 | Essence | Monstro preso em cristal libera essência | Elite em cristal no caminho | Essência (afixo garantido na bancada) | 2 |
| 6 | Legion | Tocar o monólito dá uma janela de tempo para "matar" o exército congelado, que depois é libertado e enfrentado ([PoE Wiki](https://www.poewiki.net/wiki/League_mechanic)) | Exército congelado; DPS da build decide quantos quebra em 10 s | Fragmentos e emblemas | 3 |
| 7 | Harbinger | Inimigos que só caem destruindo as ondas de lacaios que invocam ([Maxroll](https://maxroll.gg/poe/leagues/harbinger-league-guide)) | Onda de lacaios + chefe invocador | Fragmentos de orb | 3 |
| — | Baú reforçado, santuário, exilado errante | Eventos curtos | Eventos curtos sem escolha | Variada | 1–2 |

**Fora de escopo** (exigem sair do mapa ou outra instância): Delve, Heist, templo do Incursion, Sanctum, e as Profundezas Abissais como área separada. As Profundezas viram uma **sala bônus no fim do mesmo mapa**, sem carregamento.

Regras: no máximo 3 mecânicas por mapa; a Zona Satânica aumenta a chance delas; uma mecânica nova por temporada, sempre dentro do mapa.

## Requisitos

São 30 requisitos funcionais aqui, mais 12 de qualidade de vida (RF-31 a RF-42, na seção própria), e 12 não funcionais. Os marcados como Fase 1 formam o MVP jogável.

### Funcionais

| ID | Requisito | Fase |
| --- | --- | --- |
| RF-01 | Criar, selecionar e excluir personagens (até 6 slots) | 1 |
| RF-02 | Escolher entre 4 classes, cada uma com árvore de talentos própria | 1 (1 classe), 2 (4 classes) |
| RF-03 | Escolher especialização no nível 30 | 2 |
| RF-04 | Ganhar XP e subir do nível 1 ao 100; 5 pontos de atributo por nível; depois do 100, Hero Level infinito: cada nível dá 1 ponto na Árvore de Encarnação e vale para todos os personagens da temporada | 1 |
| RF-05 | Árvore de Encarnação liberada no nível 100, com pontos vindos dos Hero Levels e keystones | 2 |
| RF-06 | Combate automático em tempo real: ondas de monstros, elites e boss por zona | 1 |
| RF-07 | IA configurável: ordem das skills, uso de poções por % de vida, recuar ou ficar parado | 1 |
| RF-08 | 4 slots de skill, cada um com 2 runas de suporte | 1 |
| RF-09 | Gerar itens Normal/Mágico/Raro com base, item level e afixos com tiers (Normal já com 1–2 afixos básicos) | 1 |
| RF-10 | Equipar 10 slots (arma, escudo, elmo, peito, luvas, botas, cinto, amuleto, 2 anéis) | 1 |
| RF-11 | Inventário de 60 slots e baú com abas | 1 |
| RF-12 | Filtro de loot com presets e regras por raridade, tipo e mod; auto-vender e auto-desmanchar | 1 |
| RF-13 | Tooltip de item com tier de cada mod e comparação com o item equipado | 1 |
| RF-14 | Bancada de crafting estilo Hero Siege: receitas fixas visíveis + 3 orbs com preview do resultado | 1 |
| RF-15 | Desmanchar itens em Cinza Arcana e usar a Cinza para Têmpera (0–5) | 1 |
| RF-16 | Sockets, gemas engastadas e runewords | 2 |
| RF-17 | Campanha com 5 atos numa dificuldade só; pular campanha a partir do 2º personagem da temporada | 1 (1 ato + Zona Satânica I–III) |
| RF-18 | Atlas com Waystones T1–T10, sustento por drop do boss | 2 |
| RF-19 | Wormhole infinito com melhor andar registrado | 2 |
| RF-20 | Zona Satânica: o jogador escolhe a zona e o nível de dificuldade (I–X); a zona com bônus de drop muda a cada 30 min | 2 |
| RF-21 | Mecânicas de liga como módulos com eventos e escolhas, todas dentro do mapa (prioridade: Breach, Abyss, Delirium, Ritual, Essence, Legion, Harbinger) | 1 (Breach), 2 (Ritual, Delirium) |
| RF-22 | Temporadas: início do zero, duração configurável, migração para modo permanente no fim | 2 |
| RF-23 | Desafios da temporada com recompensa cosmética | 3 |
| RF-24 | Modo Hardcore | 3 |
| RF-25 | Relíquias (3 slots) | 2 |
| RF-26 | Mercenário (3 tipos) | Futuro |
| RF-27 | Progresso offline com relatório ao voltar | 2 |
| RF-28 | Exportar/importar e backup do save (o salvamento local simples fica na Fase 1) | 2 |
| RF-29 | Journal com receitas, runewords e conquistas | 3 |
| RF-30 | Ladder online por temporada e classe | 3 |

### Não funcionais

| ID | Requisito | Meta |
| --- | --- | --- |
| RNF-01 | Tamanho do download inicial | Menor que 3 MB (sem áudio); revisto em 2026-12-09, ver `docs/DECISOES.md` |
| RNF-02 | Tempo até jogar | Menos de 3 s numa conexão 4G |
| RNF-03 | Taxa de quadros | 60 FPS com 200 entidades num notebook i5 com GPU integrada; 30 FPS em celular intermediário |
| RNF-04 | Memória | Menos de 300 MB de RAM na aba |
| RNF-05 | Navegadores | Chrome, Edge, Firefox e Safari nas 2 últimas versões; desktop e mobile |
| RNF-06 | Funcionar sem internet | PWA com cache; só a ladder precisa de rede |
| RNF-07 | Integridade do save | Save versionado com migração; backup da última cópia boa; nenhum save perdido em atualização |
| RNF-08 | Determinismo | Mesma seed e mesmo estado geram o mesmo resultado (para testar e validar ladder) |
| RNF-09 | Aba em segundo plano | Render pausado, simulação continua em baixa frequência |
| RNF-10 | Balanceamento | Todos os números em arquivos de dados, sem recompilar lógica |
| RNF-11 | Idioma | PT-BR primeiro, textos em arquivos de tradução prontos para EN |
| RNF-12 | Acessibilidade | Cores de raridade com ícone ou borda além da cor; texto escalável |

### Análise dos requisitos

- **Mais caro de fazer:** geração de itens e mods (RF-09) e a simulação de combate (RF-06). Os dois são base de tudo; vale gastar a primeira semana neles.
- **Mais arriscado:** progresso offline (RF-27). Se a estimativa der mais que jogar online, o jogador aprende a fechar o jogo. A fórmula deve usar a média real dos últimos mapas, nunca o pico.
- **Ladder online (RF-30):** save local pode ser editado. Ladder só é justa com o servidor revalidando a run pela seed (por isso RNF-08 vem desde o início).
- **Mobile (RNF-03, RNF-05):** a UI densa do PoE não cabe no celular. Por isso 4 mods por item, 1 slot por item e tooltips em modal.
- **Time de 2–3 pessoas:** temporada de 8–12 semanas só é viável se cada mecânica de liga for um módulo isolado com a mesma interface.

## Boas práticas de desenvolvimento e UX

O que os dois jogos e o mercado ensinam, já traduzido para decisão neste projeto.

### Sprites e arte

- **Tile primeiro.** O tamanho do tile define o tamanho dos personagens ([Slynyrd](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites)). Decisão: tile 16 px; personagens com cerca de 32 px de altura em visão 3/4; monstros 16 a 48 px; bosses até 96 px (detalhes em Direção de arte).
- **Direções.** Personagem top-down precisa de pelo menos 4 direções ([Slynyrd](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites)). Decisão: herói em 4 direções (esquerda = direita espelhada); monstros comuns só de frente, como slimes ([Slynyrd](https://www.slynyrd.com/blog/2022/1/25/pixelblog-36-8-bit-adventure)).
- **Lista de ações antes de desenhar** ([Cinevva](https://app.cinevva.com/guides/sprites/characters-creatures)): parado, andar, atacar, tomar dano, morrer. Nada além disso no MVP.
- **Poucos frames.** Menos frames com smear preservam o impacto ([Game Developer](https://gamedeveloper.com/art/5-tips-for-making-great-animations-for-2d-games)). Meta: 4–6 frames por ação.
- **Variação barata:** monstro mágico/raro = mesma sprite com outra paleta, aura e tamanho 1,2×. Equipamento visível no herói fica fora (multiplica frames por item).
- **Técnico:** texture atlas único por bioma, escala inteira (2×, 3×) com filtro nearest, nada de escala fracionada.

### Variação de mapas

- Diablo 1 gerava o mapa tile a tile por algoritmo, sem peças prontas ([BorisTheBrave](https://boristhebrave.com/2019/07/14/dungeon-generation-in-diablo-1)). The Riftbreaker usa tiles desenhados por designers e uma seed que randomiza os prefabs ([Game Developer](https://www.gamedeveloper.com/design/systematic-chaos-procedural-map-generation-in-the-riftbreaker)).
- Num idle o jogador não explora: o mapa é cenário. Decisão: mapa = sequência de 4–6 salas pré-desenhadas (prefabs) + sala do boss, escolhidas e espelhadas pela seed.
- A variedade vem de 5 eixos baratos: **bioma** (tileset + paleta + objetos), **famílias de monstros** (2–3 por mapa), **boss**, **modificador** do mapa e **evento de liga**.
- Meta de conteúdo: 6 biomas × 10 prefabs de sala = 60 salas cobrem campanha e Atlas.

### Campanha

- A campanha do PoE2 pode passar de 20 h e jogadores já pedem para pular ([PoE Vault](https://www.poe-vault.com/poe2/news/poe2s-campaign-may-be-20-hours-long-and-players-already-want-a-skip)). O Hero Siege tirou o Pesadelo para cortar loops repetidos ([GGWTB](https://ggwtb.com/blog/hero-siege-season-10-guide-nightmare-removed--act-9-free--new-difficulty-system--fps-fixes)).
- Decisão: primeira campanha em 3–4 h; personagens seguintes da temporada podem pular para o Atlas.
- Ato = 4 zonas + boss. Cada ato **libera um sistema**, para ensinar aos poucos: ato 1 filtro de loot, ato 2 bancada, ato 3 sockets e gemas, ato 4 Wormhole, ato 5 Atlas e Zona Satânica.
- Cada boss cobra uma coisa da build (ex.: boss de fogo exige resistência), avisada antes da luta.

### Loot e UX

- Brevik, criador do Diablo, critica ARPGs com loot descartável e números inflados ([PC Gamer](https://www.pcgamer.com/games/rpg/blizzard-co-founder-and-diablo-designer-thinks-new-arpgs-have-cheapened-the-genre-with-fast-leveling-throwaway-loot-and-enemies)). Decisão: menos drops, cada um mais relevante; o filtro esconde o resto.
- Mercado eficiente e loot empolgante se anulam ([fórum PoE](https://www.pathofexile.com/forum/view-thread/2770360)). Mais um motivo para SSF.
- No PoE2 o baú enche de itens bons que não dá para vender ([fórum PoE](https://fr.pathofexile.com/forum/view-thread/3812470)). Decisão: todo item vira ouro ou cristal com 1 clique ou automaticamente.
- Uma mudança de 0,01% no drop pode desequilibrar o jogo ([Game Developer](https://www.gamedeveloper.com/design/blizzcon-2011-dizzying-loot-tuning-behind-i-diablo-iii-i-s-long-dev-cycle)). Decisão: simulador de drops antes de cada temporada.
- Sinais de raridade: cor + feixe de luz + som por raridade, selo "melhor que o equipado".
- Mostrar sempre o próximo objetivo (próximo boss, próximo tier, próximo desbloqueio).

### Engenharia

- Simulação em passo fixo, render interpolado; simulação roda sem tela para testes e balanceamento.
- Monstros em arrays (struct of arrays) em vez de objetos, para aguentar centenas por mapa.
- Tudo data-driven: itens, afixos, receitas, salas, monstros em JSON validado por schema (zod).
- Cada mecânica de liga atrás de uma feature flag.
- Telemetria local (kills/h, tempo por mapa, mortes) alimenta o balanceamento e o cálculo offline.
- Testes: unitários de geração de item e receita; "golden tests" de simulação (seed X por 1 h = resultado Y).

## Classes e skills

Quatro classes, uma por estilo de jogo, cada uma com uma mecânica-assinatura e duas especializações no nível 30.

| Classe | Atributo | Assinatura | Especialização A | Especialização B |
| --- | --- | --- | --- | --- |
| Guerreiro | FOR | Fúria: acumula ao acertar, gasta em golpes fortes | Berserker: dano e sangramento, menos defesa | Guardião: bloqueio e contra-ataque |
| Caçador | DES | Foco: crítico garantido a cada X ataques | Atirador: projéteis múltiplos e crítico | Armadilheiro: armadilhas e torretas |
| Mago | INT | Carga Arcana: feitiços seguidos ficam mais fortes | Piromante: fogo e queimadura em área | Tempestade: raio em cadeia, choque |
| Necromante | INT/VIT | Almas: inimigos mortos viram recurso para invocações | Mestre dos Ossos: lacaios | Ceifador de Sangue: drenar vida e dano contínuo |

### Skills

- Cada classe tem 12 skills na árvore da classe, 3 por vaga; o jogador equipa 4 (era 8; virou 12 em 2026-12-10, pedido do usuário por variedade, `docs/skills-variedade.md`).
- Cada vaga abre num marco da campanha (principal no começo, área no nível 2, buff ao vencer o Pátio, suprema ao chegar ao Salão) e já traz as 3 skills dela no rank 1; trocar a skill da vaga é grátis e o rank comprado volta de graça (respec).
- 4 tipos por classe: **principal** (sem recarga), **área**, **buff/aura** e **suprema** (recarga longa, impacto visual grande).
- Toda skill tem **tags** (ataque ou feitiço; projétil, área, corpo a corpo ou invocação; elemento). Runas de suporte e afixos de item funcionam por tag, o que conecta item e build sem regras especiais.
- Ranks 1–10 na árvore. Nos ranks 5 e 10 a skill **muda de comportamento** (ex.: bola de fogo passa a explodir em 3). O Hero Siege faz parecido: o guia de Marksman maximiza uma sub-skill sempre que um novo rank libera nos níveis 40, 70 e 100 ([Mobalytics](https://mobalytics.gg/gamebase/guides/hero-siege-s10-endgame-marksman-build)).

### Regras de design de classe

- Cada classe precisa de pelo menos 3 builds viáveis até o fim do Atlas (2 especializações × 2 elementos ou estilos).
- Toda skill tem uma função clara na IA: limpar grupo, matar alvo único, sobreviver.
- Nada de skill de mobilidade controlada pelo jogador: o herói se posiciona sozinho. Ataque que fecha distância (Salto Brutal) é da IA, que salta num grupo longe.
- Nova classe ou especialização é conteúdo de temporada, nunca mais de 1 por temporada.

## Ideias de build

Doze builds de partida, três por classe, cada uma com um ponto forte claro e uma fraqueza que o jogador sente. Elas viram os presets de build dentro do jogo e servem de teste de balanceamento: o simulador roda as 12 e nenhuma pode ficar fora das metas de ritmo.

### Keystones da Árvore de Encarnação

| Keystone | Regra | Custo |
| --- | --- | --- |
| Pacto de Sangue | Skills gastam vida em vez de mana | Sem mana; precisa de regeneração de vida |
| Mão Firme | 40% mais dano | Não pode causar crítico |
| Exército Eterno | Lacaios não morrem, só caem por 3 s | Lacaios causam 25% menos dano |
| Escudo Arcano | 30% do dano recebido sai da mana | Regeneração de vida pela metade |
| Bastião | Teto de bloqueio sobe para 75% | 20% menos velocidade de ataque |
| Eco | Skills principais repetem 1 vez com 50% do dano | Custo das skills dobrado |

### As 12 builds

| Build | Classe e especialização | Skill central + runas | Keystone | Prioridade nos itens | Forte em | Fraca em |
| --- | --- | --- | --- | --- | --- | --- |
| Redemoinho de Sangue | Guerreiro / Berserker | Redemoinho + Sangramento, Área maior | Pacto de Sangue | Vida, roubo de vida, dano físico | Limpar hordas | Bosses que se afastam |
| Muralha Viva | Guerreiro / Guardião | Golpe de Escudo + Contra-ataque, Atordoar | Bastião | Armadura, bloqueio, vida | Sobreviver em nível alto | Limpeza lenta |
| Martelo Trovejante | Guerreiro / Berserker | Fissura + Converte em raio, Cadeia | Mão Firme | Dano de raio, velocidade de ataque | Boss com choque | Sem crítico, depende de choque |
| Chuva de Flechas | Caçador / Atirador | Flecha Múltipla + 2 projéteis, Perfurar | Eco | Crítico, velocidade de ataque, DES | Limpar rápido | Pouca vida |
| Campo Minado | Caçador / Armadilheiro | Armadilha de Fragmentação + Área, Duração | Mão Firme | Dano de armadilha, recarga | Boss parado | Monstros rápidos |
| Torreta Gélida | Caçador / Armadilheiro | Torreta + Converte em frio, +1 torreta | Bastião | Dano de frio, congelar | Controlar hordas | Bosses imunes a congelar |
| Meteoro Contínuo | Mago / Piromante | Meteoro (suprema) + Bola de Fogo, Recarga | Eco | Fogo, redução de recarga | Explosão de dano | Mana acaba rápido |
| Tempestade em Cadeia | Mago / Tempestade | Raio em Cadeia + 2 saltos, Choque | Escudo Arcano | Mana, dano de raio | Limpar grupos espalhados | Alvo único |
| Aura de Brasas | Mago / Piromante | Aura de chamas que queima você e os inimigos + Área | Pacto de Sangue | Vida, regeneração, resistência a fogo | Idle de verdade (não depende de IA) | Começo lento |
| Legião de Ossos | Necromante / Mestre dos Ossos | Esqueletos + 2 lacaios, Explodir ao morrer | Exército Eterno | Dano e vida de lacaio | Seguro e constante | Bosses com dano em área |
| Ceifador Vampírico | Necromante / Ceifador de Sangue | Dreno de Vida + Propagar | Pacto de Sangue | Vida, dano contínuo | Sustento sem poção | Monstros que regeneram |
| Golem de Cadáveres | Necromante / Mestre dos Ossos | Golem único + Aura de lacaio | Exército Eterno | Vida, dano de lacaio | Bosses | Limpeza lenta |

### Regras para builds

- Toda build tem uma fraqueza visível; nenhuma é a melhor em limpar, matar boss e sobreviver ao mesmo tempo.
- Cada build fecha com itens Raros comuns; itens raros só aceleram, nunca são obrigatórios para funcionar.
- Preset tem duas etapas: subida de nível (até o 30) e endgame (após a especialização).
- Build exporta como texto para compartilhar; reset barato até o nível 60 e 1 grátis por temporada.
- Uma temporada nova pode trazer 1–2 keystones ou runas que criam builds novas, em vez de só ajustar números.

## Balanceamento

Números moderados, poucas camadas multiplicativas e um simulador que roda horas de jogo em segundos. Ir de 10 de dano contra 100 de vida para 500 contra 5.000 não aumenta o poder, só os números ([fórum Blizzard](https://us.forums.blizzard.com/en/d3/t/d4-dps-number-crunch/6175?page=8)).

### Dano

```latex
\text{Dano} = \text{Base} \times \left(1 + \sum \text{aumentado}\right) \times \prod \left(1 + \text{mais}\right) \times \text{Crítico}
```

- **Aumentado** (soma): vem de afixos, árvore e atributos. É a maioria dos bônus.
- **Mais** (multiplica): só keystones, especializações e runas de suporte. Máximo de 4–5 fontes por build, para o dano não explodir.
- Crítico: chance com teto de 75%, multiplicador base 150%.

### Defesa

Armadura com retorno decrescente (modelo divisivo, o mesmo de Diablo e PoE segundo [ToolHub](https://toolhub-c14.pages.dev/articles/rpg-damage-formulas/)):

```latex
\text{Redução} = \min\left(0{,}75,\ \frac{\text{Armadura}}{\text{Armadura} + 50 \times \text{Nível do monstro}}\right)
```

- Nesse modelo, defesa igual à constante dobra a vida efetiva e empilhar muito além rende pouco ([RPGCore](https://rpgcore.readthedocs.io/en/latest/content/progression-guide/)).
- Resistências: teto 75%. Penalidade por nível da Zona Satânica: −5 por nível, até −50 no nível X. No Hero Siege, ignorar a penalidade de resistência do Hell causa mortes instantâneas ([XModHub](https://www.xmodhub.com/info/?p=54249)); aqui o jogo avisa antes de entrar.
- Esquiva: chance com teto de 50%, não funciona contra golpe de boss marcado.

### Metas de ritmo (com equipamento adequado ao tier)

| Medida | Meta |
| --- | --- |
| Tempo para matar monstro comum | 0,5–1 s |
| Tempo para matar raro | 5–8 s |
| Tempo para matar boss de mapa | 30–60 s |
| Duração de um mapa | 2–4 min |
| Mortes por hora no tier certo | 0–1 |
| Nível 100 | 2–3 semanas de jogo idle |
| Fim do Atlas (T10) | 5–6 semanas, antes do fim da temporada |

### Curvas

- Vida e dano dos monstros crescem exponencialmente por nível de área; o poder do jogador cresce por degraus (item novo, ponto, estrela). O jogador sente o progresso quando um degrau passa a curva.
- Cada nível de Zona Satânica e cada 2 tiers de Atlas têm um **check de equipamento** claro (resistência, vida mínima, DPS mínimo), mostrado na tela do mapa.
- Jogar ativo rende mais que deixar parado ([Subpixel](https://www.patreon.com/Subpixel/posts/10-rules-for-160530914)): online 100%, offline 75%.
- Magic Find com retorno decrescente e teto, para não virar o único stat que importa.

### Ferramentas

- Planilha de balanceamento (curvas de XP, vida dos monstros, tabelas de drop) como fonte única dos números.
- Simulador sem tela: roda 100 h de jogo por build e gera TTK, mortes, tempo por tier e itens guardados.
- Telemetria local dos playtesters comparada com o simulador a cada versão.

## UI/UX

Em jogo idle a interface é o jogo: ela transmite quase toda a jogabilidade, que costuma ser cheia de números ([GCAP 2017](https://gcap2017.sched.com/event/2961e59bb5e8bad84ff6c38cb3ed290c)). Regra do projeto: o check-in de 2 minutos tem que caber em 5 toques.

### Princípios

1. **Liberar a UI aos poucos.** Abas que aparecem com o progresso diminuem a carga mental e viram recompensa ([SEELE](https://www.seeles.ai/resources/blogs/scratch-clicker-game-ui)). Ligado à campanha: cada ato libera uma aba.
2. **Não despejar conteúdo.** UI simples, quase sem curva de aprendizado, e nada de soterrar o jogador logo de cara ([Mind Studios](https://themindstudios.com/blog/idle-clicker-game-design-and-monetization)).
3. **Mostrar os números.** Matemática é o motor do idle ([Subpixel](https://www.patreon.com/Subpixel/posts/10-rules-for-160530914)). DPS, vida efetiva e tempo médio por mapa ficam sempre visíveis.
4. **Uma ação óbvia por tela.** Botão principal destacado: "Equipar melhorias", "Próximo mapa", "Craftar".
5. **Resposta imediata.** Clique responde em menos de 50 ms ([SEELE](https://www.seeles.ai/resources/blogs/scratch-clicker-game-ui)); cálculos pesados vão para o worker.

### Fluxo do check-in (2 minutos)

1. Abre o jogo → relatório offline (tempo, kills, XP, itens guardados, ouro).
2. "Equipar melhorias" (1 toque) → troca o que for melhor pelo critério escolhido (DPS ou vida efetiva).
3. Bancada mostra receitas prontas para fazer → "Fazer todas".
4. Pontos novos piscam na árvore → aloca ou usa "sugestão".
5. "Próximo mapa" ou deixa no automático.

### Telas

| Tela | Conteúdo principal | Libera em |
| --- | --- | --- |
| Principal | Arena, HUD com globos, skills, barra de XP, objetivo atual | Início |
| Inventário | Boneco com 10 slots, grade de 60, filtro rápido, desmanchar tudo | Início |
| Personagem | Atributos, DPS, vida efetiva, resistências, breakdown de dano | Início |
| Skills | 4 slots, runas, ordem da IA | Ato 1 |
| Filtro de loot | Presets + regras | Ato 1 |
| Bancada | Receitas, orbs, estrelas, sockets | Ato 2 |
| Árvore de Encarnação | Grafo com zoom e busca | Nível 100 (Hero Level) |
| Atlas | Mapa de nós, waystones, modificadores, check de equipamento | Ato 5 |
| Liga | Mecânica atual, progresso e desafios | Ato 1 (Breach) |
| Journal | Receitas, runewords, monstros e conquistas descobertos | Ato 2 |
| Configurações | Som, efeitos, acessibilidade, save | Início |

### Feedback e "suco"

- Números de dano por cor do elemento; crítico maior e com tremida.
- Flash branco no inimigo ao acertar; morte com partículas curtas.
- Drop: feixe de luz + som diferentes para Mágico e Raro; selo verde "melhor" quando supera o equipado.
- Level up, desbloqueio e recorde: aviso no canto, nunca janela que trava o jogo.
- Tooltip: nome na cor da raridade, tier de cada afixo em selo (T1–T5), diferença contra o equipado em verde/vermelho.

### Mobile

- Arena em cima, navegação em barra inferior ao alcance do polegar.
- Tooltip abre em modal com toque longo; arrastar e soltar sempre tem alternativa por toque.
- Botões com no mínimo 44 px.

### Acessibilidade

- Raridade com cor + forma de borda (daltonismo).
- Texto escalável, opção de reduzir tremidas e flashes, volume por categoria.
- Atalhos de teclado no desktop (I inventário, C personagem, T árvore, M Atlas).

### Notificações (PWA, opcionais)

- Inventário cheio, sem waystone, boss derrotado, temporada acabando. No máximo 2 por dia.

## Qualidade de vida

Regra do projeto: se o jogador repete a mesma ação 3 vezes, ela vira botão ou automação. Precisar de auto-clicker é erro de design, não trapaça ([Pecorella, GDC 2016](https://pt.slideshare.net/AnthonyPecorella/idle-chatter-gdc-2016-59734260)). Os dois jogos de referência evoluíram muito por pequenas melhorias: o Hero Siege, por exemplo, ganhou um botão para esconder sockets no inventário e um Journal integrado ([SteamDB](https://steamdb.info/patchnotes/7016111)).

| ID | Recurso | Problema que resolve | Fase |
| --- | --- | --- | --- |
| RF-31 | Ouro, orbs, runas, gemas e cristais vão direto para uma bolsa de materiais sem limite | Inventário cheio de material | 1 |
| RF-32 | Lixeira: desfaz as últimas 20 vendas ou desmanches | Medo de usar o auto-desmanche | 1 |
| RF-33 | "Equipar melhorias" com critério escolhido (DPS ou vida efetiva) | Comparar item por item | 1 |
| RF-34 | Fila de mapas: rodar N mapas seguidos ou até acabar as waystones | Voltar a cada 3 minutos | 2 |
| RF-35 | Loadouts: equipamento + skills + árvore salvos e trocados com 1 clique; exportar como texto | Testar e compartilhar builds | 2 |
| RF-36 | Bancada com "fazer todas", receitas favoritas e produção em lote | Cliques repetidos no crafting | 2 |
| RF-37 | Busca e ordenação em inventário, baú, árvore e Journal | Achar coisas | 1 |
| RF-38 | Desbloqueios de conta na temporada: abas, Atlas revelado e campanha pulada valem para todos os personagens | Refazer progresso em cada personagem | 2 |
| RF-39 | Reset de árvore barato até o nível 60 e 1 reset grátis por temporada | Medo de errar a build | 1 |
| RF-40 | Histórico de loot e relatório por sessão (o que caiu, o que foi vendido) | "O que eu perdi?" | 2 |
| RF-41 | Confirmação só para ações irreversíveis; o resto tem desfazer | Janelas de confirmação em excesso | 1 |
| RF-42 | Aviso antes de entrar em mapa ou dificuldade sem o check de equipamento | Morrer sem saber por quê | 1 |

No PoE2 jogadores reclamam de baú cheio de itens bons que não dá para vender ([fórum PoE](https://fr.pathofexile.com/forum/view-thread/3812470)). Por isso RF-31, RF-32 e o auto-desmanche são Fase 1.

## Fluxo do endgame

&#91;embedded content: fluxo do endgame · campanha, ciclo de mapas, atividades paralelas, temporada\]

Depois do ato 5 o jogador entra no ciclo de mapas; Wormhole e Zona Satânica rendem o mesmo loot por outro caminho, e tudo termina na bancada. A temporada fecha o ciclo e recomeça do zero.

## Direção de arte

Pixel art 16-bit no espírito dos JRPGs de SNES (Chrono Trigger como referência de acabamento), com o ritmo de hordas e as cores fortes de raridade do Hero Siege. A referência é de estilo e técnica; nenhum personagem, cenário ou sprite desses jogos é copiado. Observação: Chrono Trigger é 16-bit (SNES), não 8-bit; o "8-bit" fica só na fonte de UI e nos efeitos sonoros.

### Identidade visual

- **Tom:** fantasia medieval de castelo (pedra, madeira, ferro, estandartes, tapete vermelho, tochas), invadida por inferno (lava, runas, demônios). O medieval vem do JRPG de SNES; o infernal, do Hero Siege.
- **Cores-assinatura:** roxo-obsidiana na pedra, laranja-brasa na luz quente, ciano espectral só no herói e na magia dele, violeta nas runas. A raridade dos itens continua com branco, azul e amarelo, fortes por cima de tudo.
- **Herói reconhecível pela silhueta:** capuz escuro, cachecol ciano ao vento, lâmina ciano brilhante, olhos acesos sob o capuz.
- **Iluminação em faixas com pontilhado (dithering):** cada tocha, vela, lava e runa é uma fonte de luz; a cena escurece em degraus, nunca em gradiente liso.
- **Leitura em hordas:** inimigo comum com silhueta simples; elite = troca de paleta + aura; números de dano em fonte pixel com contorno.
- **Elenco inicial:** Exilado (herói), Diabrete, Esqueleto, Cavaleiro Amaldiçoado, Diabrete elite.

### O que define o estilo

- **Altura e proporção:** sprites de Chrono Trigger têm cerca de 32 px de altura e proporções mais realistas, com cabeça menor em relação ao corpo que outros estilos ([SozAI, tutorial de Brandon James Greer](https://sozai.app/transcript/make-chrono-trigger-sprites-pixel-art/index.md)). Decisão: herói com \~32 px, monstros comuns 16–32 px.
- **Paleta por sprite:** por volta de 12 cores por sprite, dentro do limite do SNES ([SozAI](https://sozai.app/transcript/make-chrono-trigger-sprites-pixel-art/index.md)). Decisão: até 12 cores por personagem, 16 por tileset.
- **Contorno colorido:** camadas de cor e linhas coloridas (não pretas) dão o acabamento polido ([SozAI](https://sozai.app/transcript/make-chrono-trigger-sprites-pixel-art/index.md)). Decisão: contorno no tom mais escuro do próprio material (sel-out).
- **Visão 3/4:** paredes com face visível, chão em perspectiva leve, sombra elíptica sob cada personagem.
- **Luz de cima-esquerda** em tudo; sombreamento com mudança de matiz (sombra puxa para roxo/azul, luz para amarelo), nunca só escurecer.
- **Dithering** só em transições grandes (céu, luz de tocha no chão).

### Do Hero Siege

- Hordas densas e leitura rápida: monstro comum com silhueta simples, elite com aura e paleta trocada.
- Números de dano grandes e coloridos; feixe de luz por raridade.
- Biomas saturados e contrastantes por ato.

### Paleta base

| Uso | Tons (escuro → claro) |
| --- | --- |
| Pedra / masmorra | #1b1424, #2e2440, #4a3d5c, #6e5f80, #9a8aa6 |
| Grama / floresta | #14301f, #1f5a2e, #3a8a3a, #6cbf4a, #b4e06a |
| Fogo / tocha | #6a1a10, #b8361a, #f07a24, #ffc04a, #fff2b0 |
| Pele | #5a2e22, #a35a3a, #e0966a, #f6c9a0 |
| Herói (tecido) | #1a2050, #2c48a8, #4a7ae0, #8ab8ff |
| Raridades | branco #e8e8e8, azul #5a8cff, amarelo #ffd84a |

### Ferramentas e entrega

- Aseprite para desenhar e animar; exportação em spritesheet + JSON (formato que o PixiJS lê direto).
- Um texture atlas por bioma; personagens num atlas separado.
- Escala inteira (3× no desktop, 2× no celular), filtro nearest.

### Pipeline de produção de sprites

Três trilhas que se somam; todas terminam no Aseprite e saem no mesmo formato (PNG + JSON json-hash com tags).

| Trilha | Para quê | Como |
| --- | --- | --- |
| Gerador por partes (código) | Placeholders, variações, elites, recolors de bioma | Personagem montado por partes com material; rampas de 4 tons com mudança de matiz; sombreamento automático com luz de cima-esquerda; contorno sel-out; animação movendo as partes. Exemplo funcionando: `gen.py` |
| IA assistida + limpeza | Acelerar monstros, itens e tiles | Extensões do Aseprite como Retro Diffusion ([itch.io](https://astropulse.itch.io/retrodiffusion)) e PixelLab ([AlternativeTo](https://alternativeto.net/software/pixellab/about)) geram a base; o artista corrige grade, paleta e contorno no Aseprite. Usar só ferramentas com modelo treinado em arte licenciada |
| Pixel artist | Heróis, bosses, UI e tudo que o jogador vê o tempo todo | Desenho e animação à mão no Aseprite, seguindo paleta e regras desta seção |

Regras do pipeline:

- Paleta única do jogo em arquivo `.gpl`; nada entra fora dela (validador no CI conta cores por sprite: até 12 por personagem, 16 por tileset).
- Exportação automatizada pela linha de comando do Aseprite (`aseprite --batch arquivo.aseprite --sheet x.png --data x.json --format json-hash --list-tags`), que aceita `--sheet`, `--data` e `--format` em modo batch ([docs do Aseprite CLI](https://github.com/eric-blue/docs/blob/main/cli.md)).
- Nome das tags = nome da animação no código (`heroi_andando`, `diabrete_elite_andando`); o PixiJS lê as tags como animações.
- Teste visual: cada spritesheet nova gera uma prévia que entra na regressão visual do Playwright.

### Referências e assets profissionais

O caminho mais rápido para qualidade profissional é partir de packs feitos por pixel artists, com licença de uso, e gastar o orçamento de arte só no que dá identidade (herói, bosses, UI).

| Fonte | Estilo | Licença | Uso no projeto |
| --- | --- | --- | --- |
| [LPC Revised (ElizaWy)](https://github.com/ElizaWy/LPC) | 32 px, visão 3/4, inspirado em Chrono Trigger | CC-BY 3.0 / OGA-BY 3.0, uso comercial com crédito | Protótipo e cenário de castelo; já usado na cena v3 |
| [Universal LPC Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator) | Personagens em camadas, 4 direções, 64×64 | Mistura de CC0, CC-BY, CC-BY-SA e GPL; crédito obrigatório | Protótipo de herói e inimigos; cuidado com peças CC-BY-SA (compartilhamento igual) |
| [Time Fantasy (finalbossblues)](https://finalbossblues.itch.io) | Tiles e sprites estilo RPG de SNES | Comercial (pago) | Forte candidato para produção |
| [Mana Seed (Seliel the Shaper)](https://seliel-the-shaper.itch.io) | 16-bit SNES, tiles 16×16, feito no Aseprite | Licença Mana Seed (comercial, com proibições específicas) | Forte candidato para produção, inclui castelo e masmorra |
| [16x16 DungeonTileset II (0x72)](https://0x72.itch.io/dungeontileset-ii) | 16 px, masmorra | CC0 | Placeholders livres de crédito |

Regras:

- Toda peça de terceiros entra num `CREDITOS.txt` gerado automaticamente pelo build a partir dos arquivos de crédito dos packs.
- Peça CC-BY-SA só em protótipo, até decidir se o jogo aceita compartilhamento igual nas artes derivadas.
- Sprites ripados de jogos comerciais (incluindo Chrono Trigger e Hero Siege) servem só para estudo, nunca para o jogo.
- Escala decidida pelo pack escolhido: 16 px (Time Fantasy, Mana Seed, 0x72) ou 32 px (LPC). Não misturar as duas no mesmo jogo.

## Front-end

O prompt já citava stack e UI/UX, mas não dizia como o front se organiza. A regra central: a UI nunca altera o estado do jogo direto. Ela manda um comando para a simulação no worker e recebe de volta um retrato do estado (snapshot), sempre numa direção só.

### Camadas

| Camada | Responsabilidade | Tecnologia |
| --- | --- | --- |
| Simulação | Regras, RNG com seed, estado oficial do jogo | TypeScript puro num Web Worker |
| Ponte | Comandos UI → worker e snapshots worker → UI (10/s), protocolo tipado | postMessage com tipos gerados a partir de schemas zod |
| Arena | Desenhar combate, partículas, números de dano | PixiJS v8 num canvas próprio |
| Interface | Painéis, inventário, árvores, bancada, tooltips | Preact + signals |
| Dados | Itens, afixos, receitas, salas, textos | JSON validado por zod no build |
| Persistência | Save, trava de aba única | IndexedDB (idb) + Web Locks |
| Áudio | Efeitos e música | howler.js, carregado sob demanda |
| Idiomas | PT-BR e EN | Arquivos JSON por idioma |

### Estrutura de pastas

```text
src/
  sim/        regras, geração de item, combate, economia (sem DOM)
  bridge/     protocolo de comandos e snapshots
  render/     cena PixiJS, spritesheets, partículas
  ui/
    kit/      componentes pixel (Painel, Botão, Slot, Tooltip, Globo, Barra, Aba)
    panels/   Inventário, Personagem, Skills, Bancada, Atlas, Liga, Journal
    hooks/    leitura do snapshot por signals
  data/       JSON + schemas zod
  persist/    save, migrações, trava de aba
  i18n/
  test/       utilitários de teste, modo determinístico
```

### Regras de front-end

- **Um caminho para o estado:** clique → comando (`equipItem`, `craft`, `allocNode`) → worker valida → snapshot novo → UI atualiza. Nenhum cálculo de jogo na UI; DPS e vida efetiva vêm prontos do worker.
- **UI kit próprio em pixel art:** painéis em 9-slice, fonte pixel no combate e serifada nos títulos, tokens de cor e espaço em variáveis CSS. Todo painel usa só o kit.
- **Responsivo:** pontos de quebra 360, 768, 1024 e 1440 px. Desktop em 3 áreas (arena, HUD, painel); celular empilhado com barra inferior.
- **Desempenho:** inventário e baú com lista virtualizada; cada aba carregada sob demanda (code splitting); árvore desenhada em canvas; orçamento de bundle verificado no CI.
- **Erros isolados:** cada painel tem error boundary; um painel quebrado não derruba o jogo.
- **Acessibilidade:** tudo que é DOM funciona no teclado com foco visível; o canvas tem um log de combate em texto para leitor de tela.
- **Modo de teste:** `?test=1` liga seed fixa, tempo congelado, animações desligadas e expõe `window.__TEST__` (estado pronto, avançar N ticks, ler snapshot).

## Testes

Regra fixa: nenhuma funcionalidade está pronta sem teste, no front e no back. Todo PR traz os testes da mudança, e todo bug corrigido começa com um teste que falha.

### Frontend e simulação

| Camada | Ferramenta | O que cobre | Quando roda |
| --- | --- | --- | --- |
| Unitário da simulação | Vitest | Geração de item, afixos, receitas, fórmulas de dano e defesa, economia (ledger) | Todo commit |
| Propriedades | Vitest + fast-check | Invariantes: item nunca passa do tier do item level, ouro nunca negativo, receita nunca perde material sem resultado | Todo commit |
| Golden da simulação | Vitest | Seed X por 1 h de jogo = resultado Y (detecta mudança de comportamento sem querer) | Todo commit |
| Componentes | Vitest + Testing Library | Painéis e UI kit: tooltip, comparação, bancada, filtro | Todo commit |
| Migração de save | Vitest | Saves antigos guardados como fixture abrem na versão nova | Todo commit |
| Ponta a ponta | Playwright com `?test=1` | Fluxos: criar personagem, limpar mapa, equipar melhorias, craftar, desfazer na lixeira, trava de duas abas | Todo PR |
| Regressão visual | Playwright `toHaveScreenshot` | Painéis em 360, 768, 1024 e 1440 px; arena só em modo determinístico | Todo PR |
| Acessibilidade | axe-core no Playwright | Contraste, foco, rótulos | Todo PR |
| Desempenho | Lighthouse CI + benchmark de FPS | Orçamento de bundle (< 2 MB), tempo até jogar, 60 FPS com 200 entidades | Todo PR |
| Balanceamento | Simulador sem tela | Metas de ritmo dentro da faixa (TTK, tempo por mapa, nível 100) | Toda mudança em `data/` |

Para canvas e WebGL, teste visual só faz sentido depois de travar o determinismo ([Smithery](https://skills.sh/smithery/ai/frontend-testing)). Para estabilizar: seed fixa, tempo congelado, viewport fixo e animações desligadas, e erro no console conta como falha ([SkillsMP](https://skillsmp.com/skills/vihaanmotwani-sudo-agent-skills-playwright-testing-skill-md)).

### Backend (Fase 3: Laravel + PostgreSQL)

| Camada | Ferramenta | O que cobre |
| --- | --- | --- |
| Unitário | Pest | Services, DTOs, Actions do mercado, ladder e save na nuvem |
| Feature / API | Pest + RefreshDatabase | Endpoints, autenticação, autorização, validação, respostas de erro |
| Contrato | Schemas compartilhados (OpenAPI gerado dos schemas zod) | Front e back falam o mesmo formato; quebra de contrato falha o CI dos dois lados |
| Validação de item | Teste de integração com o validador | Item enviado ao mercado é regenerado pela seed e bate com o original; item adulterado é recusado |
| Concorrência | Pest + transações | Dois compradores no mesmo item: só um leva; ouro nunca duplica |
| Carga | k6 | Mercado e ladder no pico de início de temporada |
| Segurança | Testes de abuso + análise estática (Larastan) | Rate limit, IDOR, replay de requisição, relógio adulterado |

Decisão técnica que os testes revelaram: o servidor precisa rodar o mesmo gerador de item do jogo para validar pela seed. Como a simulação é TypeScript, o validador roda num pequeno serviço Node chamado pelo Laravel, e não é reescrito em PHP. Assim existe uma única implementação das regras.

### Pipeline (CI)

1. Lint + checagem de tipos (`tsc`, ESLint, Larastan).
2. Testes unitários, de propriedade, golden e de componentes.
3. Build + orçamento de bundle.
4. Ponta a ponta, visual e acessibilidade no Playwright.
5. Backend: Pest, contrato e validação de item.
6. Simulador de balanceamento quando `data/` mudou.

Qualquer etapa vermelha bloqueia o merge.

### Definição de pronto

- [ ] Testes novos cobrindo o comportamento (e o bug, se for correção)
- [ ] Cobertura: simulação ≥ 90%, UI ≥ 70%, backend ≥ 85%
- [ ] Screenshots visuais revisados quando a UI mudou
- [ ] Nenhum erro no console nos testes ponta a ponta
- [ ] Golden tests atualizados só de propósito, com explicação no PR
- [ ] CI inteiro verde

## Feedback da comunidade

O Reddit quase não aparece direto na busca. Por isso esta seção usa espelhos do r/incremental\_games, os fóruns oficiais do PoE (onde muitos posts repetem threads do Reddit), discussões da Steam e um agregador de reviews. As linhas marcadas como **novo** não estavam no doc e entraram agora.

| Problema relatado | Jogo | Resposta no nosso jogo | Status |
| --- | --- | --- | --- |
| Monetização vista como predatória, com QoL essencial atrás de pagamento ([VaporLens](https://vaporlens.app/app/269210/hero_siege.md)) | Hero Siege | Regra: QoL e classes nunca são pagas; só cosmético | **Novo** |
| Classes pagas são o maior motivo de reembolso; onboarding ruim ([VaporLens](https://vaporlens.app/app/269210/hero_siege/stats/analysis)) | Hero Siege | Tutorial contextual por desbloqueio; 4 classes grátis | **Novo** (tutorial) |
| Dependência de wiki externa para receitas e economia ([VaporLens](https://vaporlens.app/app/269210/hero_siege.md)) | Hero Siege | Journal com toda receita, fonte de drop e afixo; nada exige wiki | **Novo** (regra) |
| Requisito de atributo só avisa depois de mudar a árvore ([Steam](https://steamcommunity.com/app/2694490/discussions/0/598514698788280424)) | PoE2 | Prévia de stats antes de confirmar pontos | **Novo** |
| Não dá para saber se o tier do afixo é o melhor sem ferramenta externa ([fórum PoE](https://www.pathofexile.com/forum/view-thread/3680309)) | PoE2 | T1 é sempre o melhor e o tooltip mostra a faixa do tier | **Novo** (regra) |
| Colocar gema é decisão definitiva ([fórum PoE](https://www.pathofexile.com/forum/view-thread/3689756)) | PoE2 | Runas e gemas saem do socket com ouro, sem destruir (runeword desfeita volta às runas) | **Novo** |
| Crafting muito aleatório e erros irreversíveis ([fórum PoE](https://de.pathofexile.com/forum/view-thread/3899230)) | PoE2 | Receitas fixas, preview e lixeira | Coberto |
| Pouca moeda para craftar gera ansiedade ([fórum PoE](https://pathofexile.com/forum/view-thread/3610874)) | PoE2 | Orbs são material, não moeda; proteção contra azar no drop de orbs | **Novo** (proteção contra azar) |
| Muito loot, pouca relevância ([fórum PoE](https://www.pathofexile.com/forum/view-thread/3774633)) | PoE2 | Menos drops, filtro e selo "melhor que o equipado" | Coberto |
| Waystone não cai e o jogador trava ([fórum PoE](https://www.pathofexile.com/forum/view-thread/3646988)) | PoE2 | Vendedor sempre vende Waystones T1–T3 por ouro | **Novo** |
| Perder XP na morte frustra ([Steam](https://steamcommunity.com/app/2694490/discussions/0/598513665563491419)) | PoE2 | Sem perda de XP na campanha nem na Zona Satânica I–III | **Novo** (ajuste) |
| "Faça no PoB": cálculos que só ferramentas externas mostram ([fórum PoE](https://pathofexile.com/forum/view-thread/3653848)) | PoE2 | Breakdown de dano e defesa dentro do jogo, com simulação "e se" ao trocar item | **Novo** ("e se") |
| Histórico de itens vendidos ([fórum PoE](https://webcdn.pathofexile.com/forum/view-thread/3860481)) | PoE2 | Histórico de loot (RF-40) | Coberto |
| Bancada como central única e dreno de moeda ([fórum PoE](https://www.pathofexile.com/forum/view-thread/3783959)) | PoE2 | Bancada única: receitas, desmanche, sockets, estrelas | Coberto |
| Mecânicas com cliques demais ([fórum PoE](https://www.pathofexile.com/forum/view-thread/3882167)) | PoE | Regra das 3 repetições | Coberto |
| Progresso que exige seguir guias afasta jogadores de idle ([r/incremental\_games](https://reddit.zackpollard.pro/r/incremental_games/comments/1ko0i7y/what_makes_an_idleincremental_game_actually)) | Idle | Presets de build e check de equipamento explicam o que falta | Coberto |
| Números que sobem por decisões inteligentes e automação liberada aos poucos ([r/incremental\_games](https://libreddit.neb.cx/r/incremental_games/comments/1epowcl/what_makes_an_idle_game_fun)) | Idle | Abas liberadas pela campanha | Coberto |
| Botões de coisas que já não importam poluem a UI ([itch.io](https://itch.io/post/5398146)) | Idle | Esconder automaticamente painéis obsoletos (ex.: receitas de runas baixas) | **Novo** |

## Análise de lacunas: doc × prompt

Comparei cada seção do doc com o prompt e procurei o que faltava nos dois. Foram 26 lacunas, todas corrigidas no doc e no prompt.

### Estava no doc, faltava no prompt

| Item | Correção |
| --- | --- |
| Relíquias (RF-25) | Volta ao prompt como Fase 2 |
| Desafios da temporada e conquistas (RF-23, RF-29) | Fase 3 no prompt |
| Ladder e ranking do Wormhole (RF-30) | Fase 3 no prompt |
| Telemetria local para balancear | Entra na Fase 1 (alimenta o simulador) |
| Notificações PWA | Fase 2 |
| Mascote cosmético e crafting dirigido (Torchlight) | Fase 2 |

### Faltava nos dois: técnico

| Lacuna | Risco | Decisão |
| --- | --- | --- |
| Jogo aberto em duas abas | Um save sobrescreve o outro | Web Locks API: só uma aba simula; a outra mostra aviso |
| Navegador reduz timers de abas em segundo plano | Simulação atrasa ou para | Simulação por delta de tempo real com recuperação (catch-up) limitada |
| Relógio do sistema alterado | Ganho falso offline e na ladder | Guardar último tempo visto; ignorar saltos para trás; servidor confere na Fase 3 |
| Save cresce sem limite (ledger) | IndexedDB lento | Compactar eventos antigos em resumos diários |
| Rebalancear afixos de itens já existentes | Itens velhos ficam quebrados ou inúteis | Guardar a rolagem como percentil (0–1) e calcular o valor pela tabela atual |
| Áudio não definido | Jogo mudo ou pesado | Efeitos curtos + 1 música por bioma, carregados sob demanda, volume por categoria |
| Erros e travamentos | Bug sem diagnóstico | Log local de erros e botão "exportar relatório" |
| Privacidade | LGPD quando houver conta e telemetria online | Consentimento e dados mínimos na Fase 3 |

### Faltava nos dois: design

| Lacuna | Decisão |
| --- | --- |
| Tutorial | Dica contextual em cada desbloqueio, no máximo 2 frases, sem tela de texto |
| Entender por que morreu | Resumo da morte: o que matou, tipo de dano e qual check de equipamento falhou |
| Azar prolongado no drop | Proteção contra azar: chance de orb e Raro sobe a cada mapa sem drop, zera ao cair |
| Ficar sem waystone | Vendedor sempre vende T1–T3 por ouro |
| Gema ou runa presa no item | Remover do socket com ouro, sem destruir |
| Erro na árvore | Prévia de stats antes de confirmar pontos |
| Tier confuso | T1 é sempre o melhor; tooltip mostra a faixa |
| Depender de wiki | Journal contém todas as receitas, fontes de drop e afixos |
| Monetização | Nunca vender poder, QoL ou classe; só cosmético |
| UI poluída com o tempo | Esconder painéis e receitas que já não servem |
| Testar item antes de equipar | Simulação "e se": DPS e vida efetiva com o item novo |
| Perda de XP | Só a partir da Zona Satânica IV |

### Inconsistências corrigidas no caminho

- Encarnação abria no nível 60 em uma parte e no 100 em outra: agora só no 100, via Hero Level.
- Dificuldades Normal/Difícil/Inferno ainda apareciam em tabelas e no diagrama: trocadas pela Zona Satânica I–X.
- Hardcore, mercenário, progresso offline e export do save saíram da Fase 1.
- A Encarnação liberada no ato 4 conflitava com o nível 100: o ato 4 agora libera o Wormhole.

## Escopo, riscos e decisões em aberto

### Fases

| Fase | Conteúdo | Pronto quando |
| --- | --- | --- |
| 1 — MVP | 1 classe, 1 ato, Zona Satânica I–III, itens Normal/Mágico/Raro, bancada com receitas básicas e 3 orbs, filtro, Breach, save local simples | Dá pra jogar 10 h com progressão sem travar |
| 2 — Alpha | 4 classes, especializações, Encarnação, 5 atos, Hero Level, Atlas, Wormhole, Zona Satânica, gemas, estrelas, runewords, Ritual e Delirium, temporadas, progresso offline, export/import do save | Primeira temporada completa jogada do início ao fim |
| 3 — Lançamento | Hardcore, Journal, desafios, ladder online, PWA polido, EN | Temporada 1 pública |

### Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Simplificar demais e perder a graça de build | Alto | Keystones e runas de suporte como "momentos de quebra"; testar com 3 builds por classe |
| Offline render mais que online | Alto | Offline usa 70–80% da média real e teto de 12 h |
| Inflação de poder (números explodem) | Médio | Script de simulação de N horas antes de cada temporada |
| Arte pixel consome o time | Médio | Packs CC0 no MVP; arte própria só para heróis e bosses |
| Semelhança excessiva com PoE/Hero Siege (nomes, arte) | Médio | Nomes próprios para orbs, raridades e mecânicas antes de publicar; nenhum asset dos jogos |

### Decisões em aberto

- [ ] Nome do jogo e ambientação (lore curta ou só tema)
- [ ] Monetização: grátis, compra única ou cosméticos (regra fixa: nunca vender poder, QoL ou classe)
- [ ] Itens especiais além do Raro (únicos ou sets): entram ou não, e em que fase
- [ ] Ladder online: precisa de backend (Laravel já domina) e conta de usuário
- [ ] Nomes próprios para orbs e raridades (o doc usa os nomes de PoE/Hero Siege só como referência)
- [ ] Pack de arte de produção e escala: 16 px (Time Fantasy / Mana Seed) ou 32 px (LPC). Por enquanto o protótipo usa LPC (32 px)
- [ ] Nomes próprios para mecânicas, orbs e raridades: feito (seção Nomes do jogo); revisar se algum nome soa estranho

## O prompt

Prompt pronto pra colar num agente de código. Já traz as decisões de meio-termo e pede só a Fase 1 (MVP) primeiro.

```markdown
# PAPEL
Você é game designer + engenheiro sênior de ARPGs e jogos idle. Vai implementar um PROTÓTIPO de IDLE ARPG DE ERAS (temporadas) no navegador. Estrutura e crafting inspirados no Hero Siege; profundidade de build e endgame inspirada no Path of Exile, cortada pela metade; qualidade de vida no nível do Torchlight. Simplicidade e QoL vêm antes de profundidade. Use SEMPRE os nomes do glossário abaixo, nunca os nomes dos jogos de referência.

# GLOSSÁRIO (nomes do jogo)
Era = temporada | Crônica = modo permanente | Círculo Infernal I–X = zona de dificuldade escolhível | Carta das Cinzas = mapa-múndi do endgame | Selo de Mapa T1–T10 = chave de mapa | Espiral = masmorra infinita | Nível de Lenda = nível após o 100 | Árvore da Brasa = árvore pós-100 | Voto = keystone (do guerreiro: Pacto de Sangue, Ruína em Cadeia, Bastião, Mão Firme, Pira Adormecida) | Renome = pontos por primeira vitória contra boss | Insígnia = modificador de skill.
Eventos de mapa: Ruptura, Cicatriz (+ Cripta da Cicatriz), Bruma, Altar Rubro, Âmbar, Hoste Petrificada, Invocador Pálido, Cofre Selado, Santuário, Renegado.
Itens: Comum (branco), Encantado (azul), Primoroso (amarelo). Pedra de Ascensão, Martelo de Reforja, Óleo de Polimento, Cinza Arcana, Têmpera 0–5, Glifos, Gemas, Engastes, Inscrição, Âmago, Joias da Cicatriz, Lágrimas de Bruma, Gravação, Lascas de Ruptura, Oferenda.

# PILARES
1. Caçar loot que muda a build.
2. Poucas decisões de build, cada uma com impacto visível.
3. Progresso sempre.
4. Era nova = evento novo + recomeço.
Regra de QoL: se o jogador repete uma ação 3 vezes, ela vira botão ou automação.
Não fazer: reflexo/mira, clique repetido, árvore gigante, dezenas de moedas, vender poder, QoL ou classe por dinheiro.

# STACK
- TypeScript estrito + Vite, PWA. Combate: PixiJS v8 (sem física). Menus: Preact + signals + CSS.
- Simulação pura e determinística (RNG com seed) em passo fixo 10/s num Web Worker; render interpolado só lê snapshots.
- Monstros em arrays (struct of arrays). Dados em JSON validado por zod. Tamanho do tile vem de config (não fixo no código).
- Save local em IndexedDB, autosave 30 s; Web Locks: só uma aba simula.
- Simulação por delta de tempo real com catch-up limitado; ignorar saltos do relógio para trás.
- Afixos guardados como percentil (0–1) da faixa do tier. Ledger compacta eventos antigos. Log local de erros. Telemetria local (kills/h, tempo por mapa, mortes).
- Cada evento de mapa atrás de feature flag.

# LOOP
Escolher mapa → herói limpa salas e boss sozinho → loot passa pelo filtro → bancada e build → conteúdo mais difícil.
Meta: campanha de 5 atos numa dificuldade só (3–4 h, pulável do 2º personagem da Era em diante) → Carta das Cinzas + Espiral + Círculos Infernais → fim da Era (8–12 semanas) → Crônica.
Cada ato libera um sistema: 1 filtro e Ruptura, 2 bancada e Journal, 3 engastes, glifos e gemas, 4 Espiral, 5 Carta das Cinzas e Círculos Infernais.

# DIFICULDADE
- A dificuldade é escolhida no Círculo Infernal I–X: mais vida/dano dos monstros, mais loot e melhor, −5 de resistência por nível (até −50). Um Círculo recebe bônus de drop a cada 30 min.
- Check de equipamento visível antes de entrar. A Carta das Cinzas usa Selos de Mapa T1–T10.

# PROGRESSÃO
- Nível 1–100, 5 pontos de atributo por nível (FOR, DES, INT, VIT).
- Depois do 100: Nível de Lenda infinito, 1 ponto na Árvore da Brasa (~120 nós, 6 Votos, 3 engastes de joia nos Níveis de Lenda 1, 10 e 25). Vale para todos os personagens da Era.
- Renome: primeira vitória contra cada boss dá 1 ponto de skill extra.

# CLASSES E SKILLS
- Guerreiro (FOR, Fúria), Caçador (DES, Foco), Mago (INT, Carga Arcana), Necromante (INT/VIT, Almas). Especialização no nível 30: Berserker/Guardião, Atirador/Armadilheiro, Piromante/Tempestade, Mestre dos Ossos/Ceifador de Sangue.
- Árvore da classe (~40 nós, 8 skills); 4 equipadas: principal, área, buff/aura, suprema. Ranks 1–10; nos ranks 5 e 10 a skill muda de comportamento. Tags nas skills; 2 Insígnias por skill agem por tag.
- Votos: Pacto de Sangue (skills custam vida), Mão Firme (+40% dano, sem crítico), Exército Eterno (lacaios não morrem, −25% dano), Escudo Arcano (30% do dano na mana), Bastião (bloqueio até 75%, −20% vel. ataque), Eco (skills repetem com 50% do dano, custo dobrado).
- 12 presets: Redemoinho de Sangue, Muralha Viva, Martelo Trovejante, Chuva de Flechas, Campo Minado, Torreta Gélida, Meteoro Contínuo, Tempestade em Cadeia, Aura de Brasas, Legião de Ossos, Ceifador Vampírico, Golem de Cadáveres. Etapa de subida e de endgame, fraqueza clara, fecham com itens Primorosos comuns. O simulador roda os 12.
- IA configurável: ordem das skills, poção por % de vida. Sem skill de mobilidade.

# ITENS
- Comum (1–2 afixos básicos implícitos), Encantado (até 3 afixos), Primoroso (até 5). Implícitos não contam no limite. Tiers T1–T5 (T1 sempre o melhor), teto pelo item level.
- 10 slots; cada item ocupa 1 slot; inventário 60; baú da Era compartilhado; bolsa de materiais sem limite.
- Filtro com presets; auto-vender e auto-desmanchar; lixeira desfaz as últimas 20. Proteção contra azar para Pedra de Ascensão, Martelo, Primoroso e glifos altos.

# CRAFTING (bancada única, receitas fixas no Journal)
- Fase 1: Ascensão (Pedra: raridade +1 e 1 afixo novo; em Primoroso com espaço só adiciona), Reforja (Martelo: rerrola afixos não gravados; custo em ouro sobe a cada uso no item, contador nunca zera), Polimento (Óleo: rerrola valores no tier), Desmanche (→ Cinza Arcana; item temperado devolve 50% da Cinza investida), Têmpera 0–5 (Cinza 10 × nível + ouro; +4% só nos stats base; nunca falha).
- Fase 2: 12 glifos em 3 faixas (3 iguais = 1 acima, só dentro da faixa; faixa alta só no Círculo VI+); 5 gemas × 4 qualidades (3 iguais = 1 acima); Engastar (2 glifos médios + gema perfeita + item Comum = 1–3 engastes); Inscrição (glifos na ordem em item Comum); remover glifo/gema com ouro sem destruir; Âmago (Comum → Encantado com afixo garantido); Joias da Cicatriz; Lágrimas de Bruma (1 notável no amuleto); Gravação (1 afixo travado, 1 vez por item, item continua negociável).
- Reforja mantém Têmpera, engastes e afixo gravado. Polimento muda o valor do gravado, não o tipo.
- Cada ação usa RNG com seed do item + contador de ações (o servidor consegue refazer).
- Preview com chance por tier e teto do item level. Confirmação só em Reforja de item com Têmpera 3+ ou gravado e em desmanche de item temperado. "Fazer todas" só em combinar e desmanchar.

# ECONOMIA
- Ouro é a moeda; o resto é material. Drenos consomem 80–90% do ouro no endgame.
- Item com id único, origem (seed, mapa, data), Era e flag negociável/vinculado; ledger de todo ganho e gasto; `EconomyService` como interface (local hoje, servidor depois); preços em dados; economia separada por Era.
- Fase 2: vendedor de materiais com preço que reage ao estoque. Fase 3: mercado assíncrono com taxa e validação.

# MAPAS E ARTE
- Mapa = 4–6 salas pré-desenhadas + sala do boss, sorteadas e espelhadas pela seed. Variação por bioma, famílias de monstros, boss, modificador e evento de mapa.
- Identidade: castelo medieval invadido por inferno; visão 3/4 estilo JRPG de SNES; hordas e cores de raridade do Hero Siege. Cores-assinatura: roxo-obsidiana, laranja-brasa, ciano (só do herói e da magia dele), violeta das runas.
- Herói "Exilado": capuz, cachecol ciano, lâmina ciano. Elenco inicial: Diabrete, Esqueleto, Cavaleiro Amaldiçoado; elite = troca de paleta + aura.
- Iluminação em faixas com pontilhado (tochas, velas, lava, runas como fontes de luz). Números de dano em fonte pixel com contorno.
- Protótipo: assets LPC (LPC Revised + Universal LPC Character Generator, 32 px, personagens 64×64 em camadas), com `CREDITOS.txt` gerado no build. Peças CC-BY-SA só no protótipo. Escala e pack de produção a decidir. Nunca usar sprites ripados de jogos comerciais.
- Pipeline: Aseprite → spritesheet + JSON (json-hash com tags) via `aseprite --batch`; paleta `.gpl` validada no CI; um atlas por bioma; escala inteira, filtro nearest.

# ENDGAME E EVENTOS DE MAPA
- Carta das Cinzas com Selos T1–T10; boss garante chance de Selo igual ou +1; vendedor sempre vende T1–T3. Fila de mapas.
- Espiral: andares infinitos.
- Eventos: interface `MapEvent` (`onMapStart`, `onTick`, `onKill`, `onMapEnd`, `rewards`). Evento automático + 1 escolha, sempre dentro do mapa (sem portal nem outra instância). Ruptura (Fase 1); Cicatriz, Bruma, Altar Rubro, Âmbar (Fase 2); Hoste Petrificada, Invocador Pálido (Fase 3). Máximo 3 por mapa. A Cripta da Cicatriz é sala bônus no fim do mesmo mapa.
- Morte: reinicia o mapa; perde 10% do XP do nível só a partir do Círculo IV. Resumo da morte: o que matou, tipo de dano, qual check falhou.

# BALANCEAMENTO
- Dano = Base × (1 + Σ aumentado) × Π (1 + mais) × crítico; "mais" só em Votos, especializações e Insígnias.
- Armadura: redução = min(75%, A / (A + 50 × nível do monstro)). Resistências teto 75%.
- Metas: comum 0,5–1 s, raro 5–8 s, boss 30–60 s, mapa 2–4 min, nível 100 em 2–3 semanas.
- Todos os números em dados; simulador sem tela de 100 h por preset.

# UI/UX
- Arena no centro; HUD embaixo (globo de vida e mana, XP, 4 skills, poções). Abas liberadas pela campanha. DPS, vida efetiva e tempo por mapa sempre visíveis. Clique responde em < 50 ms.
- Check-in em 5 toques: relatório → "Equipar melhorias" → "Fazer todas" → pontos → próximo mapa.
- Tooltip com tier e faixa dos afixos e diferença com o equipado; simulação "e se"; prévia de stats na árvore. Feixe e som por raridade. Avisos no canto.
- Mobile: barra inferior, tooltip em modal, botões ≥ 44 px. Acessibilidade: cor + forma, texto escalável, reduzir efeitos.
- Tutorial contextual (máx. 2 frases por desbloqueio). Journal com tudo: o jogo nunca exige wiki. Painéis obsoletos escondidos. Loadouts exportáveis. Áudio leve sob demanda.

# FRONT-END
- Fluxo único: clique → comando tipado (`equipItem`, `craft`, `allocNode`) → worker valida → snapshot → UI. Nenhum cálculo de jogo na UI.
- Pastas: `sim/`, `bridge/`, `render/`, `ui/kit`, `ui/panels`, `ui/hooks`, `data/`, `persist/`, `i18n/`, `test/`.
- UI kit pixel próprio (Painel 9-slice, Botão, Slot, Tooltip, Globo, Barra, Aba) com tokens em CSS. Breakpoints 360/768/1024/1440; listas virtualizadas; code splitting por aba; error boundary por painel; teclado e foco visível; log de combate em texto.
- Modo de teste `?test=1`: seed fixa, tempo congelado, sem animações, `window.__TEST__`.

# TESTES (SEMPRE, FRONT E BACK)
- Nenhuma tarefa está pronta sem testes. Bug corrigido começa com teste que falha.
- Simulação: Vitest; fast-check com invariantes (tier nunca passa do item level, Primoroso ≤ 5 afixos, Reforja nunca muda Têmpera/engastes/gravado, ouro e materiais nunca negativos, mesma seed + mesma sequência = mesmo item); golden tests por seed e por receita; migração de saves.
- UI: Vitest + Testing Library; Playwright com `?test=1`; regressão visual em 360/768/1024/1440; axe-core; erro no console = falha. Lighthouse CI e benchmark de FPS.
- Balanceamento: simulador roda quando `data/` muda e falha fora das metas (inclui drenos de 80–90%).
- Backend (Fase 3, Laravel + PostgreSQL): Pest unitário e feature, contrato (OpenAPI dos schemas zod), concorrência no mercado, k6, Larastan, testes de abuso; validação de item pela seed num serviço Node que reusa `sim/`.
- CI: lint e tipos → unitários → build e bundle → Playwright → backend → balanceamento. Vermelho bloqueia merge. Cobertura: simulação 90%, UI 70%, backend 85%.

# NÃO FUNCIONAIS
- Download < 2 MB (sem áudio), jogável em < 3 s no 4G, 60 FPS com 200 entidades em GPU integrada, < 300 MB RAM. Chrome, Edge, Firefox, Safari. PT-BR primeiro com arquivo de tradução (EN usa a coluna EN do glossário).

# FORA DO INÍCIO
Fase 2: progresso offline, export/import do save, relíquias, crafting da Fase 2, Cicatriz, Bruma, Altar Rubro, Âmbar, notificações PWA, mascote cosmético, vendedor de materiais.
Fase 3: Hardcore, mercado, ladder e ranking da Espiral, desafios e conquistas, LGPD.
Futuro: mercenário.

# ENTREGUE NESTA ORDEM
1. Arquitetura curta: pastas, módulos, fluxo simulação → render, formato do save, economia, testes e CI.
2. FASE 1 (protótipo jogável): 1 classe, 1 ato, Círculos I–III, itens Comum/Encantado/Primoroso, crafting da Fase 1, filtro + bolsa + lixeira, 4 skills + Insígnias, Ruptura, "Equipar melhorias", ledger, telemetria local, save local com trava de aba.
3. Simulador de balanceamento.
4. Pare e peça revisão antes da Fase 2.

# REGRAS
- Sem `any`. Dados separados da lógica.
- Toda entrega com testes passando e CI verde; mostre comandos e resultado dos testes ao terminar cada sistema.
- Antes de cada sistema, explique em até 5 linhas como vai funcionar; pergunte se houver ambiguidade.
```

## Referência de mecânicas

Como cada mecânica funciona no jogo original, para consulta. A coluna "Adaptação idle" é a ideia bruta; o que vale para o jogo é a tabela do meio-termo acima.

| Mecânica | Origem | Como funciona no original | Adaptação idle |
| --- | --- | --- | --- |
| Ligas / temporadas | PoE1, PoE2 | Liga temporária começa do zero com economia nova, dura cerca de 3 meses; no fim os personagens vão para Standard e mecânicas populares viram parte do jogo base ([poewiki](https://www.poewiki.net/wiki/League), [poedb](https://poedb.tw/League)) | Temporada com duração configurável, 1 módulo de liga novo, migração para Standard |
| Temporadas | Hero Siege | Ciclos de cerca de 4 meses; a mecânica sazonal fica permanente depois ([Steam](https://store.steampowered.com/sub/47820/), [Mobalytics](https://mobalytics.gg/gamebase/guides/hero-siege-season-10-changes)) | Mesma regra: mecânica vira core com peso de spawn menor |
| Raridade e affixes | PoE | Mágico = 1 prefixo + 1 sufixo; raro = até 3 + 3; item level limita o tier dos mods ([Mobalytics](https://mobalytics.gg/poe-2/guides/crafting-basics-part-1), [poe2wiki](https://poe2wiki.net/wiki/Mod)) | Igual, com tabela de mods por tier e peso |
| Raridades endgame | Hero Siege | Satânico, Set, Heroico, Angélico e Unholy como itens feitos à mão ([Steam](https://store.steampowered.com/appofficialsite/269210)); satânicos só a partir do Nightmare ([GamesFuze](https://gamesfuze.com/how-to/hero-siege-how-to-get-satanic-gear/)) | Camada acima do Único, liberada por dificuldade/tier |
| Orbs como moeda | PoE1, PoE2 | Sem moeda de ouro; orbs servem para craftar e trocar. Chaos rerrola, Divine muda valores, Exalted adiciona mod ([ExitLag](https://www.exitlag.com/blog/path-of-exile-currency/), [VideoGamer](https://www.videogamer.com/?p=1126135)) | Orbs empilháveis + tela de crafting com chances visíveis |
| Shards | PoE2 | 20 fragmentos formam 1 orb ([GamerGuides](https://gamerguides.com/path-of-exile-2/guide/getting-started)) | Igual |
| Gemas | PoE2 | 9 slots de habilidade; cada gema começa com 2 suportes e vai até 5 com Jeweller's Orb; Spirit mantém buffs ([Mobalytics](https://mobalytics.gg/poe-2/guides/skill-gem-system), [Maxroll](https://maxroll.gg/poe2/guides/skills-in-path-of-exile-2)) | Igual + IA de prioridade de skills |
| Árvore passiva / ascendência | PoE2 | Árvore compartilhada, classe define o ponto de partida; ascendência = subclasse com mini árvore ([Mobalytics](https://mobalytics.gg/poe-2/guides/screamhearts-class-and-ascendancy-guide)) | Árvore em canvas, ascendência via Trials |
| Nível 100 + Hero Levels | Hero Siege | Após o nível 100 abre a Incarnation Tree, ligada aos Hero Levels ([Mobalytics](https://mobalytics.gg/gamebase/guides/hero-siege-fastest-xp-farm-guide)) | Progressão infinita com bônus pequenos |
| Mercenário | Hero Siege | Companheiro com equipamento e árvore própria ([Mobalytics](https://mobalytics.gg/gamebase/guides/hero-siege-s10-stormcloud-stormweaver-endgame-build)) | Igual, simplificado |
| Relíquias | Hero Siege | Relíquias que orbitam ou seguem o herói, vindas de baús ([Mejoress](https://www.mejoress.com/?p=45479)) | Slots de relíquia com nível |
| Runas e Runewords | Hero Siege | Bases brancas com sockets viram runewords ([Steam](https://store.steampowered.com/appofficialsite/269210)); runas altas só em dificuldades altas ([Player.One](https://www.player.one/hero-siege-season-10-patch-notes-inventory-special-dungeon-changes-included-135450)) | Sockets + receita de runas |
| Zonas Satânicas | Hero Siege | Zona com bônus de drop que troca a cada 30 min ([U4N](https://www.u4n.com/index.php/news/list-of-angelic-items-in-hero-siege-how-to-obtain-farm-drop-rates.html)) | Zona bônus rotativa no Atlas |
| Wormholes | Hero Siege | Masmorras infinitas que escalam, com bosses e ranking ([fórum PoE](https://webcdn.pathofexile.com/forum/view-thread/2908178)) | Masmorra infinita com leaderboard local |
| Atlas e Waystones | PoE2 | Waystones são os mapas; craftar aumenta risco e recompensa; atlas tem árvore por mecânica e bosses pináculo com 4 tiers ([Maxroll](https://maxroll.gg/poe2/resources/atlas-of-worlds-and-mapping), [Sportskeeda](https://sportskeeda.com/mmo/path-exile-2-atlas-system-explained)) | Atlas em nós, waystones T1–T16 |
| Sustento de waystone | PoE2 | Ficar sem drop trava o progresso; bosses ajudam a sustentar ([Sportskeeda](https://www.sportskeeda.com/mmo/path-exile-2-poe2-sustain-waystones-how)) | Chance de drop garantida no boss |
| Breach | PoE1, PoE2 | Mão roxa abre um círculo que expande cheio de monstros ([PC Gamer](https://www.pcgamer.com/games/rpg/path-of-exile-2-dawn-of-the-hunt-endgame)) | Círculo cresce com kills |
| Ritual | PoE1, PoE2 | Altar revive monstros mortos no círculo; vencer dá Tributo para comprar recompensas ([MMOExp](https://www.mmoexp.com/News/poe-2-dawn-of-the-hunt-endgame-mechanics-explained.html)) | Loja de Tributo rotativa |
| Delirium | PoE1, PoE2 | Névoa com timer que pausa em outros eventos; Emoções Líquidas instilam notáveis em amuletos ([Mobalytics](https://mobalytics.gg/poe-2/guides/delirium)) | Timer com recompensa crescente |
| Expedition | PoE1, PoE2 | Posicionar explosivos para abrir baús, remanescentes e monstros rúnicos ([guia](https://wittyza.pages.dev/posts/path-of-exile-2-expedition-guide-passives-artifacts-rewards)) | Escolha de explosivos pré-mapa |
| Essence | PoE1 | Monstros em cristal; 3 essências iguais viram 1 de tier acima ([Sportskeeda](https://www.sportskeeda.com/mmo/best-league-mechanics-engage-path-exile-campaign-and-3-leagues-ignore-till-endgame)) | Igual |
| Delve | PoE1 | Mina infinita: quanto mais fundo, mais difícil ([pathofexile.com](https://pathofexile.com/delve)) | Profundidade como progressão idle |
| Legion, Harvest, Heist, Incursion, Blight | PoE1 | Legion = exército congelado; Harvest = crafting com Lifeforce; Incursion = templo montado por salas ([poewiki](https://www.poewiki.net/wiki/League_mechanic)); Blight = tower defense dentro do ARPG ([Sportskeeda](https://sportskeeda.com/mmo/5-league-mechanics-path-exile-added-sequel)) | Segunda leva de módulos |
| Progresso offline | Idle | Calcular o que aconteceu enquanto o jogador estava fora ([Game Bootcamp](https://seanking11.github.io/gamebootcamp/modules/34-idle-incremental)); estimar por renda média × tempo em vez de simular ([itch.io](https://itch.io/post/14654594)) | Estimativa determinística com teto |
| Clique obrigatório | Idle | Estratégia ótima não deve exigir clique constante ([GDC 2016, Pecorella](https://pt.slideshare.net/AnthonyPecorella/idle-chatter-gdc-2016-59734260)) | Toda ação repetitiva é automatizável |

Jogos parecidos para estudar: [Godsbane Idle](https://store.steampowered.com/app/1565140), [Endless Exile](https://itch.io/c/5357505/incrementalidle), [Grind to Rust](https://www.incrementaldb.com/game/grind-to-rust) (open-source, web, inspirado em PoE).

## Referência de interface

A interface mistura o HUD e as telas de sistema do PoE com a arena pixel art do Hero Siege. Hero Siege se define como ARPG rápido em pixel art ([Steam](https://store.steampowered.com/app/269210)).

| Tela | Referência | O que copiar |
| --- | --- | --- |
| Arena de combate | Hero Siege | Top-down pixel art, hordas densas, números de dano por tipo, relíquias orbitando o herói |
| HUD inferior | PoE1/PoE2 | Globo de Vida (esq.) e Mana (dir.), barra de XP fina, barra de skills com teclas, frascos com cargas |
| Inventário | PoE + Hero Siege | Grade com itens de tamanhos W×H, boneco de equipamento acima, sockets visíveis (Hero Siege tem botão para esconder sockets) |
| Tooltip de item | PoE | Cabeçalho na cor da raridade, separadores entre implicit/prefixos/sufixos, tier ao segurar Alt |
| Árvore passiva | PoE | Tela cheia escura, nós como estrelas, notáveis maiores, caminho dourado ao alocar, busca |
| Atlas | PoE2 | Mapa-mundo de nós com névoa, ícones das mecânicas em cada nó |
| Crafting | PoE2 | Item no centro, orbs em grade ao redor, preview do pool de mods |
| Journal / códex | Hero Siege | Enciclopédia de runewords, relíquias, receitas e conquistas ([Steam](https://store.steampowered.com/app/2447520)) |
| Ladder | Hero Siege | Ranking por temporada e por classe |

Para ver as telas reais: busque "Path of Exile 2 UI" e "Hero Siege inventory" em imagens, ou os trailers da [página Steam do Hero Siege](https://store.steampowered.com/app/269210).

## Stack técnica leve

PixiJS v8 para o combate e DOM para os menus é a combinação mais leve para essa ideia.

- **PixiJS** é só render 2D, enquanto Phaser é framework completo com física, áudio e cenas ([Abratabia](https://abratabia.com/pixijs/pixijs-vs-phaser.php)). Um idle não precisa de física, então Pixi basta.
- Pixi tem bundle cerca de 3x menor que Phaser (450 KB vs 1,2 MB) segundo [Generalist Programmer](https://generalistprogrammer.com/comparisons/phaser-vs-pixijs).
- Sprite batching junta milhares de sprites em poucas draw calls ([LearnWithHasan](https://learnwithhasan.com/js-libraries/pixi-js/)), bom para hordas estilo Hero Siege.
- Simulação num Web Worker separado do render permite calcular offline sem duplicar regra de negócio, problema comum citado por devs de idle ([itch.io](https://itch.io/post/14654594)).
- Alternativa se quiser menos código: Phaser 3/4, aceitando bundle maior.

## Fontes

Os links estão ao lado de cada linha nas tabelas acima. Fontes principais para aprofundar:

- [Path of Exile Wiki (oficial)](https://www.poewiki.net/wiki/Path_of_Exile_Wiki) e [poedb](https://poedb.tw/us/League)
- [Path of Exile 2 Wiki](https://poe2wiki.net/wiki/Mod)
- [Maxroll PoE2](https://maxroll.gg/poe2/resources/atlas-of-worlds-and-mapping) e [Mobalytics PoE2](https://mobalytics.gg/poe-2/guides/endgame-overview)
- [Hero Siege Wiki](https://herosiege.wiki.gg/wiki/Swords) e guias [Mobalytics Hero Siege](https://mobalytics.gg/gamebase/guides/hero-siege-season-10-changes)
- Design de idle: [Math of Idle Games (Game Developer)](https://gamedeveloper.com/design/the-math-of-idle-games-part-i), [Machinations](https://machinations.io/articles/idle-games-and-how-to-design-them), [Idle Chatter, GDC 2016](https://pt.slideshare.net/AnthonyPecorella/idle-chatter-gdc-2016-59734260)
- Render: [benchmark de engines JS](https://github.com/Shirajuki/js-game-rendering-benchmark)
