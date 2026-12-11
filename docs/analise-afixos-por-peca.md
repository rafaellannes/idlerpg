# Afixos por peça: implícito por base e panorama do pool (2026-12-10, frente F5)

Pedido: análise do teste do usuário de 2026-12-10, item 2 ("vi uma arma com resistência a fogo"). Pela regra do
panorama, um exemplo pede revisar o sistema inteiro.

## 1. O que estava errado e o que mudou

- **Causa:** o implícito era sorteado de um pool por espaço (`affixes.json → implicits`), com 1 ou 2 implícitos por peça.
  Na arma, o pool era dano físico (peso 100) e as três resistências (40 cada), então **55% das armas nasciam com uma
  resistência**. Os afixos explícitos já estavam certos: a arma nunca tinha resistência explícita.
- **Agora:** cada base tem o seu implícito, a identidade dela (`items.json → fixedImplicits`, obrigatório no zod), como
  nos jogos de referência (PoE: a base define o implícito). Só o percentil é sorteado. O pool de implícitos saiu.
- **A regra da peça é conferida nos dados:** o implícito precisa estar na lista da peça, isto é, nos stats que os afixos
  daquele espaço podem dar (`DATA.slotStats`). Uma base de arma com resistência não carrega (teste). Bases especiais (o
  anel da Ruptura) e os Abrasados têm identidade própria e ficam de fora.
- **Propriedade (fast-check, 1.500 casos):** nenhum item gerado, de qualquer base, nível, raridade e semente, tem stat fora
  da lista da peça, implícito incluído.

### Tabela das bases

| Espaço | Base (nível) → implícito |
| --- | --- |
| Arma | espada curta (1) dano físico 2–3 · machadinha (6) dano físico 3–6 · espada larga (12) crítico 16–22% · maça de guerra (18) físico 20–30% · lâmina cinérea (26) dano crítico 16–22% · machado do carrasco (34) dano físico 10–16 · lâmina do desterro (42) crítico 31–40% |
| Escudo | broquel (1) vida 3–7 · torre (12) armadura 12–18% · brasonado (24) armadura 25–39 · égide cinérea (38) vida 30–42; todos com resistência a raio |
| Elmo | capuz (1) vida 3–7 · ferro (10) armadura 7–13 · chifres (22) vida 15–24 · desterro (36) armadura 18–26%; todos com resistência a frio |
| Peitoral | túnica (1) vida 4–8 · cota (10) armadura 8–15 · couraça (22) armadura 15–22% · placa cinérea (36) vida 28–40; todos com resistência a fogo |
| Luvas | couro (1) dano físico 1–2 · manoplas (12) armadura 7–13 · com espinhos (28) dano físico 6–10; todas com resistência a raio |
| Botas | couro (1) vida 3–7 · grevas (12) armadura 7–13 · de placa (28) vida 20–30; todas com resistência a fogo |
| Cinto | corda (1) cura da poção 8–12% · couro (14) vida 15–24 · placas (30) armadura 25–39; todos com resistência a frio |
| Amuleto | osso (1) dano físico 1–2 · ônix (20) todas as resistências 5–8 · rubro (35) vida 8–12% |
| Anel | ferro (1) fogo 5–9 · prata (15) frio 12–18 · ouro (30) raio 20–26 |

A resistência das peças de armadura sobe com o nível da base: 2–5 (nível 1), 5–8 (10–14), 8–11 (22–24), 11–15 (28–30),
15–19 (36–38).

### Por que as armaduras têm dois implícitos (desvio da sugestão "armadura, evasão ou vida")

Medido antes de decidir (`systematic-debugging`). Com um implícito só de defesa por base:

- **Resistência:** o equipamento do Martelo (semente 1) tinha 5–7 fontes de resistência, contra 12–15 antes. O check de
  frio dos Círculos travava o avanço: o Martelo ficou 2 h no Círculo I, e o nível 30 passou de 3,9 para 6,4 h.
- **Dano do começo:** o sorteio antigo dava dano físico somado também em luvas, amuleto e anel. Sem ele, as personas
  ficavam repetindo o Salão no fim da 1ª hora, porque o DPS não chegava aos 70 do Círculo I. O nível da 1ª hora caiu
  de 13,5 para 11,4.

Por isso:
- cada peça de armadura tem a identidade dela e uma resistência fixa por espaço (o elemento é legível: o elmo protege do
  frio);
- luvas de couro, manoplas com espinhos e o amuleto de osso dão dano físico;
- os valores seguem o orçamento antigo (1,5 implícito por peça em média): a identidade em ~1× o implícito antigo do tier
  da base e a resistência em ~0,75×; a arma e as joias, com um implícito só, em ~1,5×.

Evasão saiu: no jogo ela vale 1–7% e, como implícito de base baixa, não fazia diferença nenhuma.

## 2. Medido (simulador, 10 h, modo versão; personas, 8 sementes)

| | Antes | Depois |
| --- | --- | --- |
| Nível 30, semente 1 (Sangue / Muralha / Martelo) | 4,48 / 4,49 / 3,90 h | 4,49 / 3,88 / 3,83 h |
| Nível 30, semente 3 | 3,85 / 4,22 / 4,01 h | 4,77 / 4,67 / 4,08 h |
| 1ª hora, parado e ativo: nível médio | 13,5 / 13,8 | 13,6 / 13,5 |
| 1ª hora: campanha vencida | aos 25 min | aos 21 min |
| 1ª hora: mortes | 0,3 / 0,1 | 0 / 0 |

O ritmo fica dentro da variação de uma semente para outra (cerca de ±0,4 h no nível 30). O Sangue da semente 1 morre um
pouco mais: 1,6 por hora, 1,0 no tier certo, contra 1,3 e 0,6 antes.

## 3. Panorama do pool explícito por peça

Chance de um item de 4 afixos no nível 44 trazer pelo menos 1 e pelo menos 2 stats que a build procura (sorteio de
verdade, `pickAffixes`, 20 mil itens por casa). Stats contados por build:
- Sangue: físico, velocidade, sangramento, roubo, crítico, área, ranks;
- Muralha: armadura, bloqueio, espinhos, dano reduzido, vida %, físico, velocidade;
- Martelo: raio somado e %, elemental %, chocar, penetração de raio, área, ranks, dano crítico.

| Espaço (afixos) | Sangue ≥1 / ≥2 | Muralha ≥1 / ≥2 | Martelo ≥1 / ≥2 | ≥1 resistência |
| --- | --- | --- | --- | --- |
| Arma (28) | 89% / 52% | 50% / 6% | 61% / 16% | 0% |
| Escudo (14) | — | 90% / 51% | — | 83% |
| Elmo (22) | 31% / 2% | 47% / 6% | 21% / 1% | 63% |
| Peitoral (16) | 16% / 0% | 78% / 31% | 16% / 0% | 73% |
| Luvas (22) | 62% / 15% | 73% / 25% | 37% / 4% | 62% |
| Botas (13) | — | 59% / 10% | — | 75% |
| Cinto (14) | — | 55% / 7% | — | 76% |
| Amuleto (41) | 59% / 15% | 31% / 3% | 51% / 11% | 52% |
| Anel (30) | 46% / 7% | 25% / 1% | 38% / 5% | 61% |

Leitura:
- **A build física acha o que quer** (arma 52% com dois stats úteis).
- **A elemental se dilui:**
  - 12 dos afixos de arma, amuleto e anel são de um elemento (somado, %, penetração e doença de fogo, frio e raio);
  - o Martelo só quer o raio;
  - uma arma traz dois stats úteis para ele só 16% das vezes, um anel 5%.
- **O amuleto (41) e o anel (30) são loteria** para qualquer build. Isso é aceitável no drop, que precisa de variedade
  para o filtro e a surpresa, mas não para uma forja que promete escolha.

### Alternativas testadas

**Afinidade de elemento.** Depois do 1º afixo de um elemento, os afixos do mesmo elemento pesam ×2 e os dos outros ×0,25.
- Armas com elementos misturados: 32% → 10%. Amuletos: 13% → 4%.
- A chance do Martelo quase não muda: arma 16% → 18%, amuleto 11% → 12%.
- As peças ficam coerentes ("uma arma de raio"), mas isso não resolve achar o que a build quer, porque só um terço das
  peças elementais sai do elemento certo.

**Cortar o pool:** tirar utilidade (ouro, achado de itens, experiência, mana) do amuleto e do anel. Daria +2 a +4 pontos
percentuais por build e tiraria escolhas que o jogador usa (achado de itens no filtro).

### Proposta

1. **O drop continua largo.** Variedade é o que faz o filtro e a surpresa valerem. Manter os pesos de hoje, com uma
   exceção: a afinidade de elemento (×2 / ×0,25) como regra de geração, porque ela deixa o item legível sem mexer no poder
   total. Fica para uma parte própria, com medição (muda os golden).
2. **A mira vem da forja, por família** (sustenta o recombinador, proposta 4b). Famílias por peça:
   - **Ataque físico:** dano somado e %, velocidade, crítico, dano crítico, sangramento, roubo;
   - **Elemento X:** somado, %, penetração e a doença do elemento; o elemento é escolhido pelo jogador;
   - **Defesa:** vida, vida %, armadura, armadura %, bloqueio, espinhos, dano reduzido, regeneração;
   - **Resistência:** fogo, frio, raio e todas;
   - **Utilidade:** atributos, mana, achado de itens e de ouro, experiência, movimento, recarga, área, ranks, poção, Fúria
     e vida por abate.

   O recombinador garante 1 afixo da família escolhida e sorteia o resto. Com a família "raio" travada numa arma, o
   Martelo vai de 16% para 100% de pelo menos 1 stat de raio, e de 16% para 43% de dois stats úteis (medido: 1 afixo de
   raio travado e 3 sorteados).
3. **Pesos por família no espaço** em vez de pesos por afixo, para quem desenhar dados novos: a família pesa e o afixo
   divide o peso dela. Quando entrar um afixo novo (por exemplo, para o Necromante), as outras famílias não ficam mais
   raras.

O número da proposta 2 é do sorteio de hoje com um afixo travado; o recombinador ainda precisa ser medido quando
existir (custo e quantos itens entram).
