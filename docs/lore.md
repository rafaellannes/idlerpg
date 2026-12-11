# Lore de Oathbrand: A Terra da Promessa

Rascunho v2 de 2026-12-11. Pedido do usuário: 7 atos, um Gigante da Terra da Promessa por ato ("é só um título, até pode
ter um ou outro gigante de verdade"), cômica e sarcástica. Direção escolhida depois da v1 (que era sobre contratos e
burocracia e foi descartada): **fantasia sombria sarcástica, misturada com paródia de fantasia épica**.

Hoje é **só construção de mundo**: nenhum texto entra no jogo ainda. A seção "Ganchos para diálogos" diz como encaixar
texto depois sem mexer em simulação nem em arena.

Ancorado no que já existe (`docs/design.md`, `src/data/zones.json`, `monsters.json`, `uniques.json`, `src/i18n/pt-BR.json`):
Pátio em Cinzas, Salão da Geada, Catacumbas Uivantes, Forja Profana, Altar das Brasas, os chefes, a Ruptura, o Mercador
Errante, os Abrasados e os Círculos Infernais. Nada daqui usa nome de PoE, Hero Siege ou Ashensfall (regra do glossário).

## Tom

- **O mundo é sombrio de verdade; quem fala é sarcástico.** Cinzas, ossos e monstros são levados a sério. A graça vem de
  todo mundo reconhecer, em voz baixa, que os clichês da fantasia épica são ridículos.
- **A paródia é de clichê, não de jogo.** Profecia furada, "o Escolhido", mentor que morre, vilão que faz monólogo, aliado
  traidor, "isso não é o fim". Nada de piada sobre menus ou mecânica.
- **Ninguém é palhaço.** O Gigante fala sério sobre a própria importância. Quem acha graça é a heroína, o mentor
  fantasma e o jogador.
- **Uma piada por texto, curta.** Idle: o jogador lê de relance. Máximo ~140 caracteres por fala.
- **Nunca atrapalha.** Texto não pausa o jogo, não cobre a arena e nunca é pré-requisito (ver "Ganchos").

## A premissa em um parágrafo

Há uma profecia (como sempre). Diz que a **Terra da Promessa**, tomada por sete **Gigantes**, será libertada por **uma
Juramentada**, marcada a brasa no peito (a marca é a da skill Despertar, e é o "Oath-brand" do nome). Aconteceu um erro
de leitura: a profecia dizia **"o Escolhido"**, e quem respondeu ao chamado foi só ela, a única que não perguntou o
preço. Ela vai de qualquer jeito. Cada **Era** é uma temporada da mesma história: o vilão muda, a terra volta a cinzas
e a profecia é "atualizada". A **Crônica** é o livro onde tudo isso fica registrado, **incompleto**, porque o autor
morreu no prólogo.

> "A profecia é clara: sete Gigantes, uma heroína, nenhum reembolso." (o Velho Sábio, já morto)

## Quem é quem

### A Juramentada (a heroína)

Nome de classe, não de gente. Responde ao chamado da profecia sem fazer perguntas. Seca, prática, educada com quem
vai morrer. Luta sozinha porque o jogo é idle, e a lore explica isso do jeito dela: **ninguém mais se apresentou**.
A origem muda a cada Era ("aldeia queimada" é sempre a dela, e é sempre outra aldeia).
Voz: monossilábica e irônica. "Mais um." / "O Escolhido não veio. Eu vim."

### O Velho Sábio Aldovar (fantasma)

O mentor clichê, **morto no prólogo**, como manda a tradição. Continua dando conselho como fantasma e jura que morreu
de propósito, "para dar peso dramático". É a voz natural das dicas (`tip.*`): cada aba liberada vira um conselho dele.
Útil quando o assunto é história, inútil quando é onde está o inimigo.
Voz: solene demais, erra os detalhes. "Ah, a Bancada! Eu a vi uma vez. Ou foi um sonho. Use-a."

### O Mercador Errante

O vendedor misterioso que "sempre aparece quando mais precisa". Ninguém sabe de onde vem, ninguém pergunta, ele já está
lá. Some em 3 mapas e vende o que você acabou de achar. Voz: simpático, enigmático e cobra até por dica.
"Eu não vendo itens. Vendo possibilidades. As possibilidades custam 340."

### A Bancada e o Crisol

A Bancada é uma **oficina de ferro abandonada**, aberta no Ato II, com receitas fixas riscadas na parede por alguém que
sabia o que fazia (e não explicou). O **Crisol**, liberado mais tarde, é o fundo da oficina: onde se funde o que não
devia ser fundido.

### A Ruptura, o Cofre Selado e o Santuário

- **Ruptura**: o enredo vazando. Uma mão de brasa rasga o chão e o capítulo seguinte entra antes da hora, em forma de
  Crias da Ruptura. O Arauto da Ruptura é o capanga do capítulo. Fecha a ferida, ganha Lascas.
- **Cofre Selado**: o baú suspeito de sempre, com guarda. Todo mundo sabe que é armadilha. O jogo abre mesmo assim.
- **Santuário**: a fonte de cura que "sempre aparece antes do chefe". O jogador percebe.

## Os Sete Gigantes da Terra da Promessa

Sete porque sete é o número das provas épicas e porque a profecia diz "sete". **Gigante é título**: quem segura um
pedaço da Terra com poder de profecia. Alguns têm quatro metros de verdade; outros só têm a pose. Cada Gigante é a
**paródia de um clichê** da fantasia épica, tratado a sério dentro do mundo.

Cada ato segue o desenho do jogo: **4 zonas + chefe**, cada chefe cobra uma coisa da build avisada antes (resistência),
e cada ato abre um sistema. A coluna "cobra" é só intenção narrativa; o número final vem do `arpg-balance`.

| Ato | Terra | Gigante (título) | Clichê parodiado | Cobra | Abre |
| --- | --- | --- | --- | --- | --- |
| I | O Castelo de Oathbrand | Senhor das Brasas, **Gigante da Soleira** | o Lorde Sombrio que faz monólogo | fogo | filtro de loot, Ruptura |
| II | Os Trigais de Sal | **Ugólio, Gigante do Moinho** | a aldeia queimada do herói | raio | Bancada, Journal |
| III | O Brejo dos Afogados | **Dona Charca, Gigante do Lago** | a Dama do Lago e a espada lendária | frio | engastes, glifos e gemas |
| IV | A Cidade Quase-Dourada | **Aurélio, Gigante do Tesouro** | o dragão que dorme sobre o ouro | físico e fogo | Espiral |
| V | Os Picos do Eco | **Tarmon, Gigante do Eco** | o Mestre da Montanha e o treino | raio | Carta das Cinzas, Círculos |
| VI | O Deserto de Vidro | **A Miragem, Gigante da Vista** | o aliado que era o traidor | fogo e frio | Crisol |
| VII | A Terra Prometida | **O Rei Prometedor, Gigante da Promessa** | o vilão final e o "isso não é o fim" | tudo | Nível de Lenda, Árvore da Brasa |

Os sistemas abertos acompanham `design.md` ("cada ato libera um sistema"), reajustados de 5 para 7 atos.

### Ato I — O Castelo de Oathbrand (já existe)

**Terra:** o castelo da porta de entrada, tomado por cinzas. É o prólogo: o vilão está logo ali, com cara de vilão.
**Zonas:** Pátio em Cinzas, Salão da Geada, Catacumbas Uivantes, Forja Profana, Altar das Brasas.
**Gigante da Soleira:** o **Senhor das Brasas**, no Altar. É o Lorde Sombrio de manual: trono, capa, voz grave e um
discurso que ele treinou. Maior sprite do castelo (size 2,8 em `monsters.json`). Chama-se Soleira porque é a **porta**:
quem passa dele entra de verdade na Terra.
**Piada:** "Você ousa... entrar... no meu... castelo." / "Está aberto." / "...Tecnicamente."

Os outros chefes são os capangas clássicos de castelo, cada um um clichê:

| Chefe | Clichê | Piada de uma linha |
| --- | --- | --- |
| Carcereiro Ossudo | o guarda que sempre vira de costas | "Não vi nada. Só estou aqui desde o ano 300." |
| Castelã Gélida | a vilã elegante "que só queria conversar" | "Vamos conversar. Vou congelar a sala enquanto isso." |
| Gárgula Anciã | o enigma que ninguém pediu | "O que tem quatro patas de manhã..." / "Eu vou passar." |
| Mestre da Forja | o ferreiro lendário | "Forjei a marca no seu peito. Não precisa agradecer. Ou precisa." |

**Fecho:** o Velho Sábio aparece: "Sabia que você conseguiria! Eu sempre disse. Tecnicamente disse depois de morrer."

### Ato II — Os Trigais de Sal

**Terra:** campos que um dia foram de trigo, agora salgados e cinza, com moinho, espantalhos e corvos. É "a aldeia".
**Zonas (ideia):** A Cerca Quebrada, O Trigal Salgado, O Moinho Parado, O Celeiro dos Corvos.
**Gigante do Moinho:** **Ugólio**, um moleiro de quatro metros que moeu **tudo**: grão, osso, destino. O clichê é a
aldeia queimada que "motiva" o herói. Aqui a aldeia é dele, e ele não lembra quem a queimou. Eixo de raio: o moinho gira
em tempestade.
**Moradores:** espantalhos (lentos, resistentes), corvos (raio), camponeses que "só estão trabalhando".
**Piada:** "Era a sua aldeia?" / "Foi a de todo mundo." / "Qual aldeia?" / "Essa. E aquela. E a outra."
**Abre:** a Bancada e o Journal (o livro de moagem de Ugólio, que registra o que passou por ali).

### Ato III — O Brejo dos Afogados

**Terra:** pântano de lama fria, palafitas, névoa, sapos que olham demais. Aqui a lenda diz que "a espada está no fundo".
**Zonas (ideia):** A Estrada Alagada, As Casas de Palafita, O Poço de Lama, A Gruta do Sapo.
**Gigante do Lago:** **Dona Charca**, gigante de verdade, a Dama do Lago que entrega a espada lendária. O problema é que
já entregou todas, e ninguém devolveu. Voz de quem está cansada. Eixo de frio.
**Piada:** "Uma espada lendária lhe cabe." / "Qual?" / "Todas as que você vai perder."
**Abre:** engastes, glifos e gemas (as coisas que o lago devolveu, e são muitas).

### Ato IV — A Cidade Quase-Dourada

**Terra:** a cidade perdida de ouro que todo explorador procura. Chegar é fácil, o difícil é **ficar rico**: todo o
ouro é pintado, moeda de chocolate e portal de papelão. Existe, mas é uma pegadinha.
**Zonas (ideia):** O Portão Dourado, A Rua das Fachadas, A Casa da Moeda Vazia, O Cofre do Rei Menor.
**Gigante do Tesouro:** **Aurélio**, o clichê do dragão que dorme sobre o ouro, só que ele é um gigante e o ouro é
quase todo falso. Ele sabe. Não quer que ninguém saiba. Eixo físico e fogo.
**Moradores:** guardas dourados (de lata), estátuas de moeda, cães de ouro (de fato mordem).
**Piada:** "Meu tesouro!" / "É de chocolate." / "...É um tesouro de chocolate."
**Abre:** a **Espiral** ("descida sem fim"): o tesouro é um buraco que não acaba, e o jogo adora isso.
**Ligação:** o ouro, a economia (`economy.json`) e o Mercador Errante têm o tema aqui.

### Ato V — Os Picos do Eco

**Terra:** montanha de sinos e desfiladeiros onde **tudo se repete**. Neve, torres de sino, avalanches.
**Zonas (ideia):** A Subida dos Sinos, O Desfiladeiro, O Mosteiro Surdo, O Cume.
**Gigante do Eco:** **Tarmon**, o Mestre da Montanha que treina o herói em montagem. Colosso de pedra que só repete o
que ouviu. Lutar com ele é ouvir o próprio dano voltar. Eixo de raio (a chuva de raios do chefe é o eco).
**Piada:** "O verdadeiro inimigo... inimigo... inimigo... é você... você... você..." / "Para." / "Para... para..."
**Abre:** a **Carta das Cinzas** (do cume se vê o mapa inteiro) e os **Círculos Infernais**: quando o eco cai fundo
demais, abre o poço.
**Ligação:** o **Elmo do Sineiro** e as **Botas do Desabamento** (Abrasados) são daqui.

### Ato VI — O Deserto de Vidro

**Terra:** onde o fogo do Ato I derreteu a areia em vidro. Dunas cortantes, miragens, calor de dia, frio à noite.
**Zonas (ideia):** As Dunas Cortantes, O Oásis de Mentira, A Cidade de Cacos, O Olho do Deserto.
**Gigante da Vista:** **A Miragem**, o aliado que **acompanha a heroína desde o Ato I** e cuja traição o jogo todo
sabia, menos ele. Gigante só porque "de longe parece". De perto é pequeno, vaidoso e usa lente. Fogo de dia, frio à
noite, daí "cobra: fogo e frio".
**Piada:** "Eu sempre estive do seu lado." / "Eu sei. Você estava me seguindo." / "...Era para ser surpresa."
**Abre:** o **Crisol**: o vidro foi feito para fundir e recombinar.

### Ato VII — A Terra Prometida

**Terra:** o lugar da profecia. Verde, limpo, plano, **perfeito demais**. A grama é pintura, o céu é cenário, o rio é
azulejo. Uma maquete.
**Zonas (ideia):** A Entrada Triunfal, O Jardim da Profecia, O Palácio de Papelão, O Salão das Últimas Palavras.
**Gigante da Promessa:** **O Rei Prometedor**, o único Gigante realmente gigante (size acima de 3). Vilão final de
manual: **foi ele quem escreveu a profecia**, para alguém fazer o serviço sujo. Cobra tudo: fogo, frio e raio.
**A virada:** ele cai, o chão trinca, a música sobe, ele diz **"isso não é o fim"**, e a Era termina. É a razão de a
temporada recomeçar: **o final é um gancho para a próxima**.
**Piada final:** "Você me derrotou. Mas a profecia... continua." / "Qual profecia?" / "A segunda temporada."
**Abre:** o **Nível de Lenda** e a **Árvore da Brasa** (a marca cresce enquanto o herói continua).

## Como o resto do jogo entra na lore

| Peça do jogo | Papel na lore |
| --- | --- |
| **Era** | uma temporada da profecia; o vilão e o mapa mudam ("A Era da Cinza", "A Era do Gelo"…) |
| **Crônica** | o livro que o Velho Sábio nunca terminou; só tem o que já passou |
| **Círculos Infernais I–X** | o subsolo da profecia: o poço que se abre quando o enredo cai fundo demais |
| **Carta das Cinzas / Selo de Mapa** | o mapa da Terra; o selo de cera é a "autorização do capítulo" |
| **Ruptura** | o enredo vazando; Arauto = capanga do capítulo; Lascas e Coração = peças soltas da trama |
| **Abrasados** | relíquias de quem tentou antes e não terminou; cada uma "cobra" um preço, porque herói épico nunca ganha de graça |
| **Têmpera, Ascensão, Reforja, Polimento** | as receitas riscadas na parede da Bancada |
| **Voto** (keystone) | o Voto de cavalaria sem sentido: poder em troca de pose ("jurei nunca recuar. Mudar de ideia?") |
| **Renome** | quanto a Terra já ouviu falar dela (e quanto isso atrapalha) |
| **Mercador Errante** | o vendedor misterioso que "sempre aparece"; some em 3 mapas |
| **Poção, Antídoto, Guarda** | os frascos clássicos do aventureiro, "todo herói carrega, nenhum sabe por quê" |
| **Morte e Fervor** | morrer é "ressurreição por falta de roteiro": ela volta sem explicação; Fervor é o capítulo "ficar mais difícil de propósito" |

### Abrasados (nomes já existentes, com dono)

Dante já dá o tom dos nomes; a lore só atribui o dono de cada um:

- **Flegetonte** (arma): do **Carcereiro**, que "só estava de passagem" com uma arma de rio de sangue.
- **Porta de Dite** (escudo): a porta do castelo, arrancada pelo Senhor das Brasas **para usar de escudo**.
- **Elmo do Sineiro**: o sino da torre dos Picos, que alguém usou de elmo por engano e nunca tirou.
- **Cota da Pira**: armadura da pira onde o Mestre da Forja jogou as marcas que falharam.
- **Camafeu da Castelã**: o retrato frio dela mesma, "para eu me lembrar de como eu era antes do gelo".
- **Anel de Caronte**: o troco do barqueiro; quem paga a travessia volta com lâminas errantes.
- **Botas do Desabamento**: de quem correu dos Picos. Pelo visto, não foi o suficiente.
- **Cilício do Penitente**: o cinto de quem se arrependeu de aceitar a profecia.

## Easter eggs e referências (pedido do usuário, 2026-12-11)

Pedido: "o jogo tem diversas referências a jogos que eu gosto, quero adicionar brincadeiras como se fossem easter
eggs, principalmente Path of Exile e Hero Siege". O jogo já nasceu dessas duas referências (`design.md`); aqui elas
viram piscadelas.

### Regras (para as referências não virarem problema)

1. **Piscadela, nunca o nome.** A regra do glossário continua valendo (`CLAUDE.md`): nenhum nome, item, chefe ou
   texto literal de PoE ou Hero Siege no jogo. A referência é **trocadilho, descrição ou "uma terra que eu conheci"**;
   quem conhece, reconhece, e quem não conhece lê uma piada comum.
2. **Ideia, não cópia.** Nunca reproduzir fala, texto de item, nome de único ou arte de outro jogo. Só a situação.
3. **Zero efeito de jogo.** Texto puro, sem recompensa, sem número e sem condição. Não vale tempo de ninguém
   nem entra em balanceamento.
4. **Raros e achados.** Cerca de 1 a 2 por ato, nunca tudo de uma vez. Aparecem em dica, tooltip, nome de sala ou fala
   de chefe, onde o jogador já olha.
5. **Fáceis de achar e de tirar.** Todas vivem em chaves `egg.<ato>.<n>` em `src/i18n`, para uma busca listar todas e
   uma delas sair sem mexer em lógica.
6. **Conferir antes de cravar.** As referências de Hero Siege abaixo vêm de memória e ficam marcadas "conferir": o
   responsável confere no jogo antes de implementar. Se não bater, troca-se a piada.

### Lista proposta

Siglas da coluna "Referência": **PoE** = Path of Exile; **HS** = Hero Siege; **geral** = outros jogos ou o gênero.

| Ato | Onde aparece | Texto proposto | Referência | Disfarce |
| --- | --- | --- | --- | --- |
| I | Velho Sábio, dica da Bancada | "Eu fui a uma terra de exilados. Praias lindas, cheias de zumbis. Boa gente." | PoE: a praia dos mortos-vivos, na chegada | "terra de exilados" sem nome |
| I | Mestre da Forja, fala | "Passei décadas moendo engrenagens. Moendo. Engrenagens." | PoE: o estúdio ("Grinding Gear") | tradução do nome |
| I | Carcereiro Ossudo, fala | "Já coletei cabeças. Mas só levo o crachá." | PoE: o item que rouba efeitos de raros | descrição |
| I | Velho Sábio, primeira carta | "É perigoso ir sozinha. Leve isto." (é um graveto) | geral: o velho da caverna | frase conhecida |
| II | Descrição de sala do Trigal | "Um campo vazio. Nenhuma vaca. Não pergunte." | geral: a fase secreta das vacas dos ARPGs clássicos | piada de ausência |
| II | Moleiro Ugólio, morte | "Nasci para moer. Quem moeu a moagem?" | geral | só tom |
| III | Dona Charca, fala | "Uma espada lendária lhe cabe. Seis elos? Isso nem eu tenho." | PoE: a meme dos "6 elos" (design diz "não tem 6-link") | disfarçado em "seis elos" |
| III | Nome de monstro no Brejo | "Pirata sem Navio" | HS: a classe do pirata (conferir) | genérico, serve sem a referência |
| IV | Guarda dourado, fala | "Eu era aventureiro como você, até levar uma flecha no joelho." | geral: o guarda de uma fantasia famosa | frase conhecida |
| IV | Mercador Errante, aqui | "Aceito esferas do caos? Não? Só ouro, então." | PoE: a moeda de troca | "esfera do caos" é tradução livre, não o nome do item |
| IV | Mercador Errante | "Tenho um espelho. Custa mais do que existe." | PoE: o item mais caro do jogo | descrição |
| V | Frase do Cume | "Mais fundo! — gritou alguém. Nunca voltou." | PoE: a mecânica de escavar a mina | descrição; liga com a Espiral |
| V | Monstro-caçador, fala | "Traga a besta, forasteira! Que besta magnífica!" | PoE: o caçador de bestas | tom, sem nome |
| VI | A Miragem, fala | "A bota que você procura está na próxima duna. Esta é só um souvenir." | geral | só tom |
| VII | Rei Prometedor, morte | "Você me derrotou. A temporada... continua." | PoE e HS: o ciclo de temporadas | explicado pela premissa |
| Era do Gelo (futura) | Salão da Geada, tela de abertura | "Um sino de trenó ao longe. Melhor não ir ver." | HS: o evento de fim de ano (conferir) | descrição |
| qualquer | Tela de morte, texto raro | "Você viveu como todo herói de ARPG: até o próximo chefe." | geral | só tom |

Ideias de reserva para quando houver mais tempo: um "viking" passando de longe em algum mapa (HS, conferir), um
Abrasado "Veste em Branco" que só vale por tudo que tem encaixado (PoE: o peitoral de encaixes brancos), e um chapéu
comum "de aro dourado" que "todo mundo usa até o nível 30" (PoE: o chapéu dos iniciantes).

## Ganchos para diálogos (futuro)

O texto entra por **chaves de i18n** em `src/i18n/pt-BR.json`, sem mexer em regra de jogo. Contrato:

1. **Texto nunca altera estado nem calcula regra.** Só o worker decide; o texto reage ao snapshot (regra do projeto).
2. **Nunca bloqueia nem pausa.** Sem tela de diálogo na frente da arena; fala é aviso no canto, linha na Crônica ou
   cartão na Tela do Herói (`game-ui`: avisos nunca cobrem a arena).
3. **Pulável e relegível.** Tudo que vale ler vai para um **Journal** (previsto no Ato II): o jogador abre quando quiser.
4. **Sem aleatoriedade na simulação.** Se uma fala for sorteada, usa uma semente de apresentação, não `sim/rng.ts`.
5. **Nome das chaves:** `lore.<ato>.<tema>.<n>`, por exemplo `lore.a2.ugolio.intro`, `lore.a2.ugolio.morte`,
   `lore.sabio.bancada`, `lore.mercador.chegada.2`. As piadas ficam separadas dos textos de interface.
6. **Limites:** até 140 caracteres por fala; PT-BR primeiro, EN depois (`src/i18n/en.json`).

Onde o texto pode aparecer, do mais barato ao mais caro:

| Gancho | Disparo (já existe no jogo) | Exemplo |
| --- | --- | --- |
| Conselho do Velho Sábio | uma aba liberada (`tip.*`) ou chefe vencido | "Eu já fui a essa Bancada. Era um sonho. Use-a." |
| Linha na Crônica | `chron.boss`, `chron.drop`, evento de liga | "Chefe vencido: Ugólio. A aldeia não voltou." |
| Frase de entrada do chefe | antes de entrar no destino, junto do aviso de check | Senhor das Brasas: "Você ousa... entrar..." |
| Frase de morte do chefe | chefe cai | uma por chefe |
| Dica de morte com humor | resumo da morte (`death.tip.*`) | "Ressurreição por falta de roteiro. Beba uma poção." |
| Descrição dos Abrasados | tooltip do item | uma linha de "história do dono" |
| Tela de abertura / fim de Era | início do jogo; Era fecha | a profecia; o "isso não é o fim" |
| Conversa com o Mercador | abrir a tela dele | uma fala por visita, nunca por compra |

Uma versão com diálogos de verdade (caixas de fala por NPC, escolhas) fica **fora do escopo** até a Fase 1 fechar
(`design.md`, "FORA DO INÍCIO"). Se vier, o desenho acima já serve: só falta uma camada de apresentação.

## O que esta lore pede de decidir antes

1. **5 atos ou 7?** `design.md` (loop, RF-17, tabela de atos) e `zones.json` (1 ato, 5 zonas) dizem 5 atos. A lore pede
   7. Não alterei nenhum dos dois. Se aprovado, abre-se uma frente de **conteúdo** (zonas, chefes, arte e balanceamento
   do Ato II ao VII) para depois da Fase 1.
2. **Onde abrem os Círculos.** No protótipo, vencer o Altar das Brasas abre os Círculos (`unlocks: ["circles"]`). A tabela
   acima manda Círculos para o Ato V. Resolver: ou os Círculos abrem no Ato I (como hoje) e a Carta das Cinzas no V, ou
   tudo se mantém e o Ato I abre só a Carta mais tarde.
3. **Os chefes do Ato I viram capangas do Gigante.** O jogo hoje chama o Senhor das Brasas de "chefe de ato"
   (`actBoss`); a lore o chama de Gigante da Soleira. Só afeta texto e arte do título, não regra.
4. **Eixos de resistência.** O jogo só tem fogo, frio e raio. O Ato IV (físico e fogo) e o VI (mutável) pedem mecânica
   nova ou reaproveitar o físico; decidir com o `arpg-balance`.
5. **Nível e ritmo.** A campanha atual vai do nível 1 ao 14 em 5 zonas; 7 atos pedem outra curva. Não definido.
6. **Nomes provisórios.** Ugólio, Dona Charca, Aurélio, Tarmon, A Miragem, Rei Prometedor e Aldovar são provisórios.
   Antes de cravar, conferir que nenhum colide com nome de PoE, Hero Siege ou Ashensfall (regra do glossário).
