# Revisão das telas: plano com base nas referências (2026-12-09)

Pedido do usuário: "revisar inventário, equipar item, os modificadores de cada um, melhorar passivas, escolhas de
skill e todas essas telas de informação"; "tela inicial, seleção de personagem"; "precisa deixar com cara de jogo,
procure nas referências antes de fazer um plano". A primeira versão deste arquivo foi escrita sem pesquisar as
referências; esta foi refeita depois da pesquisa e substitui a anterior.

## Fontes da pesquisa

- **Path of Exile, Path of Exile 2, Hero Siege:** capturas oficiais das páginas da Steam (apps 238960, 2694490 e
  269210), em tamanho cheio.
- **Ashensfall:**
  - site público: abertura, seção de heróis e página de builds, que reproduz o equipamento e a barra de skills do
    jogo;
  - capturas do vídeo do usuário (`art/raw/ref/q*.png`).
- **Bloqueados:** a wiki do PoE 2 e o Mobalytics têm proteção contra robôs; não foram contornados.
- **Ainda faltam:** as capturas da Steam do PoE 2 só mostram combate, então o inventário e as gemas do PoE 2 seguem
  sem referência. Se o usuário quiser, pode mandar prints.
- **Quadros lado a lado** (nossa tela contra as referências), em `art/raw/ref/quadros/`:
  - `1-inicio-selecao`;
  - `2-inventario-item`;
  - `3-personagem-skills`;
  - `4-arvores`.
- **Capturas avulsas:** `art/raw/ref/telas/`.

## Regra depois da revisão do usuário (2026-12-09)

"Precisa modificar o que está muito igual, inclusive na interface": o **Ashensfall é referência de qualidade**
(densidade, acabamento, pixel art), **não de layout nem de nomes**. A estrutura das telas vem do PoE e do Hero
Siege, misturada com a identidade própria (ferro, osso, bronze e a marca em brasa). O que já estava igual e foi
trocado está em "Coincidências com o Ashensfall", no fim.

## O que as quatro fazem e a gente não

É isso que dá "cara de jogo":

1. **A janela é cenário, não página.**
   - O fundo tem textura: couro e ferro no PoE, tecido vinho com moldura no Hero Siege, painel com cantos
     ornados no Ashensfall.
   - O título fica numa faixa ornamentada.
   - O jogo continua visível: no Hero Siege, o inventário ocupa a metade direita e a cidade segue à esquerda; no
     PoE, a janela fica no centro, sobre o mundo.
2. **Nenhum controle de navegador.** Não há select, rádio, caixa de marcar nem slider nativos. Escolher é clicar
   num ícone, num botão com moldura ou numa aba grande (no Hero Siege, as abas são faixas largas no topo da
   janela).
3. **Ícone antes de texto.**
   - Atributos têm emblema (os pentagramas coloridos do Hero Siege).
   - Skills são ícones com o nível no canto e um "+" ao lado.
   - Classes são medalhões redondos (Ashensfall).
   - Materiais são ícone e número.
4. **Fonte de jogo e cor com significado.**
   - A fonte é versalete serifado (PoE, Hero Siege) ou pixel gótica (Ashensfall).
   - Cada cor tem um papel: nome na cor da raridade, afixo em azul, texto de história em amarelo, requisito em
     cinza, seção em verde.
5. **A dica é rica e centrada.**
   - Nome, base e separadores finos.
   - Na skill, "agora >>> próximo nível" e "recebe bônus de" (Hero Siege).
   - Um rodapé com os atalhos ("ALT: detalhes", "SHIFT: comparar").
6. **Números grandes só onde se decide.** O PoE separa a ficha em Ataque, Defesa e Outros e mostra de onde vem
   cada número ao passar o mouse; o Hero Siege põe os atributos em destaque e o resto em lista.

## Linguagem visual proposta

- **Cores** (as do HUD, sem cor nova):
  - fundo de janela com textura escura de couro e pedra, a gerar;
  - osso `#e8d8bc` para o texto;
  - bronze `#c4894a` para molduras e rótulos;
  - brasa `#f0862a` para a ação principal e o foco;
  - sangue `#b3312c` para perigo;
  - Encantado `#79a6ff` para afixos;
  - Primoroso `#e9b64c` para raridade alta e ouro.
- **Tipografia:**
  - Títulos de janela e nomes grandes: uma fonte pixel gótica, diferente da do Ashensfall. A candidata é
    Jacquarda Bastarda 9, do Google Fonts (licença OFL a confirmar na página oficial).
  - Rótulos, abas e nomes de item: versalete serifado. Candidatas: Alegreya SC ou IM Fell English SC (OFL, a
    confirmar).
  - Números: continuam na fonte tabular do HUD.
  - Tudo empacotado no jogo, nada de CDN, e só com subconjunto latino.
  - Baixar as fontes precisa da permissão do usuário.
- **Layout:**
  - **Uma janela com abas grandes**, como no Hero Siege: Personagem, Skills e Árvore da Brasa (são a mesma decisão,
    a build).
  - **Ao lado do jogo:** Inventário e Bancada encaixados à direita, com a arena visível à esquerda.
  - **Mapas e Ruptura** continuam janelas próprias.
  - **Dica flutuante e rodapé de atalhos** em todas as janelas.
- **O elemento memorável** (um só): a **marca em brasa**, a do peito da heroína A1.
  - Ela é o ornamento da faixa de título, o marcador da aba ativa e do nó aprendido.
  - Brilha quando há algo a fazer: ponto livre ou Insígnia sem uso.
  - Todo o resto fica sóbrio (ferro, osso e bronze).
- **O que evitar:**
  - O "kit de cartões" de site: cantos arredondados iguais e sombra cinza. Aqui são molduras pixel art de 9 fatias
    e cantos retos.
  - Rótulos todos em maiúsculas espaçadas. O Ashensfall usa muito; não copiar. Usar o versalete da fonte.
  - Qualquer peça com a cara do Ashensfall: botão dourado de pontas anguladas, placa de "Poder", herói no centro
    do equipamento, coluna de retratos com palco e medalhões de classe, painel de sessão no canto.

## Por tela: hoje, referência e plano

### 0. Kit comum (base de tudo)

- **Janela:** textura de fundo, faixa de título com a marca, botão fechar de ferro, abas grandes com moldura.
  Tudo em `src/ui/kit`.
- **Controles de jogo no lugar dos nativos:**
  - escolha única: fileira de ícones ou botões de ferro;
  - liga/desliga: chave rúnica;
  - volume: barra de ferro com pino;
  - lista: botão que abre um menu com a moldura do jogo.
  Com teclado e foco visível.
- **Dica:** um componente só para item, skill, nó e atributo. Centrada, separadores finos, cores por papel e
  rodapé de atalhos.
- **Selo de "algo a fazer":** a marca em brasa, com o ícone do tipo ao lado. A pesquisa da etapa mostrou que um
  ponto genérico não diz o que é. O selo some quando o jogador vê a coisa, não só ao abrir o menu.

### 1. Skills e Insígnias (achado de prioridade 1)

- **Hoje:**
  - selects nativos para as vagas e uma grade de botões "Golpe Cortante 2/10";
  - seis Insígnias guardadas e todas as vagas de Insígnia "vazio";
  - Buff/Aura e Suprema vazias no nível 7, e nada avisa.
- **Referência:**
  - Hero Siege: árvore em colunas de ícones com o nível no canto e "+", ligações entre nós, e a dica com
    "agora >>> próximo" e "recebe bônus de";
  - PoE: skill com os encaixes de suporte ao lado (a lista do boneco);
  - (o Ashensfall usa "posto" e cartões na barra de skills: não copiar).
- **Plano:**
  - à esquerda, as 4 vagas como cartões grandes: ícone da skill, rank e dois encaixes de Insígnia em losango;
  - Insígnia guardada aparece como pedra clicável para encaixar;
  - "Equipar Insígnias" escolhe as que mais sobem o DPS (o worker calcula);
  - vaga vazia vira chamada: "aprenda Grito de Guerra para usar esta vaga";
  - à direita, a árvore da classe desenhada como árvore, com faixas de pontos, nós com ícone e rank, ligação acesa
    ao aprender e "+" no nó;
  - dica com o rank seguinte e o que muda nos ranks 5 e 10;
  - revisar o preset de alocação automática para aprender um buff cedo.

### 2. Inventário e dica do item

- **Hoje:** o boneco no layout do PoE já está bom. A dica é um cartão de texto pequeno; a comparação aparece como
  um segundo cartão inteiro; a bolsa é uma grade sem destaque.
- **Referência:**
  - Hero Siege: dica preta com filete dourado, tudo centrado, nome na cor da raridade, base em versalete cinza,
    afixos em azul, história em amarelo, tier e requisito no pé, atalhos embaixo;
  - PoE: tamanhos de célula por tipo (arma alta, anel pequeno, cinto largo).
- **Plano:**
  - **Dica** no estilo descrito:
    - ícone grande no topo;
    - tier em cor (T1 dourado, T2 azul, T3 ou mais cinza);
    - faixa do valor ([3–6]) pequena e apagada;
    - comparação numa linha com sinal ("DPS +4,2 ▲ · Vida efetiva −12 ▼").
  - **Boneco:** fundo da célula na cor da raridade e células com proporção por tipo, sobre um cavalete de armadura
    em pixel art (ideia própria; nem PoE nem Hero Siege). No rodapé, DPS e vida efetiva vindos do worker, com a
    variação em verde ou vermelho ao passar o mouse num item da bolsa.
  - **Bolsa:**
    - seta verde nos itens melhores que o equipado (o snapshot já manda `better`);
    - marca de "novo" até o jogador passar o mouse;
    - em anel, dizer em qual dos dois entra.
  - **Rodapé de atalhos:** clique equipa, clique direito vende, SHIFT compara.

### 3. Personagem

- **Hoje:** uma lista longa de números com "+1" e "+ tudo".
- **Referência:**
  - Hero Siege: atributos como emblemas grandes com o valor embaixo, "pontos livres" e abas Base, Ofensivo e
    Defensivo;
  - PoE: a ficha em Ataque, Defesa e Outros, com a origem de cada número ao passar o mouse.
- **Plano:**
  - 4 emblemas de atributo (Força, Destreza, Inteligência, Vitalidade) com o valor grande e o "+";
  - o efeito do próximo ponto aparece na dica;
  - DPS e vida efetiva num brasão de ferro no topo da ficha; as resistências como três gemas com o teto;
  - Ataque, Defesa e Utilidade como abas pequenas;
  - passar o mouse num número mostra de onde ele vem: base, itens, árvore e Insígnias.

### 4. Árvore da Brasa (passivas)

- **Hoje:** está misturada com as skills na mesma grade de botões.
- **Referência:**
  - PoE: árvore circular, nós pequenos e notáveis maiores, caminho aceso, botões aplicar e cancelar;
  - Hero Siege: campo de estrelas com busca e pontos gastos e livres; a especialização é uma constelação em
    pentagrama;
  - PoE: escolha de bônus em cartas ilustradas.
- **Plano:**
  - aba própria, com fundo escuro e nós como brasas;
  - notáveis maiores com moldura de bronze e Votos como nós-chave com a marca;
  - caminho aceso ao alocar, prévia do que muda antes de confirmar, busca e contagem de pontos;
  - o tamanho da árvore segue o conteúdo da Fase 1 (pequena; o desenho já prevê crescer).

### 5. Tela inicial e escolha do herói

- **Hoje:** dois quadros do layout antigo, com borda roxa genérica e campo de texto.
- **Referência:**
  - PoE: cena pintada parada, menu discreto, personagens salvos numa lista à direita, o escolhido de pé na cena e
    "Jogar" embaixo à direita;
  - Hero Siege: classes numa fileira de retratos embaixo, a prévia do herói acima;
  - Ashensfall: só como régua de acabamento. A abertura dele (castelo com rachadura de lava, logo com coroa,
    botões dourados centrados) e a escolha em três colunas **não** se copiam.
- **Plano:**
  - **abertura:**
    - a heroína ajoelhada diante do portão de grade do Pátio, a marca em brasa acesa no chão de pedra, cinza
      caindo (cena a gerar, em 2–3 camadas com movimento leve);
    - o nome do jogo em Jacquard 12 gravado numa placa de ferro, sem coroa;
    - menu em lista vertical à esquerda (Continuar, Nova Era, Opções), botões de ferro com brasa no foco;
    - versão e Era no canto;
  - **escolha do herói:**
    - heróis salvos numa lista à direita (retrato do atlas, nível, zona e tempo), como no PoE;
    - a heroína escolhida de pé no Pátio, animada pelo próprio motor do jogo (parada; golpe ao confirmar);
    - criar herói: classes numa fileira embaixo, Guerreiro aberto e as outras em silhueta "em breve";
    - nome digitado numa placa de ferro, não num input cru;
    - "Jogar" embaixo à direita.
  - Respeitar movimento reduzido.

### 6. Bancada, Filtro, Ruptura, Opções

- **Bancada:**
  - o item no centro numa célula grande;
  - as ações em volta, com custo em ícones e a prévia do resultado vinda do worker (como a aba de moedas do PoE:
    cada material numa casa fixa com o número);
  - o mercador separado.
- **Filtro:**
  - presets como cartões com ícone e uma frase;
  - regras escritas como frase editável por clique ("Guardar **Primorosos** com **2+ afixos T2**");
  - prévia sobre os últimos 50 drops.
- **Ruptura:** arte do evento, a barra de Lascas com a moldura do HUD e o Covil com os checks iguais aos da janela
  de Mapas.
- **Opções:** os controles do kit agrupados em Jogo, Áudio, Vídeo e Save.
- **Mapas:** já refeita (rota com medalhões).

## Arte a gerar (PixelLab) e orçamento

O bundle está em ~2,3 MB de 3 MB, então sobram ~700 KB para fontes e arte das telas. A lista:

1. textura de fundo das janelas (tileável, 2 variantes);
2. cena de abertura em camadas;
3. palco da escolha;
4. emblemas de atributo (4) e de estatística (~10);
5. retratos de classe para a fileira (Guerreiro e 2 silhuetas);
6. molduras de nó da árvore (comum, notável e Voto);
7. encaixe de Insígnia em losango;
8. fundo de célula por raridade.

Conferir o orçamento a cada lote e manter PNG indexado.

## Ordem proposta

1. Kit comum (fontes, janela, abas, controles, dica e selo). Muda todas as telas de uma vez.
2. Skills e Insígnias (prioridade 1).
3. Inventário e dica do item.
4. Personagem e Árvore da Brasa (na janela única com abas).
5. Tela inicial e escolha do herói (a arte pode ser gerada em paralelo desde o passo 1).
6. Bancada, Filtro, Ruptura e Opções.

## Coincidências com o Ashensfall (resolvidas em 2026-12-09)

O usuário pediu para trocar o que estava igual. Comparação feita com o texto da wiki e do site dele
(`art/raw/ref/ashens-wiki/`) e o quadro `art/raw/ref/quadros/5-hud-ashensfall.png`.

- **Nomes:**
  - Juramento (keystone) → **Voto**: lá, Juramento é a especialização;
  - Golpe Sísmico → **Fissura**: é a mesma skill do Guardião dele;
  - Salão do Trono Caído → **Salão da Geada**: o deles é o Trono Partido;
  - Trono de Brasas → **Altar das Brasas**;
  - Insígnia da Vigília → **Insígnia da Constância**: Vigília é a ordem dele;
  - nas partes de nome de item: Juramento, Vigília, Partido e "do Trono" → Martírio, Clausura, Fendido e "da Cripta".
- **Interface:**
  - o painel "Caçada" (tempo, abates, XP/h e ouro/h no canto superior direito) saiu: cada ritmo ficou junto do que
    mede (trilha, barra de XP, ouro) e os drops foram para a Crônica;
  - a faixa do topo com logo, moedas e menu de texto (o topo do Ashensfall) dá lugar a um menu de ícones com
    tecla no canto de baixo, como no PoE e no Hero Siege; o topo fica limpo;
  - no plano: tiradas a placa de "Poder", a heroína no centro do equipamento e a escolha do herói em três colunas.
- **Mantidos por serem palavras comuns** (lá aparecem em outro sentido): Fúria, Santuário, Ascensão, Elite,
  Brasa, Cinza, Ruptura, Arauto e os sufixos de nome de item ("do Carrasco", "do Abismo"...).
- **Observação:** "Cinza" é tema do jogo desde o design (A Era da Cinza, Pátio em Cinzas). O nome dele também
  evoca cinzas, mas o texto dele quase não usa a palavra. Mantido; o usuário decide se quer mexer.

## Pendências

- **Inventário e gemas do PoE 2:** prints, se o usuário quiser essa referência também.
