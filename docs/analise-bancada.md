# Análise da bancada (2026-12-09)

Pedido do usuário: "Precisa de um rework completo na bancada, analise também." Esta análise olha as regras
(`src/sim/crafting.ts`), a tela (`src/ui/panels/bench.tsx`), as capturas no computador e no celular
(`art/raw/shots/bancada-*.png`) e as referências. A proposta no fim precisa de aprovação, porque cria
mecânicas e nomes novos.

## Como está

- **Regras:**
  - 4 receitas: Ascensão, Reforja, Polimento e Têmpera; o desmanche fica à parte;
  - custos em `economy.json`, com o ouro subindo pelo nível do item e, na Reforja, a cada uso;
  - aleatoriedade pela semente do item mais um contador de ações;
  - prévia do pool de afixos com a chance de cada tier.
- **Tela:** uma coluna longa com 5 painéis:
  - o item com as receitas e o pool;
  - os equipados;
  - a bolsa, com desmanche em lote;
  - o vendedor;
  - o Journal.

## Problemas

Tela:

1. **Fluxo invertido.** Para escolher o item é preciso rolar até a bolsa, clicar e rolar de volta. No celular a
   janela tem quatro telas de altura.
2. **Muito texto, pouca informação.**
   - o título "Bancada" aparece duas vezes;
   - as quatro receitas são cartões de texto;
   - o custo vem em letra miúda, sem ícone e sem dizer quanto o jogador tem.
3. **Sem prévia do resultado.**
   - a Têmpera não mostra o dano depois;
   - o Polimento não diz a chance de cada afixo melhorar;
   - a Reforja não mostra o que se perde.
4. **Pool de afixos escondido.** Fica num bloco fechável e aparece com `#` no lugar dos valores.
5. **Resultado sem peso.** Não há "antes → depois", ganho de DPS ou martelada. Só os afixos reaparecem.
6. **Assuntos misturados.** Vendedor, desmanche e Journal estão na mesma rolagem que a forja.

Sistema:

7. **Tudo é sorte.** Não existe ação dirigida: escolher o afixo, travar o afixo bom ou subir um tier. O jogador
   repete a Reforja sem sentir progresso. O PoE2 está indo justamente para o crafting determinístico.
8. **Ouro sobrando.** No simulador, o dreno fica entre 16% e 29% em algumas builds (meta: pelo menos 30%). A
   bancada é o lugar natural desse dreno.
9. **Sem orçamento por item.** Dá para forjar o mesmo item para sempre, o que deixa o drop novo irrelevante.
10. **Fora do idle.** A bancada não participa quando o jogo roda sozinho, embora o bot do simulador já forje os
    equipados.

## Referências (o que aproveitar)

| Jogo | Como é | O que levar |
| --- | --- | --- |
| Last Epoch (Forja) | Abre de qualquer lugar com uma tecla. O item fica no centro e cada afixo tem seu botão. Cada item tem um orçamento visível, e cada ação gasta uma parte sorteada dentro de uma faixa mostrada antes. Fragmentos dirigem o afixo. Glifos mudam o risco: um dá chance de não gastar, outro sela um afixo | Item no centro, ação na linha do afixo, orçamento por item com custo em faixa |
| Torchlight Infinite | Trava afixos e rerrola o resto. Adiciona um afixo escolhido com material raro. Cada trava encarece | Trava com custo crescente (dreno de ouro), adição dirigida |
| Path of Exile 2 (0.3) | Essências viram versão dirigida da elevação. Presságios, Fracturing e um item que prevê o resultado | Controle e prévia antes de gastar |
| Diablo 4 (Ferreiro) | Lembra a última receita. Diz claramente o limite. Perder um item bom numa ação e resets sem checkpoint geram as maiores queixas | Lembrar a última ferramenta; nenhuma ação destrói o item; avisar limites antes |
| Hero Siege | Estação de crafting com as combinações visíveis; melhoria de estrelas 0–5 (antigamente com chance de falhar) | Receitas visíveis (já temos o Journal); Têmpera sem falha (já decidido) |

## Proposta de rework

A parte da tela foi feita em 2026-12-09 e Calor, Afinar e Grampo em 2026-12-10 (ver `docs/DECISOES.md`). Faltam as ordens de forja.

### Tela (Fase 1)

- **Três áreas:**
  - à esquerda, escolher o item: equipados como um boneco pequeno e a bolsa com o filtro "dá para forjar";
  - no centro, o item grande com uma linha por afixo e as ações na própria linha;
  - à direita, as ferramentas, cada uma com o ícone do material, quanto o jogador tem, o custo e a prévia.
- **No celular:** faixa de itens no alto, o item no meio e a barra de ferramentas embaixo.
- **Prévia de cada ferramenta, calculada pelo worker:**
  - Têmpera: stats base antes → depois;
  - Polimento: chance de cada afixo melhorar;
  - Ascensão: pool e chance por tier;
  - Reforja: o que sai e o que pode entrar.
- **Resultado:**
  - comparação antes → depois, com o ganho de DPS e vida efetiva quando o item está equipado;
  - martelada na bigorna com faíscas e som;
  - afixos revelados um a um na cor do tier (já existe), com brilho no T1.
- **Abas da janela:** Forjar | Mercador | Receitas. O Journal vira uma dica "?" e o desmanche fica na bolsa (a
  Lixeira já existe).
- **Lembrar** a última ferramenta usada.

### Mecânicas dirigidas (Fase 1.5; regra nova e dados novos, nomes provisórios)

- **Calor do item (orçamento):** cada item cai com uma reserva de Calor, maior em raridade e nível maiores. Cada
  ação dirigida gasta Calor numa faixa mostrada antes. Item frio não aceita mais ação dirigida; Reforja, Polimento
  e Têmpera continuam. Isso mantém o drop novo relevante.
- **Grampo:** trava 1 afixo durante a Reforja. Custa ouro, que cresce com o número de travas e serve de dreno.
- **Afinar:** sobe 1 tier de um afixo escolhido, até o teto do nível do item, gastando Cinza, ouro e Calor.
- **Gravação:** escolher o afixo novo. Já está no design da Fase 2 e continua lá.

### Idle (automação conquistada)

- **Ordens de forja:** libera depois de 3 usos à mão. Opções:
  - temperar os equipados quando houver Cinza;
  - polir até X% do máximo, com teto de gasto.

  Sempre desligável e sempre com limite de ouro.

### Como saber que deu certo

- Dreno de ouro de pelo menos 30% em todas as builds do simulador.
- Nenhuma ação destrói ou piora o item sem aviso.
- O jogador vê a prévia antes de gastar.
- No celular, o fluxo cabe sem rolar a janela inteira.
- Testes no navegador (layout e cobertura de clique) e na vitrine (a martelada).

## Fontes

- [Icy Veins: crafting no Last Epoch](https://www.icy-veins.com/last-epoch/crafting-guide)
- [Maxroll: crafting no Last Epoch para iniciantes](https://maxroll.gg/last-epoch/resources/beginner-crafting-guide)
- [Maxroll: crafting no Torchlight Infinite](https://maxroll.gg/torchlight-infinite/resources/crafting-in-torchlight-infinite)
- [Dev blog do Torchlight Infinite: Prototype Crafting e Targeted Processing](https://www.taptap.io/br/post/5382819)
- [Mobalytics: mudanças de crafting no PoE2 0.3](https://mobalytics.gg/poe-2/guides/0-3-crafting-changes)
- [Maxroll: visão geral do crafting no PoE2](https://maxroll.gg/poe2/resources/path-of-exile-2-crafting-overview)
- [Icy Veins: interface da Têmpera no Diablo 4, Season 8](https://www.icy-veins.com/d4/news/diablo-4-season-8-ptr-ui-update-makes-tempering-easier/)
- [Fórum Blizzard: perder item bom numa ação](https://us.forums.blizzard.com/en/d4/t/bricking-items-needs-to-go/156832/140)
- [U4N: receitas de crafting do Hero Siege](https://www.u4n.com/news/hero-siege-crafting-recipes.html)
