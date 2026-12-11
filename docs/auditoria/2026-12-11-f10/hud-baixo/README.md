# Arranjo baixo do HUD e avisos fora da arena e das janelas (F10, 2026-12-11)

Este trabalho atende a dois pedidos da coordenação.

1. Depois de aprovar o HUD inteiro, a coordenação pediu duas coisas:
   - o arranjo mais baixo em 1× para o notebook 1366×768, que tem uns 641 px úteis a 100%;
   - o aviso longe dos pés da heroína, com uma checagem de que nenhum aviso cruza o centro da arena.
2. Nas capturas de 1440 do master, a coordenação achou mais três defeitos:
   - "Você está aquiSaída" no cartão das salas;
   - o aviso por cima do título e do subtítulo de uma janela aberta;
   - o aviso nos pés da heroína durante o combate.

## Capturas do jogo de verdade

As capturas usam `?test=1&seed=12345`, com o nível do laboratório e 300 s de jogo. Os dois avisos de teste são os mais
longos:

- `gift`: o presente da 1ª vitória;
- `tip`: a dica "Você passou 3 mapas sem mexer no jogo…" (`tip.idleAuto`, 172 letras), com o botão Entendi. É a dica
  mais longa. A que a coordenação viu, "Seu herói luta sozinho…" (`tip.start`, 95 letras), tem o mesmo botão.

O aviso entra pela própria loja de avisos da interface (`toastList`, o mesmo módulo do app no servidor do Vite). Script:
`capturas.cjs`. Medidas: `medidas.json`. Com `AXE=<axe.min.js>`, o script também roda o axe-core 4.13 (WCAG 2.2 AA e
boas práticas). Rodou em 7 dos casos, 4 deles com uma janela aberta, e não achou nenhuma violação.

| Captura | Arranjo | Aviso no retângulo central da arena | Aviso sobre outro grupo ou peça da janela |
|---|---|---|---|
| `hud-1366x641@1-tip`, `hud-1366x641@1-gift` | baixo: menu sob o cartão, Crônica com 2 linhas | não | nenhum |
| `hud-1280x720@1-gift` | baixo | não | nenhum |
| `hud-1440x900@1-tip` | estreito | não | nenhum |
| `hud-1920x1080@1-gift` | largo | não | nenhum |
| `hud-844x390@2-gift` | celular deitado: menu em 2 colunas, faixa larga | não | cartão da heroína e rota, por uns segundos (de propósito) |
| `hud-360x780@2-tip` | em pé | não | nenhum |
| `maps-1440x900@1-gift`, `talents-1440x900@1-tip`, `maps-1366x641@1-tip` | janela aberta | — | nenhum: o aviso fica na faixa de baixo |
| `maps-360x780@2-gift`, `talents-360x780@2-tip` | janela aberta, em pé | — | nenhum: o aviso fica entre o corpo e o trilho |
| `inventory-844x390@2-gift` | janela aberta, celular deitado | — | nenhum |

Com uma janela aberta, as peças da janela são o título, o subtítulo, o botão de fechar, o corpo e o trilho. O
retângulo central é a metade do meio da arena, na largura e na altura.

## Testes

Os testes ficam em `tests/browser/layout.test.tsx`:

- **"HUD em escala inteira":** 4 cenas (Pátio, Covil com o chefe, morte, fim de mapa) × 13 telas, incluindo 1366×641,
  1280×620, 844×390 com densidade 2 e o retrato. Nenhum aviso cruza o retângulo central da arena, e no Pátio o aviso é
  a dica com o Entendi.
- **"nenhum texto do cartão das salas encosta em outro":** rotas de 2 a 6 salas, cada sala, chefe ou saída, em
  1440×900, 1280×720 e 360×780.
- **"avisos com a Tela do Herói aberta":** Mapas, Talentos, Equipamento e Bancada, em 1440×900, 1280×720, 844×390 e
  360×780, com os dois avisos.

## Texto da dica inicial

A dica inicial dizia "siga o balão no canto de baixo". O balão fica embaixo no computador, mas em cima em pé e no
arranjo baixo. Agora ela diz "siga o balão do guia" (teste em `tests/ui/touch.test.ts`).

## O que ficou de fora

- **Celular em pé com densidade ≥ 2,5:** fica para depois da versão de teste, por decisão da coordenação.
- **Talentos no celular deitado:** os números ficam por baixo da faixa dos pontos. Já era assim sem aviso nenhum.
- **Skills no celular deitado:** a tela não tem arranjo deitado; as peças se sobrepõem e um botão fica fora da tela.
  Já era assim.
- **Texto maior nas Opções (1,3×):** no celular em pé, a dica mais longa chega ao meio da arena.
- **Erro no log do Vite em retrato:** ao abrir o jogo, aparece "ResizeObserver loop completed with undelivered
  notifications". Já acontecia antes; os dois observadores novos (`--zona-h`, `--heroi-h`) desligados não mudam nada.
  O jogador não vê esse erro.
