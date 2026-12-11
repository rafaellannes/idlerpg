# Passada do tablet nas janelas e no HUD (F10, 2026-12-11)

Este trabalho atende aos achados da F10b mandados pela coordenação: alvos de toque com menos de 44 px no HUD e nas
janelas Equipamento, Atributos, Filtro e Opções; ícones dos números em escala fracionária em pé; e o play.spec com
`TABLET=1`. A Bancada, o Crisol e o Mercador ficaram com a F10b.

## Capturas do jogo de verdade

As capturas usam `?test=1&seed=12345`, com toque (`hasTouch`, `isMobile`) e a densidade de cada aparelho. O herói nasce
pelo comando (a criação pela tela mudou com a abertura da F8), e o jogo avança até o guia de equipar aparecer. Cada tela
passa por 6 fases:

- `hud-dica`: o guia e a dica mais longa (`tip.idleAuto`);
- `hud-guia`: só o guia;
- uma fase por janela: Equipamento, Atributos, Filtro (personalizado, com duas regras) e Opções.

Em cada fase, o script `toque-tablet.cjs` mede três coisas:

- os controles à vista com menos de 44 px de alvo. O alvo é a área que recebe o toque, medida com `elementFromPoint` a
  partir do centro;
- os grupos do HUD que o menu cobre;
- com `AXE=<axe.min.js>`, as violações do axe-core 4.13.

Medidas em `medidas.json`. Uso:

```powershell
node toque-tablet.cjs <raiz do projeto> <saida.json> <pasta das capturas> [porta]
```

| Tela | Alvos pequenos | Menu sobre outro grupo | axe |
|---|---|---|---|
| 1024×768@2 (HUD em 0,5) | nenhum | nenhum | nenhuma violação |
| 1180×820@2 | nenhum | nenhum | nenhuma violação |
| 768×1024@2 | nenhum | nenhum | nenhuma violação |
| 820×1180@2 | nenhum | nenhum | nenhuma violação |
| 360×780@2 | "Equipar melhorias" 82×39 (dica) e 82×22 (guia) | nenhum | nenhuma violação |
| 844×390@3 | nenhum | nenhum | nenhuma violação |

No master (adfb9158) a mesma rodada, só em 1024×768 e 844×390 e medindo pela caixa, achou 103 alvos pequenos: 63 no
tablet deitado e 40 no celular deitado. Antes da correção, o axe marcava aria-prohibited-attr no conteúdo das salas no
celular deitado; o `span` sem papel vem do master desde c235180a.

O "Equipar melhorias" em 360 em pé tem um limite. O balão do guia e o aviso dividem o lugar logo acima do menu, e esse
lugar cobre parte da barra. No master o alvo é 82×17 sempre. Aqui ele fica 82×22 com o balão, 82×39 com o aviso e 44 de
altura sem nenhum dos dois. Chegar a 44 com o balão pede uma decisão de desenho.

## Imagens

- `toque-1024x768@2-hud-guia.webp`: tablet deitado com o HUD em 0,5, com o menu em células de 88 px no desenho (44 na
  tela) e o balão do guia acima dele.
- `toque-844x390@3-hud-dica.webp`: celular deitado, com o menu em 5 colunas logo acima do globo e o aviso em faixa larga.
- `toque-768x1024@2-janela-Equipamento.webp`: tablet em pé, com os números em escala inteira.
- `toque-1024x768@2-janela-Atributos.webp`: um defeito antigo, já no master e também com mouse. Na coluna "Defesa",
  armadura, esquiva, bloqueio e regeneração ficam em linhas de 68 px, com a coluna do texto em 0, e os nomes passam por
  baixo dos ícones dos "Outros". Ficou para outra frente, e um `it.fails` em `tests/browser-toque/alvos.test.tsx`
  documenta o caso.
- `toque-844x390@3-janela-Filtro.webp`: outro defeito antigo. No celular deitado, a coluna das condições da regra fica
  com 0 px (grade `32px 0px 152px 44px`), e os chips saem empilhados dela.

## play.spec

Sem `TABLET`, em 768 e 1024, e com `TABLET=1`, em 768, 820 e 1024, todos os passos passam (0 falhas). Antes, 3 passos
falhavam também sem o modo tablet:

- "desmanche e lixeira";
- "atributos e Skills";
- "filtro de loot".

A causa era uma só. O passo procurava o botão "Desmanchar (…)", mas o rótulo virou "Desmanchar por {v} de Cinza Arcana".
A Tela do Herói ficava aberta e cobria o menu dos dois passos seguintes. Agora o passo que falha fecha o que deixou
aberto.
