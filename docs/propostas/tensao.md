# Tensão: hoje ninguém morre e quase nada assusta

2026-12-13 · F1 · **análise e proposta; nenhum dado mudou** · base: master `e416ba88` · achados D8 e D2 da reauditoria de
12/12. As alavancas foram aplicadas só em memória, durante as simulações.

## 1. De onde vem a falta de risco

Personas parado e ativo, sementes 11–14, 6 h, zonas desta versão.

| Medida (por mapa) | Campanha | Círculos 1–2 | Círculos 3–5 | Círculo 6+ | Covil |
| --- | --- | --- | --- | --- | --- |
| Vida mínima (mediana) | 74–78% | 69–70% | 71–75% | 74–80% | 96–97% |
| Vida mínima (5% piores) | 42% | 39–42% | 39–41% | 48–60% | 41–44% |
| Golpe mais forte, % da vida (p95) | 5% | 7% | 9–10% | 10–11% | 7–8% |
| Pior 1 s de dano (p95) | 21% | 33–37% | 48–49% | 46–50% | 19–24% |
| Dano recebido no mapa, % da vida | 134–143% | 233–260% | 326–356% | 240–363% | 54–65% |
| Poção, % da vida curada | 12–15% | 19–24% | 7–9% | 0–2% | 7–9% |
| Vida ÷ checagem (mediana) | 1,6–1,7× | 1,5–1,6× | 1,6–1,8× | 1,6× | 2,8–3,1× |
| DPS ÷ checagem (mediana) | 1,3× | 0,9–1,0× | 1,1× | 1,6× | 3,4–3,6× |

- **Nenhum golpe ameaça.** O mais forte tira no máximo ~11% da vida. Para morrer seria preciso levar 9 ou mais antes de
  curar; o dano chega a ~2% da vida por segundo.
- **A cura acompanha o dano.** Cedo é a regeneração; do Círculo 3 em diante o roubo de vida domina (~240% da vida por
  mapa no Círculo 6+), seguido de vida ao matar e curas por gatilho.
- **A poção quase não importa** e some no Círculo 6+.
- **Chefes e Ruptura** (6 h): vida mínima mediana de 92% no chefe e 91% na Ruptura aberta; 0 sustos nos dois, em 1.100
  chefes e 806 Rupturas.
- O DPS não sobra muito sobre a checagem (fora do Covil): o problema é o **dano dos monstros**, não o poder do herói.

## 2. Metas

| Meta | Valor | Como medir |
| --- | --- | --- |
| Morte em conteúdo já vencido | 0 a 1 por hora | `balance`, "no tier certo" |
| Morte no total, com tentativas de avanço | até 4 por hora | `balance`, personas |
| Susto | vida abaixo de **35%** em algum momento do mapa (o mesmo corte do `diversao.ts`) | `diversao.ts` |
| Sustos por mapa | 0,1 a 0,3, em média | idem |
| Campanha (1ª hora) | punir leve: menos sustos que nos Círculos, nunca preso | personas, jornada |
| Parado nunca preso | no máximo 3 mortes seguidas sem concluir um mapa | contagem nas sondas |

## 3. Alavancas (só dados, uma de cada vez)

- **A. Golpes avisados mais fortes (×2,5):** todo campo `mult` dos golpes com aviso no chão, em `monsters.json`
  (`kinds[].moves`, `bosses[]`) e `circleRules.json`. São 35 números.
- **B. Elite, raro e chefe batem mais (×1,8):** `monsters.json → tiers.{elite,rare,boss}.dmg`.
- **C. Dano de monstro cresce mais por nível** (`scaling.dmgGrowth` 1,027 → 1,047): **descartada**; com o dobro do dano no
  nível 44 ainda dá só 0,06–0,09 susto por mapa.

| Personas, 6 h | Hoje | A | B |
| --- | --- | --- | --- |
| Mortes por hora, parado / ativo | 0 / 0 | 0,17 / 0,67 | 0,25 / 0,38 |
| Sustos por mapa, parado / ativo | 0,01 / 0,01 | **0,17 / 0,23** | 0,11 / 0,15 |
| Sustos na campanha | 0,00–0,01 | 0,06–0,07 | 0,05–0,07 |
| Maior sequência de mortes | 0 | 2 | 3 |
| Vida mínima mediana no chefe / Ruptura | 92% / 91% | 71% / 82% | não medido |

| `balance` 10 h, sementes 1 e 3 | Hoje | A | B |
| --- | --- | --- | --- |
| Mortes/h, Redemoinho e Muralha | 0 | 0,4–0,5 (conteúdo vencido 0–0,1) | 0,3–0,5 (0–0,3) |
| Mortes/h, Martelo | 0–0,1 | **1,7–3,0** (0,6–1,4) | 0,9–2,6 (0,3–1,5) |
| Mapa médio | 131–180 s | 132–166 s | 131–175 s |
| Nível 30 | 3,97–4,90 h | 4,23–4,76 h | 4,05–4,61 h |

| Primeira hora | Hoje | A | B |
| --- | --- | --- | --- |
| Personas: mortes por herói, parado / ativo | 0 / 0 | 0,1 / 0,3 | 0,1 / 0,3 |
| Personas: Pátio, Salão, campanha | 7, 10, 17 min | igual | igual |
| Jornada semente 1: 1ª morte; Salão vencido (passivo) | nenhuma; 15,0 min | 10,8 min; 16,5 min | igual a A |
| Jornada semente 3 | 0 mortes | 0 mortes | 1 morte (passivo); Salão 18,9 min |

## 4. Recomendação: A, golpes avisados ×2,5

- Entra nas três metas de susto e de morte: 0,17–0,23 susto por mapa, menos de 1 morte por hora nas personas, ninguém
  preso, campanha mais leve que os Círculos.
- **Dá para ver chegando** (o aviso no chão já existe), então o susto tem causa na tela; a B só aumenta um número.
- Alcança chefes e Ruptura, que hoje não assustam (chefe: susto ainda raro, 1%).

Ressalvas:

- **O Martelo morre mais**: 1,4 por hora em conteúdo vencido na semente 1, acima da meta de 1. Se entrar, medir o Martelo
  e, se preciso, usar ×2,25.
- A variação entre sementes é grande (de 0 a 7 mortes em 6 h na persona ativa). Confirmar com `diversao.ts` em 8 sementes.
- Na 1ª hora aparece uma morte no Salão (mapa reinicia, sem perder experiência). Se o usuário quiser a campanha sem
  morte, será preciso um campo de dado novo para a zona.

## 5. O que isto não resolve: jogar ativo (D2)

Nenhuma alavanca de dano põe o ativo à frente. Com a A, o ativo morre **mais** que o parado (0,67 contra 0,17 por hora),
porque termina com menos vida (1.749 contra 1.908). A meta "ativo ≥ 15% à frente" pede outra frente: decisões que o
automático não toma e a persona escolhendo pelo ganho medido (correções já descritas no D2).
