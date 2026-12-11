# Proposta: Árvore de Talentos maior e Votos (F11, etapa 1)

Frente F11 (escala da build), pedida depois do teste do usuário ("temos poucas maneiras de escalar"; ver
`docs/analise-teste-2026-12-10.md`, item 4, e `docs/DECISOES.md`, "Escala entra antes de fechar a Fase 1"). Esta etapa
**só mede e propõe**. A árvore de hoje continua no jogo. A lista de nós em formato de dados está em
`docs/proposta-arvore.json`. A tela vem depois, num esqueleto HTML para o usuário aprovar.

## 0. Estado (etapa 2, 2026-12-10): implementado na simulação

O usuário decidiu D1 (pontos separados) e os nomes: o Voto das cadeias é **Ruína em Cadeia** ("Estopim" já é uma
Insígnia), e o de acumular e liberar é **Pira Adormecida** (ex-"Brasa Contida"). Os ids ficaram (`vow_fuse`,
`vow_banked_ember`). Os 66 nós estão em `src/data/classes.json`. Os valores finais dos Votos, medidos com a regra da
seção 8b:

| Voto | Ganho | Fraqueza | Medida |
| --- | --- | --- | --- |
| Pacto de Sangue | 50% mais dano de acerto; vida por abate em dobro; todo abate cura 3% | poções 20% menos; sem regeneração | "e se" 1,16–1,17 (Redemoinho) |
| Ruína em Cadeia | cadeias até 8 elos sem perder chance; 15% mais por elo | 30% menos vida | maior estouro em 1 s 1,34–1,57× o da mesma build sem Voto |
| Bastião | teto de bloqueio 75%; +15 de bloqueio; 30% mais armadura | 10% menos velocidade de ataque | "e se" 1,22–1,32 (Muralha) |
| Mão Firme | 40% mais dano de acerto | nunca critica | "e se" 1,16 (Martelo) |
| Pira Adormecida | abate guarda brasa (até 100); a suprema detona todas, 50% do golpe principal cada, 2% mais por brasa | nada que dispara no abate funciona fora da suprema | remedida depois do ajuste (60 → 100 brasas, 40% → 50%) |

Também entrou o pedido do usuário de **tirar 1 ponto de um talento** (grátis, `refundTalent`). As tabelas abaixo são
a proposta da etapa 1, com os nomes e valores de antes.

## 1. Resumo

- **Medida nova e permanente:** `npx tsx scripts/escala.ts [horas] [sementes] [presets] [versao|inf] [rotulo]` grava a
  curva de poder por hora de cada build (DPS, vida efetiva, poder = √(DPS × vida efetiva de referência), abates por minuto, maior
  estouro por mapa, profundidade das cadeias, pontos na árvore e o "e se" do Voto) em `docs/escala/<rotulo>.json`.
- **O que ela mostrou hoje** (10 h, sementes 1 e 3, limite desta versão): no fim das 10 h a heroína está no nível 36 a
  41, mas só **13 a 16 pontos estão na árvore** e ela tem **0 ou 1 notável**. Os ranks de skill comem o resto, porque
  skills e Talentos dividem os pontos. Nenhum ponto da árvore muda a forma de jogar, e não existe nenhum "mais".
- **Proposta:** 66 nós em 3 ramos (Sangue, Ferro, Fúria). Cada ramo tem 3 sub-ramos por arquétipo, 27 notáveis e
  **5 Votos**. Somando o máximo de cada nó, a árvore aceita 192 pontos. No nível 100 a heroína tem ~105 (99 de nível +
  Renome), então pega pouco mais da metade. Em cada ramo os notáveis ficam a 4, 9 e 15 pontos e o Voto a 23, o que dá
  um notável a cada 5 a 8 pontos. Já no nível 2 há 6 nós que fazem algo.
- **Precisa de uma decisão do usuário (D1):** separar os **pontos de Talento** dos **ranks de skill**. Sem isso a
  árvore nova não chega a lugar nenhum na Fase 1 (veja a seção 5).
- **Previsão** (protótipo no branch `claude/f11-prototipo`, não integrar; seção 8):
  - com a árvore nova e os pontos separados, no nível 41 (10 h) a heroína tem **47–49 pontos na árvore e 6–8
    notáveis** (contando o Voto), contra 13–16 e 0–1 hoje;
  - o poder em 10 h fica **1,7 a 2,0×** o de hoje sem Voto, e o crescimento entre 1 e 3 h sobe de 1,7–2,0× para
    2,0–2,5× por hora;
  - a build nova de explosões leva o maior estouro de 1 s a **126 mortes** (hoje 58–68);
  - o Voto chega entre 2 e 3 h (nível 22–30). Medido na mesma heroína, só a **Mão Firme** cumpre o que promete (+16%
    de poder). Pacto de Sangue, Bastião e Estopim saíram com fraqueza maior que o ganho, e a seção 8b propõe os valores
    ajustados e uma regra de teste;
  - **depois das 3 h a curva continua achatada** (1,11–1,21× por hora) em todas as versões. A árvore sozinha não
    resolve essa parte (seção 8c).

## 2. A medida de hoje

`npx tsx scripts/escala.ts 10 1,3 all versao atual` (~80 s). Fim de cada hora, valores da semente 1 / semente 3. Poder =
√(DPS da skill principal × vida efetiva contra um monstro de nível 30 sem penalidade); a seção 8a explica a referência fixa.

| Build | 1 h poder | 3 h poder | 6 h poder | 10 h poder | 10 h abates/min | 10 h maior estouro | pontos na árvore (10 h) | notáveis (10 h) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Redemoinho de Sangue | 394 / 256 | 1.076 / 1.388 | 1.499 / 2.089 | 2.358 / 3.596 | 214 / 345 | 46 / 70 | 13 / 15 | 0 / 1 |
| Muralha Viva | 501 / 663 | 1.456 / 1.853 | 2.984 / 3.847 | 4.377 / 4.199 | 311 / 283 | 71 / 64 | 15 / 13 | 0 / 0 |
| Martelo Trovejante | 380 / 395 | 1.564 / 1.511 | 2.758 / 3.158 | 3.570 / 3.669 | 346 / 304 | 59 / 63 | 16 / 15 | 0 / 0 |

- **Crescimento por hora** (taxa composta do poder): de 1 a 3 h, **1,65 a 2,33×**; de 3 a 10 h, **1,12 a 1,17×**.
  Os abates por minuto crescem 1,06 a 1,13× por hora depois das 3 h. É a parede que o usuário sentiu.
- **Diferença entre as builds:** o poder varia 1,2 a 2,6× entre elas e os abates 1,1 a 2,5×. A Muralha é a mais forte
  (a vida efetiva carrega), o Redemoinho é o mais fraco.
- **Cadeias:** a profundidade bate no teto de 4 em quase todas as horas. O teto existe e as cadeias chegam nele.
- **Base da medida:** master `d8a1f12`, igual para todas as versões da seção 8. Depois do rebase sobre `f64b0ad` (parte C
  da F4, custo de nível 1,170), a medida de hoje repetida dá nível 36–39 e **13–14 pontos na árvore** em 10 h. O poder
  ficou dentro do ruído entre corridas (−25% a +26% por semente). As conclusões não mudam. Os números das tabelas são os
  de `d8a1f12`, para comparar com o protótipo na mesma base.

## 3. Referências (lidas nas wikis em 2026-12-10)

### Last Epoch
Fonte: [wiki oficial, Passives](https://lastepoch.fandom.com/wiki/Passives) e
[Skills](https://lastepoch.fandom.com/wiki/Skills). A Icy Veins e a Maxroll bloquearam o acesso automático. O total de
113 pontos vem da análise anterior (Icy Veins).
- **Árvore base da classe + árvores de maestria.** O ponto vem 1 por nível a partir do nível 3, mais missões. A maestria
  abre com **20 pontos na árvore base**.
- **Nós com vários pontos.** Quase todo nó aceita 4 a 10 pontos (exemplos: armadura 8, bloqueio 5, dano 10). Um nó
  forte pode ser comprado aos poucos.
- **Nós travados por pontos gastos na própria árvore.** A tabela do Sentinela mostra nós que abrem com 5, 10 e 15
  pontos. Também existem requisitos entre nós ("Aegis of Renewal" pede "Gladiator").
- **Notáveis de efeito, não de número.** "5% de chance de ganhar Iron Mastery ao matar", "8% por ponto de lançar um
  machado ao acertar". O nó é um gatilho.
- **Pontos de skill separados dos passivos.** Cada skill especializada tem a própria árvore, que sobe de nível com o
  uso, até 20. São 5 vagas de especialização, abertas nos níveis 3, 9, 19, 34 e 50. A skill nunca disputa ponto com a
  árvore passiva.

### Path of Exile
Fonte: [poewiki, Passive skill](https://www.poewiki.net/wiki/Passive_skill),
[Keystone](https://www.poewiki.net/wiki/Keystone) e
[página oficial da árvore](https://www.pathofexile.com/passive-skill-tree).
- **Uma árvore enorme e compartilhada** ("1325 skills" na página oficial). Cada classe começa num ponto. São 99 pontos
  de nível + 23 de missões (+1 opcional), mais 5 pontos de ascendência.
- **Três tamanhos de nó:** pequeno (atributo ou bônus pequeno), **notável** ("grant notable improvements"; ícone maior,
  nome próprio, guia a build no macro) e **keystone** ("significantly impacts the way a character is played").
- **Grupos e estradas:** os grupos de nós em volta de um notável formam bairros (espadas, feitiços, evasão), e as
  estradas entre eles são nós de +10 atributo. As **maestrias** dão uma escolha extra a quem chega ao notável do grupo.
- **Keystone = ganho grande + perda que muda a build.** Exemplos lidos: 40% mais dano de ataque, mas nunca critica;
  remove toda a mana, 10% mais vida e skills custam vida; bloqueio dobrado, mas o golpe bloqueado ainda causa 65% do
  dano; Avatar of Fire converte 50% para fogo e não causa dano de outro tipo. A wiki tem uma tabela de
  **keystones que se anulam** (uma remove o stat de que a outra precisa).
- **"Mais" quase só em keystone e suporte.** Os pequenos e os notáveis são "aumentado". O "mais" é o que deixa o
  keystone parecer um salto.

### Hero Siege
Fonte: [wiki oficial](https://herosiege.wiki.gg/) ("22 Playable Classes", cada uma com árvore própria; temporada 5 com
"Sub-Skill Trees") e o guia de build da
[Mobalytics](https://mobalytics.gg/gamebase/guides/hero-siege-s10-endgame-marksman-build).
- **As skills estão na árvore.** Cada classe tem 2 árvores de skill. O nó trava por nível do personagem (1, 8, 16, 24,
  30) e às vezes por outra skill.
- **Sub-árvores por skill** abrem ranks novos nos níveis **40, 70 e 100** (o guia manda maximizar o sub-nó "a cada rank
  que abre"). O poder chega em degraus conhecidos.
- **Árvore de Encarnação depois do 100**, onde a build "começa de verdade". É a mesma ideia da nossa Árvore da Brasa
  (Fase 2), que fica fora desta proposta.

### O que tiramos daqui (sem copiar nomes)
1. **Pontos de skill separados dos de Talento** (Last Epoch). Hoje é a causa da árvore vazia.
2. **Nó com vários pontos e travado por pontos no ramo** (Last Epoch). O jogador escolhe a profundidade, e o
   ramo só abre para quem investiu nele.
3. **Notável que é gatilho ou regra** (Last Epoch, Path of Exile), não "+5%".
4. **Voto = ganho "mais" + fraqueza que muda a build** (keystone do Path of Exile). A fraqueza aparece na tela.
5. **Degraus conhecidos** (Hero Siege): os anéis abrem com 3, 8, 14 e 22 pontos no ramo, e o jogador vê quanto falta.
6. **Não** fazemos a árvore gigante compartilhada do Path of Exile. O design proíbe ("Não tem 1.500 nós") e uma tela de
   idle não comporta.

## 4. As regras da árvore nova

| Regra | Hoje | Proposta |
| --- | --- | --- |
| Pontos | os mesmos para skill e Talento (1 por nível + Renome) | **separados** (D1): Talento = 1 por nível a partir do 2 + 1 por Renome; skill continua 1 por nível |
| Nós | 20 (6 notáveis, 0 Votos) | **66** (27 notáveis, 5 Votos) |
| Capacidade | 61 pontos | **192 pontos** (Sangue 63, Ferro 62, Fúria 67) |
| Trava | anéis por **total gasto**, com as skills (0, 5, 12, 22) | anéis por **pontos no próprio ramo** (0, 3, 8, 14, 22) |
| Requisito | todos os listados | todos os listados (`req`) **ou** um de uma lista (`reqAny`, novo) |
| Notável | 1 por ramo a cada ~10 pontos | a 4, 9 e 15 pontos do ramo, um por sub-ramo em cada anel |
| Voto | nenhum | 1 ou 2 por ramo, a 23 pontos do ramo |
| Começo | 3 nós úteis no nível 2 | 6 nós úteis no nível 2 (2 raízes por ramo, uma de ataque e uma de defesa) |

**Quanto cabe:**
- Nível 2 a 4 (1 a 3 pontos): as 6 raízes. Todas dão um número que aparece no DPS ou na vida.
- Nível ~5 (4 pontos num ramo): o primeiro notável, que já muda algo, por exemplo "quem morre sangrando passa o
  sangramento" ou "1 em cada 5 abates explode".
- Nível ~24 (23 pontos num ramo): o primeiro **Voto**. Isso é ~3 h de jogo na versão de hoje, exatamente onde a curva
  achata.
- Nível ~41 (10 h): ~47 pontos. Dá um ramo inteiro mais as raízes e os primeiros notáveis de outro.
- Nível 100: ~105 pontos dos 192. Dá dois ramos fundos (2 Votos) ou um ramo cheio e meio. Escolher importa.

**Limite de "mais" por build:** o design pede no máximo 4 ou 5 fontes ("Dano", `docs/design.md`). Hoje existem os
marcos de skill (`critMore`, `effMore`, `comboMore`…) e as Insígnias. Com os Votos, uma build da Fase 1 tem **1 Voto**
e uma do nível 100 tem 2, então a soma continua dentro do limite.

## 5. Decisão D1: separar os pontos

O protótipo mediu primeiro só isto, com a árvore de hoje, para separar o efeito dos pontos do efeito dos nós novos
(seção 8). Sem separar:

- Com a árvore nova e os pontos divididos, a heroína do nível 41 teria os mesmos ~15 pontos de hoje para a árvore. Ela
  nunca chegaria a um Voto na Fase 1 (23 no ramo) e veria uns 2 ou 3 notáveis em 10 h (estimativa: notáveis a 4 e 9
  pontos do ramo).
- O defeito 1a da análise (ponto sem destino no nível 3) some de vez: o ponto de Talento sempre tem uma raiz para ir, e o
  ponto de skill fica parado até o rank abrir. Isso é ok e é o que a tela de Skills já diz.

**Como fica no save:** um campo novo `talentPoints` e a versão do save sobe (saves descartáveis, decisão do usuário).
Os ranks de skill continuam em `tree`, e os nós também.

**Alternativa sem separar:** dobrar os pontos por nível (2 por nível). No bot dá o mesmo, porque as skills param no teto
de rank e o resto vai para a árvore. É o que o protótipo fez para medir. Na tela, porém, fica um número só para duas
coisas, e o problema 1a volta. **Recomendo separar.**

## 6. Os 5 Votos

Cada Voto está na ponta de um sub-ramo e custa 1 ponto, depois de 22 pontos no ramo e do notável anterior. Os números
abaixo são os **ajustados** depois da medida (seção 8b). O protótipo usou os da primeira versão, e três deles saíram
fracos.

| Voto | Ramo (ponta) | Ganho ("mais") | Fraqueza visível | Para quem | Como a fraqueza aparece |
| --- | --- | --- | --- | --- | --- |
| **Pacto de Sangue** | Sangue (Sangramento ou Sustento) | 40% mais dano de acerto (de qualquer tipo); vida por abate em dobro e todo abate cura 1% da vida | poções curam 30% menos; nada de regeneração de vida | Redemoinho de Sangue | a poção do HUD fica marcada e a vida/s da ficha vira 0 |
| **Estopim** | Sangue (Carniça) | cadeias de gatilho até 8 elos (era 4), sem perder chance pelo caminho; cada elo causa 15% mais que o anterior | 30% menos vida máxima | build de explosões em cadeia (nova) | a vida da ficha e a barra encolhem; a cor dos números segue por mais elos |
| **Bastião** | Ferro (Muralha) | teto de bloqueio 50% → 75%; +15 de bloqueio; 30% mais armadura | 10% menos velocidade de ataque | Muralha Viva | a velocidade de ataque da ficha cai e o golpe fica visivelmente mais lento |
| **Mão Firme** | Fúria (Ritmo) | 40% mais dano de acerto | nunca causa crítico | Martelo Trovejante | o crítico da ficha mostra 0% e os nós de crítico ficam cinza |
| **Brasa Contida** | Fúria (Ira) | todo abate guarda uma brasa (até 60); a suprema detona todas juntas, cada uma com 40% do golpe principal e 2% mais por brasa guardada | nada que dispara no abate funciona fora da suprema | build da suprema (nova); "acumular e liberar" da análise (4c) | as brasas ficam no chão, apagadas, até a suprema |

- **Por que esses cinco:** os três primeiros dão a cada preset o Voto que o design já previa (tabela "Ideias de build":
  Pacto de Sangue, Bastião e Mão Firme). Os outros dois criam builds que hoje não existem (explosão em cadeia e
  acumular e liberar), e é delas que sai o pilar "a build explodindo a tela".
- **Votos que se anulam** (como na tabela do Path of Exile): Mão Firme apaga os nós de crítico. Brasa Contida desliga
  os gatilhos de abate, inclusive os de Corpos que Estouram e Estopim. Por isso Estopim + Brasa Contida é uma escolha
  ruim, e a tela deve avisar ("este Voto desliga…"). O mesmo vale para os Abrasados: a 1ª versão do Pacto dobrava o
  roubo de vida, e o Flegetonte, o Abrasado do Redemoinho, não rouba vida. A versão ajustada cura pelo abate. A etapa
  2 precisa de um teste de dados: nenhum Voto ganha só por uma estatística que o Abrasado da mesma build zera.
- **Nomes:** Pacto de Sangue, Bastião e Mão Firme já estão no `docs/design.md`. Estopim e Brasa Contida são novos e
  precisam entrar no glossário. Nenhum vem do Path of Exile ou do Hero Siege.
- **Candidato a 6º (fora desta proposta):** um Voto na ponta do Revide (Ferro), algo como "os espinhos critam com o seu
  crítico, mas você não rouba vida". Fica para a Fase 2 se o Ferro ficar com um Voto a menos que os outros.

## 7. Lista completa dos nós

◆ = notável. "anel" = quantos pontos no ramo abrem o nó (0, 3, 8, 14, 22). "pos" = [coluna, linha] para o esqueleto:
as colunas 0–4 são o Sangue, 6–10 o Ferro e 12–16 a Fúria; a linha 0 é a raiz e a 4,5 é o Voto. Os ids de hoje que
continuam com o mesmo sentido mantêm o id (`thick`, `bloodlust`, `wild_heart`, `recovery`, `open_wounds`,
`blood_feast`, `plating`, `iron_will`, `raised_guard`, `spiked_skin`, `firm_stance`, `living_plate`, `brute`, `rhythm`,
`rage`, `battle_trance`, `precision`, `savage`, `contained`, `veteran`).

O formato de dados completo, com gatilhos e números, está em `docs/proposta-arvore.json`. Para virar `classes.json`:
`ring` → `tier`, `vow` → objeto de Voto (seção 9), `novo` → chaves de stat novas, e os campos `sub`, `pos`, `name` e
`text` ficam para a tela e o i18n.

### Sangue

| id | nome | sub-ramo | anel | pos | máx | efeito (por ponto) | requisito |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `thick` | Couro Grosso | raiz | 0 | 1, 0 | 5 | +4% vida por ponto | — |
| `open_wounds` | Feridas Abertas | raiz | 0 | 3, 0 | 5 | +3% dano físico e +3% chance de sangrar por ponto | — |
| `deep_cuts` | Cortes Fundos | Sangramento | 1 | 0, 1 | 4 | +4% chance de sangrar e +4% dano contra quem tem doença | Feridas Abertas 2 |
| `hemorrhage` | Hemorragia ◆ | Sangramento | 1 | 0, 1.5 | 1 | Quem morre sangrando passa o sangramento a todos perto (raio 1,6) | Cortes Fundos 1 |
| `lacerate` | Lacerar | Sangramento | 2 | 0, 2 | 5 | +6% dano contra quem tem doença | Hemorragia 1 |
| `blood_feast` | Banquete de Sangue ◆ | Sangramento | 2 | 0, 2.5 | 1 | +6 vida por abate, +15% dano contra doença; abate de quem sangra dá 4 de Fúria | Lacerar 1 |
| `exsanguinate` | Sangrar até o Fim | Sangramento | 3 | 0, 3 | 5 | +5% dano contra doença e +2% chance de sangrar | Banquete de Sangue 1 |
| `hemophilia` | Hemofilia ◆ | Sangramento | 3 | 0, 3.5 | 1 | O sangramento acumula até 8 vezes (era 5); +10% dano contra doença | Sangrar até o Fim 1 |
| `bloodlust` | Sede de Sangue | Sustento | 1 | 2, 1 | 4 | +0,4% roubo de vida | Couro Grosso 2 |
| `wild_heart` | Coração Selvagem ◆ | Sustento | 1 | 2, 1.5 | 1 | +10% vida, +0,4% vida/s; 1 em cada 10 abates cura 3% da vida | Sede de Sangue 1 |
| `recovery` | Recuperação | Sustento | 2 | 2, 2 | 5 | +0,3% da vida regenerada por segundo | Coração Selvagem 1 |
| `thick_blood` | Sangue Espesso ◆ | Sustento | 2 | 2, 2.5 | 1 | +8% vida, poções curam 25% mais e +1 carga de poção | Coração Selvagem 1 |
| `vigor` | Vigor | Sustento | 3 | 2, 3 | 5 | +3% vida e +0,2% roubo de vida | Recuperação 1 |
| `undying_thirst` | Sede Imortal ◆ | Sustento | 3 | 2, 3.5 | 1 | +1% roubo de vida, 3% menos dano recebido; elite ou maior morto devolve 1 carga de poção | Vigor 1 |
| `gore` | Carniceiro | Carniça (cadeia de explosões) | 1 | 4, 1 | 4 | +4% área e +2% dano físico | Feridas Abertas 1 |
| `corpse_burst` | Corpos que Estouram ◆ | Carniça (cadeia de explosões) | 1 | 4, 1.5 | 1 | 1 em cada 5 abates explode com metade da vida de quem morreu (raio 1,4); a explosão pode matar e estourar outro | Carniceiro 2 |
| `short_fuse` | Pavio Curto | Carniça (cadeia de explosões) | 2 | 4, 2 | 5 | +10% dano de gatilhos (explosões, ondas, faíscas) | Corpos que Estouram 1 |
| `blast_wave` | Estilhaços de Osso ◆ | Carniça (cadeia de explosões) | 2 | 4, 2.5 | 1 | +8% área; 15 em cada 100 abates soltam 4 lascas de osso que atravessam | Corpos que Estouram 1 |
| `cinder_bones` | Ossos em Brasa | Carniça (cadeia de explosões) | 3 | 4, 3 | 5 | +8% dano de gatilhos e +2% dano físico | Pavio Curto 1 |
| `chain_reaction` | Reação em Cadeia ◆ | Carniça (cadeia de explosões) | 3 | 4, 3.5 | 1 | 3 em cada 10 abates soltam uma onda (raio 1,8) que passa quase toda a chance adiante: cadeias longas | Ossos em Brasa 1 |
| `vow_blood_pact` | Voto: Pacto de Sangue | **Voto** | 4 | 1, 4.5 | 1 | 40% mais dano de acerto, vida por abate em dobro e todo abate cura 1% da vida. Fraqueza: poções curam 30% menos e não há regeneração de vida. | Hemofilia ou Sede Imortal |
| `vow_fuse` | Voto: Estopim | **Voto** | 4 | 4, 4.5 | 1 | Cadeias de gatilho vão até 8 elos sem perder chance pelo caminho (o teto por tick continua) e cada elo causa 15% mais dano que o anterior. Fraqueza: 30% menos vida máxima. | Reação em Cadeia 1 |

### Ferro

| id | nome | sub-ramo | anel | pos | máx | efeito (por ponto) | requisito |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `plating` | Placas | raiz | 0 | 7, 0 | 5 | +10% armadura por ponto | — |
| `iron_will` | Vontade de Ferro | raiz | 0 | 9, 0 | 5 | +3% em todas as resistências por ponto | — |
| `shield_wall` | Parede de Escudos | Muralha | 1 | 6, 1 | 4 | +2% chance de bloqueio | Placas 2 |
| `raised_guard` | Guarda Erguida ◆ | Muralha | 1 | 6, 1.5 | 1 | +25% armadura, +4% bloqueio; bloquear dá 10 de Fúria (a cada 2 s) | Parede de Escudos 1 |
| `bulwark` | Baluarte | Muralha | 2 | 6, 2 | 5 | +8% armadura e +1% bloqueio | Guarda Erguida 1 |
| `stone_skin` | Pele de Pedra ◆ | Muralha | 2 | 6, 2.5 | 1 | +20% armadura, +5% vida e +2% bloqueio (o primeiro salto grande de defesa) | Guarda Erguida 1 |
| `firm_stance` | Postura Firme | Muralha | 3 | 6, 3 | 5 | 2% menos dano recebido | Baluarte 1 |
| `living_plate` | Armadura Viva ◆ | Muralha | 3 | 6, 3.5 | 1 | +8% resistências, +8% vida; bloquear cura 2% da vida (a cada 1 s) | Postura Firme 1 |
| `spiked_skin` | Pele Cravejada | Revide | 1 | 8, 1 | 4 | +4 de espinhos | Placas 1 |
| `retaliate` | Retaliação ◆ | Revide | 1 | 8, 1.5 | 1 | Todo bloqueio solta uma onda com 60% do golpe principal (raio 1,6) | Pele Cravejada 1 |
| `barbs` | Farpas | Revide | 2 | 8, 2 | 5 | +5 de espinhos e +2% dano físico | Retaliação 1 |
| `vengeance` | Desforra ◆ | Revide | 2 | 8, 2.5 | 1 | +8 de espinhos; bloquear dispara 4 farpas (a cada 1 s) | Retaliação 1 |
| `punisher` | Punidor | Revide | 3 | 8, 3 | 5 | +6 de espinhos e +2% dano | Farpas 1 |
| `iron_maiden` | Donzela de Ferro ◆ | Revide | 3 | 8, 3.5 | 1 | Os espinhos somam 5% da armadura; +10 de espinhos | Punidor 1 |
| `heavy_hand` | Mão Pesada | Abalo | 1 | 10, 1 | 4 | +3% dano físico e +3% dano contra chefes | Vontade de Ferro 1 |
| `concussion` | Concussão ◆ | Abalo | 1 | 10, 1.5 | 1 | 1 em cada 10 acertos solta uma onda que atordoa por 0,8 s (raio 1,4) | Mão Pesada 2 |
| `resolve` | Determinação | Abalo | 2 | 10, 2 | 5 | +2% resistências e 1% menos dano recebido | Concussão 1 |
| `quake_step` | Passo Sísmico ◆ | Abalo | 2 | 10, 2.5 | 1 | +8% área; 15 em cada 100 abates fazem o chão tremer (raio 1,6, atordoa 0,5 s) | Concussão 1 |
| `titan` | Titã | Abalo | 3 | 10, 3 | 5 | +3% vida e +4% dano contra chefes | Determinação 1 |
| `aftershock` | Réplica ◆ | Abalo | 3 | 10, 3.5 | 1 | Elite ou maior morto solta uma onda grande (raio 2,2) que atordoa 1 s; +10% dano contra chefes | Titã 1 |
| `vow_bastion` | Voto: Bastião | **Voto** | 4 | 6, 4.5 | 1 | Teto de bloqueio sobe de 50% para 75%, +15 de bloqueio e 30% mais armadura. Fraqueza: 10% menos velocidade de ataque. | Armadura Viva 1 |

### Fúria

| id | nome | sub-ramo | anel | pos | máx | efeito (por ponto) | requisito |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `brute` | Bruto | raiz | 0 | 13, 0 | 5 | +6% dano físico por ponto | — |
| `rhythm` | Ritmo | raiz | 0 | 15, 0 | 5 | +3% velocidade de ataque por ponto | — |
| `precision` | Precisão | Crítico | 1 | 12, 1 | 4 | +10% chance de crítico | Bruto 1 |
| `killer_instinct` | Instinto Assassino ◆ | Crítico | 1 | 12, 1.5 | 1 | +15% chance de crítico; 1 em cada 4 críticos solta 3 lâminas | Precisão 2 |
| `savage` | Selvageria | Crítico | 2 | 12, 2 | 5 | +8% multiplicador de crítico | Instinto Assassino 1 |
| `keen_edge` | Gume Afiado ◆ | Crítico | 2 | 12, 2.5 | 1 | +20% chance e +10% multiplicador de crítico; todo crítico faz sangrar quem está colado | Instinto Assassino 1 |
| `deadly` | Golpe Mortal | Crítico | 3 | 12, 3 | 5 | +6% multiplicador de crítico | Selvageria 1 |
| `executioner` | Carrasco ◆ | Crítico | 3 | 12, 3.5 | 1 | +25% multiplicador de crítico, +10% contra chefes; crítico em raro ou chefe dá 10 de Fúria | Golpe Mortal 1 |
| `quick_hands` | Mãos Ligeiras | Ritmo (elemental) | 1 | 14, 1 | 4 | +3% velocidade de ataque e de uso | Ritmo 1 |
| `battle_trance` | Transe de Batalha ◆ | Ritmo (elemental) | 1 | 14, 1.5 | 1 | +8% velocidade de ataque e +1 Fúria por acerto | Mãos Ligeiras 1 |
| `storm_edge` | Fio da Tempestade | Ritmo (elemental) | 2 | 14, 2 | 5 | +8% dano de raio e +3% chance de chocar | Transe de Batalha 1 |
| `ember_edge` | Fio da Brasa | Ritmo (elemental) | 2 | 14, 2.5 | 5 | +8% dano de fogo e +3% chance de queimar | Transe de Batalha 1 |
| `conduit` | Condutor ◆ | Ritmo (elemental) | 2 | 14, 2.75 | 1 | +15% dano elemental; 8 em cada 100 acertos soltam um raio que salta 2 vezes | Fio da Tempestade ou Fio da Brasa |
| `momentum` | Embalo | Ritmo (elemental) | 3 | 14, 3 | 5 | +4% velocidade de ataque | Condutor 1 |
| `tempest` | Tormenta ◆ | Ritmo (elemental) | 3 | 14, 3.5 | 1 | +10% dano elemental; chocar pode soltar um raio que salta 3 vezes, queimar pode deixar brasas no chão | Embalo 1 |
| `rage` | Raiva | Ira (Fúria e suprema) | 1 | 16, 1 | 3 | +1 Fúria por acerto | Bruto 2 |
| `veteran` | Veterano ◆ | Ira (Fúria e suprema) | 1 | 16, 1.5 | 1 | +20% dano com Fúria alta; todo abate dá 2 de Fúria | Raiva 1 |
| `contained` | Fúria Contida ◆ | Ira (Fúria e suprema) | 2 | 16, 2 | 1 | +40 de Fúria máxima; elite ou maior morto dá 15 de Fúria | Veterano 1 |
| `wrath` | Ira | Ira (Fúria e suprema) | 2 | 16, 2.5 | 5 | +6% dano com Fúria alta | Veterano 1 |
| `relentless` | Implacável | Ira (Fúria e suprema) | 3 | 16, 3 | 5 | 3% menos recarga | Ira 1 |
| `cataclysm` | Cataclismo ◆ | Ira (Fúria e suprema) | 3 | 16, 3.5 | 1 | 5% menos recarga, +20 de Fúria máxima; raro ou chefe morto dá 25 de Fúria | Implacável 1 |
| `vow_steady_hand` | Voto: Mão Firme | **Voto** | 4 | 14, 4.5 | 1 | 40% mais dano de acerto. Fraqueza: nunca causa crítico (o crítico da tela vira 0%). | Tormenta 1 |
| `vow_banked_ember` | Voto: Brasa Contida | **Voto** | 4 | 16, 4.5 | 1 | Todo abate guarda uma brasa no chão (até 60) em vez de disparar os gatilhos de abate. Ao usar a suprema, todas detonam juntas: cada uma com 40% do golpe principal, 2% mais por brasa guardada. Fraqueza: nada que dispara no abate funciona fora da suprema. | Cataclismo 1 |

## 8. Previsão na curva (protótipo)

Protótipo no branch `claude/f11-prototipo` (commit `653cd1d`, **não integrar**). Ele gera o `classes.json` a partir de
`docs/proposta-arvore.json` e faz a versão mínima de cada peça da seção 9. Os pontos separados foram aproximados com 2
pontos por nível: as skills param no teto de rank e o resto vai para a árvore. A Brasa Contida ficou de fora. Comando:
`npx tsx scripts/escala.ts 10 1,3 <presets> versao <rotulo>`. As curvas completas estão em `docs/escala/`.

Os presets ganharam listas de prioridade novas (`presets.json` do protótipo, formato `"id:n"` = até o rank n). O
Redemoinho vai por Sustento e Sangramento até o Pacto de Sangue, a Muralha por Muralha até o Bastião e o Martelo por
Ritmo até a Mão Firme. A build nova `blood_fuse` vai por Carniça até o Estopim. Cada uma também tem uma versão sem Voto
(`_nv`), para separar o efeito dele.

### 8a. Quatro versões lado a lado

Poder = √(DPS × vida efetiva contra um monstro de nível 30 sem penalidade). A referência é fixa porque o Fervor endurece
o conteúdo quando a build fica forte, e a vida efetiva do conteúdo fazia a build forte parecer fraca. Valores: média
das sementes 1 e 3, limite desta versão.

| Build | Versão | poder 1 h | 3 h | 6 h | 10 h | abates/min 10 h | maior estouro 10 h | pontos na árvore / notáveis 10 h | mortes em 10 h |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Redemoinho | hoje | 325 | 1.232 | 1.794 | 2.977 | 280 | 58 | 14 / 0,5 | 12,5 |
| | árvore de hoje + pontos separados | 472 | 1.884 | 2.998 | 3.924 | 371 | 80 | 46 / 3 | 0,5 |
| | árvore nova, sem Voto | 520 | 2.310 | 4.288 | 5.732 | 414 | 76 | 47 / 6 | 0 |
| | árvore nova + Pacto de Sangue (1ª versão) | 556 | 1.662 | 2.742 | 3.434 | 349 | 75 | 47 / 7 | 0,5 |
| Muralha | hoje | 582 | 1.654 | 3.416 | 4.288 | 297 | 68 | 14 / 0 | 2,5 |
| | árvore de hoje + pontos separados | 780 | 2.425 | 4.702 | 6.582 | 409 | 82 | 47 / 4 | 0,5 |
| | árvore nova, sem Voto | 614 | 2.474 | 5.809 | 8.616 | 400 | 94 | 46 / 7 | 0,5 |
| | árvore nova + Bastião (1ª versão) | 811 | 2.926 | 5.118 | 7.542 | 437 | 96 | 47 / 8 | 0 |
| Martelo | hoje | 388 | 1.538 | 2.958 | 3.620 | 325 | 61 | 16 / 0 | 1,5 |
| | árvore de hoje + pontos separados | 481 | 1.587 | 3.559 | 5.894 | 453 | 86 | 47 / 4 | 0 |
| | árvore nova, sem Voto | 435 | 2.647 | 4.700 | 6.096 | 419 | 64 | 48 / 6 | 1,5 |
| | árvore nova + Mão Firme (1ª versão) | 487 | 3.067 | 5.535 | 6.278 | 448 | 76 | 49 / 7 | 0,5 |
| Explosões (nova) | árvore nova, sem Voto | 378 | 1.798 | 4.748 | 6.682 | 484 | **126** | 49 / 6 | 0 |
| | árvore nova + Estopim (1ª versão) | 378 | 1.488 | 3.488 | 4.808 | 451 | **126** | 49 / 7 | 0,5 |

**O que isso diz:**
1. **Separar os pontos é a maior parte do ganho.** Só isso, com a árvore de hoje, dá 1,3 a 1,6× mais poder nas 10 h e
   corta as mortes do Redemoinho de 12,5 para 0,5. Mas a árvore de hoje já está com 46–47 dos 61 pontos no nível 41 e
   fecha por volta do nível 55: daí em diante os pontos ficam inúteis, que é o problema 4a da análise.
2. **A árvore nova, sem Voto, soma mais 3% a 46% de poder em 10 h** sobre os pontos separados (Martelo +3%, Muralha
   +31%, Redemoinho +46%) e **dobra os notáveis** (3–4 → 6–7). Cada notável é uma regra (gatilho, onda, lascas,
   sangramento que passa adiante), não "+5%". A capacidade de 192 deixa ~90 pontos para o nível 41 a 100.
3. **A build de explosões é a que mais enche a tela.** O sub-ramo de Carniça sozinho leva o maior estouro de 1 s para
   **126 mortes**, contra 58–68 hoje e 64–96 nas outras builds novas. É o pilar "a build explodindo a tela", e vem de
   nós, não de números maiores.
4. **O crescimento entre 1 e 3 h ficou mais rápido** na árvore nova (2,0 a 2,5× por hora sem Voto, contra 1,7 a 2,0×
   hoje). Esta era a meta do item 4 da análise.
5. **Depois das 3 h a curva continua achatada** em todas as versões (1,11 a 1,21× por hora). A árvore dá 1 ponto por
   nível, e na versão de hoje o nível também achata (36–43 em 10 h). Os itens e o Fervor dominam essa parte. A árvore
   sozinha não resolve as 3–10 h; ela precisa do recombinador (outra frente), de Abrasados que mudem a build e de um 2º
   Voto alcançável (seção 8c).
6. As curvas de duas corridas divergem nos drops, então comparar trajetórias tem ruído grande, de até ±30% na mesma
   semente. O efeito do Voto foi medido de outro jeito (8b).

### 8b. Os Votos, medidos na mesma heroína ("e se")

A cada hora, `scripts/escala.ts` calcula a ficha da mesma heroína **com e sem** os Votos comprados (`votoDPS`,
`votoVida`; os Votos são os nós `vow_*`). O Voto é comprado entre 2 e 3 h, do nível 22 ao 30. Isso cai na janela em que a
curva de hoje achata.

| Voto (valores do protótipo) | DPS com ÷ sem | vida efetiva com ÷ sem | poder com ÷ sem | Veredito |
| --- | --- | --- | --- | --- |
| Mão Firme (Martelo) | 1,33–1,35 | 1,00 | **1,16** | bom: ganho claro, e a fraqueza só pesa para quem investe em crítico |
| Pacto de Sangue (Redemoinho) | 1,13–1,15 | 0,69–0,70 | **0,89** | ruim: a Lâmina de Brasa (marco do rank 8 do Golpe Cortante) converte metade do físico em fogo, e o ganho "mais físico" cai pela metade. Pior: o **roubo de vida do Redemoinho é 0**, porque o Abrasado dele, o Flegetonte, tem "não rouba vida" como desvantagem. O roubo em dobro não vale nada para a build a que o Voto se destina |
| Bastião (Muralha) | 0,80–0,83 | 1,09–1,29 | **0,93–1,03** | ruim: o bloqueio da Muralha já está no teto de 50% (48–52 nas 3 e 6 h). Subir o teto não adianta sem bloqueio para preencher, então só os 30% de armadura contam, e eles não pagam os 20% de velocidade |
| Estopim (explosões) | 1,00 | 0,70 | **0,84** na ficha | as cadeias chegam a 8 elos, mas o estouro ficou igual (126 com e sem). A chance de cada elo é multiplicada pelo coeficiente do anterior, então os elos depois do 4º existem mas são poucos para pesar |

**Regra proposta para os Votos (vira teste de dados na etapa 2):** na build para a qual foi feito, no nível em que é
comprado, o "e se" do poder fica entre **1,15 e 1,35**. Numa build que não investiu nele, fica **≤ 1,0** (a fraqueza
pesa). Para a regra valer, a vida efetiva da medida precisa contar o **sustento** (roubo, regeneração e vida por abate
ao longo de uma luta média). Hoje ela conta vida, defesas e poção, então todo Voto que troca poção por sustento sai
perdendo no papel. Valores ajustados (estimados pela tabela; conferir na etapa 2):

| Voto | Ganho ajustado | Fraqueza ajustada | Estimativa do "e se" |
| --- | --- | --- | --- |
| Pacto de Sangue | **40% mais dano de acerto** (de qualquer tipo, inclusive o convertido); **vida por abate em dobro e todo abate cura 1% da vida** (não depende de roubo, então funciona com o Flegetonte) | sem regeneração de vida; poções curam **30%** menos | ~1,09 sem contar o sustento (DPS 1,40 × vida 0,85); com o sustento contado, a meta é ≥ 1,15 |
| Estopim | cadeias até 8 elos; **a chance não cai pelo caminho** (o coeficiente da raiz vale para a cadeia inteira); 15% mais por elo | 30% menos vida máxima | medir pelo estouro e pelos abates/min, não pela ficha; meta: o maior estouro ≥ 1,3× o da mesma build sem Voto |
| Bastião | teto de bloqueio 75%; **+15 de bloqueio**; 30% mais armadura | **10%** menos velocidade de ataque | ~1,16 (o bloqueio sai do teto de 50% para ~65%: passa 30% menos dano; DPS 0,90 × vida ~1,5) |
| Mão Firme | sem mudança (40% mais dano de acerto) | nunca critica | 1,16 no Martelo; ~1,0 numa build de crítico (40% de chance, ×2) |
| Brasa Contida | sem mudança | sem mudança | medir na etapa 2: o estouro da suprema contra as metas da análise 4c (13 / 35 / 51–54) |

### 8c. O que falta para as 3–10 h

- **2º Voto antes do nível 100:** com ~47 pontos no nível 41, o 2º Voto (23 pontos em outro ramo) só chega por volta
  do nível 70. Uma opção é baixar o anel do Voto para 18 pontos no ramo e deixar o 2º Voto no nível ~45. É uma decisão
  de ritmo que só faz sentido com o limite de zonas da Fase 2. Fica anotada, sem mudança agora.
- **Notáveis que crescem com a build:** Hemofilia (acúmulos), Donzela de Ferro (espinhos da armadura) e Carrasco
  escalam com os itens, não com o nível. O "e se" deles entra na mesma medida na etapa 2.
- **Fora da árvore:** recombinador (frente própria), Abrasados que definem a build (F5) e o limite de zonas da versão.

## 9. O que a simulação precisa (para a etapa 2)

Nada disso está no master. O protótipo fez a versão mínima de cada item para medir.

| Peça | Onde | O quê | No protótipo |
| --- | --- | --- | --- |
| Pontos de Talento separados (D1) | `state.ts`, `game.ts` (`addXp`, `onBossKilled`, `allocNode`, `resetTree`), save | campo `talentPoints`, migração que zera a árvore | aproximado: 2 pontos por nível |
| Anel por pontos no ramo | `game.ts` (`nodeAvailability`, `refundCheck`), `classes.json → treeTiers` | contar só os pontos do ramo do nó | feito |
| `reqAny` | `schemas.ts` (`nodeDef`), `nodeAvailability` | basta um dos nós | feito |
| Voto | `schemas.ts` (`nodeDef.vow`), `stats.ts`, `skills.ts` (`hitDamage`) | "mais" e fraquezas na ficha (`HeroStats`), com o "e se" pronto para a tela | feito (4 dos 5) |
| Teto de profundidade por Voto | `triggers.ts` (`TriggerRuntime`) | `maxDepth` vem da build, não da regra global | feito |
| "Mais" por elo da cadeia | `combat.ts` (`trigPacket`) | dano × (1 + 0,15)^profundidade | feito |
| `triggerDamageInc` (stat novo) | `schemas.ts` (`STAT_KEYS`), `combat.ts` | aumenta o dano dos gatilhos | feito |
| `bleedMaxStacks` (stat novo) | `ailments.ts` | acúmulos de sangramento por build | não |
| `thornsArmorPct` (stat novo) | `stats.ts`, `combat.ts` (espinhos) | espinhos somam parte da armadura | não |
| Brasa Contida | `combat.ts` | marcas de abate, detonação na suprema, gatilhos de abate desligados | não (só estimado) |
| Prioridade do bot por rank (`"thick:2"`) | `bot.ts` (`spendSkills`), `presets.json` | o preset gasta 2 pontos e segue, como um jogador | feito |
| Sugestão para o jogador | `suggest` (usa o preset) | listas novas dos 3 presets, com o Voto de cada um | feito (`presets.json` do protótipo) |

**Testes (etapa 2):**
- **Propriedade:** nenhum nó abre sem os pontos do anel. A ordem de compra não muda o resultado. Devolver todos os
  pontos volta a ficha de antes. A profundidade nunca passa do `maxDepth` da build. Fraqueza e ganho do Voto sempre
  aparecem juntos na ficha.
- **Dados:** todo `req`/`reqAny` existe e fica no mesmo ramo com anel menor ou igual (uma sonda descartável conferiu isso
  nesta proposta, junto com os gatilhos contra o schema de hoje). Todo gatilho valida no schema. A capacidade fica entre
  170 e 200. Nenhum Voto ganha só por uma estatística que o Abrasado da mesma build zera.
- **Golden:** muda de propósito (árvore nova). O motivo vai para o `docs/DECISOES.md`.
- **Medidas:** `npm run balance` (metas de mapa e mortes), `npm run personas` (primeira hora: o primeiro notável deve
  chegar antes dos 10 min) e `scripts/escala.ts`. Também o banco "pico" com Estopim (8 elos) e todas as Insígnias de
  cadeia abaixo de 16,7 ms por quadro com a CPU 4× mais lenta (skill `game-feel`).

## 10. Riscos

- **Estopim com 8 elos** pode encher a fila de gatilhos. Os tetos por tick (48) e da fila (256) continuam valendo, mas o
  número de eventos adiados precisa ser medido no banco "pico". A arte das cadeias tem 4 cores por profundidade
  (`game-feel`: branco → âmbar → laranja → vermelho) e precisaria de mais degraus ou de ficar no vermelho do 4 em diante.
- **A Muralha pode ficar imortal:** na árvore nova a vida efetiva de referência dela passa de ~19 mil para 48–51 mil em
  10 h (2,5×), e o Bastião ajustado põe o bloqueio em ~65%. A fraqueza (10% menos velocidade) precisa custar de
  verdade. Medir as mortes, o tempo de chefe (meta 30–60 s) e o tempo de mapa (meta 2–4 min).
- **Pontos separados mexem na primeira hora:** 2 pontos por nível no começo podem acelerar demais o Pátio. Medir com
  `npm run personas` (meta do Pátio: 8–12 min).
- **A tela:** 66 nós em 17 colunas não cabem como a tela de hoje (20 nós). Sugiro três abas, uma por ramo, cada uma com
  5 colunas × 5 anéis, com os Votos embaixo e um contador "pontos neste ramo: 14/22 para o Voto". O esqueleto é da
  sessão coordenadora.
