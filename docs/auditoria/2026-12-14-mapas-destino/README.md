# Mapas: destino sem nada coberto e nota do Covil inteira (2026-12-14, F10c)

A coordenação viu dois defeitos nas capturas da tarefa dos Degraus (`../2026-12-14-mapas/`):

1. Em 1440×900, com o Círculo X, a chave "Fervor automático" ficava atrás do botão "Tentar mesmo assim". O pedido foi:
   "nada pode ficar coberto, mesmo com rolagem".
2. Em 1366×768, a linha "No automático, a heroína entra sozinha quando tiver um Coração e passar nos c..." saía cortada
   com reticências.

O trabalho está no branch `claude/f10c-destino-ajustes`, a partir do master `8bd706f4`.

## Causa

- **Botão por cima do conteúdo.** O botão de ir ficava preso no pé do destino com `position: sticky`, dentro da mesma área
  que rola. Quando o destino não cabia, o conteúdo passava por trás dele. O teste novo achou isso em 1440 (Círculos VIII
  a X, de 11 a 29 px a mais) e em 1024×768 (Círculos III a X, até 47 px). Em 1024 ficavam cobertos a chave e as linhas
  do Fervor.
- **Nota cortada de propósito.** Uma regra das telas baixas (`max-height: 800px`) deixava a nota do Covil numa linha só
  com reticências, e o texto inteiro aparecia só na dica do mouse. Isso acontecia em 1366 e em 1024.

Capturas de antes, da tarefa anterior:

- `../2026-12-14-mapas/depois-1440.webp`: Círculo X, com a chave atrás do botão;
- `../2026-12-14-mapas/depois-1366-risco.webp`: a nota do Covil cortada.

## O que mudou

- **Botão fora da rolagem.** O destino ganhou um corpo que rola por dentro (`.mp-destino-corpo`), e o botão de ir fica
  embaixo dele. Assim nada passa por trás do botão, em nenhuma posição de rolagem.
- **Sinal de que há mais.** Quando sobra conteúdo embaixo, o corpo mostra a barra fina da Bolsa e uma sombra de brasa no
  pé. A sombra usa um fundo `local`, que rola junto e a cobre no fim.
- **Foco visível.** O corpo tem 4 px de folga em cima e dos lados para o contorno do foco não ser cortado.
- **Em pé e no celular deitado,** o destino continua sem rolagem própria (a janela é que rola).
- **Nota do Covil inteira.** A regra que cortava a nota saiu, e ela quebra a linha quando precisa. Os textos ficaram
  mais curtos, para caber numa linha nas telas de computador sem crescer a base:
  - "No automático, ela entra com um Coração se passar nos checks.";
  - "No automático, ela volta em {n} mapa(s) se passar nos checks.".

  Sem isso, em 1280×720 o destino do Círculo III passava a rolar 17 px.

Capturas de depois, todas com o Círculo X escolhido:

- `depois-1440.webp`: o destino do X passa 29 px da altura, então a chave fica dentro do corpo que rola, logo acima do
  botão, sem nada atrás dele;
- `depois-1366.webp`: a nota do Covil aparece inteira;
- `depois-1024.webp`: o Fervor continua dentro do corpo rolando, com a sombra no pé, e a nota quebra em duas linhas.

## Teste

`tests/browser/mapas-destino.test.tsx` roda em 1440×900, 1366×768, 1024×768, 768×1024, 360×780 e 844×390, com os dez
Círculos e a campanha. Ele confere três coisas:

- nada do destino fica atrás do botão, com o corpo no alto ou rolado até o fim. Conta só a parte que se vê, dentro da
  área visível do corpo;
- deitado, cada controle do destino aparece inteiro rolando o corpo;
- nenhum texto dos Mapas sai cortado, seja por reticências, por overflow ou por line-clamp.

No master `8bd706f4` ele falhou em 1440, 1366 e 1024. Os testes antigos de "cabe sem rolar" (`mapas.test.tsx`, Círculo III)
agora medem o corpo e continuam passando em 1440, 1366 e 1280.
