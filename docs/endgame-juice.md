# Endgame com "juice": escalar a build até limpar a tela (2026-12-09)

Pedido do usuário: "é muito satisfatório e recompensador fazer um progresso, ter a possibilidade de enfrentar
diversos inimigos e escalar a build para limpar a tela toda, é o efeito endgame do jogo, fazer uma build e mapas bem
juiced, por isso já temos que ter alguma ideia." Esta análise define o laço do endgame e o que entra agora.

**Quando:** mais para o fim do jogo (decisão do usuário em 2026-12-09). Não é prioridade agora; este documento
guarda a ideia e as mecânicas estruturadas para quando a etapa chegar.

## O laço que se quer

Build mais forte → mapas mais carregados (mais monstros, raros e ondas) → mais loot e XP → build mais forte. O
prazer está em dois momentos que se alternam:

- **tensão:** o mapa novo aperta;
- **domínio:** a build cresce e a sala inteira morre junta.

O Vampire Survivors é o exemplo mais estudado dessa alternância: períodos de domínio seguidos de ondas maiores, com
a sensação de competência crescendo e nenhuma partida "perdida".

## Como está hoje

- **Densidade:**
  - Pátio: 3–4 grupos de 2–4 monstros por sala, sem ondas;
  - zona 4: 3–5 grupos de 3–6, com 1–2 ondas;
  - Círculo III: 4–6 grupos de 4–7, mais 1 grupo e mais 1 onda, com +45% de quantidade e +60% de raridade;
  - cabem 256 monstros por sala na simulação.
- **Juice que o jogador controla:** nenhum além de escolher o Círculo. O Selo de Mapa (modificadores) e a Carta das
  Cinzas (mapa de mapas) estão na Fase 2; a Espiral (masmorra infinita) também.
- **Limpeza da build:**
  - área por afixo (2 afixos) e por Insígnia; corrente (Insígnia); perfuração (1 skill);
  - nenhum efeito "ao matar" em cadeia (explosão, doença que se espalha);
  - a build cresce em DPS, mas a forma de matar quase não muda.
- **Sinais de poder na tela:** já existem contador de sequência de abates, hit stop na morte do chefe e números de
  dano. Faltam:
  - o momento "a sala morreu junta";
  - um painel que mostre a build ficando mais rápida.
- **Simulador:** 4.000 a 6.200 abates por hora, mapas de 110 a 140 s, Círculo III em 10 h.

## Referências

| Jogo | Como faz | O que levar |
| --- | --- | --- |
| Path of Exile (juicing) | O jogador deixa o mapa mais difícil e mais rico: mais densidade, mecânicas extras e mais drop, com escaravelhos e modificadores. O apelo é eficiência, desafio e otimizar a build | Juice como escolha do jogador, com recompensa mostrada antes de entrar |
| Last Epoch (Monólitos) | Corrupção sobe a dificuldade e a recompensa sem teto. A Teia de Ecos mostra os modificadores de cada eco | Um número que sobe para sempre e mede a build |
| Hero Siege | Zonas Satânicas escalam a vida dos monstros por subdificuldade, com bônus de achado; o Wormhole é uma escada competitiva; a Season 11 traz atlas infinito | Escala por degraus com bônus visível |
| Torchlight Infinite | Netherrealm por Timemarks: degraus de endgame com drops melhores no alto | Degraus claros e farm alvo |
| Vampire Survivors | Alternância domínio/tensão; competência e autonomia; ataques automáticos, então o prazer vem dos upgrades | No idle, o prazer é ver o upgrade mudar a tela |
| "Juice it or lose it" (Jonasson e Purho, 2012) | Retorno exagerado a cada ação: tremida, partículas, som, pausa curta | Exagerar só o que importa: a sala inteira morrendo |

## Proposta (ordem sugerida)

1. **Fervor do mapa (Fase 1, sem item novo; nome provisório):**
   - um seletor de 0 a 10 na janela Mapas;
   - cada ponto aumenta a densidade (grupos e tamanho), soma 1 raro a cada 2 pontos e 1 onda a cada 3, e aumenta
     quantidade, raridade e XP, tudo em `zones.json`;
   - o modo automático sobe o Fervor sozinho até o mais alto em que a build passa nos checks, e o recuo por mortes
     (que já existe) desce um ponto;
   - é o "juice" possível já, antes do Selo de Mapa, e mede a build com um número que só cresce.
2. **Força da build visível:** painel com tempo médio para limpar a sala, abates por minuto, maior sequência e
   recorde de Fervor por Círculo, com gráfico das últimas horas (a telemetria local já existe).
3. **Sensação de limpar a tela:**
   - sequência de abates grande na tela ("x87");
   - estouro em cadeia quando muitos morrem juntos;
   - loot e moedas voando juntos para a heroína;
   - a câmera recua um pouco em sala lotada e há pausa curta no abate múltiplo grande;
   - tudo desligável em "Reduzir tremidas e flashes".
4. **Ferramentas de limpeza na build:** notáveis e Insígnias "ao matar":
   - explosão de cadáver em brasa;
   - doença que se espalha;
   - Fúria ao matar.

   Mais área por rank e afixos raros de área e corrente. A build passa de "mata um a um" para "a sala morre junta",
   que é a promessa do endgame.
5. **Fase 2 (precisa da revisão da Fase 1):**
   - Selo de Mapa, com modificadores escolhidos, positivos e negativos;
   - Carta das Cinzas;
   - Espiral infinita com recorde local, a profundidade sem teto como a Corrupção do Last Epoch.

## Desempenho

- Teste de carga no navegador: sala com 150 monstros e todos os efeitos a 60 fps. Medir no computador e com CPU 4×
  mais lenta (celular médio).
- A vitrine de efeitos (`tests/browser/fx.test.ts`) ganha a cena "sala lotada" e falha se a arena der erro.

## Contrato ético

- Juice é escolha do jogador, nunca obrigação. O modo automático só sobe até onde a build aguenta.
- Recompensa mostrada antes de entrar.
- Sem cronômetro de FOMO e sem pressa artificial.

## Fontes

- [The Conversation: Vampire Survivors e a psicologia do jogo](https://theconversation.com/vampire-survivors-how-developers-used-gambling-psychology-to-create-a-bafta-winning-game-203613)
- [SI: por que Vampire Survivors satisfaz](https://videogames.si.com/features/vampire-survivors-satisfying-good)
- [Maxroll: escaravelhos no PoE](https://maxroll.gg/poe/resources/scarabs)
- [Esports Edition: juice no PoE](https://esportsedition.com/featured/poe-juice)
- [Icy Veins: Empowered Monoliths no Last Epoch](https://www.icy-veins.com/last-epoch/empowered-monolith-of-fate-overview-for-last-epoch)
- [Maxroll: Monólitos no Last Epoch](https://maxroll.gg/last-epoch/monolith/beginner-guide)
- [Planilha de mudanças do Hero Siege (Zonas Satânicas)](https://docs.google.com/spreadsheets/d/1xqcx3A83f7S37XAHMGFNF8TzZFHaE-dTVBav8LZRn-w/edit)
- [jeu.video: Hero Siege Season 11, atlas infinito](https://jeu.video/en/article/hero-siege-season-11-free-hideouts-infinite-atlas)
- [Maxroll: Netherrealm no Torchlight Infinite](https://maxroll.gg/torchlight-infinite/resources/progressing-the-netherrealm)
