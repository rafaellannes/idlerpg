# "A árvore dá" com um ramo cheio (F10c, 2026-12-13)

Achado da F8: em 1440×900, com um ramo dos Talentos cheio, a primeira linha de "A árvore dá" (`.tal-soma`) ficava cortada
em cima e a rolagem não chegava nela.

- **Causa:** a faixa é flex com `align-items: center` e `max-height: 120px; overflow-y: auto`. Quando a lista passa da
  altura, o centro manda o excesso para cima e para baixo por igual, e o que sai por cima fica fora da área rolável
  (primeira linha 15 px acima da faixa: 767–792 contra 782–900 em 1440; 635–660 contra 650–768 em 1366).
- **Correção:** `align-items: safe center` (centra quando cabe, encosta no topo quando passa). A faixa continua com 120 px e
  rola até o último chip.
- **Teste:** `tests/browser/tal-soma.test.tsx`, ramo de Sangue inteiro em 1440×900, 1366×768 e 360×780 em pé. Rola até cada
  chip e confere que ele aparece inteiro dentro de quem corta. Antes: 4 chips fora em 1440 e 1366; 360 já passava (em pé
  a faixa não tem altura máxima). Depois: os três passam.
- **Capturas:** `antes-<largura>.webp` e `depois-<largura>.webp` (a Tela do Herói; em 360 iguais, nada mudou em pé).
