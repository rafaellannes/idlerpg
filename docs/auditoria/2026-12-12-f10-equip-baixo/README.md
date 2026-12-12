# Equipamento em tela baixa (N1) e aviso fora da barra de skills em pé (N4): F10, 2026-12-12

Branch `claude/f10-equip-baixo`, sobre o master `32934eff`. Os achados estão em `docs/auditoria/2026-12-12/AUDITORIA.md`
(N1 e N4).

## N1: Equipamento no jogo de verdade (`medir.cjs`)

`node docs/auditoria/2026-12-12-f10-equip-baixo/medir.cjs <raiz> <pasta> <prefixo>` abre `?test=1&seed=5`, cria a
personagem, avança 20 × 120 ticks e abre o Equipamento. "antes" usa o `styles.css` do master, e "depois" usa a correção.

O script mede duas vezes:

- **com aviso**: a dica das automações chega com os mapas e fica 15 s na faixa de avisos embaixo da janela (58 a 63 px);
- **sem aviso**: depois do "Entendi".

Os números da reauditoria (92, 208 e 422 px) batem com "antes, com aviso" (85, 206 e 415): ela mediu com a dica na tela.

Em cada casa: altura do boneco em px (o menor espaço de peça), os números por cima e a bolsa.

| janela | antes, com aviso | antes, sem aviso | depois, com aviso | depois, sem aviso |
|---|---|---|---|---|
| 1024×768 | 85 (12), Dano e Defesa atrás da bolsa | 160 (22), Dano e Defesa atrás da bolsa | 325 (44), os 3, bolsa rola (2,5 fileiras) | 325 (44), os 3, bolsa rola (3,7) |
| 1280×720 | 206 (28), os 3 | 276 (37), os 3 | 325 (44), os 3, bolsa rola (2,9) | 325 (44), os 3, 4 fileiras sem rolar |
| 1366×768 | 241 (33), os 3 | 316 (43), os 3 | 325 (44), os 3, bolsa rola (3,4) | 358 (49), os 3, as 60 vagas sem rolar |
| 1366×657 | 143 (19), os 3 | 213 (29), os 3 | 277 (38), os 3, bolsa rola (2,6) | 325 (44), os 3, bolsa rola (3) |
| 1440×900 | 415 (56), os 3 | 490 (66), os 3 | 415 (56), os 3, sem rolar | 490 (66), os 3, sem rolar |

Antes, a bolsa nunca rolava por dentro: ela levava a altura, e o boneco ficava com o resto. Em nenhum caso a janela
rola, nem antes nem depois.

Em 1366×657 com a dica na tela, o corpo da janela fica com uns 500 px. Pela regra nova, a bolsa guarda 226 px (duas
fileiras, a fornalha e o ouro inteiros), e o boneco cede para 277 px por até 15 s. A suíte inteira achou esse caso:
um aviso deixado por um teste anterior aparecia na faixa da janela. O teste N1 agora limpa os avisos antes de medir.

Capturas:

- `antes-equipamento-<janela>.webp` e `depois-equipamento-<janela>.webp`, sem aviso;
- `…-com-aviso.webp`, com a dica;
- `antes-medidas.json` e `depois-medidas.json`, os números;
- `teste-antes-bolsa-cheia-<janela>.webp` e `teste-depois-bolsa-cheia-<janela>.webp`: a captura do teste de layout com as
  60 peças na bolsa (`tests/browser/layout.test.tsx`, "em tela baixa o boneco fica grande…").

## N4: em pé, aviso e balão do guia fora da barra de skills

As capturas vêm do teste de layout (`em pé: balão do guia e aviso fora da arena` e `HUD em escala inteira`). "antes" é
o CSS do master, e "depois" é a correção.

- `n4-antes-360x780-tip.start-aviso.webp` e `n4-depois-…`: o primeiro aviso, que antes cobria os 5 espaços de skill;
- `n4-antes-360x780-tip.idleAuto-aviso.webp` e `n4-depois-…`: o aviso das automações;
- `n4-antes-768x1024-tip.idleAuto-aviso.webp` e `n4-depois-…`: o mesmo no tablet em pé;
- `n4-antes-patio-360x780.webp` e `n4-depois-…`: o HUD inteiro no Pátio (o PNG é @2);
- só depois:
  - `n4-depois-360x780-tip.start-balao.webp`: o balão aberto, com "Já conheço ARPG" na linha do título;
  - `n4-depois-fim-de-mapa-360x780.webp`: o aviso de fim de mapa com o objetivo novo à vista;
  - `n4-depois-guia-recolhido-360x780.webp`: a marca do guia recolhido no canto de cima à direita.

Depois da correção, o aviso e o balão ficam na linha da sala, entre a arena e a caixa do mapa. Enquanto estão à vista,
o nome da área e a linha da sala somem, e o objetivo e a meta do mapa seguem à vista. Um aviso aberto de 4 linhas
passa uns 30 px da borda de baixo da arena; o centro dela fica livre.
