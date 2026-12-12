# Sobras da partida de 35 min (F10c, 2026-12-12)

Três achados que a F10 viu na partida de 35 min (`docs/auditoria/2026-12-11-f10/jogo-35min/README.md`, "Achados à parte").
Medido no jogo de verdade (`?test=1`) com `sobras.cjs` (`node sobras.cjs <raiz> <pasta> [porta]`), em 1440×900 com mouse
e 360×780 em pé com toque; números em `sobras.json`.

| | antes (`frame.tsx` do master) | depois |
| --- | --- | --- |
| Resumo "Último mapa" após o laço de avanços | não sumia em 8 s parado | some em 5,4 s, o objetivo aparece |
| Avisos "ResizeObserver loop" em 12 trocas de mapa, 360 | 6 | 0 |
| Esc com a lista do "Equipar melhorias" aberta | a lista continua | fecha, foco no botão (1440 e 360) |

## Causas

1. **Resumo preso:** nem temporizador de relógio nem estado que não limpa. `window.__TEST__.advance()` só postava a
   mensagem e voltava: o laço do script enfileirava ~1500 avanços e o worker seguia fechando um mapa por segundo durante a
   "pausa". Cada resumo novo reiniciava os 5 s do cartão (o temporizador de 5 s estava certo). Agora o avanço devolve uma
   promessa que resolve quando o worker já andou e mandou o quadro e o estado (`tests/browser/avanco-teste.test.ts`).
2. **ResizeObserver:** `useHeightVar` (`src/ui/frame.tsx`) escrevia `--direita-h` dentro da entrega do observador. Em pé,
   a variável dá `--arena-h`, a arena (mais rasa na árvore, com o próprio observador) mudava no mesmo ciclo e o navegador
   avisava. A escrita foi para o quadro seguinte (`tests/browser/altura-coluna.test.tsx`).
3. **Esc:** a lista abria só por CSS (`:hover`, `:focus-within`), sem camada de Esc. O `UpgradeButton` entra na pilha de
   Esc do kit enquanto a lista está aberta; Esc fecha e põe o foco no botão; ela abre de novo quando o mouse e o foco saem
   e voltam (`tests/browser/melhorias-esc.test.tsx`).

## Fica para a F10 (layout)

No arranjo estreito (`html.hud-estreito`, como 1440×900), o resumo cobre a caixa da rota de propósito (mesma célula da
grade, `styles.css`). Como o objetivo do mapa agora mora nessa caixa, ele fica coberto nos 5 s depois de cada mapa, bem
quando o objetivo novo aparece (`1440-melhorias-aberta.webp`, canto de cima à direita). Não mexi: é a arrumação da F10.

## Capturas

`1440-objetivo-depois-da-pausa.webp`, `360-objetivo-depois-da-pausa.webp`, `1440-melhorias-aberta.webp`,
`1440-melhorias-esc.webp`, `360-melhorias-aberta.webp` e `360-melhorias-esc.webp`.
