# Arena no celular em pé (F10, 2026-12-11)

Pedido da coordenação: a arena com pelo menos 45% da altura no retrato, o cartão das salas numa linha, o objetivo
enxuto, o cartão da heroína menor.

## Capturas

- `comparar-360.png`: 360×780, da esquerda para a direita, Pátio antes e depois, sala de enxame antes e depois, chefe
  do Covil antes e depois (vitrine `tests/browser/layout.test.tsx`, "arena no celular em pé": arena e HUD juntos, como
  no `GameScreen`, com todas as 9 telas no menu, a pior altura de barra).
  Refeita depois do kit novo do Covil (ba8ba6b) e da câmera da sala do chefe: os "depois" têm o kit novo; o "antes"
  do Covil ainda mostra o kit antigo, porque é de antes das duas mudanças.
- `comparar-768-covil.png`: 768×1024, chefe do Covil antes e depois (a sala passa de 2× para 3×).
- `jogo-patio-360-dpr2.png`: o jogo de verdade (`?test=1`) em 360×780 com devicePixelRatio 2: a sala em 2× com o
  pixel nítido (resolução 4, múltiplo da arte HD).

As capturas de 375×812 e as demais de 768 ficam em `art/raw/telas2/arena-retrato/` (fora do git), com as de antes em
`antes/`.

## Medidas

| tela | arena antes | arena depois | sala | cartão das salas | cartão da heroína |
| --- | --- | --- | --- | --- | --- |
| 360×780 | 313 px (40%) | 443–479 px (57–61%) | 1× → 2× | 160 → 32 px | 109 → 70 px |
| 375×812 | 328 px (40%) | 471–507 px (58–62%) | 1× → 2× | 160 → 32 px | 113 → 70 px |
| 768×1024 | 471 px (46%) | 698–714 px (68–70%) | 2× → 3× | 160 → 32 px | 169 → 70 px |

No jogo de verdade (`axe-arena.cjs`): 360×780 com 460 px, 375×812 com 488 px, 768×1024 com 714 px; a faixa termina
8 px acima da barra de skills nas três.

Antes, na sala de enxame em 360, o objetivo passava 23 px por cima da barra de skills, e no Covil a barra do chefe
ficava atrás do cartão das salas. As duas coisas saíram.

## Acessibilidade

`axe-arena.cjs` (axe-core 4.13.0, WCAG 2.2 AA + boas práticas) no jogo de verdade, nas três telas: 0 violações. Os
incompletos de contraste são o nome da área (texto sobre o canvas da arena) e o contador da faixa (texto sobre o
preenchimento em degradê), que o axe não sabe medir; os dois já eram assim antes.

## O que saiu da faixa em pé

O que vem nas próximas salas (marcas de raro e de evento), o ritmo (tempo e abates) e a onda no contador. Continuam no
computador; no tablet em pé (faixa com 600 px ou mais) o contador volta a ter o texto inteiro com a onda. Na sala de
enxame em pé, o contador é o das crias.
