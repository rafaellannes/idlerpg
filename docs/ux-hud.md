# Análise de UX/UI do HUD (2026-12-09)

Comparação das quatro referências de consulta (Ashensfall, Path of Exile, Path of Exile 2, Hero Siege) com o
mockup 2, elemento por elemento. Objetivo: pegar o melhor de cada uma para um jogo **idle**, em que o jogador passa
a maior parte do tempo **olhando** e age em poucos momentos (equipar, vender, trocar de mapa, ajustar a build).

## Critérios

1. **Leitura de relance:** vida, progresso (XP, abates, ganhos por hora) e o que acabou de acontecer, sem caçar
   informação.
2. **O mundo é a recompensa:** o centro da tela fica livre; o HUD vive nas bordas.
3. **Convenção do gênero:** quem vem de PoE ou Diablo acha cada coisa onde espera (memória muscular).
4. **Ações frequentes perto e grandes; raras atrás de atalho** (lei de Fitts).
5. **Sem informação repetida:** um dado aparece num lugar só.
6. **Cada elemento perto do que ele afeta** (proximidade): poções junto da vida, habilidades junto da fúria.

## Elemento por elemento

| Elemento | Ashensfall | Path of Exile | Path of Exile 2 | Hero Siege | Escolha |
|---|---|---|---|---|---|
| Vida e recurso | barra verde no cartão do herói | globos grandes nos cantos de baixo | globos nos cantos, molduras esculpidas | barras finas no canto superior esquerdo | **Globos nos cantos** (PoE 1 e 2): convenção forte, leitura de relance, libera o centro |
| Poções | ícone com contagem na barra | frascos encostados no globo da vida | frascos encostados no globo da vida | junto da barra de habilidades | **Junto do globo da vida** (PoE): a poção cura a vida |
| Habilidades | barra central compacta, nome da habilidade embaixo | barra junto do globo de mana | grade 2×4 junto do globo de mana, tecla sob cada espaço | barra pequena embaixo, teclas 1–8 | **Barra junto do globo de fúria**, tecla e recarga visíveis (PoE 2) e **nome do golpe atual** embaixo (Ashensfall): as habilidades gastam fúria |
| XP | linha fina sob a barra | linha fina na base | linha fina na base | barra fina | **Linha fina na base**, de canto a canto entre os grupos |
| Herói | cartão com retrato, nível, vida | — | — | retrato pequeno | **Cartão compacto**: retrato, nível, nome e efeitos ativos com tempo. Sem barra de vida (já está no globo, critério 5) |
| Chefe | — | barra no topo | barra dourada ornamentada, nome dentro, modificadores embaixo | barra vermelha no topo com nome | **Barra no topo central com o nome dentro** (PoE 2) e a zona logo acima |
| Mapa | imagem da zona | minimapa no canto | minimapa no canto | minimapa no canto | **Canto superior direito**: trilha das salas do mapa (o jogo não tem minimapa livre: as salas são fixas) |
| Ganhos da sessão | painel Caçada (sessão, abates, XP/h, ouro/h, drops) | — | — | — | ~~Caçada~~ (removido em 2026-12-09: igual ao Ashensfall). Cada ritmo junto do que mede: tempo e abates na trilha, XP/h na barra de XP, ouro/h ao lado do ouro, drops em ícone na Crônica |
| Objetivo | painel Missão | — | — | painel de missão | **Abaixo da trilha das salas**, uma linha |
| Registro | chat com abas | chat | chat | — | **Crônica** no canto inferior esquerdo, acima do globo da vida: drops, chefes, níveis (não há chat) |
| Menu | barra fina no topo com menus | microbotões perto do globo | microbotões perto do globo | abas no topo das janelas | **Faixa fina no topo direito** (Ashensfall): botões com tecla, moedas ao lado |
| Ação principal do idle | botões sobre a barra | — | — | — | **"Equipar melhorias" no centro de baixo**, só quando há melhoria, sobre a linha de XP: o centro está livre e é o primeiro lugar que o olho procura |
| Janelas | janela Herói no centro | inventário preso à direita | painéis centrais ou à direita | inventário preso à direita, dica do item ao lado, atalhos no rodapé | **Presas à direita** (Hero Siege, PoE), dica ao lado esquerdo da janela, atalhos no rodapé |
| Mundo | números grandes, CRIT dourado, barras sobre monstros, nome do herói | números, barras | números, barras | números, nomes | **Mantém o que o mockup já tinha**: números com contorno, "CRÍTICO!" dourado, barras curtas, nome do golpe, feixe do drop |

## Correção do usuário sobre o v3 (2026-12-09)

O v3 seguia o Path of Exile e espalhava pelos cantos o que se lê junto: XP de um lado, habilidades do outro e
"Equipar melhorias" sozinho no meio. O usuário apontou que isso não faz sentido. **Regra:** vida, mana, habilidades,
poção, fúria e XP formam **um bloco só no centro de baixo**, que é a lição do Ashensfall e do Diablo. Do PoE fica
a ideia de cada coisa junto do que ela afeta, mas **dentro do bloco**:
- vida à esquerda da barra e mana à direita, encostada nas habilidades que a gastam;
- poção num espaço da própria barra;
- fúria no trilho da barra, porque os golpes fortes a gastam;
- XP logo abaixo, de globo a globo;
- "Equipar melhorias" preso em cima da barra, como os botões sobre a barra do Ashensfall.

O nome do golpe atual saiu de baixo da barra, porque já aparece sobre a heroína (critério 5). Mockup:
`art/raw/mockup2/v4.html`.

## O que muda em relação ao mockup 2

- Globos nos cantos (era a variante B) e **a barra de habilidades passa para junto do globo de fúria**; poções saem
  da barra e vão para junto do globo da vida.
- Menu sai do canto inferior direito e vira **faixa fina no topo**, junto das moedas.
- Objetivo sai de cima da barra e vai para **baixo da trilha**; o centro de baixo fica só com "Equipar melhorias" e
  a linha de XP.
- Cartão do herói perde a barra de vida (repetida) e ganha **XP e efeitos ativos**.
- Barra do chefe ganha o **nome dentro** da barra.

## Identidade (o que não vem de nenhuma referência)

Ferro, correntes e a marca em brasa na barra de habilidades; globos de vida (sangue) e fúria (brasa)
em vez de mana azul; Crônica com o vocabulário do jogo (Primoroso, Encantado, Cinza Arcana, Santuário).

## Refino de 2026-12-09: tela alta, molduras e inventário

Pedido do usuário, com capturas: "muita tela preta", "informações muito espaçadas", inventário "no estilo dos
jogos" e, no meio do trabalho, "pega a referência do PoE para o inventário, tipo deixar o elmo em cima, bota em baixo".

| Problema | Referência | Solução |
|---|---|---|
| Faixas pretas em janela alta | Hero Siege e Ashensfall mostram o mapa continuando além da área de luta | Rocha da masmorra até a beira da tela, apagando com vinheta a partir das quinas da sala |
| HUD nas pontas de uma tela alta | PoE 2 agrupa o HUD perto do personagem | Caixa do HUD de 16:9 a 4:3, centrada na sala |
| Painéis em véu de CSS | Molduras de ferro e latão de Hero Siege e PoE | Célula de ferro com rebites (PixelLab) em todos os painéis pequenos; retrato em latão; chefe com crânio |
| Inventário em lista genérica | Boneco do Path of Exile | Espaços no lugar do corpo e do tamanho do tipo; bolsa 10×6 em grade simples; dica flutuando ao lado |
| Item escuro some na célula | Brilho atrás do item no Diablo e no PoE | Luz radial atrás do ícone; raridade tinge o miolo; só Primoroso brilha por fora |
