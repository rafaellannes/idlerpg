# Esqueleto da tela de Atributos

Pedido do usuário (2026-12-10): cada tela nova começa por um esqueleto clicável em HTML, como o do Equipamento
("vai gerar em html antes igual essa?"), aprovado antes de a F10 escrever o código.

- Abrir: `atributos.html` (dois cliques; tudo embutido). O trilho leva ao Equipamento e volta.
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-atributos atributos.html`.
- Capturas: `captura-1440.png`, `captura-1440-forca.png` (prévia de +1 ponto), `captura-1440-raio.png` (origem da
  resistência), `captura-1366.png`.

## O que a tela faz

- A heroína no centro, como no Equipamento; em volta, os 4 emblemas (Força, Destreza, Inteligência, Vitalidade)
  com número grande. O emblema pulsa quando há ponto livre.
- Os pontos livres ficam num poço de brasas aos pés dela. Clique num emblema: uma brasa voa até ele e os números
  contam. Shift + clique (ou segurar no toque) põe todos. Sem ponto, o emblema balança.
- Passar o mouse num emblema mostra a carta (seus pontos, os dos itens e o que cada ponto dá) e a prévia de +1
  ponto nos três números. A Inteligência mostra "—" e explica que o dano da build é físico.
- Sugestão (estrelas): passar o mouse mostra os pontos fantasmas da build; o clique aplica.
- Redistribuir (ampulheta): confirmação de jogo com o preço (1 grátis por Era, depois 12 de ouro por nível).
- A ficha embaixo tem Ataque, Defesa e Outros, com ícone e número grande. Cada linha abre a carta com a origem.
- As resistências são barras de 15 gomos (5% cada, teto 75%). A parte comida pela penalidade do Círculo aparece
  listrada; um valor abaixo de 20% fica vermelho como ponto fraco.
- 51 palavras visíveis (a 1ª análise media 408 na tela de Personagem); só Jacquard 12, Alegreya SC e Alegreya.

## O que o worker precisa mandar (a tela não calcula nada)

- `attrPreview`: para cada atributo, os três números depois de +1 ponto (como `TreeEntryView.preview`).
- Origem de cada número da ficha (base, atributo, itens, talentos, penalidade da zona), não só o total. Hoje só
  o dano tem `breakdown`.
- Total, pontos seus e pontos dos itens por atributo (`attrs` e `baseAttrs` já existem), e a distribuição da
  sugestão em pontos (hoje o comando `suggest` só aplica).
- A penalidade de resistência da zona atual com o nome dela (hoje `resPenalty` vem sem o nome).

## O que sai desta tela

- Telemetria (abates, XP e ouro por hora, tempo por mapa, mapas com morte) vai para Mapas ou para a Crônica.
- A lista de heróis, criar e excluir vai para a tela de abertura (F8 com a F10).

## Provisório

- Emblemas: glifos e ícones que já existem (martelo, adaga, lâminas da skill, gota). A arte própria dos 4
  emblemas é uma geração pequena depois da aprovação.
- O ícone de Vida passou a ser a gota (`glyphs/blood`). No Equipamento ainda é o Coração da Ruptura, que é outro
  material; a F10 deve usar a gota nas duas telas.
- Os números são de mentira, só para mostrar a estrutura.
- Em telas baixas (1366×768), a roda encolhe para caber; no jogo, a escala da heroína deve ser inteira.
