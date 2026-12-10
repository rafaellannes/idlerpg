# Estudo: survivors, efeitos em cadeia e o Oathbrand

Pedido do usuário (2026-12-10): "Vale fazer um estudo sobre games survivors tipo Vampire Survivors, Megabonk e como isso se
relaciona com esses efeitos nos ARPGs e no nosso game". Base de números: a medição de diversão de hoje
(`docs/auditoria/2026-12-10-diversao-2/COMPARACAO.md`). Fontes no fim; as de guia de fã estão marcadas como fracas.

## 1. O que os survivors fazem bem

| Jogo | O que importa para nós |
| --- | --- |
| **Vampire Survivors** | O jogador não mira: as armas trabalham sozinhas, como no nosso idle. A diversão vem de ver a build "fechar" em poucos minutos e a tela limpar. A **evolução** é a meta do meio da partida: arma no máximo + o passivo certo + um baú de elite ou chefe. O passivo "certo" cobre a fraqueza da arma, e a dupla rende 2–3× mais. Quase toda arma tem uma evolução esperando, e saber disso segura a sessão. |
| **Megabonk** (2025) | Os itens não combinam como no VS: **somam**, como no Risk of Rain. Cada item rola a própria chance a cada golpe (veneno, raio, explosão, projétil extra), e um item que dá "uma rolagem a mais" multiplica tudo. A crítica nota que, com muitos itens, os desejados aparecem menos. Os guias acham os efeitos **ao matar** mais fracos que os **ao acertar**. A imprensa compara o jogo a um caça-níquel de piadas, e é isso que prende. |
| **Halls of Torment** | O mais perto do nosso: Diablo 2 + survivors. Itens lendários fixos (como os nossos Abrasados), escolha de traço a cada nível, bênçãos permanentes pagas com ouro entre partidas. A crítica elogia o visual retrô; as reclamações são de densidade que esconde o personagem e de dicas pouco claras. |

O padrão comum é que **o poder cresce rápido e visível, com uma meta clara no meio (evolução, item que completa a build) e
recompensa com ritual** (o baú que gira).

## 2. O problema que todos têm: clareza

- Jogadores do Halls of Torment: "a densidade de monstros mata a jogabilidade; depois de certo ponto não vejo onde meu
  personagem está". Do Vampire Survivors: uma habilidade "cobre a tela inteira e fica por cima de tudo, até do personagem".
- No **Path of Exile**, um ARPG, a mesma queixa sobre efeitos ao morrer: "tão fortes que não vejo meu personagem".
- O pedido nº 1 dos jogadores é um **controle de opacidade dos efeitos**; Soulstone Survivors e Bio Prototype já têm.
- A orientação de design é a mesma da nossa skill `game-feel`: não esconder a posição do jogador nem as ameaças, limitar a
  sobreposição, lembrar que mais partículas não deixam o golpe mais forte, e testar no pior caso de densidade e em tela pequena.

**No nosso jogo:** a vitrine mostra exatamente esse problema. A heroína some no fogo do Redemoinho, os números se amontoam e
as explosões da cadeia são anéis chapados (a F3 está na parte 7 por isso). Com o pico de vivos indo a 87–92 depois de 6 h, o
problema só cresce.

## 3. Como isso aparece nos ARPGs

Os ARPGs chegaram ao mesmo lugar por outro caminho: PoE com "explode ao morrer" e gatilhos encadeados, Last Epoch e Diablo IV
com efeitos ao matar e limpeza de tela no fim de jogo. A diferença é o tempo: no survivor a build fecha em 10–30 minutos e
acaba; no ARPG ela cresce por semanas, com itens e árvores. O Oathbrand está no meio: idle (as armas trabalham sozinhas, como
no survivor) com progressão de ARPG (Eras, Círculos, Abrasados).

## 4. O nosso jogo hoje, pelos números

| Survivor pede | Nós (master de hoje) | Leitura |
| --- | --- | --- |
| Horda densa e tela limpando | 73 abates/min aos 30–60 min, 214–248 depois de 6 h; pico de 27–29 vivos aos 30–60 min e 87–92 depois | bom |
| Abates em massa cedo | 3 momentos de 10+ abates em 1 s por mapa aos 30–60 min | bom |
| Cadeias | ~1 por mapa em 1–2 h, ~9,5 depois de 6 h | bom em número, fraco na tela |
| Build que "fecha" com uma meta clara | marcos de skill nos ranks 5 e 10, Insígnias, Abrasados | sem uma "evolução" que una as peças |
| Várias fontes de efeito somando | o estouro da Febre vira 52–67% dos lançamentos depois de 3 h | um gatilho só dominando |
| Pressão que cresce | 0–3 mortes em 10 h, poucos sustos | desafio baixo (F4 parte C) |
| Novidade constante | 0,2–0,9 novidade a cada 10 min depois de 1 h | baixa (Fase 2) |
| Recompensa com ritual | facho de luz no drop; Abrasado raro | falta o momento de abrir |

## 5. O que adotar

1. **Clareza primeiro** (já é a direção aprovada; passado às frentes):
   - um controle "Intensidade dos efeitos" nas Opções, como pedem os jogadores do gênero (F10c na tela, F3 na arena);
   - a heroína sempre por cima, com contorno quando o efeito em volta passar de um limite, e números juntos por alvo (F3, parte 7);
   - testar no pior caso de densidade (o banco "pico" e a vitrine) e em tela pequena.
2. **Variedade de gatilhos** (F4, parte C): nenhum efeito deve passar de ~40% dos lançamentos; o estouro da Febre precisa de
   concorrentes (Estopim, Insígnias de cadeia, Abrasados), no espírito do Megabonk, em que várias rolagens somam.
3. **Pressão crescente** (F4, parte C): golpes de chefe e regra por Círculo que levem a vida abaixo de 35% às vezes.
4. **Evolução de skill** (decisão do usuário, provavelmente Fase 2): skill no rank 10 + a Insígnia certa + um chefe = a skill
   evolui (efeito novo e visual novo). É a "meta do meio" do Vampire Survivors traduzida para o nosso sistema, e une marcos,
   Insígnias e chefes.
5. **Ritual do Abrasado** (pequeno, F3): o momento de achar um Abrasado com antecipação (luz juntando, som próprio), como o baú
   do survivor, mas sem sorteio escondido (contrato de `docs/retencao.md`).
6. **Escolha pequena e frequente** (Fase 2, já decidido): a bênção de 1 entre 3 por Círculo é a nossa versão da escolha de nível
   do survivor e ajuda a meta de quem decide (D2), que ficou em +4,9% contra +15%.

## 5b. Pilar decidido pelo usuário

"É satisfatório a build explodindo a tela assim, é uma meta do nosso game" (2026-12-10). O estouro em massa é o momento
que os survivors vendem; para nós, ele precisa ser um evento visual próprio, grande e legível, que cresce com a build.

## 6. O que não copiar

- Controle manual e mira: somos idle; a diversão é ver a build trabalhar.
- Partida curta que zera tudo: a nossa progressão é a Era, de semanas.
- Caça-níquel com sorteio escondido: o contrato ético de `docs/retencao.md` pede chance à vista e proteção contra azar.
- Densidade sem teto: todo aumento de horda vem com o banco "pico" (1% pior ≥ 60 fps com CPU 4×).

## Fontes

- Vampire Survivors: [Epic Games Store, como o jogo criou o gênero](https://store.epicgames.com/news/vampire-survivors-built-genre-autoshooter-bullet-heaven?lang=it); [Digital Trends, guia de evoluções](https://digitaltrends.com/gaming/vampire-survivors-evolution-guide/?rand=12284); [Android Police, evoluções](https://www.androidpolice.com/vampire-survivors-weapon-evolution-guide/) (guia de fã).
- Megabonk: [Destructoid, review](https://www.destructoid.com/reviews/megabonk-review-an-absurd-charming-yet-potent-evolution-of-the-survivors-like-formula/); [PC Gamer, review](https://pcgamer.com/games/roguelike/megabonk-review); [PC Gamer, "caça-níquel de piadas"](https://www.pcgamer.com/games/roguelike/a-slot-machine-for-gags-disguised-as-a-vampire-survivors-like-is-taking-over-steam-and-im-just-as-addicted-to-pulling-the-lever-as-the-other-90k-people-playing-it); [GamerBlurb, procs](https://gamerblurb.com/articles/megabonk-proc-guide-how-proc-chance-works) e [acúmulo](https://gamerblurb.com/articles/megabonk-do-items-stack-full-guide) (guias de fã); [DiGRA, Felczak](https://dl.digra.org/index.php/dl/article/download/2981/2965/3024).
- Halls of Torment: [PC Gamer, review](https://www.pcgamer.com/au/games/action/halls-of-torment-review/); [Dread Central](https://www.dreadcentral.com/news/492975/ultra-indie-spotlight-sunday-halls-of-torment/); [Steam](https://store.steampowered.com/app/2218750); [discussão sobre densidade](https://steamcommunity.com/app/2218750/discussions/0/3801652929323026410).
- Clareza: [fórum do Path of Exile, efeitos ao morrer](https://www.pathofexile.com/forum/view-thread/3638737); [discussão do Vampire Survivors](https://steamcommunity.com/app/1794680/discussions/0/4631482569784862180); [Practical Game Design, clareza visual](https://www.safaribooksonline.com/library/view/practical-game-design/9781787121799/70f58e7c-c175-4440-9fbd-699d3929eb16.xhtml); [guia de ataques automáticos](https://www.seeles.ai/resources/blogs/how-to-build-automatic-attacks-for-an-original-game-inspired-by-vampire-survivors-with-ai) (blog, fraco).
