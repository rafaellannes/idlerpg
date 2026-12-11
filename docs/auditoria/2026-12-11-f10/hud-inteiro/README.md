# HUD em escala inteira (F10, 2026-12-11; achado da F8)

Pedido da coordenação: em 1440×900 o HUD escalava por `transform` (k fracionário) e borrava toda a pixel art dele. Agora
só escalas inteiras na tela (k × densidade inteiro), a maior que cabe, e a sobra é acomodada por layout.

## Capturas (jogo de verdade, `?test=1&seed=12345`, nível do laboratório, 300 s)

- `antes-1440x900.png`: master ce16916, k = 0,84 (0,75 × 1,12). O próprio teste fixava `--k` em 0,75.
- `depois-1440x900.png`: k = 1. A Crônica e o menu sobem para cima dos globos, na altura da faixa dos avisos.
- `zoom-*-antes-depois.png`: o mesmo pedaço ampliado 4× (vizinho mais próximo), antes à esquerda e depois à direita.
  - barra de skills;
  - cartão da heroína;
  - globo de vida.

  Antes, os pixels da moldura saíam de larguras desiguais (colunas de 1 e 2 px de tela) e borrados. Depois, todo pixel
  da arte vira o mesmo número de pixels da tela.
- `depois-1280x720.png`: a menor caixa de computador, também em 1×.
- `depois-360x780-densidade2.png`: celular em pé (densidade 2), k = 0,5, ou seja 1 pixel do aparelho por pixel da arte.
  O menu está em duas fileiras de 56 px, com os ícones em 1×.

## Regra (`src/ui/layout.ts`)

- `crispScale(fit, dpr)` = maior q/dpr ≤ fit com q inteiro ≥ 1 e k ≥ 0,5. Sem nenhuma, fica `fit` (fracionário).
- `hudFit`:
  - de 1280×720 a quase 4K, k = 1;
  - em 4K, k = 2;
  - abaixo de 1280×720 encolhe, até 0,5.
- `hudWide`: com menos de 1832 px de desenho na caixa (1280 a 1800 px em 1×), a classe `html.hud-estreito` sobe para
  cima dos globos a Crônica, o cartão de morte e o menu (este em 5 colunas). A faixa dos avisos fica estreita o bastante
  para caber entre eles.
- Em pé, `portraitScale`:
  - com densidade 2: 0,5 até 703 px de largura e 1 a partir de 704;
  - com densidade 3: 1 a partir de 704 px;
  - cartão da heroína a 0,5, retrato em 2×;
  - menu com botões de 56 px; a altura dele é medida (`--nav-h`).

Medidas no jogo (`hud-medir.cjs`):
- nenhum grupo sobre outro, nada fora da tela, em 1280×720, 1366×768, 1440×900, 1536×864, 1600×900, 1920×1080, 3840×2160
  e em pé em 360×780 e 768×1024;
- em 1280×720 o topo do menu fica em 370 e a coluna da direita termina em 342.

## Teste

`tests/browser/layout.test.tsx` → "HUD em escala inteira". São 3 cenas (Pátio, Covil com o chefe, morte) × 9 telas:
1280×720, 1366×768, 1440×900 (densidades 1 e 2), 1536×864 (densidade 1,25), 1920×1080, 3840×2160 e em pé em 768×1024
e 360×780 (densidade 2). O teste confere três coisas:
- toda peça de pixel art do HUD (img, border-image e fundo pixelado) tem escala × densidade inteira, com as
  transformações dos ancestrais somadas;
- em paisagem, os grupos e o aviso mais longo ficam na tela sem cobrir uns aos outros;
- as capturas vão para `art/raw/telas2/hud-inteiro/`.

## O que ainda fica fracionário (fora deste pedido)

- **Arte que falta (F8):** ícones pequenos em 1× para
  - as moedas (ouro, cinza e lasca);
  - a aba do Mercador (até 36 px);
  - o conteúdo das salas na rota (cofre, santuário, ruptura, tesouro, mercador, emboscada, marcado, enxame; cerca de 20 a
    22 px).

  Hoje são imagens maiores reduzidas no CSS. O teste as marca como `AGUARDANDO_ARTE`.
- **Celular em pé com densidade ≥ 2,5** (iPhone de densidade 3, Pixel de 2,625): nenhuma escala inteira cabe com a barra de
  688 px. Fica `fit`, ainda borrado. Resolver pede uma barra mais estreita no retrato, que é redesenho e precisa de aprovação.
- **Densidade 1 com a janela menor que 1280×720** fica em `fit`, fracionário. Não existe escala inteira entre 0 e 1.
  O caso comum é o notebook de tela 1366×768 a 100%: com as barras do navegador e do Windows, a janela útil fica em cerca
  de 1366×650 e k = 0,9.
  - Para ficar em 1× ali, o arranjo precisa caber em uns 650 px de altura. Hoje o menu (142 px, acima do globo de Fúria)
    encosta na coluna da direita abaixo de cerca de 700 px.
  - Isso pede um arranjo baixo, por exemplo:
    - o menu à esquerda, sob o cartão da heroína;
    - as moedas fora do menu.

    É decisão de layout, fica para a coordenação.
  - Com densidade 1,25 ou 1,5 (Windows a 125% ou 150%) já fica inteiro: 0,8 ou 2/3.
- **Celular deitado:** com densidade 3, nenhuma escala inteira fica entre 0,5 e o que cabe, e fica `fit`.
- **Janela estreita em pé com densidade 1** (menos de 704 px): também `fit`.
