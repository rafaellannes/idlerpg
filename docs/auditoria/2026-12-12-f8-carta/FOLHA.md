# Folha de revisão: moldura da carta do item (F8, 2026-12-12)

Pedido da coordenação: a carta do item (dica e prévia) ganha a moldura de ferro e bronze do jogo, com estilo por
raridade, cor e forma: Comum ■, Encantado ◆ e Primoroso ★. A regra é a mesma das bordas de casa. Vale para todas as
telas onde a carta aparece: bolsa, baú, Bancada, Mercador e a comparação ao equipar. Pendência da versão de teste,
anotada em `docs/arte.md` (lote C, "Para depois").

## Hoje

Capturas da vitrine `tests/browser/carta-item.test.tsx` no master `dd269032`, só a carta (`antes/`). A tela inteira
está em `art/raw/carta-item-antes/`, fora do git.

| Caso | Captura |
| --- | --- |
| Bolsa, Primoroso melhor que o equipado (com a comparação) | `antes/carta-bolsa-primoroso-1440.png` |
| Bolsa, Comum | `antes/carta-bolsa-comum-1440.png` |
| Bolsa em pé, Abrasado (folha com as ações) | `antes/carta-bolsa-abrasado-360.png` |
| Baú, Encantado | `antes/carta-bau-encantado-1440.png` |
| Bancada, a peça na bigorna | `antes/carta-bancada-1440.png` |
| Mercador, peça à venda | `antes/carta-mercador-1440.png` |

O que está fraco:

- **Moldura** de 2 px de cor lisa, sem peça. É o item "dica de HTML sem moldura do jogo" da lista "cara de IA" da
  skill `game-ui`. Toda janela, botão e aviso já usa nove-fatias de ferro (lotes C e C2); a carta é a peça que sobrou.
- **Raridade só pela cor** na borda. A forma (■ ◆ ★ ⬟) aparece só no texto do nome. Na casa da bolsa, o Abrasado tem
  borda dupla; na carta da bolsa, não.
- **Fundo a 97%**: a janela de trás aparece de leve por baixo do texto. No Mercador dá para ver o ouro da prateleira.
- **Contraste**, medido pela vitrine: "Primoroso · Amuleto · Nível do item 30" (`.carta-base`, #9a8aa6) fica abaixo
  de 4,5:1 sobre o começo da faixa do Primoroso (#4a3810) e do Comum (#2a2a2a). A conta exata está no teste.
- **Bancada**: a carta da peça na bigorna (`.bc-carta`) segue outra regra. Tem 2 px de cor e, no Abrasado, 4 px duplos.

## Referências

Notas de `docs/revisao-telas.md` (seção 2, dica do item) e `docs/ux-hud.md`. Só o princípio de cada jogo; nada de
nome nem desenho copiado.

- **Path of Exile 1 e 2:** a raridade está no cabeçalho, que muda de cor e de enfeite (Normal, Mágico, Raro e Único,
  cada vez mais trabalhado). Filetes separam as seções. O corpo é escuro e liso.
- **Last Epoch:** a borda e o cabeçalho na cor da raridade. Lendário e conjunto ganham enfeite de canto.
- **Hero Siege:** caixa preta com filete dourado fino. O nome vem na cor da raridade, e tudo é centrado.
- **Torchlight:** faixa de cabeçalho em degradê na cor da raridade, dentro de uma moldura.
- **Em comum:** a raridade aparece duas vezes, no cabeçalho e na borda. O enfeite cresce com a raridade, e a peça mais
  rara é a mais trabalhada.

## Proposta

- **Uma peça por raridade**, no motivo das janelas e dos botões: contorno preto, ferro, filete de bronze (claro em cima
  e à esquerda, escuro embaixo e à direita) e sulco. Por dentro, o filete na cor da raridade, com a mesma cor da borda
  da casa (#8d8d8d, #5a8cff, #ffd84a, #f07a24). O Abrasado tem filete duplo, como a borda dupla da casa dele.
- **A forma da raridade nos cantos.** Cada canto tem uma placa de 7×7 com a pedra na forma da raridade: ■ quadrada
  cinza, ◆ losango azul, ★ estrela dourada, ⬟ pentágono em brasa. A placa cobre a ponta do filete, e a luz vem de cima
  e da esquerda nos quatro cantos. Assim a raridade se lê pela cor e pela forma, também por quem não distingue cores.
- **Densidade:** nove-fatias de 18×18 com fatia 8, a 2 px de tela por pixel (borda de 16 px), a mesma da janela e dos
  botões. Em pé a carta vira folha embaixo e continua a 2×; nada cai para 1×.
- **Fundo opaco** (#0e0c12) e a faixa do cabeçalho com o degradê da raridade, como hoje.
- **Comparação ao equipar:** a mesma carta. As linhas "▲ Melhor que o equipado" e "Vida +13" ficam dentro da moldura.
- **Bancada:** a carta da bigorna usa as mesmas quatro peças.
- **Fora desta tarefa:** as dicas de talento, atributo, skill e ferramenta (`.carta.tingida`). A cor delas vem do jogo
  e não cabe numa imagem; ficam como estão.

Folha de contatos: `molduras-v2.png`. Cada peça aparece a 8× e montada numa carta de 300×150 a 2×.

- **v1 recusada** (`molduras-v1-recusada.png`): fatia 7 e pedras de 5×5, que ficavam com 10 px na tela. A estrela
  virava um ponto. O bronze era o mais escuro da janela e sumia sobre o fundo dela.
- **v2:** pedras de 7×7 (14 px na tela), bronze do botão (#927b54 e #6f573a), 1 pixel do fundo da carta antes do texto.

## Gerações

**0 gerações do PixelLab.** As peças são feitas à mão com `scripts/art/mapa-px.mjs`, como as do lote C, a partir de
`art/prompts/ui-carta-{comum,encantado,primoroso,abrasado}.json`. Saem com a paleta exata da janela e na mesma grade
de 2×. Uma moldura gerada precisaria ser recortada e repintada para casar com a janela, e nenhuma ferramenta do
PixelLab desenha a pedra de cada raridade com a forma certa em 7 px.

## Como conferir

A vitrine `tests/browser/carta-item.test.tsx` cobre 12 casos: bolsa (Primoroso com a comparação, Comum e Abrasado),
baú, Bancada (bigorna e peça da bolsa) e Mercador, cada um em 1440×900 e 360×780. Em cada carta ela confere:

- a peça da raridade, em escala inteira (borda na tela ÷ fatia = 2);
- a carta inteira dentro da tela, sem texto vazando para o lado;
- cada texto à vista com 4,5:1, ou 3:1 se for grande, contra o pior pixel atrás dele.

As capturas de depois ficam em `depois/`. O resultado está no fim desta folha.

## Resultado

A vitrine `carta-item.test.tsx` passa nos 12 casos. Antes da mudança, os 12 falhavam: a carta tinha fundo translúcido
(97%) e uma borda de 2 px numa cor só.

- **Escala inteira:** a borda na tela ÷ a fatia dá 2 em todas as cartas, em 1440 e em 360.
- **Dentro da tela:** todas as cartas, nas duas larguras. Em pé, a folha embaixo mantém o botão Comprar e a linha de
  ações dentro da moldura.
- **Contraste:** todo texto à vista passa contra o pior pixel atrás dele. Dois ajustes foram necessários:
  - a linha de base ("Primoroso · Arma · Nível do item 30") passou de pedra (#9a8aa6) a pedra clara (#b8aec2). Com a
    pedra ela dava 3,4:1 no começo da faixa do Primoroso e 4,4:1 na do Comum;
  - na carta da bigorna, a faixa ficou com 24% da raridade em vez de 28%. A 28%, a linha de base dava 4,44:1 no
    Primoroso.
- **Regra das bordas de slot** (`tests/ui/cartaMoldura.test.ts`):
  - a cor da linha de dentro é a da borda `.espaco.rN`;
  - a linha é dupla onde a do slot é `double` (Abrasado);
  - as quatro pedras de canto têm formas diferentes.
- **Fora desta tarefa:** as dicas tingidas e o item do Crisol. Elas ganharam só o fundo opaco, que é comum a toda carta.

Capturas de depois, só a carta (as telas inteiras ficam em `art/raw/carta-item/`, fora do git):

| Onde | 1440×900 | 360×780 |
| --- | --- | --- |
| Bolsa, Primoroso melhor que o equipado | `depois/carta-bolsa-primoroso-1440.png` | `depois/carta-bolsa-primoroso-360.png` |
| Bolsa, Comum | `depois/carta-bolsa-comum-1440.png` | |
| Bolsa, Abrasado | | `depois/carta-bolsa-abrasado-360.png` |
| Baú, Encantado | `depois/carta-bau-encantado-1440.png` | |
| Bancada, bigorna | `depois/carta-bancada-1440.png` | `depois/carta-bancada-360.png` |
| Bancada, peça da bolsa | `depois/carta-bancada-bolsa-1440.png` | |
| Mercador | `depois/carta-mercador-1440.png` | `depois/carta-mercador-360.png` |
