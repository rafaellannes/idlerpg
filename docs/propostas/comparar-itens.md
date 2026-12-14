# Comparar itens lado a lado: diagnóstico do "melhor" e proposta (F10, 2026-12-14)

Pedido do usuário (pela coordenação): "implementar comparação de itens do inventário, colocar lado a lado, pois às
vezes a dica diz que é melhor e troca sozinho, porém nem sempre é melhor pra build específica".

Nada do jogo mudou ainda. Este documento traz o diagnóstico (parte A), e o esqueleto clicável está em
`docs/esqueletos/comparar-itens.html` (parte B). Os casos são medidos com o jogo de verdade em
`docs/propostas/comparar-itens/casos.ts`; a saída está em `casos-saida.txt` (`npx tsx docs/propostas/comparar-itens/casos.ts`).

## A1. Como o "melhor" é decidido hoje

Um mesmo cálculo alimenta as três coisas: a seta verde na bolsa, o "▲ Melhor" da carta e a troca automática
("Equipar melhorias" e a automação `autoEquip`).

- `Game.score()` (`src/sim/game.ts`) devolve dois números:
  - **DPS da skill da vaga principal** (`mainDps` em `src/sim/skills.ts`, só `loadoutSkills(c)[0]`), contra um alvo sem
    resistência;
  - **vida efetiva** (`computeEhp` em `src/sim/stats.ts`), com vida e poção, metade de dano físico e metade elemental.
    No elemental, o pior elemento pesa metade e a média dos três a outra metade.
- `Game.compare(item)` testa o item em cada espaço possível (os dois anéis) e fica com o de maior ganho. O ganho
  depende de Opções → critério: só DPS, só vida efetiva, ou equilibrado (média geométrica dos dois).
- Passa de 0,5% → "melhor" (`isBetter`, `cmp.better` no snapshot, seta verde).
- `upgradeSteps()` monta a troca automática: duas voltas pelos espaços, o maior ganho acima de 0,5% em cada. A única
  proteção é o Abrasado (raridade 3), que não sai nem entra sozinho.
- A carta mostra "▲ Melhor" e três diferenças (Dano, Vida, Defesa). O Defesa é a vida efetiva. O item vestido não aparece
  ao lado.

### O que fica de fora da conta

- **A resistência dos monstros e a penetração.** O combate usa as duas (`combat.ts`, `mitigate`), e o "melhor" não usa
  nenhuma. Diabretes resistem a 40% do fogo, o Senhor das Brasas a 50%, a Castelã Gélida a 50% do frio.
- **O dano que a zona bate.** A zona 5 bate físico e fogo (Diabretes e Senhor das Brasas com fogo, Cavaleiros Amaldiçoados com físico).
  O "melhor" pesa fogo, frio e raio por igual.
- **As outras skills da barra.** Os "+1 rank" valem para elas, e as Insígnias também, mas só a vaga principal entra.
- **Sustento.** Roubo de vida, regeneração e vida por abate valem zero. Os Votos já têm a conta (`sustainPool`,
  `config.json → whatIf`), mas o "melhor" não a chama.
- **Afixos que não entram em nada:** dano contra chefe, dano em alvo com doença, área, recarga, velocidade de
  movimento, achado de item e de ouro, XP, regeneração de mana, espinhos, Fúria por acerto e chance de congelar.
- **O cadeado.** Ele só protege da venda e do desmanche em lote. Uma peça travada no corpo sai na troca automática.
- **Os checks da zona** (vida, DPS e resistências mínimas). A troca não olha para eles. Hoje os números das resistências
  são baixos, então isso ainda não segura ninguém, mas segura quando os Círculos subirem a penalidade.

As Insígnias ficam nas skills, não nas peças, então trocar de peça nunca tira uma Insígnia. O que a peça pode tirar é
afixo que a skill usa: rank, área, recarga, chance de doença.

## A2. Casos medidos (heroína nível 14, zona 5, Golpe Cortante na vaga principal)

Em todos, o jogo diz "MELHOR" e "Equipar melhorias" faz a troca.

| caso | troca | o jogo diz | o que acontece com a build |
|---|---|---|---|
| 1 | anel de resistência ao fogo por anel de vida, frio e raio | vida efetiva +1,7% | fogo cai de 45 para 30; vida efetiva **contra fogo**, o dano da zona, cai 21% (4849 para 3827) |
| 2 | amuleto com penetração de fogo por amuleto com mais aumento (build de fogo, Insígnia de conversão) | DPS +4,8% | DPS contra o Diabrete cai de 76 para 75 e contra o Senhor das Brasas de 69 para 68: a ficha sobe, a luta piora |
| 3 | anel de roubo de vida e vida por abate por anel de +vida | vida efetiva +1,5% | recuperação de 10,0 para 7,3 por segundo (−27%); numa luta de 60 s, 143 de vida a menos |
| 4 | elmo de +1 rank da skill de área por elmo de vida (Redemoinho na vaga de área) | vida efetiva +1,6% | Redemoinho cai do rank 5 para o 4 e o DPS dele de 52 para 49 (−6%) |
| 5 | anel travado no corpo, outro "melhor" na bolsa | troca | o anel travado vai para a bolsa |

O caso 2 é pequeno de propósito: a penetração de nível 14 é baixa. O ponto é a direção: o número que o jogo mostra sobe
e o dano de verdade cai. Com mais penetração (níveis altos, Círculos), a diferença cresce.

## A3. Como os outros jogos fazem (pesquisa de 2026-12-14)

Os nomes de outros jogos ficam só aqui, nunca no jogo.

- **Path of Exile 1 e 2**: ao passar o mouse por uma peça da bolsa com uma tecla apertada, o item vestido do mesmo
  espaço aparece ao lado ([poedb](https://poedb.tw/us/HelpfulTips),
  [fórum](https://www.pathofexile.com/forum/view-thread/3341881)). O jogo não mostra o efeito na build: os jogadores
  colam o item numa ferramenta de fora para ver o que muda
  ([guia](https://primagames.com/tips/how-to-download-and-use-path-of-building-in-path-of-exile-2)). No 2, o DPS da
  dica da skill engana com bônus condicionais, como um anel que muda o DPS pelo estado da vida
  ([fórum](https://www.pathofexile.com/forum/view-thread/3899920)).
- **Last Epoch**: tem a opção de comparar sozinho ao passar o mouse, e tecla para a faixa dos afixos
  ([fórum](https://forum.lastepoch.com/t/tooltip-observations/27400)). Com dois anéis, mostra um de cada vez, e os
  jogadores pedem os dois juntos
  ([fórum](https://forum.lastepoch.com/t/compare-both-rings-weapons-auto-audio-device-selection/76421)). O pedido mais
  repetido é o DPS de cada skill ativa na comparação
  ([fórum](https://forum.lastepoch.com/t/qol-time-saving-enhancement-to-auto-compare-items-tooltip/33092)). Também
  pedem a diferença líquida por atributo, e não duas listas de afixos
  ([fórum](https://forum.lastepoch.com/t/item-comparison-show-net-difference-of-same-stats/18184)). Não há trava de
  peça ([fórum](https://forum.lastepoch.com/t/equipment-locking/30813)).
- **Torchlight Infinite** (também no celular): a seta de "melhor" serve só para triagem, e o guia da comunidade manda
  ler os afixos e conferir se valem para a sua skill
  ([guia](https://www.torchlight-infinite.wiki/guide/torchlight-infinite-beginner-guide)). No PC há reclamação do passo
  extra de "inspecionar" e da comparação que cobre a bolsa
  ([Steam](https://steamcommunity.com/app/1974050/discussions/0/5254037276307385144/)).
- **Hero Siege**: Shift sobre a peça mostra o que você veste ao lado
  ([Steam](https://steamcommunity.com/app/269210/discussions/0/3901864363061800842/)).

O que levar:

- comparar sem tecla: o mouse abre, e o toque abre a folha já comparando;
- os dois anéis à vista, dizendo qual sairia;
- os afixos alinhados por atributo, com a diferença líquida;
- o efeito em cada skill da barra, calculado pelo worker;
- o porquê quando "melhor" é discutível;
- a trava que vale para a troca automática.

O que evitar: comparação que cobre a bolsa ou a arena, tecla em ordem certa, botão extra de inspecionar e seta única
de poder sem contexto.

## A4. Proposta de regra (worker calcula, a UI só mostra)

1. **Dano da build contra a zona, por skill.**
   - Para cada skill da barra com dano, o DPS contra cada tipo de monstro da zona, com a resistência dele e a penetração
     da heroína, ponderado pela mistura de monstros da zona. O chefe conta à parte.
   - O dano da build soma as skills, com peso da vaga: a principal pesa mais. Os pesos ficam em
     `config.json → compare.skillWeights`, validados pelo zod.
2. **Vida efetiva contra o dano da zona.** A mistura de físico, fogo, frio e raio vem dos monstros da zona (tipo e dano
   de cada família e do chefe), no lugar de 50% e 50%. Ela soma o sustento de uma luta (`sustainPool`, a conta dos
   Votos), com a duração em `config.json → compare.fightSeconds`.
3. **Vetos da troca automática.** A troca pode aparecer como opção, mas nunca acontece sozinha quando:
   - a peça vestida está travada (o cadeado passa a valer também aqui) ou é Abrasada (já é assim);
   - uma resistência cai abaixo do check da zona atual ou da próxima;
   - alguma skill da barra perde mais que `compare.skillLossMax` (proposta: 3%);
   - a vida efetiva contra o dano da zona cai mais que `compare.zoneEhpLossMax` (proposta: 2%), mesmo com o ganho
     total positivo;
   - a recuperação por segundo de luta (regeneração, roubo de vida, vida por abate) cai mais que
     `compare.sustainLossMax` (proposta: 15%).

   Os três limites ficam em `config.json → compare`, validados pelo zod, e o esqueleto usa os mesmos (3%, 2% e 15%).
4. **Afixos que não viram número continuam fora do "melhor"** (achado, ouro, XP, movimento). A comparação mostra
   esses afixos na linha deles, com a diferença, e o veredito avisa quando a troca perde algum deles.
5. **Seta verde honesta.** A seta só aparece quando a troca melhora a build sem veto. Com veto, a peça leva uma marca
   de atenção (a gema de alerta) e a dica diz o motivo em uma linha.
6. **Snapshot sob pedido.** A comparação detalhada sai por um comando novo, `compareItem` (`itemId` e espaço; zod em
   `src/bridge/protocol.ts`). O worker devolve:
   - os afixos alinhados por atributo (vestido, novo, diferença);
   - o DPS de cada skill da barra antes e depois, contra a zona;
   - vida, Defesa, resistências com o que a zona pede e vida efetiva contra a zona;
   - o veredito, os avisos (chave do i18n e parâmetros) e o que a troca automática faria e por quê.

   Assim os 60 itens da bolsa não pagam a conta detalhada a cada snapshot. A seta de cada item usa a versão resumida,
   em cache como hoje (`cmpKey`).
7. **Critério nas Opções.** "Dano, Vida ou Equilibrado" continua, aplicado aos números novos.

Testes da implementação, um por caso acima, cada um falhando antes:

- o veto do anel de fogo na zona do fogo;
- o amuleto de penetração que vence contra os Diabretes numa build só de fogo, e a troca que segue melhor quando a barra
  tem uma skill física;
- o sustento que conta;
- o "+1 rank de área" que conta;
- o cadeado que segura a peça vestida.

Mais uma propriedade (fast-check): depois de "Equipar melhorias", nenhuma skill da barra fica abaixo de antes além do
limite, e nenhum check da zona que passava deixa de passar.

## B. O esqueleto (`docs/esqueletos/comparar-itens.html`)

Abre no navegador, sem servidor. Ele mostra:

- **Mouse**: passar sobre uma peça abre a comparação na área da heroína, sem cobrir a bolsa nem os três números. Clicar
  prende a comparação e mostra as ações; Esc fecha.
- **Toque e 360 px**: tocar abre uma folha embaixo, com as ações no alcance do polegar. Um botão no topo troca entre
  mouse e toque para experimentar no computador.
- A peça da bolsa ao lado da vestida, com os afixos alinhados por atributo e a diferença em verde ▲ e vermelho ▼.
  Cor e forma juntas.
- **Na sua build, aqui**: o dano por segundo de cada skill da barra contra os monstros da zona e contra o chefe; vida,
  a Defesa da ficha, a Defesa contra o dano da zona, a vida por segundo de luta e as resistências com o que a zona pede.
- **O aviso** quando a troca automática faria algo ruim, com o motivo.
- **Equipar** (no espaço escolhido, com "Desfazer" no aviso) e **Travar o vestido** (o cadeado na peça que a troca
  tiraria, que passa a segurá-la contra a troca automática).
- **Dois anéis**: escolha entre Anel I e Anel II, com a marca do que a troca automática tiraria.
- Uma nota tracejada, fora do jogo, diz o que o jogo de hoje faz com a mesma peça (seta e troca automática).

Os números vêm de uma heroína só, medida com o simulador (`docs/esqueletos/comparar-itens/dados.ts` gera `dados.json`):
Isolde, nível 14, no Altar das Brasas, com Golpe Cortante (rank 5, Insígnia de conversão em fogo), Redemoinho (rank 5,
com o +1 do elmo) e Grito de Guerra na barra. As seis peças da bolsa repetem os casos acima nessa build:

| peça | o jogo de hoje | o que o esqueleto mostra |
|---|---|---|
| anel de vida, frio e raio (casos 1 e 3) | ▲ Melhor, troca sozinho no Anel II | no Anel II recupera 28% menos vida por segundo; no Anel I a Defesa contra o dano da zona cai 12%. Alerta nos dois, a troca não acontece |
| anel de vida e frio | ▲ Melhor | o mesmo dilema, menor: −28% de recuperação no Anel II, −9% de Defesa contra a zona no Anel I |
| elmo de vida sem o +1 de área (caso 4) | ▲ Melhor, troca sozinho | Redemoinho cai do rank 5 para o 4 e perde 7% de dano aqui. Alerta |
| amuleto com mais aumento, sem penetração (caso 2) | ▲ Melhor, troca sozinho | nesta build continua melhor: o Redemoinho, físico, ganha 7%, e o Golpe Cortante fica igual contra os monstros (−1 no chefe). Seta verde, pelo motivo certo |
| espada melhor | ▲ Melhor, troca sozinho | melhora limpa: as duas skills ganham 6% e 7%. Seta verde |
| botas piores | não marca | quase igual, sem ação sugerida |

O amuleto mostra o ponto da proposta: a mesma troca que piora uma build só de fogo (caso 2) melhora esta, que tem uma
skill física na barra. Só a conta por skill, contra a zona, separa os dois.

O caso 5 (a trava) é o botão "Travar o vestido": com o cadeado, o aviso muda e a troca automática deixa a peça.
