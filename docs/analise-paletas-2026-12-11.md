# Análise: paleta que muda conforme o jogador avança (e mais hordas)

Data: 2026-12-11. Pedido do usuário: "para os maps dos pisos teria como mudar a paleta de cores do jogo conforme avança e ir
adicionando, além de mais hordas e etc, analise, pois penso que é um custo baixo para diferenciar visualmente".
Só análise; nada implementado.

## 1. Onde estamos (medido no master)

- **Kits de sala com arte de verdade: 2.** Pátio (`courtyard`) e Salão (`hall`), cada um com ~114 KB de PNG
  (`src/assets/rooms/`). Cripta, Forja e Trono (z3–z5) e o Covil da Ruptura usam o desenho por código.
- **A versão de teste só tem 2 zonas** (`flags.json → content.zoneLimit: 2`), mais o Covil. Os Círculos Infernais I–X
  abrem depois da z5, ou seja, fora desta versão.
- **Cada bioma já tem nome de paleta e luz ambiente em dados** (`rooms.json → biomes.*.palette` e `ambient`), e a arena já
  escurece tudo por luz (`lightLevel`, `shadeFor`, tint multiplicado em `arena.ts`). Não existe ainda **cor** de ambiente,
  nem filtro de cor por sala.
- **Monstros:** 8 atlas HD. O Conjurador e as crias já são "o mesmo desenho em outro tamanho" (`MONSTER_ALIAS`), e o
  elite e o raro ganham só um tint (`TIER_TINT`).
- **Círculos repetem os mapas** com números maiores (`zones.json → circles`), sem nenhuma mudança visual: Círculo I e
  Círculo X têm a mesma cara.

Conclusão: o usuário tem razão. O jogador avança e a tela não diz isso. A cor é a alavanca mais barata que temos, porque a
arte nova (PixelLab: ~80–100 gerações por kit de sala) é a mais cara.

## 2. Como os jogos de referência fazem

- **Diablo 1 e 2, Hero Siege:** troca de paleta (palette swap) é a base. O mesmo esqueleto vira 4–5 inimigos com cores
  diferentes, e cada cor diz algo (resistência, elemento, perigo). Custo quase zero de arte.
- **Path of Exile:** a mesma área muda de cor e de luz conforme a liga ou o tier do mapa (mapas corrompidos, Delírio com
  névoa branca, Ruptura com vermelho). A pessoa lê "isto está mais difícil" antes de ler qualquer número.
- **Last Epoch:** a mesma região em épocas diferentes (passado verde, presente em ruínas, futuro em cinzas) reaproveita o
  mesmo desenho com outra paleta e outra luz.
- **How Many Dudes** (referência do usuário, `docs/retencao.md`): cada família de unidade tem uma cor chapada, e a multidão
  se lê como manchas de cor.

## 3. Três técnicas, do mais barato ao mais caro

| Técnica | Como | Custo de execução | Custo de download | Qualidade em pixel art |
| --- | --- | --- | --- | --- |
| **A. Cor de ambiente** | `ambient` vira `{ nivel, cor }` em `rooms.json`; a arena já multiplica o tint de luz, só passa a multiplicar por uma cor | zero (já é feito por sprite) | zero | boa para clima (frio, brasa, cinza); não troca matizes |
| **B. Paleta por tabela (LUT) na camada da sala** | um filtro de cor (tabela 16×16×16 ou troca por índice) só no contêiner do chão e das paredes, que já pode ficar guardado como textura (`cacheAsTexture`): o filtro roda uma vez por sala, não a cada quadro | ~zero (uma passada na troca de sala) | uma tabela de ~4 KB por paleta | muito boa: muda matizes sem borrar; a heroína, os monstros e os efeitos ficam de fora |
| **C. Paleta assada no PNG** | o script de arte (`scripts/art`) troca as cores do kit ou do atlas e grava outro PNG | zero | +~114 KB por kit ou +~300 KB por atlas, carregados só na zona | perfeita; é a única que serve para monstro (o filtro na arena inteira mancharia a heroína) |

Regra que vale para as três: **contraste de valor, não só de matiz.** A heroína precisa continuar o ponto mais legível da
tela (skill `game-feel`, "readability at the peak"). Toda paleta nova passa pela captura da cena "pico" antes de entrar.

## 4. Proposta

### 4.1 Para a versão de teste (Pátio, Salão, Covil): barato e visível

1. **Cor de ambiente por bioma (A)**: Pátio frio-azulado (neve), Salão âmbar de tochas, Covil violeta-magenta. É dado em
   `rooms.json` e uma linha na arena.
2. **O Fervor esquenta a sala (A ou B)**: a cada nível de Fervor do mapa (F6), a cor de ambiente puxa um passo para brasa.
   O jogador vê o mapa "aquecendo" sem ler o número. É o uso mais forte para esta versão, porque o Fervor é o que muda de
   um mapa para outro dentro da mesma zona.
3. **Variante de cor dos comuns por família (C)**: 1 troca de paleta por monstro comum, com significado (por exemplo,
   esqueleto calcinado = resiste a fogo). Entra junto com a regra que a cor representa. Custo: nenhum em gerações; só o
   script e a revisão das folhas.

### 4.2 Fase 2 (z3–z5 e Círculos I–X): onde a técnica rende mais

4. **Cripta, Forja e Trono sem kit novo, de início**: reaproveitar os kits do Pátio e do Salão com paleta trocada (B ou C)
   tira essas zonas do desenho por código já, enquanto os kits de verdade (PixelLab, ~90 gerações cada; o da Cripta está
   no plano aprovado) não chegam.
5. **Cada Círculo tem a sua paleta (B)**: do I ao X a sala vai de cinza frio para brasa e depois para cinzas e vermelho. O
   número romano do Círculo vira algo que se vê. A tabela fica em `zones.json → circles[].palette`.
6. **Hordas por Círculo**: a partir do Círculo IV, mais salas de enxame (a F6 já tem o tipo de sala em dados) e as
   variantes de cor dos comuns (C) entrando como famílias novas. "Mais hordas" vira dado, sem arte nova.

### 4.3 O que evitar

- Girar o matiz da tela inteira (hue rotate): parece filtro de foto e tira a cor da heroína e dos itens. O filtro fica
  só na sala.
- Cor que muda sem significado nos monstros: a cor do inimigo precisa dizer algo, ou vira ruído.
- Raridade dos itens (branco, azul, amarelo, laranja) nunca pode ser engolida pela paleta da sala: o feixe do drop e os
  nomes ficam fora do filtro.

## 5. Custo estimado

| Item | Quem | Tamanho |
| --- | --- | --- |
| 1 e 2 (cor de ambiente e Fervor aquecendo) | F3 (arena) + dados | pequeno: ~1 dia de frente, capturas por bioma e no pico |
| 3 (variantes de cor dos comuns) | F8 (script e folhas) + F4 ou F6 (regra em dados) | médio; 0 gerações |
| 4 (z3–z5 com kit recolorido) | F8 + F3 | pequeno a médio; Fase 2 |
| 5 e 6 (paleta e hordas por Círculo) | F3 + F6 | médio; Fase 2 |

## 6. Decisão que espera o usuário

- Fazer agora, para a versão de teste, os itens 1 e 2 (cor de ambiente e o Fervor aquecendo a sala)? São os mais baratos e
  os únicos que aparecem nas duas zonas desta versão.
- O item 3 (variantes de cor com regra) mexe em balanceamento; sugestão: deixar para depois da versão de teste.
