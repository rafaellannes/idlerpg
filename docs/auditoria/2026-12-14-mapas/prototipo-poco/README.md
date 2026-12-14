# Esqueleto do Poço dos Círculos (2026-12-14)

O usuário pediu: "tenta melhorar a UI/UX desse poço, nao ficou legal!". Isso veio junto do defeito da escolha do Círculo nos
Mapas (`../`).

- Abrir `poco.html` com dois cliques. Para montar de novo, rodar na raiz:
  `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs ../2026-12-14-mapas/prototipo-poco poco.html`.
  O montador procura o `pngjs` em `node_modules` da pasta onde roda.
- O botão no alto troca entre as duas direções. Nas duas dá para:
  - clicar num Círculo;
  - usar as setas, Home, End e Enter;
  - "Ir para o Círculo N", que mostra o comando que o worker receberia e muda o lugar do elmo.
- Os dados vêm de `zones.json` e de `circleRules.json`: nível, penalidade de resistência e regra de cada Círculo. O estado da
  build é inventado: a heroína está no III e os checks falham do V em diante. O ícone de cada regra é uma proposta (os
  glifos de `src/assets/glyphs`); hoje o jogo não liga regra a ícone.

## O que estava errado no poço do jogo

- Os anéis se cobrem. Na parte de baixo, dois anéis vizinhos ficam a 2,5 unidades um do outro, e o traço de cada um tem 15.
  Na metade da frente, o clique cai no Círculo errado: 63 de 240 pontos na sonda a 1440 px.
- Passar o mouse ou dar foco no anel escolhido apaga o dourado dele.
- Em 1024×768, o poço fica 537 px mais largo que a coluna dele (342 px) e passa por cima do destino.
- Capturas de antes: `../antes-1440.webp` e `../antes-1024.webp`.

## As duas direções

- **A · Degraus do poço** (a recomendada):
  - dez patamares que ficam mais estreitos para baixo e terminam no brilho do fundo;
  - cada Círculo é um alvo inteiro com o número, o nível, a regra (ícone e nome) e o estado da build (passa ou falha em N);
  - cores separadas para cada estado:
    - o Círculo onde a heroína está fica em brasa, com o elmo ao lado;
    - o escolhido fica dourado, com uma seta;
    - o mouse em cima deixa a borda bronze;
    - o foco ganha um contorno ciano por fora, sem apagar o dourado.
  - No celular é a mesma lista, com 44 px de altura.
  - Segue o padrão das referências: o endgame do PoE2 escolhe a faixa num aparelho com a lista, o Monolith do Last Epoch
    usa abas por Linha do Tempo e o Netherrealm do Torchlight Infinite mostra um número de corrupção. A faixa sai de uma lista
    clara e a arte fica de cenário.
- **B · Anéis separados**:
  - o poço de agora com os anéis afastados, sem que um cubra o outro;
  - o número numa placa na borda de cada anel;
  - o dourado da escolha desenhado por cima de tudo.
  - Mesmo assim, a frente de um anel de cima ainda passa visualmente sobre os anéis de baixo. O elmo fica na placa porque,
    no meio do poço, parecia estar em outro Círculo.
  - No celular em pé os anéis ficam finos demais para o dedo, e B vira uma fileira de botões.

Capturas: `poco-a-1440.webp`, `poco-a-360.webp`, `poco-b-1440.webp` e `poco-b-360.webp`. Nas quatro, o V foi escolhido com
o mouse, a seta para baixo levou ao VI, que fica escolhido e com foco, e o mouse está em cima do VIII.
