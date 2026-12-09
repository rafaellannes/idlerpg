# Revisão das mecânicas e telas (2026-12-09)

Pedido do usuário depois de jogar: inventório feio e com sub-abas por fazer; tela de Personagem pode ficar mais
interessante; contagem de salas confusa; inimigos sempre na mesma quantidade (queria mais fortes, mais numerosos,
ondas, efeitos que crescem com a skill e progressão recompensadora); "estranho ganhar vários pontos" no primeiro
nível; tela de Skills "muito confusa"; "Equipar melhorias" não funciona; Insígnia confusa e sem efeito visível.

## Medido e já corrigido

| Ponto | O que estava errado | Correção |
| --- | --- | --- |
| Equipar melhorias | A moldura de ferro da barra ficava por cima do botão e engolia o clique (o comando funcionava). O número contava itens com seta (chegou a 56), mas o botão troca uma peça por espaço. | Botão clicável; número = espaços que mudam; passar o mouse mostra peça e ganho de cada espaço (o mesmo cálculo do comando). |
| Trilha das salas | "Você está aqui" ficava sempre no meio, em qualquer sala. | Rótulo embaixo da sala atual, ✓ nas vencidas, ☠ ou saída no fim, "Faltam X de Y inimigos nesta sala". |
| Insígnia de presente | Sorteada entre as que cabem na skill; as de conversão (Trovão, Brasa, Inverno) **reduzem** o DPS do começo em 6–11%. | Só sai uma que aumente o DPS da skill principal em ≥ 5%; o aviso diz de onde veio e onde encaixar. |
| Avisos no celular | Cobriam "Equipar melhorias", nós da árvore e campos de Opções. | Deixam o clique passar. |
| Teste visual | Não pegava controle coberto. | Confere em todo momento se cada controle visível recebe o clique. |

## Medido e ainda por fazer

- **Insígnias sem explicação**:
  - 6 das 13 não mudam o DPS que a tela mostra (Corrente, Carrasco, Impacto, Vampiro, Vastidão, Ritmo); elas
    mudam o combate de outro jeito, mas a tela não diz como;
  - nenhuma tem descrição, e a escolha é um menu com "vazio".
  - Falta: descrição com os números dos dados, de onde vem (1ª vitória no Salão, Mercador por 2.500 de ouro e
    drop raro), e o ganho na skill antes de encaixar.
- **Pontos por nível**:
  - cada nível dá 5 pontos de atributo e 1 de skill; o primeiro nível chega com 6 pontos de duas janelas ao mesmo
    tempo, contra a regra da jornada de ensinar um sistema por vez;
  - cada ponto de atributo vale pouco (+2 de vida e +0,5% de dano por Força).
  - Recomendação: 1 ponto de atributo por nível valendo 5× (como PoE, que dá 1 ponto por nível, e Grim Dawn),
    com os afixos de atributo reescalados.
  - É mudança de balanceamento e de save (migração); depende da sua decisão.
- **Herói parado avança cedo demais**:
  - no teste visual (jogador novo que não mexe em nada), a heroína chegou ao Salão no nível 3, só com a espada, e
    morreu para um Cavaleiro com o aviso "todos os checks passavam";
  - o check da zona 2 pede só 120 de vida e 0 de resistência ao frio;
  - os checks precisam refletir o perigo real, como a lição do arpg-balance.
- **Densidade de monstros**: quase não cresce.

  | Zona | Monstros por mapa (média) | Por sala |
  | --- | --- | --- |
  | 1 | ~47 | ~10 |
  | 2 | ~63 | ~14 |
  | 3 | ~81 | ~18 |
  | 4 | ~99 | ~18 |
  | 5 | ~35 + chefe | — |

  Não há ondas: tudo nasce ao entrar na sala. Há folga de desempenho: 144 fps com 12 monstros, e o pior quadro em
  CPU 4× mais lenta foi 69 ms.
  - Proposta: curva de densidade por zona (dobrar até a zona 5), ondas de reforço por sala (2ª e 3ª onda entrando
    pelas saídas), pacotes maiores e mais fortes, e efeitos da skill que crescem por rank (o rank 5 e o 10 já mudam
    o comportamento; falta o visual acompanhar).
  - Medir com o simulador antes e depois (mapas de 2–4 min, mortes ≤ 1/h no conteúdo vencido).
- **Telas** (pesquisar Ashensfall, PoE, PoE 2 e Hero Siege antes de desenhar cada uma):
  - **Skills**: hoje são menus de seleção, uma grade de nomes e a IA no meio da mesma rolagem. Proposta: barra de
    skills com ícones no alto; skill escolhida com descrição, rank, o que muda no rank 5/10 e os 2 encaixes de
    Insígnia com o efeito; árvore em nós com ícones e linhas; IA numa aba própria.
  - **Inventário**:
    - boneco com rótulos de texto e bolsa vazia sem textura; espaço vazio embaixo;
    - Materiais, Lixeira e Baú com cara de inacabados;
    - no celular, a dica do item cobre a aba do Baú.
  - **Personagem**: lista longa de números. Proposta: retrato, os 4 atributos com o efeito do próximo ponto, e os
    números principais em destaque (DPS, vida efetiva, resistências), com o resto recolhido.

## Ordem proposta

1. Skills e Insígnias: a tela que o usuário achou pior, e onde a Insígnia precisa se explicar.
2. Pontos por nível, se aprovado: 1 ponto valendo 5×.
3. Hordas, ondas, checks das zonas e efeitos por rank: progressão recompensadora.
4. Inventário: boneco, bolsa e sub-abas.
5. Personagem.

Cada passo: pesquisa nas 4 referências → plano → teste que falha → implementação → teste visual com auditoria de
controles → revisão das capturas.
