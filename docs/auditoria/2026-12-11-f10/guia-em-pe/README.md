# Celular em pé: balão do guia e aviso fora da arena (F10, 2026-12-11)

## Pedido da coordenação

No celular em pé (360×780, a captura `hud-360-combate` do play.spec), o balão do guia "Item novo" e a dica "Seu herói luta
sozinho…" ficavam juntos sobre a arena:

- o balão tinha uns 270 px de altura, e o aviso uns 200 px;
- sobrava uma faixa de uns 250 px com a heroína, na primeira hora.

O pedido para o arranjo em pé:

- no máximo um dos dois à vista;
- o aviso compacto, em uma ou duas linhas e com botão curto;
- o balão embaixo, perto do menu que ele aponta, sem cobrir a heroína.

O teste pedido: em 360×780, com o guia e um aviso ativos, eles cobrem menos de 25% da arena e nunca cobrem a heroína.

## O que mudou

- **Um lugar só, fora da arena.** O aviso e o balão ficam logo acima do menu, por cima da barra de skills e da rota:
  `bottom: calc(var(--nav-h) + 6px)`, a mesma base da barra de skills. Antes, o balão ficava a 96 px do alto, e o
  aviso embaixo da arena, mas dentro dela.
- **Um de cada vez.** O aviso passa e esconde o balão, que espera: `.retrato .jogo:has(.toasts .toast) .guia-balao`.
  Com o cartão de morte, os dois somem.
- **Aviso compacto:**
  - texto em duas linhas (`-webkit-line-clamp`) e botão "OK" no lugar de "Entendi";
  - o texto cortado vira um botão (`aria-expanded`) que abre o resto num toque e segura o aviso por 15 s. A Crônica,
    onde todo aviso fica guardado, não aparece em pé;
  - o corte é medido e não adivinhado, e volta a ser medido quando a letra chega ou a tela gira;
  - no toque, o texto tem 44 px de altura para o dedo.
- **Balão compacto.** Texto menor e menos margem, para caber na altura da barra de skills sem cortar o objetivo da rota.
  Sem a seta: o botão alvo já pulsa. Na tela larga em pé (768), aviso e balão ficam com até 480 px, no centro.

## Medidas no jogo de verdade (`?test=1`, toque, `capturas.cjs`, `medidas.json`)

A heroína anda na sala inteira (os pés vão de 2,4 a 10,6 ladrilhos, e a câmera só corre na horizontal). Por isso, a
"faixa da sala" é a altura da sala em escala inteira, de ponta a ponta na largura.

| Tela | Fase | À vista | Arena coberta | Na faixa da sala | Linhas do aviso | axe |
|---|---|---|---|---|---|---|
| 360×780@2 | guia + dica inicial | aviso | 0% | nada | 2 | 0 |
| 360×780@2 | aviso some | balão | 0% | nada | — | 0 |
| 360×780@2 | dica longa | aviso | 0% | nada | 2 (cortada) | 0 |
| 360×780@2 | dica aberta | aviso | 0% | nada | 4 | 0 |
| 768×1024@2 | guia + dica inicial | aviso | 0% | nada | 2 | 0 |
| 768×1024@2 | aviso some | balão | 0% | nada | — | 0 |
| 768×1024@2 | dica longa | aviso | 0% | nada | 2 (cortada) | 0 |
| 768×1024@2 | dica aberta | aviso | 0% | nada | 3 | 0 |

- Nenhum erro de página.
- O "ResizeObserver loop" do log do Vite já aparecia antes (anotado na entrega do arranjo baixo).
- O "antes" é a captura `../hud-baixo/hud-360x780@2-tip.webp`: o aviso sobre o quarto de baixo da arena.

## Teste

`tests/browser/layout.test.tsx`, bloco "em pé: balão do guia e aviso fora da arena". Casos: 360×780 com a dica inicial,
360×780 com a dica longa e 768×1024 com a dica longa. Em cada um:

1. guia e aviso juntos: só o aviso à vista, menos de 25% da arena coberta e nada na faixa da sala; o aviso dentro da
   tela, em até 2 linhas, com "OK" de até 64 px. A dica longa abre num toque e mostra tudo;
2. o aviso some: o balão volta, logo acima do menu (0 a 16 px), sem cobrir a arena nem a faixa da sala;
3. a heroína cai: o cartão de morte fica, e o balão e o aviso somem.

Antes da correção, o teste falhava nos três casos ("expected ['.guia-balao', '.toast'] to deeply equal ['.toast']").

## Resolvido junto

O texto maior nas Opções (1,3×) deixava a dica mais longa chegar ao meio da arena no celular em pé. Isso estava anotado
para depois na entrega do arranjo baixo. Agora o aviso fica fora da arena, em duas linhas.
