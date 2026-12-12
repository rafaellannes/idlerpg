# F3: quadros lentos do pico (2026-12-12)

`npx tsx scripts/auditoria/bench/trace.ts` (trace do Chromium com amostras de CPU, pico, CPU 4×), master `dd269032`.

## O que há nos quadros acima de 16,7 ms (antes da correção, 1440)

- 8 a 12 quadros em ~1500–1800 (0,4–0,8%), média de 25–30 ms; o número varia com a carga da máquina.
- Processar o retrato da simulação (`onFrame`): **63%** do tempo dos lentos; nele, números de dano (17%, com criação de
  glifo e upload de textura) e criar e destruir as vistas de monstro (~17%). Desenho do Pixi: 18%.
- Coleta de lixo: 1–2% (um quadro lento em 11). Estilo, layout e pintura: ~1% (o banco não tem o HUD do DOM).
- Glifos: 100 texturas em 30 s, 66 delas nos primeiros 5 s. É aquecimento, não custo contínuo.

## Achado e correção

O desenho é 60% do tempo de CPU do quadro médio, e o pico fazia ~340–420 chamadas de desenho por quadro. Sem os sprites de
clarão dos monstros caía para 21: apagado (alfa 0) o clarão continuava no lote, e o modo `add` o quebrava duas vezes por
monstro. Com `flash.visible = false` quando apagado: **422 → 36 chamadas** (195 monstros, 6 acesos).

## `ab.ts` (base `dd269032`, atual com a correção; ms por quadro, mediana de 3)

| Janela | Lado | Média | 1% pior | p95 |
| --- | --- | --- | --- | --- |
| 1440 | base | 5,6 | 35,2 | 10,2 |
| 1440 | atual | 5,0 | 35,0 | 10,6 |
| 360 | base | 5,4 | 28,2 | 9,1 |
| 360 | atual | 3,9 | 24,6 | 6,9 |

A máquina não estava quieta (CPU de 15% a 100% entre rodadas), e o 1% pior de 1440 não se move acima do ruído. Em 360 a
média cai 28% e o p95 24%, nas três rodadas. **A meta de 16,7 ms no 1% pior continua não cumprida**: o que sobra nos quadros
lentos é o processamento do retrato (criar e destruir vistas, números), sem uma causa única; reusar as vistas de monstro
(pool) seria o próximo passo, com ganho estimado de poucos ms.
