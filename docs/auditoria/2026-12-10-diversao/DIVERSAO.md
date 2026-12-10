# Diversão: medição e progressão comparada (2026-12-10)

Pedido do usuário: "Ajude a medir o nível 'diversão' com todos esses elementos e busque diversos outros de progressão
para fazer uma análise do que pode ser melhorado", depois "também entra na diversão o elemento survivor, tipo Vampire
Survivors: mais hordas, limpar mais inimigos, melhorando as skills para dar dano, que são sinergia".

- **Base medida:** `master` no commit `d4eb532` (inclui o ritmo novo de `02ea2ee`). O trabalho ainda não commitado das
  duas sessões ativas (telas e skills novas) **não** está nesta medição.
- **Fonte da verdade:** `docs/SPEC.md` não existe; valem `docs/design.md`, `docs/DECISOES.md`, `docs/retencao.md` e
  `docs/endgame-juice.md`.
- **Adendo:** itens únicos, lojinha por área e poções, com a ordem de prioridades revisada, em
  `ADENDO-unicos-loja-pocoes.md`.
- **Papel desta sessão:** só mede e propõe. Nada do jogo foi alterado; a correção fica com outra sessão.

## Resumo

1. Os **primeiros 15 minutos são bons**: 16–18 recompensas a cada 10 minutos, primeira subida de nível aos 2,7–2,9 min,
   primeiro chefe aos 8–9 min, nenhuma morte.
2. **Depois da 1ª hora o jogo vira repetição:**
   - todos os 8 tipos de monstro e os 4 tipos de evento já apareceram antes dos 60 min;
   - o último desbloqueio sai por volta dos 62 min;
   - daí até 10 h só muda o número do Círculo.
   - As novidades caem de 6,5 para 0,2–0,4 a cada 10 min, e o maior "deserto" sem recompensa passa de 3 para 20–40 min.
3. **Jogar ativo quase não muda nada:** quem equipa e distribui à mão termina igual a quem nunca clica (nível 32–41
   contra 35–39 em 10 h). As decisões que o jogo pede são as mesmas que a automação faz.
4. **Os recursos empilham sem uso.** Em 10 h sobram 6.600–12.000 Lascas (66–120 Corações), 61–122 mil de ouro, 60–87
   Pedras de Ascensão e 108–173 Insígnias. O Covil da Ruptura não recebe nenhuma visita, e nenhuma Insígnia é encaixada.
5. **O lado survivor está fraco:**
   - na 1ª hora há no máximo 13–16 monstros vivos ao mesmo tempo;
   - nunca morrem 10 num mesmo segundo nas primeiras 2 h;
   - o Golpe Cortante faz 68–90% dos lançamentos;
   - a suprema nunca entra na barra em 10 h;
   - nada dispara nada: a profundidade de cadeia é 0.

## 0. O que os outros agentes estão fazendo

Lido das sessões ativas (`list_sessions` e transcrições) e do estado do git às 05:12 UTC.

| Sessão | Pasta | O que faz | Estado | Efeito na diversão |
| --- | --- | --- | --- | --- |
| [Idle ARPG browser game](#local_135281b6-8228-48a4-a0b9-111a33c8b5a4) (principal) | `C:\Users\Rafael\Projetos\idlerpg`, branch `master` | Fez o ritmo do design (`02ea2ee`). Agora faz as **telas**: inventário com quadro do herói e diferença ao passar o mouse, controle `Choice` no kit no lugar da lista nativa, marca de item novo (`src/ui/seen.ts`), janelas na altura do conteúdo, painel das salas como rota, proteção contra erro em todas as janelas (`tests/ui/windowBoundary.test.tsx`), ícones de talento no FLUX (lotes 20 e 20b) e o retrato em pé | 15 arquivos modificados e 4 novos, sem commit; gerando ícones | Clareza (objetivo, rota, item novo) e "cara de jogo". Não muda os números medidos aqui |
| [Mais variedade de skills do Guerreiro](#local_7f77a122-3b86-46d6-9937-a47e76a2e83d) (iniciada pela principal) | **a mesma pasta**, branch `master` | 4 skills novas: Revide, Salto Brutal, Febre de Sangue e Marca Desperta. As vagas passam a abrir por marco: área no nível 2, buff ao vencer o chefe do Pátio, suprema no 1º mapa do Salão. Inclui troca livre e devolução de pontos de skill, ícones, efeitos e ritmo. Aprovada pelo usuário | Implementando; combinou com a principal um botão "−" no `SkillTile` de `src/ui/panels/skills.tsx` | Ataca diretamente S2 (variedade), D7 (marcos tarde) e parte de S3 (a Febre "estoura" ao matar: a 1ª cadeia do jogo) |

**Risco:** as duas sessões escrevem na mesma pasta e no mesmo branch, e as duas mexem em `src/ui/panels/skills.tsx`.
Um commit de uma pode levar junto arquivos da outra pela metade, e um teste pode falhar por causa da mudança da vizinha.
O usuário pediu que, daqui em diante, cada sessão trabalhe no seu branch (registrado na memória).

**Medir de novo** depois que as duas fizerem commit:
`npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao`. A ferramenta é determinística e roda em ~4 min.

## 1. Como medir diversão aqui (método)

Diversão não se mede direto. Medi indicadores que a pesquisa liga à diversão e que a simulação consegue contar sem
tela. A arte, o som e os efeitos não entram aqui: valem os achados da 1ª auditoria, porque o código de `src/render` e
`src/audio` não mudou desde ela (`git log 2b022c9..HEAD -- src/render src/audio` vazio).

| Dimensão | Base | Indicador | Como foi medido |
| --- | --- | --- | --- |
| Ritmo de recompensa | Erro de previsão de recompensa (Schultz, já em `docs/retencao.md`); ritmo dos incrementais (Pecorella) | recompensas a cada 10 min; maior intervalo sem nenhuma ("deserto") | eventos: nível, desbloqueio, zona nova ou vencida, 1º chefe de cada Círculo, Círculo novo, Primoroso, melhoria equipada (≥ 5%), salto de poder (≥ 25%), Insígnia, rank 5/10 de skill, monstro ou evento novo |
| Novidade | Koster: diversão é aprender padrões; o tédio chega quando acabam | coisas vistas pela 1ª vez a cada 10 min; minuto do último desbloqueio | monstro, evento, zona, Círculo, chefe e janela novos |
| Agência (autonomia) | Teoria da autodeterminação (PENS: competência, autonomia, vínculo); "decisões interessantes" | diferença de progresso entre quem joga ativo e quem fica parado | as duas personas do `npm run personas`, 4 sementes, 10 h |
| Competência e poder | PENS; curva de poder | DPS ao longo da janela; segundos por abate | `mainDps` e `computeEhp` a cada mapa |
| Desafio (flow, "hard fun") | Csikszentmihalyi; Lazzaro | mortes; "sustos" (vida < 35% e sobreviveu) por mapa | vida mínima da heroína a cada mapa |
| Loot | Reforço em razão variável | drops melhores que o equipado por mapa; minuto do 1º Primoroso | evento `drop` com `better` e raridade |
| Propósito dos recursos | Economia de incrementais; regra da `arpg-balance` ("materiais não podem empilhar") | estoque no fim de 10 h | carteira, bolsa, pontos |
| Clareza de objetivo | Gradiente de meta (`docs/retencao.md`) | maior tempo com o mesmo objetivo na tela | `buildState(...).objective` a cada mapa |
| Horda (survivor) | Vampire Survivors e parecidos: densidade, crescimento visível, limpar a tela | abates por minuto; pico de vivos e em combate; abates em massa (5+ e 10+ mortes em 1 s) | monstros vivos a cada tick; mortes agrupadas em janelas de 1 s |
| Sinergia | Evoluções do Vampire Survivors; gemas de suporte; Insígnias | parte de cada skill nos lançamentos; Insígnias encaixadas | evento `cast` por skill; sonda de 3 h |

Ferramenta: `scripts/auditoria/diversao.ts` (versionada). Saída: `diversao/*.json` e `logs/diversao-versao-10h.txt`.

## 2. Resultados (versão do jogador, 10 h, sementes 11–14)

### 2.1 Ritmo, novidade e desertos (média de 4 sementes)

| Janela | Recompensas/10 min (parado · ativo) | Novidades/10 min | Maior deserto, mediana (máx.) | Mortes | Sustos/mapa | Mapa (s) |
| --- | --- | --- | --- | --- | --- | --- |
| 0–15 min | 16,2 · 17,7 | 6,5 · 6,5 | 2,6 (2,9) · 2,3 (3,0) min | 0 · 0 | 0 · 0 | 108 · 96 |
| 15–30 min | 13,3 · 13,7 | 4,8 · 5,5 | 3,1 (4,9) · 3,5 (4,4) | 1 · 0,5 | 0,25 · 0,17 | 132 · 127 |
| 30–60 min | 6,3 · 6,3 | 1,3 · 1,1 | 5,2 (7,2) · 5,2 (6,0) | 0,3 · 0,3 | 0,04 · 0 | 161 · 160 |
| 1–2 h | 4,2 · 4,8 | 0,4 · 0,6 | 11,1 (13) · 8 (8,7) | 0,8 · 1 | 0,04 · 0,05 | 151 · 148 |
| 2–3 h | 3,3 · 3,4 | 0,5 · 0,6 | 11,5 (14,5) · 9,4 (16,7) | 1 · 1 | 0,06 · 0,1 | 158 · 167 |
| 3–6 h | 2,6 · 2,5 | 0,4 · 0,3 | 19,7 (25,2) · 19,2 (20,8) | 5,3 · 6 | 0,2 · 0,25 | 230 · 236 |
| 6–10 h | 2,6 · 2,0 | 0,3 · 0,2 | 21,5 (23,3) · 28,4 (40,7) | 7,5 · 6,3 | 0,41 · 0,33 | 247 · 230 |

Depois da 1ª hora, as "novidades" são só o número do Círculo e o mesmo chefe nesse Círculo. Monstro e evento novos
acabam antes dos 60 min nas 8 partidas.

### 2.2 Primeira vez de cada coisa (mediana, minutos; parado · ativo)

| Nível 2 | Janela nova | Drop melhor | Melhoria equipada | 1º chefe | 1º raro | 1º Primoroso | 1ª Insígnia | 1º Círculo | 1º rank 5 | 1ª morte |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2,9 · 2,7 | 2,9 · 2,7 | 1,2 · 1,2 | 3,9 · 1,7 | 8,8 · 8,1 | 7,7 · 7,1 | 25,6 · 22,4 | 22,5 · 22,7 | 102 · 61 | 125 · 89 | 23 · 84 |

Desbloqueios (semente 11): Skills aos 2,7 min, Bancada aos 13, Ruptura e Círculos aos 20, Filtro aos 62. Depois disso,
nada mais abre.

### 2.3 Horda (o lado survivor)

| Janela | Abates/min (parado · ativo) | Pico de vivos | Pico em combate | Maior abate em 1 s | 5+ mortes em 1 s, por mapa | 10+ mortes em 1 s, por mapa |
| --- | --- | --- | --- | --- | --- | --- |
| 0–15 min | 27 · 29 | 13 · 14 | 7 · 7 | 7 · 7 | 0,25 · 0,31 | 0 · 0 |
| 15–30 min | 28 · 29 | 15 · 15 | 11 · 11 | 13 · 13 | 2,2 · 2,0 | 0 · 0 |
| 30–60 min | 34 · 34 | 16 · 16 | 12 · 12 | 15 · 14 | 3,7 · 3,8 | 0 · 0 |
| 1–2 h | 42 · 43 | 19 · 20 | 13 · 13 | 17 · 18 | 5,7 · 6,1 | 0 · 0 |
| 2–3 h | 46 · 54 | 23 · 25 | 14 · 15 | 23 · 21 | 8,7 · 12,1 | 0,08 · 0,04 |
| 3–6 h | 54 · 64 | 29 · 34 | 17 · 19 | 25 · 22 | 17 · 23 | 0,15 · 0,23 |
| 6–10 h | 75 · 81 | 36 · 37 | 22 · 22 | 35 · 35 | 31 · 31 | 0,6 · 0,6 |

A sensação de "limpar a tela" existe, mas só chega depois de 3 h. A CPU aguenta mais: o banco da 1ª auditoria rodou
200 monstros a 793 fps, e o pico de efeitos a 238 fps com a CPU 4× mais lenta (`docs/auditoria/2026-12-10/AUDITORIA.md`,
linhas 134–135). GPU integrada e celular não foram medidos.

### 2.4 Uso das skills (parte dos lançamentos, preset `blood_whirl`)

| Janela | Golpe Cortante | Redemoinho | Grito de Guerra | Fúria Desencadeada (suprema) |
| --- | --- | --- | --- | --- |
| 0–15 min | 88–90% | 10–12% | — | — |
| 1–2 h | 78% | 22% | 0% | — |
| 6–10 h | 68–69% | 23–24% | 8–9% | **nunca entra na barra** |

Causa da suprema vazia: no preset ela é a 13ª da fila de pontos (`src/data/presets.json:8`), atrás de 9 talentos, e a
vaga exige 22 pontos gastos (`src/data/classes.json:2`, `treeTiers`). Sonda de 3 h (persona ativa, semente 11): barra
`cleave, whirlwind, warcry, null`, **nenhuma Insígnia encaixada** e 37 na carteira.

### 2.5 Recursos parados no fim de 10 h

| | Ouro | Lascas | Pedras de Ascensão | Martelos | Óleos | Cinza | Insígnias (13 tipos) | Bolsa | Mapas no Covil |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| parado | 61–94 mil | 6.638–10.734 | 61–80 | 54–59 | 80–120 | 6–40 | 108–141 (até 16 iguais) | 60/60 | 0 |
| ativo | 69–122 mil | 8.197–11.966 | 67–87 | 56–70 | 89–131 | 22–84 | 117–173 (até 20 iguais) | 60/60 | 0 |

- A bolsa enche aos 69–81 min.
- A partir daí, o aviso "Inventário cheio: o pior item foi vendido" aparece de 583 a 784 vezes em 10 h, cerca de 1 por
  minuto (`src/sim/game.ts:328`).
- O Coração custa 100 Lascas (`src/data/events.json:7`). Mesmo assim, nenhuma das 8 partidas entrou no Covil, e o
  objetivo nunca aponta para ele.

### 2.6 Agência: parado × ativo

| | Nível em 1 h / 2 h / 4 h / 6 h / 10 h | Nível 30 aos | Círculo em 10 h | Mortes em 10 h |
| --- | --- | --- | --- | --- |
| parado (s11–s14) | 11–13 / 14–19 / 19–28 / 26–32 / 35–39 | 5,0–7,4 h | 6–8 | 10–21 |
| ativo (s11–s14) | 11–12 / 14–19 / 24–28 / 29–33 / 32–41 | 4,3–6,1 h | 5–9 | 5–21 |

A persona ativa usa "Equipar melhorias" ao fim de cada mapa, e a resposta é "Nada melhor no inventário" em 166 de ~171
mapas (média de 4 sementes).

**Limite da medição:** a persona ativa só equipa e distribui pontos sugeridos. Ela não forja à mão, não troca skill,
não encaixa Insígnia e não escolhe mapa. Um jogador de verdade faria mais; o achado é que o jogo **não pede** essas
decisões nem mostra que valem a pena.

### 2.7 Objetivo parado

O objetivo "Vencer o Círculo N" fica na tela de 65 a 333 minutos sem mudar. Os casos mais longos:
- semente 13, persona ativa: Círculo V por 333 min a partir dos 243;
- semente 14, persona parada: Círculo I por 144 min a partir dos 20.

O objetivo só conhece três chaves (`obj.zoneScout`, `obj.zone`, `obj.circle`; `src/sim/snapshot.ts:447`). Nunca aponta
para o Covil, a Bancada, as Insígnias nem a bolsa.

## 3. Notas por dimensão (0 a 10, julgamento sobre os números acima)

| Dimensão | Nota | Por quê |
| --- | --- | --- |
| Primeiros 15 minutos | 8 | Recompensa a cada 20–40 s, nível 2 antes dos 3 min, chefe aos 8–9 min, zero morte, janelas abrindo uma de cada vez |
| Ritmo depois da 1ª hora | 4 | Cai para 2–3 recompensas a cada 10 min, com desertos de 20–40 min; quase todas são subida de nível e o "mesmo chefe, Círculo seguinte" |
| Novidade e variedade | 3 | 8 monstros, 4 eventos e 2 zonas vistos até os 60 min; nada novo nas 9 horas seguintes |
| Agência e decisões | 3 | Ativo ≈ parado; as decisões pedidas são automáticas; Insígnias, Covil e suprema ficam fora do jogo sem ação manual que o jogo não sugere |
| Sensação de poder | 6 | O DPS cresce ×1,2–2,4 por janela e o tempo por abate cai de 2,3 para 0,7–0,8 s, mas a sala também cresce e o mapa passa de 100 para 230–250 s |
| Desafio (flow) | 5 | Sem tensão entre 30 min e 3 h (0–0,1 susto por mapa); depois, 0,3–0,4 susto por mapa e ~1,8 morte por hora, dentro da meta (≤ 4/h) |
| Loot | 5 | Drop melhor 1,5 por mapa no começo e 0,12–0,23 depois de 6 h; Primoroso é a raridade máxima e cai ~8 por hora: não há item de caça (relíquias são Fase 2) |
| Recursos com propósito | 3 | Lascas aos milhares (contraria a regra da `arpg-balance`), ouro e materiais parados, bolsa cheia com aviso a cada minuto |
| Clareza de objetivo | 5 | Sempre há objetivo, mas ele fica parado por horas e não mostra o caminho (o que falta no check) |
| Horda e sinergia (survivor) | 3 | Nenhum abate de 10 em 1 s nas 2 primeiras horas; 13–20 vivos; uma skill faz 70–90% dos lançamentos; Insígnias não encaixadas; cadeia 0 |
| Efeitos e game feel | 3 (1ª auditoria) | Sem mudança no código desde a nota anterior: crítico sem pausa de impacto, elite morre igual a comum, pico ilegível (P3.1) |

Média simples das notas: **4,4/10**. É um julgamento, não uma métrica: serve para comparar com a próxima medição.

## 4. Achados

**[ALTO] D1 A novidade acaba na primeira hora**
- Onde: conteúdo da versão (`flags.json → content.zoneLimit: 2`; `src/data/zones.json`, `circles`).
- Evidência: 8 tipos de monstro, 4 eventos e 2 zonas vistos antes dos 60 min nas 8 partidas; depois só Círculo e chefe
  repetido (seção 2.1). Novidades por 10 min: 6,5 → 0,2–0,4.
- Por que importa: depois de aprender o padrão, o jogador não tem o que descobrir. O Círculo VII é o Pátio com números
  maiores.
- Correção: cada Círculo traz uma regra nova, em dados (`zones.json → circles[n].mods`):
  - um afixo de monstro (ex.: "explode ao morrer", "deixa poça de fogo", "acelera quando o vizinho morre");
  - um evento a mais;
  - um golpe novo do chefe (item 9 do `docs/PROGRESSO.md`);
  - o Círculo mostra a regra antes de entrar, como as modificações dos ecos do Last Epoch.
- Como verificar: `diversao.ts` com pelo menos 1 novidade a cada 10 min até 3 h; teste de dados exigindo `mods`
  diferentes em cada Círculo.

**[ALTO] D2 Jogar ativo não muda o resultado**
- Onde: `src/sim/onboarding.ts:13` (automação de equipar, distribuir e forjar) e as decisões que a UI oferece.
- Evidência: seção 2.6 (nível em 10 h: 32–41 ativo × 35–39 parado; nível 30: 4,3–6,1 h × 5,0–7,4 h). "Nada melhor no
  inventário" 166 vezes.
- Por que importa: sem decisão que faça diferença, falta autonomia (PENS). O jogador olha, mas não sente que a build é
  dele.
- Correção: decisões com troca (ganha uma coisa, perde outra) que a automação não toma sozinha, sem punir quem joga
  parado:
  - **Fervor do mapa** (`docs/endgame-juice.md`, item 1): risco e recompensa escolhidos;
  - **1 entre 3 bênçãos** ao vencer cada Círculo pela 1ª vez (ver seção 6);
  - **rota das salas com a recompensa à vista**: o painel das salas que a outra sessão está refazendo é o lugar.
  - O modo automático escolhe uma opção segura, e o jogador que escolhe ganha mais.
- Como verificar: no `diversao.ts`, uma persona "decide" (sobe o Fervor e escolhe bênção) com ≥ 15% mais nível ou
  Círculo em 6 h que a parada, e a parada continua sem travar.

**[ALTO] D3 Recursos empilham sem destino**
- Onde: `src/data/events.json:7` (`heartCost: 100`), economia (`src/sim/economy.ts`), objetivo (`src/sim/snapshot.ts:447`).
- Evidência: seção 2.5. Lascas 6.638–11.966, Insígnias 108–173 e ouro 61–122 mil. Covil: 0 mapas em 8 partidas.
- Por que importa: moeda que não serve a nada faz o drop dela deixar de ser recompensa. A `arpg-balance` proíbe
  materiais "aos milhares".
- Correção:
  - Covil no objetivo quando houver ≥ 100 Lascas, e no modo automático quando a build passar nos checks dele;
  - fundir 3 Insígnias iguais em 1 de rank maior (o mesmo laço dos glifos do Diablo 4 no Abismo);
  - gasto de ouro que cresce com a renda (pendente desde `02ea2ee`; regra de Pecorella: custo exponencial contra renda
    linear);
  - um destino para Pedra e Martelo de sobra (converter em Cinza Arcana na Bancada).
- Como verificar: em 10 h, Lascas < 300, Insígnias iguais ≤ 5, dreno de ouro 80–90% (`npm run balance`), ≥ 1 mapa no
  Covil por partida.

**[ALTO] S1 A horda é pequena no começo e a limpeza em massa só aparece depois de 3 h**
- Onde: `src/data/zones.json:4` e `:7` (`packs` 3–4 × `packSize` 2–5), `src/data/events.json:6` (Ruptura `maxAlive` 14).
- Evidência: seção 2.3. Na 1ª hora, pico de 13–16 vivos e 7–12 em combate; nenhum abate de 10 em 1 s antes de 2 h.
- Por que importa: o prazer do survivor é ver a sala morrer junta, e aqui a heroína mata quase um a um durante 2 h.
- Correção: menos grupos, maiores e mais fracos, mantendo o tempo de mapa. Sobe `packSize` e cai a vida por monstro
  comum, com o mesmo total de vida da sala; o check de tempo para matar comum (0,5–1 s) vale para o grupo. A Ruptura vira
  o "momento horda" desde o 1º encontro: mais vivos, e a recompensa cresce com o tamanho da onda. Antes de subir a
  densidade, consertar a legibilidade do pico (P3.1 da 1ª auditoria; regra da `game-feel`).
- Como verificar: ≥ 1 abate de 10+ em 1 s por mapa a partir dos 30 min, mapa de 2–4 min mantido (`npm run balance`), e
  o banco "pico" a ≥ 60 fps com CPU 4× lenta (`scripts/auditoria/bench/run.ts`).

**[ALTO] S2 Uma skill faz quase tudo e a suprema nunca entra**
- Onde: `src/data/presets.json:8` (fila de pontos), `src/data/classes.json:2` (`treeTiers [0,5,12,22]`).
- Evidência: seção 2.4. Golpe Cortante 68–90% dos lançamentos; Fúria Desencadeada ausente em 10 h, 8 de 8 partidas.
- Por que importa: a skill é a fantasia do ARPG. Quem fica 10 h sem ver a suprema não conhece a build.
- Correção: está em andamento na sessão de skills (vagas por marco: suprema ao vencer o 1º mapa do Salão). Falta
  conferir depois que ela fizer commit: com a vaga aberta, o preset precisa pôr ponto na suprema logo, ou ela entra no
  rank 1 de graça, como a proposta diz.
- Como verificar: `diversao.ts` com a suprema lançada antes dos 30 min, e nenhuma skill com mais de 60% dos lançamentos
  depois de 1 h.

**[ALTO] S3 Não existe sinergia que o jogador veja: Insígnias paradas e nenhuma cadeia**
- Onde: `src/sim/onboarding.ts:13` (sem automação de Insígnia), `src/sim/combat.ts:51` (o gancho `onKill` só serve
  aos eventos de mapa), `src/data/presets.json` (`insignias` existem no preset, mas nada as aplica).
- Evidência: sonda de 3 h: 0 Insígnias encaixadas, 37 na carteira; 108–173 em 10 h. Profundidade de cadeia 0 (1ª
  auditoria, 4B.1; sem mudança).
- Por que importa: a sinergia é o que transforma "número maior" em "descobri uma combinação". No Vampire Survivors é a
  evolução da arma (2 itens no máximo viram 1 arma nova), no PoE a gema de suporte, no Grim Dawn o poder celestial preso
  à skill. Aqui o sistema existe (Insígnias), mas o jogador ocioso nunca o vê.
- Correção:
  - automação "encaixar Insígnias" que se conquista como as outras (`onboarding.json`): encaixar à mão 2 vezes libera;
  - "evolução" quando duas peças combinam, nos marcos de rank (exemplo: Redemoinho com a Insígnia de sangramento no
    rank 10 vira "Redemoinho Rubro", que deixa poça; nome provisório). O sinal aparece **antes**, como a seta de
    evolução do Vampire Survivors;
  - gatilhos "ao matar" com fila e limites, como a `game-feel` descreve (profundidade máxima 4, coeficiente por elo).
- Como verificar: Insígnias encaixadas > 0 aos 30 min na persona parada; teste de propriedade da fila de gatilhos
  (profundidade ≤ 4, mesma semente, mesma cadeia); ≥ 1 cadeia de 3+ elos por mapa depois de 1 h.

**[MÉDIO] S4 Dentro do mapa, o poder quase não cresce**
- Onde: `src/sim/combat.ts:292` (Fúria), `src/data/events.json` (santuário).
- Evidência:
  - dentro do mapa, o poder só muda com subida de nível, santuário (sorteado em até 20% dos mapas, 30 s) e Fúria;
  - a Fúria se ganha ao acertar e cai fora de combate, mas é custo de skill, não força que se acumula;
  - no preset padrão, a skill que gasta a Fúria (a suprema) nunca entra (S2).
- Por que importa: no survivor, a corrida começa fraca e termina limpando a tela; aqui o mapa termina como começou.
- Correção: um acúmulo dentro do mapa que se ganha matando e se perde parando, como a sequência que já aparece no
  `docs/endgame-juice.md`. Exemplo: "Brasa" (nome provisório) que sobe 1 a cada 10 abates, até 10, cada uma com +3% de
  velocidade de ataque e +2% de área, e cai 1 a cada 3 s sem abate. Números em `config.json`, com indicador na barra.
- Como verificar: o DPS medido no fim da sala de chefe é ≥ 20% maior que o do início do mapa; acúmulo médio visível no
  quadro.

**[MÉDIO] D4 Bolsa cheia com aviso a cada minuto**
- Onde: `src/sim/game.ts:328`, `src/data/config.json:8` (`inventorySize: 60`).
- Evidência: bolsa cheia aos 69–81 min; de 583 a 784 avisos "Inventário cheio" em 10 h.
- Por que importa: um aviso amarelo por minuto é castigo repetido por uma coisa que o jogo já resolve (vende o pior). A
  `game-ui` limita os avisos a 2 na tela e pede dica única.
- Correção: avisar só a primeira vez e mostrar depois um contador na própria bolsa ("37 vendidos"); ligar o filtro
  "vender o que não serve" como automação conquistada.
- Como verificar: ≤ 3 avisos `toast.invFull` em 10 h no `diversao.ts`.

**[MÉDIO] D5 O objetivo fica parado por horas**
- Onde: `src/sim/snapshot.ts:447`.
- Evidência: seção 2.7 (65–333 min com o mesmo objetivo).
- Por que importa: o gradiente de meta (`docs/retencao.md`) só funciona quando se vê o progresso.
- Correção:
  - o objetivo mostra o que falta ("Círculo V: DPS 118/150, vida 420/500");
  - alterna com metas curtas quando houver o que fazer: Covil com Lascas, Insígnia para encaixar, peça para forjar.
- Como verificar: maior tempo com o mesmo texto de objetivo ≤ 30 min, ou com barra de progresso andando.

**[MÉDIO] D6 Desertos de 20–40 min depois de 3 h**
- Onde: ritmo geral (seção 2.1).
- Evidência: maior deserto mediano 19–28 min (máximo 40,7) de 3 a 10 h; 2–2,6 recompensas por 10 min.
- Por que importa: para quem só confere a cada meia hora, tudo bem. Para quem fica olhando, nada acontece por meia hora.
- Correção: recompensas médias que crescem com o uso, como a maestria do Melvor e o poder celestial do Grim Dawn: cada
  skill ganha maestria com os abates, com marcos (10/25/50/100%) que dão +rank, área ou efeito; e recordes por Círculo
  (sala mais rápida, maior sequência; "Força da build" do `docs/endgame-juice.md`).
- Como verificar: deserto mediano ≤ 10 min até 6 h no `diversao.ts`.

**[MÉDIO] D7 Os marcos de skill chegam tarde**
- Onde: preset e custo de rank (`presets.json`, `classes.json`).
- Evidência: 1º rank 5 aos 89–125 min (mediana); 4,8 marcos em 10 h.
- Por que importa: o golpe que cresce no rank 5 e ganha eco no rank 10 (`docs/PROGRESSO.md`) é um dos poucos momentos
  "fiquei mais forte" que se veem na arena.
- Correção: a sessão de skills muda as vagas; depois disso, medir de novo. Se continuar acima de 45 min, adiantar o
  rank 5 da skill principal (menos talentos antes dela no preset).
- Como verificar: 1º rank 5 antes dos 45 min.

**[MÉDIO] D9 O loot perde o brilho e não há item de caça**
- Onde: `src/data/economy.json` (`drops`), raridades (`docs/design.md`: Comum, Encantado, Primoroso).
- Evidência: drop melhor por mapa 1,5 → 0,12–0,23; ~8 Primorosos por hora.
- Por que importa: no fim, o drop deixa de ser surpresa. PoE, Last Epoch, Diablo 4 e Hero Siege vivem da peça rara com
  efeito próprio.
- Correção: na Fase 1, dar um momento ao T1 (afixo de tier 1 com feixe e som próprios; tabela da `game-feel`). Na Fase 2,
  as relíquias (RF-25) como caça e coleção.
- Como verificar: um teste de dados mostrando que o T1 tem chance visível; captura do feixe próprio.

**[BAIXO] D8 Meio sem tensão**
- Evidência: 0–0,1 susto por mapa entre 30 min e 3 h.
- Correção: vem junto com D2 (o Fervor é a dificuldade que o jogador escolhe) e com o golpe próprio de cada chefe.
- Como verificar: 0,1–0,3 susto por mapa em 1–3 h com o Fervor no automático.

**[BAIXO] D11 Nível 30 tarde para quem fica parado**
- Evidência: nível 30 aos 7,0–7,4 h nas sementes 13 e 14 (meta 4–6 h); a persona ativa fica em 4,3–6,1 h.
- Correção: medir de novo depois das skills novas antes de mexer na curva.

Herdado da 1ª auditoria, sem mudança no código: efeitos (crítico sem pausa de impacto, elite igual a comum, P3.1 pico
ilegível, 4B.1 nenhuma cadeia). Continuam válidos (`docs/auditoria/2026-12-10/AUDITORIA.md`).

## 5. O elemento survivor (pedido do usuário)

O que faz um survivor ser divertido, segundo as análises lidas (seção Fontes), e como está o Oathbrand:

| Peça do survivor | Como os survivors fazem | Oathbrand hoje (medido) | Proposta |
| --- | --- | --- | --- |
| Muita gente na tela | Ondas que crescem; períodos de domínio seguidos de pressão com grupos maiores | 13–16 vivos na 1ª hora, 36–37 depois de 6 h | S1: grupos maiores e mais fracos; Ruptura como onda |
| Crescer dentro da corrida | Começa fraco e termina limpando a tela em ~30 min ("singularidade de DPS") | Dentro do mapa, só nível, santuário e Fúria (que é custo, não acúmulo) | S4: acúmulo por abate dentro do mapa |
| Escolha frequente | Subida de nível com 1 de 3 opções a cada poucos segundos no começo | Pontos distribuídos sozinhos; a sugestão decide | Bênção de 1 entre 3 por Círculo (D2) e marcos de skill com escolha (já existem nos ranks 4 e 8) aparecendo na arena |
| Sinergia e evolução | 2 itens no máximo viram uma arma nova; sinal de evolução antes de acontecer | Insígnias existem, mas ficam na carteira; nenhuma combinação muda a skill | S3: evolução por combinação + automação de Insígnia |
| Reação em cadeia | Explosões, projéteis que geram projéteis | Profundidade 0 | S3 + regras da `game-feel` |
| Coleta | Ímã de gemas, baú com revelação | Moedas e drops com feixe; sem "voar até a heroína" | Já está no `docs/endgame-juice.md` (item 3) |
| Ponto de parada | A corrida acaba em 30 min e o jogo diz que você pode parar | Mapa de 2–4 min com resumo | Manter: é o "bom ponto de parada" do contrato ético |

Cuidados:
- o survivor puro é ação, e aqui o jogador assiste. A horda maior só diverte se a heroína continuar visível (P3.1) e se
  os efeitos crescerem por tamanho de evento (`game-feel`: crítico > golpe, raro > comum);
- o desempenho foi medido só na CPU e GPU desta máquina (GTX 1080 Ti). Antes de dobrar a densidade, medir num celular e
  numa GPU integrada;
- a revelação estilo caça-níquel do baú do Vampire Survivors fica fora: o contrato de `docs/retencao.md` permite
  antecipação de drop conquistado, nunca roleta.

## 6. Progressão em outros jogos

Wikis lidas no navegador: Hero Siege (Wormhole), Last Epoch (Monolito do Destino) e PoE (árvore do Atlas). O resto veio
de guias e análises (lista em Fontes).

| Jogo | Sistema | O que dá a diversão | O que o Oathbrand pode usar (fase) |
| --- | --- | --- | --- |
| Path of Exile 1 | Árvore do Atlas | 1 ponto por mapa completado pela 1ª vez com condição (mágico, raro, corrompido), até 150 pontos; 600+ nós que mudam o conteúdo, não o herói | Ponto permanente pela 1ª vitória em cada Círculo com condição (sem morrer, Fervor ≥ N); a árvore é a Carta das Cinzas (Fase 2). O Renome já faz parecido com chefes |
| Path of Exile 2 | Pedras de caminho, torres e tábuas | Mapa como item: craftar a pedra aumenta perigo e recompensa; torres amplificam os mapas vizinhos | Selo de Mapa (Fase 2); na Fase 1, o Fervor faz o papel |
| Last Epoch | Monolito do Destino | Teia de ecos com a recompensa à vista antes de entrar; a Corrupção é dificuldade sem teto com mais recompensa; bênção de 1 entre 3 por linha do tempo, permanente e trocável | Rota com recompensa à vista (painel das salas); Fervor = Corrupção; bênção de 1 entre 3 por Círculo (nome a decidir, fora do glossário de PoE e Hero Siege) |
| Hero Siege | Wormhole | Nível sobe 1 por mapa limpo antes do tempo (~4 min); monstros +1% de vida e +0,5% de dano por nível; morrer perde a fenda; ranking | Espiral com recorde local (Fase 2; ranking na Fase 3); sem punir com perda de progresso, só da tentativa |
| Diablo 4 | Abismo e glifos | 150 níveis; terminar rápido abre +5; cada vitória dá chance de subir um glifo, maior quanto mais alto o nível do Abismo contra o do glifo | Fundir ou subir Insígnias limpando acima do nível delas (D3, S3) |
| Torchlight Infinite | Mapa de talentos e Pactspirits | ~20 aglomerados de talento com plano trocável em 1 clique; 3 companheiros de luta e 3 de loot | Plano de build salvo (a troca livre de skills da outra sessão é o começo); mascote de loot é Fase 2 |
| Grim Dawn | Devoção | Poderes celestiais presos a uma skill sobem de nível com o uso (até 10–20); afinidades abrem constelações | Maestria por uso da skill ou da Insígnia (D6) |
| Melvor Idle | Maestria e Registro de Conclusão | Maestria por ação até 99 + reserva com marcos (10/25/50/95%); o registro mostra o que buscar depois | Registro local de coleção (monstros, afixos, Insígnias), sem conquista paga; conquistas são Fase 3 no design, o usuário decide |
| Antimatter Dimensions | Prestígio em camadas | Desafios dão automação como prêmio; cada camada abre sistemas novos | A automação conquistada já existe; estender: um desafio de Círculo ("vencer sem poção") libera uma automação ou atalho |
| Trimps | Zonas, mapas e portal | Mapas opcionais com bônus, mapas do vazio no nível atual, desafios com zona final | Covil e Ruptura como conteúdo opcional no nível atual, com a recompensa clara no objetivo |
| Vampire Survivors | Corrida e meta | Melhoria pequena e constante; evoluções; ouro mesmo na derrota; o jogo diz quando parar | S1–S4; a morte já não tira progresso (manter) |
| Hades | Espelho e Pacto | Melhoria permanente com alternativa por espaço; Calor opcional que troca dificuldade por recompensa | Fervor (opcional e reversível); bênção com alternativa |
| Kongregate (Pecorella) | Matemática dos incrementais | Custo exponencial contra produção linear ou polinomial; o prestígio leva mais longe na curva | O ouro cresce 6% por nível e os gastos da Bancada têm teto: por isso sobra ouro (D3) |

Lições que se repetem:
1. A progressão que dura é a que **muda o conteúdo**, não só o herói: Atlas, Monolito, Wormhole, Abismo.
2. **Dificuldade opcional com recompensa** é a decisão mais comum do endgame: Corrupção, Calor, nível do Wormhole,
   Abismo.
3. **Escolha de 1 entre 3** em marcos raros (bênçãos, subida de nível do survivor) dá autonomia sem planilha.
4. **Maestria pelo uso** gera recompensa média contínua entre os marcos grandes.
5. **Completar** (1ª vitória com condição, registro de coleção) é progressão barata de fazer e clara de mostrar.

## 7. O que melhorar (plano em ondas)

Cada item diz o achado que resolve, onde mexer e a medição que prova. Nada aqui foi feito; a ordem é proposta.

**Onda A, rápida (dados e UX, dentro da versão):**
1. Aviso de bolsa cheia só uma vez + contador na bolsa (D4).
2. Objetivo com o que falta e metas curtas (Covil com Lascas, Insígnia para encaixar) (D5, D3).
3. Covil no modo automático quando a build passar nos checks dele (D3).
4. Automação conquistada de encaixar Insígnias (S3).
5. Conferir a suprema e os marcos de rank depois do commit da sessão de skills (S2, D7).

**Onda B, sistemas da versão (já previstos em parte no `docs/endgame-juice.md`):**
1. Densidade: grupos maiores e mais fracos, Ruptura como onda, depois de consertar o pico ilegível (S1, P3.1).
2. Fervor do mapa, com o automático subindo até onde passa nos checks (D2, D8).
3. Acúmulo por abate dentro do mapa (S4).
4. Gatilhos "ao matar" e cadeias com fila e limites; evolução por combinação de skill e Insígnia (S3).
5. Um modificador novo por Círculo e golpe próprio de cada chefe (D1).
6. Bênção de 1 entre 3 na 1ª vitória de cada Círculo (D2, D6).
7. Maestria por uso de skill (D6).
8. Fundir Insígnias e gasto de ouro que cresce com a renda (D3).

**Onda C, Fase 2 (depois da revisão da Fase 1):** Selo de Mapa, Carta das Cinzas com ponto por 1ª vitória com
condição, Espiral com recorde local, relíquias como caça, registro de coleção. Todos dentro do contrato ético: sem punir
ausência, sem FOMO e sem vender sorte.

## 8. Como medir de novo e o que não foi medido

```powershell
npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao
```

Comparar com as tabelas da seção 2. Metas propostas para a próxima medição (para o usuário aprovar):
- novidade ≥ 1 a cada 10 min até 3 h;
- deserto mediano ≤ 10 min até 6 h;
- objetivo parado ≤ 30 min;
- Lascas < 300 e Insígnias iguais ≤ 5 em 10 h;
- 10+ abates em 1 s pelo menos 1 vez por mapa depois de 30 min;
- nenhuma skill acima de 60% dos lançamentos depois de 1 h;
- ativo ≥ 15% à frente do parado em 6 h.

Não medido:
- o que uma pessoa sente;
- som, efeitos e arte (valem os da 1ª auditoria);
- a jornada do jogador que lê as dicas;
- celular e GPU integrada com mais monstros.

Proposta para medir o sentimento: 3 testadores, 30 min cada. No fim, 4 perguntas de 1 a 7 tiradas do PENS: "senti que
fiquei mais forte", "as escolhas foram minhas", "quis ver o que vinha depois" e "fiquei entediado". Comparar com os
números do `diversao.ts` da mesma versão.

## 9. Skills que validaram

| Seção | Skills | O que mudou por causa delas |
| --- | --- | --- |
| Ritmo, recursos, agência, objetivo | `arpg-balance` | D3 usa a regra "materiais não podem empilhar aos milhares"; D11 compara com a meta de nível 30 em 4–6 h; a lição "verificar quando a bolsa enche" virou D4 |
| Horda, sinergia, cadeia | `game-feel` | S3 segue as regras de cadeia (fila, profundidade, coeficiente); S1 condiciona a densidade à legibilidade do pico |
| Bolsa, objetivo | `game-ui` | D4 usa o limite de avisos e a dica única |
| Medição | `verification-before-completion`, `vitest` | Nenhum número sem a saída do comando; a ferramenta passou em `tsc` e `oxlint` |
| Contrato ético | `docs/retencao.md` | Fervor opcional, sem castigo por ausência; sem revelação de caça-níquel |

## 10. Perguntas para o usuário

1. Quais itens das ondas A e B posso passar para a sessão de correção?
2. As metas da seção 8 servem como metas de diversão do projeto?
3. Bênção de 1 entre 3 e maestria por uso entram na Fase 1, ou ficam para a Fase 2?
4. Registro de coleção: conta como as "conquistas" da Fase 3 ou pode entrar antes?

## Fontes

- [Wiki do Hero Siege: Wormhole](https://herosiege.fandom.com/wiki/Wormhole)
- [Wiki oficial do Last Epoch: Monolito do Destino](https://lastepoch.fandom.com/wiki/Monolith_of_Fate)
- [Wiki do PoE: árvore do Atlas](https://www.poewiki.net/wiki/Atlas_passive_skill_tree)
- [Maxroll: Monolito, guia inicial](https://maxroll.gg/last-epoch/monolith/beginner-guide)
- [Icy Veins: Monolito do Destino](https://www.icy-veins.com/last-epoch/monolith-of-fate-overview-for-last-epoch)
- [Maxroll: tabuleiros e glifos do Diablo 4](https://maxroll.gg/d4/resources/paragon-boards)
- [Icy Veins: o Abismo do Diablo 4](https://next.icy-veins.com/d4/guides/the-pit-of-the-artificers-guide/)
- [Maxroll: Atlas do PoE 2](https://maxroll.gg/poe2/resources/atlas-of-worlds-and-mapping)
- [Mobalytics: visão geral do endgame do PoE 2](https://mobalytics.gg/poe-2/guides/endgame-overview)
- [Wiki do Melvor: reserva de maestria](https://wiki.melvoridle.com/w/Mastery_pool)
- [Wiki do Antimatter Dimensions: guia](https://antimatter-dimensions.fandom.com/wiki/Guide)
- [PC Gamer: Antimatter Dimensions na Steam](https://pcgamer.com/automate-the-collapse-of-reality-in-clicker-antimatter-dimensions-now-on-steam)
- [Wiki do Trimps: guia do jogador novo](https://trimps.fandom.com/wiki/NewPlayerGuide(Truth))
- [Grim Dawn: guia da Devoção](https://www.grimdawn.com/guide/character/devotion)
- [Maxroll: temporada Clockwork Ballet do Torchlight Infinite](https://maxroll.gg/torchlight-infinite/news/clockwork-ballet-season-launch-updates)
- [Análise da progressão do Hades (Espelho, Pacto)](https://saschb2b.github.io/game-mechanics/games/hades/meta-progression)
- [RPG Site: Pacto de Punição do Hades](https://rpgsite.net/feature/10287-hades-pact-of-punishment-heat-modifiers-and-how-to-maximize-your-rewards)
- [The Secret Sauce of Vampire Survivors](https://jboger.substack.com/p/the-secret-sauce-of-vampire-survivors)
- [Sports Illustrated: por que Vampire Survivors funciona](https://videogames.si.com/features/vampire-survivors-satisfying-good)
- [Tampere PlayLab: Vampire Survivors](https://blogs.tuni.fi/playlab/game-related-media/vampire-survivors-a-humble-game-that-took-the-video-game-industry-by-storm/)
- [Hardcore Gamer: análise de Vampire Survivors](https://hardcoregamer.com/reviews/review-vampire-survivors/428995/)
- [Creative Bloq: a sobrecarga visual de Vampire Survivors](https://creativebloq.com/news/vampire-survivors)
- [PC Gamer: Halls of Torment](https://www.pcgamer.com/games/action/halls-of-torment-review)
- [Pocket Gamer: builds de Soulstone Survivors](https://www.pocketgamer.com/soulstone-survivors/best-builds)
- [Kongregate: Quest for Progress, a matemática dos incrementais](https://blog.kongregate.com/quest-for-progress-the-math-of-idle-games)
- [Game Developer: The Math of Idle Games, parte III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- [GDC Vault: Idle Games, mecânicas dos jogos que jogam sozinhos](https://gdcvault.com/play/1022066/Idle-Games-The-Mechanics-and)
- [Self-Determination Theory: PENS](https://selfdeterminationtheory.org/player-experience-of-needs-satisfaction-pens/)
- [Repositório de questionários: PENS](https://game-evaluation.github.io/questionnaires/repository/pens.html)
- [AIGA: Nicole Lazzaro, as quatro chaves da diversão](https://aiga.org/inspiration/talks/nicole-lazzaro-games-and-the-four-keys-to-fun-using-emotions-to-create-engaging)
