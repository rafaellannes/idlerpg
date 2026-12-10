# Frente F3: efeitos e legibilidade da arena (2026-12-10)

Frente F3 do `docs/QUADRO.md`, branch `claude/f3-efeitos-eb7c22`. Partiu da 1ª auditoria: P3.1 (pico ilegível, a heroína
some) e a seção 4B (camadas por evento, profundidade de cadeia 0). Também usou `docs/auditoria/2026-12-10-diversao/DIVERSAO.md`
(S1 a S4) e a vitrine de efeitos. Só desenho e som: `src/render`, `src/audio` e uma linha de ligação em `src/main.tsx`.
Nada em `src/ui`, `src/sim/combat.ts` ou `src/data`.

Skills usadas: `game-feel`, `pixijs`, `pixel-art-pipeline` (nenhuma arte nova gerada: tudo reaproveita as texturas do
FLUX que já existiam), `vitest`, `javascript-testing-expert`, `systematic-debugging` e `verification-before-completion`.

## Commits

| Parte | Commit | O que entrou |
| --- | --- | --- |
| 1. Legibilidade do pico | `a834bdb` | Cópia da heroína por cima dos efeitos (alfa 0,45 com efeito sobre ela, opaca com contorno de 2 tons quando há 7+ efeitos grandes ou 6+ monstros colados); BLQ/ESQ no limite de números; teto duro de 20 números |
| 2. Peso | `6b71760` | Tremida por trauma e pausa de impacto (`render/feel.ts`); crítico com pausa de 45 ms, número saltando e estrela maior; morte por tipo; subida de nível com a heroína acesa |
| 3. Skills novas | `fa68149` | Camada de chão com mistura normal (poeira, névoa, manchas); Febre, Estouro de Sangue, Salto, Revide e Marca legíveis |
| 4. Números | `cd8dbbe` | Sombra de 1 px, mínimo de 2 px de tela por pixel da fonte, cor por elo de cadeia |
| 5. Som | `6b47317` | Teto de 12 vozes com prioridade, tom variado, abates subindo de tom, sons de elite, raro, "melhor que o equipado" e Estouro |
| Revisão | `ce11d75`, `82f0ec0` e o commit deste relatório | Correções da revisão adversarial (abaixo), banco final e este relatório |

## Capturas antes e depois

Todas nesta worktree, fora do git (`docs/auditoria/*/screens/` está no `.gitignore`):

- `screens/antes/` e `screens/depois/`: a vitrine inteira (`npm run test:browser`), antes e depois;
- `screens/lado/`: recortes ampliados lado a lado (antes | depois), feitos com `scripts/auditoria/lado-a-lado.ts`.

| Evento | Arquivo lado a lado | O que mudou |
| --- | --- | --- |
| Pico (Redemoinho rank 10 numa horda que morre, BLQ/ESQ) | `lado/p1-pico.png` | Antes: a heroína era um borrão branco. Depois: ela aparece inteira, com contorno escuro e claro; o ESQ sumiu do monte de números |
| Redemoinho com 3 monstros | `lado/p1-redemoinho.png` | Os crescentes ficam com no máximo 0,55 sobre o corpo dela |
| Crítico | `lado/p2-critico-01.png` | Igual numa imagem parada; o que muda é tempo (pausa, tremida, salto do número): conferido pelo trauma na vitrine |
| Morte de comum, elite, raro e chefe | `lado/p2-mortes-01/05/09/13.png` | Antes: os quatro iguais. Depois: aro azul no elite; aros dourados e coluna no raro; ondas, coluna e clarão na tela no chefe |
| Subida de nível | `lado/p2-nivel.png` | A heroína acende dourada, anel de luz nos pés, "NV31" no lugar de "NV" |
| Febre de Sangue | `lado/p3-febre.png` | Rubor vermelho em volta do corpo dela e névoa no chão (antes quase invisível) |
| Estouro de Sangue | `lado/p3-febre-estouro.png` | Onda rubra, gotas e mancha no chão onde antes havia um borrão |
| Salto Brutal | `lado/p3-salto-antes.png`, `lado/p3-salto-depois.png`, `lado/p3-salto-queda.png` | Mira no ponto de queda, rastro do arco e poeira que cobre o chão do gelo |
| Marca Desperta | `lado/p3-marca.png` | Silhueta em brasa tremeluzindo atrás dela enquanto dura |
| Revide | `lado/p3-revide.png` | Estrela de aço no contragolpe e clarão branco no corpo |
| Números sobre o chão (pedra, gelo, forja) | `lado/p4-numeros-z1.png`, `lado/p4-numeros-z2.png`, `lado/p4-numeros-z2-zoom.png`, `lado/p4-numeros-z4.png` | Antes: algarismos de 5×7 px de tela na janela pequena, sem sombra. Depois: o dobro, com sombra, e a cadeia em amarelo, laranja e vermelho |

## Camadas por evento (recontadas no código)

Mesmas colunas da auditoria (4B.2). Entre parênteses, o que entrou nesta frente.

| Evento | Animação | Flash | Partícula | Tremida | Pausa | Som | Número | Luz | Camadas (antes → depois) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Acerto da heroína | (recuo de 1 px) | branco no monstro | estrela 14 px | — | — | `hit` com tom variado | cor do elemento (com sombra) | — | 4 → 5 |
| Crítico | (recuo) | idem | estrela 28 px (+ miolo branco) | (trauma 0,3, teto 0,45) | (45 ms, só com até 4 alvos, recarga 0,4 s) | `crit` (tom ±2) | dourado, "!", (salta de 1,8×) | — | 6 sem pausa → 7 |
| Morte de comum | clipe e (corpo pisca claro) | (pop de luz) | 8 | — | — | `kill` (tom ±3, sobe 1 semitom por abate seguido) | contador ×N | — | 4 → 5 |
| Morte de elite | igual | (pop) | 12 + (10 azuis, aro e disco azuis) | (0,2, teto 0,4) | (30 ms) | `kill` + (`elite`) | igual | — | 4 → 8 |
| Morte de raro | igual | (pop) | 12 + (16 dourados, 6 brancos, 2 aros) | (0,35, teto 0,55) | (60 ms) | `kill` + (`rare`) | igual | (coluna dourada) | 4 → 9 |
| Morte de chefe | clipe | (pop, clarão na tela) | 28 + (12 brancos, 3 ondas, pedras) | 0,35 → (0,8) | 90 ms + (câmera lenta 0,35 s) | `boss` | — | (coluna alta) | 6 → 10 |
| Drop Comum / Encantado / Primoroso | sem mudança | | | | | | | | 3 / 4 / 7 |
| Melhor que o equipado | seta verde | — | — | — | — | (`better`, 3 notas subindo) | — | — | +1 → +2 |
| Subida de nível | — | (heroína acende dourada) | 18 + (anel nos pés) | — | — | `level` | (NV + nível) | coluna + (luz dela cresce) | 4 → 7 |
| Estouro de Sangue (cadeia, profundidade 1) | — | (clarão) | 10 → (onda, 12 gotas em arco, poça e 3 respingos) | (0,15, teto 0,35) | — | (`burst`, sobe 2 semitons por estouro seguido) | — | — | 2 → 7 |

Escalonamento conferido: crítico > acerto; chefe > raro > elite > comum (a vitrine exige trauma crescente na sequência
elite < raro < chefe); Primoroso > Encantado > Comum (sem mudança).

## Banco de FPS (`scripts/auditoria/bench`, 200 monstros, CPU 4× mais lenta)

Meta da frente: cenário "pico" com média > 60 fps e 1% piores > 60.

Antes = arena do `master` (`git checkout master -- src/render src/audio src/main.tsx`); depois = este branch. As duas medidas
de cada linha rodaram em seguida, na mesma máquina (GTX 1080 Ti, Chromium do Playwright), com a GPU livre e sem outro banco
rodando.

| Pico, CPU 4× | Antes, rodada 2 (`logs/bench-antes-r2.json`) | Depois, rodada 2 (`logs/bench-depois-r2.json`) | Depois, rodada 1 (`logs/bench-depois-gpu-livre.json`) |
| --- | --- | --- | --- |
| Média | 245,4 fps | **221,7 fps** | 223,9 fps |
| 1% piores | 73,6 fps | **67,3 fps** | 74,5 fps |
| Quadro máximo | 26,2 ms | 33,9 ms | 23,5 ms |
| p95 | 6,3 ms | 7,2 ms | 7,6 ms |

Meta cumprida nas duas rodadas "depois" (média e 1% piores acima de 60). Custo das camadas novas no pico: ~10% na média;
os 1% piores variam mais entre rodadas (67–75) do que entre antes e depois. Horda com CPU 4× (200 monstros duros):
antes 284 / 113,8; depois 265,8 / 78 (rodada 2) e 317,2 / 147,8 (rodada 1): a horda varia muito entre rodadas, como a
auditoria já tinha visto.

Medidas que não valem e por quê (ficam nos logs para registro):
- `logs/bench-antes.json` (229,6 / 60,8): primeira medida, antes do rebase no `master` e com o estado da GPU não anotado;
- `logs/bench-depois.json` (62 / 3,8, quadros de 1,25 s até no cenário normal): GPU a 100% com um lote do FLUX de outra sessão;
- `logs/bench-antes-gpu-livre.json` (91,4 / 10,7): o servidor ComfyUI ainda segurava 10 GB de VRAM; foi parado antes da
  rodada seguinte, então essa comparação era injusta e as duas foram refeitas (rodada 2).
- Outra worktree (`determined-morse-0df8db`) rodou o mesmo banco na mesma porta durante a minha espera; o `run.ts` usa a porta
  fixa 4320, e duas medidas ao mesmo tempo estragam as duas. Esperei a porta liberar.

## Revisão adversarial

Diff relido contra `game-feel`, `pixijs`, `javascript-testing-expert`, `vitest`, `systematic-debugging` e
`verification-before-completion`. O que achou e foi corrigido:

1. **Tremida saturada na horda.** Com trauma somado, mortes de elite (1 em 25 no banco), Estouros e contragolpes vindos às
   dezenas por segundo deixavam a câmera tremendo no máximo o tempo todo. Agora cada tipo de evento tem teto
   (`Trauma.add(amount, cap)`) e recarga por fonte; só chefe, pancadas e o fim da Marca chegam ao máximo. Teste novo de
   propriedade (nenhuma repetição passa do teto do evento), vermelho sem a correção e verde com ela.
2. **Tela parada na horda.** A pausa de 30–60 ms da morte de elite e raro valia para cada morte; no pico isso parava a arena
   várias vezes por segundo. Agora só pausa quando morrem até 4 monstros no mesmo frame, com recarga de 0,3 s (como o crítico).
3. **Clarão do Revide a cada golpe.** O Revide é a skill principal (golpe a golpe), e a guarda só arma depois da recarga
   de 3 s; o brilho de aço a cada escudada piscava sem dizer nada. Saiu. O clarão branco do contragolpe ficou, no máximo
   2 por segundo (o bloqueio que revida, na Muralha, dispara muitos).
4. Pequenos: a cópia da heroína deixou de alocar listas a cada quadro; a textura da silhueta é destruída com a arena.
5. **Números por cima da heroína no pico** (achado nas capturas depois da 1ª rodada da revisão): até 20 críticos, agora
   maiores em janela pequena, empilhavam em cima dela, e ela sumia de novo atrás dos números. O número de golpe nos
   monstros que passa pelo corpo dela fica com alfa 0,4 (dano recebido, BLQ e ESQ continuam opacos) e o teto duro baixou
   para 16 (`82f0ec0`).
6. **Banco "depois" medido com a GPU ocupada** (um lote do FLUX de outra sessão, GPU a 100% e 10,5 GB): quadros de até 1,25 s
   em todos os cenários, até no normal. Refeita com a GPU livre (tabela acima).

## Pendências

- **Guarda armada do Revide**: a arena não sabe quando a guarda está armada (o snapshot não manda `riposteT`); um brilho
  contínuo enquanto ela estiver armada pede um campo no snapshot (frente de combate ou F10).
- **Profundidade de cadeia**: a arena já lê um campo opcional `depth` no `FrameFx` de golpe (cor por elo). Falta a
  frente de combate (F4, parte B) mandar o campo, e com ele o contador "×N" de cadeia e o tom subindo por elo no som.
- **Som base na interface**: os sons de golpe, abate e drop ainda saem do `App.tsx` (não mexi em `src/ui`). Na F10, o
  `switch` de sons do `App.tsx` pode ir para `src/audio` (ao lado de `layers.ts`).
- **Cópia da heroína por cima dos monstros**: com algum efeito grande sobre ela, a cópia (alfa 0,45) também pinta por cima
  de um monstro que está na frente dela. É o preço de ela ficar acima dos próprios efeitos; no pico, a cópia opaca é o que
  deixa achá-la.
- **Horda com CPU 4×** já tinha 1% piores de 13 fps antes desta frente (200 monstros duros, sem morrer): é custo de
  monstros e simulação, não de efeito; fica para a medição de desempenho da horda (S1).
- A vitrine agora mostra o chão da zona de cada cena (a chave da sala inclui a zona): as capturas dos monstros de z1, z3,
  z4 e z5 mudaram de sala em relação às antigas, sem mudança de efeito.
