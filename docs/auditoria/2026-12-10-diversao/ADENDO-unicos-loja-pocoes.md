# Adendo: itens únicos, lojinha por área e poções (2026-12-10)

O usuário pediu, antes de mandar a ordem de prioridades, que eu considerasse três ideias:
1. itens "únicos" como os do PoE 2, uma camada a mais de poder por build com efeitos e mecânicas próprias;
2. uma lojinha em certas áreas para trocar recursos e comprar itens;
3. poções melhores: automáticas, de tipos diferentes.

Base: o mesmo `master` em `d4eb532` do parecer (`DIVERSAO.md`). Nada do jogo foi alterado.

## 1. Itens únicos

### Como os outros fazem

| Jogo | Como é | O que dá a diversão |
| --- | --- | --- |
| Path of Exile 2 (wiki lida no navegador) | 452 únicos. Cada um tem nome, arte e modificadores próprios, feitos à mão; "às vezes permitem builds novas". A maioria das moedas de craft não funciona neles. Caem em 4 faixas de raridade (comum, incomum, raro, mítico); a faixa é sorteada antes do item. Outras fontes: aposta no Apostador, Orbe do Acaso, ritual e drops fixos de chefes | O único muda a regra (o cinto Mageblood vale pelas vagas de amuleto, não pelos atributos). Os raros carregam a maior parte da build; o único é a peça que a define. Há únicos feitos para subir de nível, que depois se trocam |
| Last Epoch | Únicos com "Potencial Lendário" (0–4) que se fundem a um item exaltado no Santuário Temporal, ou com "Vontade do Tecelão": o item vira lendário **matando inimigos enquanto está equipado** | O único cresce com você. A Vontade do Tecelão é progressão que acontece sozinha, perfeita para idle |
| Diablo 4 | Aspectos lendários guardados no Códice de Poder (coleção da conta) e gravados em qualquer item; únicos e únicos míticos à parte | Coleção permanente: achar um poder uma vez libera para sempre |
| Hero Siege | Satânico, Angélico, Heroico, Profano e conjuntos, "feitos à mão para um propósito ou truque"; zonas satânicas que giram a cada 30 min aumentam a chance de Angélico | Caça por raridade e por zona |

### O que o Oathbrand tem hoje

- 3 raridades (Comum, Encantado, Primoroso). O `docs/design.md` (linha 212) deixou "sets e únicos como decisão em aberto"; as relíquias (RF-25) são da Fase 2.
- Medido no parecer:
  - o drop "melhor que o equipado" cai de 1,5 para 0,12–0,23 por mapa;
  - o Primoroso, raridade máxima, cai ~8 por hora;
  - não há peça de caça (D9);
  - nenhuma combinação muda uma skill (S3).

### Proposta

**Nome:** "Único" é o nome do PoE e não pode ser usado (glossário). Sugestões, a decidir:
- **Jurado** (recomendado): "peça jurada", liga ao nome Oathbrand, cor de brasa `#f07a24`;
- **Marcado**: liga à marca em brasa da heroína, mas pode confundir com a skill nova "Marca Desperta";
- **Forjado em Brasa**.

**Regras:**
1. **Feito à mão, em dados** (`src/data/uniques.json`, validado por zod): base fixa, modificadores fixos com faixa (guardados como percentil, regra do projeto) e **uma mecânica exclusiva** que muda uma regra.
   - A mecânica usa o mesmo sistema de gatilhos das cadeias (`on`: acertar, crítico, matar, congelar, pegar fogo, bloquear; `effect`: explodir, arco, onda, poça, invocar). Por isso o sistema de gatilhos vem antes (ver a ordem no fim).
2. **Cada um serve a uma build e cobra um preço.** Exemplos para o Guerreiro (números a calibrar pela `arpg-balance`):
   - arma: o Redemoinho deixa um rastro de brasa que queima, mas sem roubo de vida;
   - botas: ao matar, 15% de chance de uma onda de choque (encadeia), mas −10% de velocidade de movimento;
   - anel: metade do físico vira fogo, e monstros em chamas explodem ao morrer;
   - amuleto: cada Insígnia encaixada conta como +1 rank da skill;
   - cinto: +1 poção, e a poção também dá Fúria (ligado ao item 3);
   - peitoral: abaixo de 35% de vida, uma poção grátis a cada 20 s;
   - elmo: o Grito de Guerra provoca e atordoa, e cada inimigo atingido dá Fúria.
3. **Cresce com o uso**, como a Vontade do Tecelão: o item "desperta" com abates (por exemplo, 3 níveis a 500, 2.000 e 6.000 abates), subindo a mecânica.
   - É progressão que acontece enquanto o jogador assiste, a melhor forma de recompensa para um idle, e preenche os desertos de 20–40 min (D6).
4. **Como se consegue:**
   - drop raro global com faixa de raridade, como no PoE 2;
   - **drop fixo por chefe**: cada chefe tem 1–2 únicos que só ele dá, com a chance visível no Diário e proteção contra azar, como a dos outros drops importantes;
   - o 1º único sai garantido na 1ª vitória de um Círculo, para ensinar.
5. **Na Bancada:**
   - a Têmpera funciona (o item cresce);
   - Reforja e Pedra de Ascensão não funcionam, porque o único não é aleatório;
   - fundir com um Primoroso para trazer 1 afixo (o Potencial Lendário do Last Epoch) fica para a Fase 2.
6. **Automação:** o "Equipar melhorias" compara DPS e vida efetiva e não enxerga mecânica. Regras:
   - um único equipado nunca sai pela automação;
   - um único novo aparece como opção, com a previsão do worker, e nunca é trocado sozinho;
   - a previsão (DPS com a mecânica) vem do worker, nunca da tela.
7. **Coleção:** um registro de únicos achados (o Códice do Diablo 4 e o registro do Melvor), local, sem compra.

**Escopo:** 8 únicos do Guerreiro bastam para a versão (zonas 1–2 e Círculos I–X), mais 1 ícone por único (FLUX local, de graça; `pixel-art-pipeline`).

**Mudanças técnicas:**
- raridade 3 no `raritySchema` (`src/sim/state.ts:17`), com nova versão do save e migração;
- feixe, forma e som próprios no drop (tabela da `game-feel`: "Primoroso > Encantado > Comum" ganha um degrau acima);
- texto do item por `t()`.

**Para decidir:** únicos entram na Fase 1? O design deixou a questão em aberto. Recomendo que sim, depois do sistema de gatilhos: eles resolvem a caça (D9), a sinergia (S3) e as decisões (D2) de uma vez.

## 2. Lojinha por área

### Como os outros fazem

| Jogo | Loja | O que dá a diversão |
| --- | --- | --- |
| Path of Exile 2 | Cada cidade tem vendedor de armas e armaduras, de joias e de desmanche, e o **Apostador** (base e raridade sorteadas); na campanha, a aposta tem limite por ato | Comprar uma peça que falta e o "talvez" da aposta |
| Diablo 4 | Vendedor de Curiosidades: troca Óbolos por um item do espaço escolhido; desde a temporada 4 segue as regras de drop e virou a melhor fonte de itens bons | Mirar um espaço específico |
| Last Epoch | Facções: Guilda Mercante (Bazar entre jogadores) ou Círculo da Fortuna (profecias, lentes no vendedor da facção); o Favor vem de matar | Escolha de estilo; a loja é progressão |
| Torchlight 2 (já no design) | O mascote vai à cidade vender e volta com poções | Automação com cara |
| Análise de economia (GDC e fóruns) | O ouro de quem joga cresce sem parar e os únicos sumidouros são conserto e aposta | Loja é dreno de ouro |

### O que o Oathbrand tem hoje

- **Mercador** dentro da Bancada (`src/data/economy.json → vendor`). Vende só 4 materiais por ouro:
  - Óleo, 600;
  - Martelo, 2.200;
  - Pedra de Ascensão, 3.000;
  - Insígnia aleatória, 2.500.
- Não troca recurso por recurso, não vende item e não fica em lugar nenhum da arena.
- Medido em 10 h:
  - ficam parados 61–122 mil de ouro (com esse ouro daria para comprar 20–40 Pedras);
  - ficam 6.600–12.000 Lascas sem uso e 108–173 Insígnias;
  - nenhuma persona comprou nada; a automação não compra.

### Proposta

1. **Troca com taxa fixa e visível** (sem sorteio), no Mercador:
   - 3 Insígnias iguais → 1 Insígnia à escolha;
   - Lascas → Coração;
   - Lascas → Cinza Arcana;
   - Pedra ou Martelo de sobra → Cinza.

   Resolve D3 direto.
2. **Estoque por área**: no Pátio, no Salão e em cada Círculo, 4–6 itens Encantados e Primorosos do nível da área, para os espaços que a área costuma dar.
   - O estoque **renova a cada 10 mapas jogados, não pelo relógio**: assim não pune a ausência e não cria pressa (contrato de `docs/retencao.md`).
   - O preço cresce com o nível do item.
3. **Mercador Errante** (nome provisório) como evento de mapa, ao lado de baú, santuário e Ruptura:
   - aparece numa sala com 3 ofertas;
   - no modo automático, compra pelas regras do jogador;
   - é um evento novo, ajuda D1.
4. **Lista de compras automática**, uma automação conquistada como as outras: "compre Pedras quando o ouro passar de X", "troque Insígnias repetidas".
   - É o dreno de ouro que funciona para quem joga parado, e o que falta para o dreno chegar a 80–90% (pendente desde `02ea2ee`).
5. **Aposta com ouro** (como o Apostador do PoE 2 e as Curiosidades do Diablo 4): item do espaço escolhido, raridade sorteada, chance de único visível.

   **Para decidir:** o contrato proíbe vender sorte por dinheiro real. A aposta com ouro ganho no jogo, com a chance à vista, não fere o contrato, mas a decisão é sua. Se entrar: limite por área e só depois do primeiro único.

Onde mexe:
- dados em `economy.json` e `events.json`;
- regra em `src/sim/game.ts` (onde está o `vendor`), com um evento novo em `src/sim/events/`;
- tela no Mercador da Bancada e no painel do mapa;
- textos em `t()`.

O `docs/design.md` lista "vendedor de materiais" na Fase 2; o Mercador de hoje já faz parte disso. O que vai para a Fase 1 é o resto: troca, estoque, evento e lista de compras.

## 3. Poções

### Como os outros fazem

| Jogo | Como é | O que dá a diversão |
| --- | --- | --- |
| Path of Exile 2 | Frasco de vida e de mana com cargas que voltam ao matar; **amuletos** (charms) no cinto que **disparam sozinhos** por condição (ao pegar fogo, ao ser congelado, ao levar golpe), com efeitos como impedir queimadura e aumentar raridade; o cinto começa com 1 vaga | Decisão de build (quais amuletos), com tudo automático |
| Diablo 4 | Cargas de poção; houve melhorias por região e por Alquimista, e na temporada 11 a poção virou parte da vida, com 4 cargas e recarga de 30 s | A poção como recurso de sobrevivência |
| Last Epoch | Vagas de poção que podem chegar a 0 de propósito; a equipe diz que o espaço de design é divertido, mas não pode dominar | Builds que trocam poção por outra coisa |
| Torchlight 2 | O mascote volta com poções | Automação |

### O que o Oathbrand tem hoje

- Uma poção, automática (`src/sim/combat.ts:294–301`, `src/data/config.json → potion`):
  - 3 cargas, que voltam no começo de cada mapa;
  - cura 35% da vida na hora, com recarga de 2 s;
  - +1 carga a cada 10 abates;
  - bebe sozinha abaixo de 45% da vida (`ai.potionAt`).
- Afixos de cinto `potionHeal` e `potionCharges` (`src/data/affixes.json:120–122`).

**Medido** (sonda de 10 h, persona ativa, sementes 11–14, versão do jogador):

| Semente | Goles por mapa | Mapas com gole | Mortes | Cargas na hora da morte | Tempo abaixo de 50% de vida sem carga | Cinto final |
| --- | --- | --- | --- | --- | --- | --- |
| 11 | 14,2 | 94% | 20 | 0 em 15 das 20 | 11% | força, vitalidade, res. frio |
| 12 | 13,9 | 95% | 21 | 0 em 20 das 21 | 20% | vida, 3 resistências |
| 13 | 7,9 | 76% | 5 | 0 em 5 das 5 | 6% | vida, vitalidade, res. fogo |
| 14 | 12,8 | 92% | 14 | 0 em 6 das 14 | 8% | vida, 2 resistências |

No `diversao.ts` (coluna nova, média das 4 sementes por janela; parado · ativo):

| Janela | Goles por mapa | Mortes | Mortes com o frasco vazio |
| --- | --- | --- | --- |
| 0–15 min | 1,1 · 0,6 | 0 · 0 | 0 · 0 |
| 15–60 min | 2,0–3,4 · 1,7–3,2 | 1,3 · 0,8 | 1,3 · 0,8 |
| 1–3 h | 3,1–4,7 · 4,0–7,0 | 1,8 · 2 | 1,6 · 1,8 |
| 3–6 h | 12,2 · 17,3 | 5,3 · 6 | 5,3 · 6 |
| 6–10 h | 19,6 · 17,1 | 7,5 · 6,3 | 6,3 · 3,3 |

Somando: 91% das mortes da persona parada e 79% das da ativa acontecem com o frasco vazio. A sonda deu 77% para a
ativa; a diferença está no instante em que cada medição lê a carga.

O que isso mostra:
- a poção é o centro da sobrevivência: 1 gole por mapa no começo, 12–20 depois de 3 h;
- **de 77% a 91% das mortes acontecem com o frasco vazio**;
- **nenhum cinto final tem afixo de poção.** Causa: a vida efetiva (`computeEhp`, `src/sim/stats.ts`) não conta a poção, e o "Equipar melhorias" compara só DPS e vida efetiva (`src/sim/game.ts:648`). Assim, os afixos `potionHeal` e `potionCharges` nunca ganham uma comparação e somem do jogo de quem usa a automação.

### Achados

**[ALTO] P1 Três de cada quatro mortes são com o frasco vazio, e o jogo não mostra isso**
- Onde: `src/sim/combat.ts:294`, `src/data/config.json` (`potion`), cartão de morte.
- Evidência: tabelas acima (77–91% das mortes com 0 cargas, conforme a persona e a medição).
- Por que importa: a morte parece aleatória. O jogador não sabe que faltou poção e não sabe o que fazer.
- Correção:
  - o cartão de morte diz "sem poção" quando for o caso, e o que fazer (afixo de cinto, tipo de poção);
  - elite, raro e chefe dão mais carga (por exemplo, elite +1, raro +2), o que combina com a horda maior (S1);
  - números em `config.json`.
- Como verificar: mortes com 0 carga < 50% das mortes no `diversao.ts` (coluna nova `mortesSemCarga`).

**[MÉDIO] P2 Afixos de poção invisíveis para a automação**
- Onde: `src/sim/stats.ts` (`computeEhp`), `src/sim/game.ts:648` (`score`).
- Evidência: 0 de 4 cintos finais com afixo de poção, mesmo com o afixo no sorteio (`affixes.json:120–122`).
- Correção: a vida efetiva soma a cura esperada da poção por luta: cargas × cura × fator de uso, com o fator em `config.json`. Um teste mostra que um cinto com `potionCharges` ganha de um igual sem ele.
- Como verificar: teste unitário da comparação; cinto com afixo de poção aparecendo no fim das 10 h em pelo menos metade das sementes.

### Proposta

1. **Tipos de poção, uma por vaga** (o cinto dá 1–2 vagas extras):
   - **Cura** (a de hoje);
   - **Regeneração**: cura mais no total, aos poucos;
   - **Fúria**: enche a Fúria e dá velocidade de ataque, liga à suprema;
   - **Guarda**: absorve o próximo golpe grande;
   - **Antídoto**: tira sangramento, queimadura e congelamento.
2. **Gatilho por condição**, como os amuletos do PoE 2, configurável na janela de comportamento com os controles do kit (sem peça nativa). Exemplos: "vida < 45%", "ao pegar fogo", "chefe na tela", "Fúria cheia". O padrão de hoje continua para quem não mexe.
3. **Melhoria da poção na Bancada** com Cinza e Óleo (mais cura, mais cargas): mais um destino para os materiais parados (D3).
4. **Únicos de poção** (item 1): o cinto que dá +1 poção e Fúria, o peitoral da poção grátis.
5. **Efeito do gole** com camadas (tabela da `game-feel`): número verde de cura já existe; faltam o frasco na barra e a cor por tipo.

Nada disso vende poção por dinheiro real nem cobra ouro por gole: a poção recarrega sozinha. O dreno de ouro fica nas melhorias.

## Ordem de prioridades revisada (substitui a da conversa anterior)

0. **Fechar o que está em andamento:** telas e skills entram no `master` pelo fluxo novo (`docs/FLUXO-GIT.md`); depois a reauditoria completa e a nova medição de diversão.
1. **Legibilidade e peso dos golpes** (P3.1, crítico com pausa de impacto, elite e raro diferentes de comum). Frente "efeitos" (`src/render`, `src/audio`).
2. **Economia, objetivo e lojinha:** troca com taxa fixa, estoque por área que renova por mapas, lista de compras automática, Covil no objetivo e no automático, aviso de bolsa uma vez. Frente "economia" (`game.ts`, `snapshot.ts`, `economy.json`, `events.json`).
3. **Poções:** carga extra por elite, raro e chefe; cartão de morte; vida efetiva que conta a poção (P1, P2); depois tipos e gatilhos. Primeira parte da frente "combate"; vem antes de aumentar a horda, que precisa de mais sustentação.
4. **Sistema de gatilhos e horda:** "ao acertar" e "ao matar" com fila e limites, cadeias, grupos maiores e mais fracos, Ruptura como onda, acúmulo dentro do mapa. Frente "combate" (`combat.ts`, `zones.json`).
5. **Únicos:** 8 do Guerreiro usando o sistema de gatilhos, despertar com abates, drop fixo por chefe, registro. Frente "itens" (`items.ts`, `loot.ts`, novo `uniques.json`, ícones), depois da 4.
6. **Variedade depois da 1ª hora:** regra nova por Círculo, golpes próprios de chefe, IA de monstros.
7. **Decisões com troca:** Fervor do mapa, bênção de 1 entre 3 (fase a decidir).
8. **Telas e identidade** (em paralelo o tempo todo): proposta de identidade, Personagem, abertura, e as telas das frentes 2, 3 e 5 junto com elas.
9. **Fechar a Fase 1:** download inicial < 3 MB, números do combate em `data/`, reauditoria e revisão com o usuário antes da Fase 2.

**Em paralelo, cada frente na sua worktree:**
- **Agora:** efeitos (1), economia e lojinha (2) e telas (8).
- **Depois de 1:** combate, que faz 3, 4 e 6 em sequência na mesma sessão, porque os três mexem em `combat.ts`.
- **Depois de 4:** itens (5).
- **Pontos de atrito:**
  - poções (3) e únicos (5) mexem em `stats.ts`: um depois do outro;
  - a lojinha (2) e os únicos (5) mexem na raridade e no Mercador: combinar a versão do save.

## Skills que validaram

| Parte | Skills | O que mudou por causa delas |
| --- | --- | --- |
| Únicos | `arpg-balance`, `game-feel`, `zod-v4`, `browser-platform`, `pixel-art-pipeline` | Números em `data/` e valores como percentil; um degrau novo de feixe e som no drop; schema zod do `uniques.json`; raridade nova = versão do save e migração; ícones pelo FLUX local |
| Lojinha | `arpg-balance`, `game-ui`, `docs/retencao.md` | Troca com taxa fixa (sem sorteio escondido); estoque renovado por mapas, não por relógio (sem pressa nem castigo por ausência); tela com controles do kit, sem peça nativa |
| Poções | `arpg-balance`, `game-feel`, `systematic-debugging` | P2 tem a causa (a vida efetiva ignora a poção) antes da correção; o gole ganha camadas de efeito; números em `config.json` |

## Fontes

- [Wiki do PoE 2: item único](https://www.poe2wiki.net/wiki/Unique_item)
- [PC Gamer: únicos do PoE 2 e as calças do Grim Dawn](https://www.pcgamer.com/games/rpg/unique-items-in-path-of-exile-2-need-to-take-more-inspiration-from-grim-dawns-diarrhea-pants)
- [Sportskeeda: o PoE 2 faz os raros contarem](https://www.sportskeeda.com/mmo/unlike-diablo-4-path-exile-2-makes-rares-count-post-unique-world)
- [FRVR: líder do PoE 2 sobre os únicos do Diablo 4](https://frvr.com/blog/news/path-of-exile-2-lead-discusses-diablo-4s-new-uniques-change/)
- [Maxroll: únicos de subida de nível no PoE 2](https://maxroll.gg/poe2/meta/the-best-leveling-uniques)
- [Dot Esports: Vontade do Tecelão no Last Epoch](https://dotesports.com/last-epoch/news/last-epochs-weavers-will-uniques-explained)
- [Maxroll: lendários do Last Epoch](https://maxroll.gg/last-epoch/resources/legendary-items-crafting-guide)
- [Icy Veins: aspectos e Códice de Poder do Diablo 4](https://www.icy-veins.com/d4/guides/legendary-aspects-codex-of-power-guide/)
- [Game overview do Hero Siege (raridades feitas à mão)](https://trendingnow.games/game/269210)
- [U4N: itens Angélicos do Hero Siege](https://www.u4n.com/news/list-of-angelic-items-in-hero-siege-how-to-obtain-farm-drop-rates.html)
- [Wiki do PoE 2: vendedores](https://poe2wiki.net/wiki/Vendor)
- [Wiki do PoE 2: aposta](https://poe2wiki.net/wiki/Gambling)
- [Icy Veins: Curiosidades do Diablo 4](https://icy-veins.com/d4/guides/curiosities-guide)
- [Mein-MMO: o vendedor virou a melhor fonte de itens no Diablo 4](https://mein-mmo.de/en/diablo-4-a-vendor-is-now-the-best-place-for-really-good-loot-expert-fears-a-nerf,1184750)
- [Icy Veins: facções do Last Epoch](https://icy-veins.com/last-epoch/trade-and-item-factions-overview)
- [Análise de economia e sumidouros do PoE](https://saschb2b.github.io/game-mechanics/games/path-of-exile/crafting-and-currency)
- [Mobalytics: amuletos do PoE 2](https://mobalytics.gg/poe-2/guides/charms)
- [Mobalytics: frascos do PoE 2](https://mobalytics.gg/poe-2/guides/flasks)
- [Sportskeeda: amuletos do PoE 2](https://www.sportskeeda.com/mmo/path-exile-2-poe2-charms-guide)
- [Icy Veins: poções na temporada 11 do Diablo 4](https://www.icy-veins.com/d4/news/season-11-healing-potion-changes/)
- [Fórum do Last Epoch: poções, consistência e Ward](https://forum.lastepoch.com/t/feedback-corner-potions-consistency-and-ward/16052)
