# Análise: classes novas (2026-12-11)

Pedido do usuário: "Faça analise parecida para adicionar outras classes no jogo, precisa ver de forma completa, skills,
efeitos, itens e etc".

O design previa 4 classes para a Fase 2 (`docs/design.md`, "Classes e skills", linhas 387–443): Guerreiro (feito),
Caçador, Mago e Necromante, cada uma com uma mecânica-assinatura e duas especializações no nível 30. Esta análise mede o
quanto o código está pronto para isso, lista **tudo** que uma classe nova exige e propõe as três classes em detalhe. O Necromante saiu (lacaios ficam para depois) e entrou o Flagelante.
Nada aqui entra antes da revisão da Fase 1.

## 1. Como está hoje (medido no master fb397b5)

| Peça | Hoje | Pronto para várias classes? |
|---|---|---|
| Classes em `classes.json` | 1 (Guerreiro, recurso Fúria) | A lista já é um array e o personagem guarda `classId` |
| Skills | 12 (3 por vaga: principal, área, buff, suprema), ranks com escolhas nos ranks 2, 4… | Sim, por dados |
| Formas de skill (`SKILL_SHAPES`) | 8: melee, nova, wave, buff, aura, slam, projectile, leap | **Não**: faltam corrente, feixe, chão que queima, armadilha, torreta, lacaio, canalizar |
| Árvore de talentos | 20 nós em 3 ramos (a F11 aumenta, com Votos) | Por classe nos dados |
| Recurso | Fúria | **Não**: `fury` aparece em `combat.ts` e em mais 95 lugares (snapshot, HUD, telas, santuário) |
| Novo personagem | Sempre `classes[0]` (`game.ts`, linha 1513) | **Não**: falta escolher a classe |
| Presets de build | 3, todos do Guerreiro (`presets.json`, já com `classId`) | Sim |
| Bases de item | 35; armas só espada, machado e maça, mais escudos | **Não**: sem arco, cajado, varinha ou foco |
| Afixos | 52 estatísticas, quase todas de ataque | **Não**: faltam dano de feitiço, velocidade de conjuração, projéteis, lacaios, armadilhas; `furyOnHit` é do Guerreiro e cai para todos |
| Únicos | 8, todos pensados para o Guerreiro | 2–3 novos por classe |
| Insígnias | 17, encaixe por tags e formas | Sim pela regra, mas faltam as tags `spell`, `minion`, `trap`, `chain` |
| Gatilhos | 7 efeitos, incluindo `summon` (lâmina errante, máximo de 6) | Já existe a base de "invocação temporária" |
| Arte da heroína | 1 sprite (`heroi.png`), 12 ícones de skill | Cada classe precisa do seu |

Conclusão: **os dados já aceitam várias classes; a simulação e a tela, não.** Antes de qualquer classe nova vem uma etapa
de preparação (seção 3).

## 2. O que uma classe nova exige, por completo

A lista para conferir cada classe. Cada linha é uma tarefa com teste.

| Área | O que fazer | Quem (frente) |
|---|---|---|
| **Identidade** | Fantasia em uma frase, atributo principal, mecânica-assinatura, fraqueza visível, como a IA joga (perto, longe, atrás dos lacaios) | Coordenação + usuário |
| **Recurso e assinatura** | Recurso nos dados (ganho por acerto, abate, conjuração; perda; teto), regra da assinatura, cor e barra no HUD | Simulação + tela |
| **Skills** | 12 (3 por vaga), cada uma com função na IA (limpar, alvo único, sobreviver), tags, forma, ranks com escolha e mudança nos ranks 5 e 10 | Simulação + dados |
| **Formas novas** | As que a classe precisa e não existem (seção 4) | Simulação + render |
| **Árvore de talentos** | 3 ramos, nós no padrão da F11, gatilho cedo no 4º ponto, Votos que conversam com a assinatura | Dados + balanceamento |
| **Especializações** | 2 no nível 30, cada uma muda o jeito de jogar (não só números) | Dados + tela |
| **Itens** | Bases de arma da classe, implícitos, peso no drop (loot inteligente), afixos novos e afixos que só caem para quem usa | Dados + balanceamento |
| **Únicos (Abrasados)** | 2–3 por classe, cada um mudando uma skill ou a assinatura, primeiro único garantido no Círculo I | Dados + arte |
| **Insígnias** | Conferir o encaixe das 17 nas skills novas (o "não faria nada não encaixa"); 2–4 Insígnias novas por classe | Simulação (F13) |
| **Gatilhos e cadeias** | Ligar a assinatura às cadeias (ex.: lacaio que morre explode), respeitando os tetos de `triggers.json` | Simulação + efeitos |
| **Presets e simulador** | 3 builds por classe no `presets.json`, o bot jogando cada uma, `npm run balance` e personas por classe | Balanceamento |
| **Metas** | As mesmas do jogo (comum 0,5–1 s ou 0,35–1 s para limpeza, raro 5–8 s, chefe 30–60 s, mortes) para as 3 builds | Balanceamento |
| **Arte do herói** | Sprite com andar, ataque e conjuração em 8 direções (ou 4 espelhadas), retrato, cor da classe | Arte (F8) |
| **Arte das skills** | 12 ícones de skill, ~46 ícones de talento, efeito de cada skill (projétil, impacto, área), lacaios e armadilhas | Arte (F8) + efeitos (F3) |
| **Som** | Ataque, conjuração, impacto por elemento, invocação | Efeitos |
| **Telas** | Escolha de classe na abertura, Heróis, HUD com o recurso, Skills e Talentos com o layout da classe | Interface (F10) |
| **Textos** | Nomes, descrições, dicas de primeira vez do recurso; nada de nome de PoE ou Hero Siege | Interface + coordenação |
| **Jornada** | O tutorial ensina o recurso da classe na hora certa (`docs/jornada-progressiva.md`) | Economia (F1) |
| **Save** | Migração (o personagem antigo continua Guerreiro) | Plataforma |
| **Testes** | Determinismo, golden do simulador por classe, propriedades com fast-check para as formas novas, navegador com as telas | Todas |
| **Online (Fase 3)** | Ladder e Liça por classe | Depois |

## 3. Preparação: tirar o Guerreiro do motor (antes de qualquer classe)

1. **Recurso genérico nos dados**: `resource: { id, max, gainOnHit, gainOnKill, gainOnCast, decay, ... }` no lugar de
   `furyMax`, `furyDecay`, `furyGain`, `furyMin`, `furyFill`. A Fúria vira um caso desses dados. Os 95 usos de
   `fury`/`warrior` no código passam por esse recurso.
2. **Escolha de classe** ao criar o herói (hoje sempre `classes[0]`), com comando tipado e teste.
3. **Afixo com dono**: afixos como `furyOnHit` ganham `classes: [...]` e só rolam para a classe que usa.
4. **Bases com tipo de arma** (`weaponType`: espada, machado, maça, arco, cajado, varinha, foco) e skills com requisito de
   arma quando faz sentido (flecha pede arco; feitiço não pede nada).
5. **Loot inteligente**: o peso do drop puxa para as armas da classe ativa (por exemplo, 70%). Num idle, item que ninguém
   pode usar é lixo que enche a bolsa.
6. **Regressão**: o Guerreiro tem de dar exatamente o mesmo resultado antes e depois (golden do simulador e determinismo).

Essa etapa não muda nada para o jogador e destrava as três classes.

## 4. Formas e sistemas novos (o que falta no motor)

| Forma ou sistema | Usado por | Custo | Cuidado |
|---|---|---|---|
| **Corrente** (salta entre alvos) | Mago (raio), Insígnia Corrente | Médio | Já existe a cadeia de gatilhos; reaproveitar o "mesmo alvo uma vez por cadeia" |
| **Chão que queima** (área que fica) | Mago (fogo), Flagelante (chão consagrado) | Médio | O chefe já tem `pools`; inverter quem sofre |
| **Projétil que perfura ou se divide** | Caçador, Mago (gelo) | Baixo | O `projectile` já existe |
| **Armadilha** (entidade parada que dispara) | Caçador | Médio | Vida curta e teto por herói |
| **Torreta** (entidade parada que atira) | Depois, com os lacaios | — | É um lacaio sem andar; sai do Caçador por enquanto |
| **Lacaios** (aliados com IA, vida e alvo) | Depois (seção 9) | **Alto** | A simulação hoje é um herói contra monstros. Precisa de alvo, vida, morte, escala por nível, teto e leitura na tela |
| **IA à distância** (manter distância) | Caçador, Mago | Médio | Sem mobilidade controlada pelo jogador (regra do design): a IA recua sozinha |
| **Chuva** (impactos espalhados numa área, com aviso) | Mago (Tempestade), Caçador | Baixo | O chefe já tem `rain`; inverter quem sofre |
| **Feitiço** (tag `spell`, velocidade de conjuração) | Mago | Baixo | Afixos e Insígnias por tag já funcionam assim |

Lição das referências sobre lacaios: no PoE 2 o teto é por tipo de lacaio (255), e o que trava o jogo é a quantidade na
tela, não a regra ([PC Gamer](https://www.pcgamer.com/games/rpg/path-of-exile-2-players-broke-the-game-by-summoning-2-000-skeletons-and-then-lured-unsuspecting-players-into-the-ultimate-frame-rate-shredder/),
[fórum do PoE](https://pathofexile.com/forum/view-thread/3634205)). Jogadores também reclamam de lacaio lento para
trocar de alvo e que fica para trás ([fórum do PoE](https://fr.pathofexile.com/forum/view-thread/3898416)). Para nós:
**teto baixo (6–8 lacaios), lacaio forte em vez de muitos fracos, troca de alvo rápida, e o bench "pico" com lacaios
abaixo de 16,7 ms por quadro.**

## 5. As três classes, em detalhe

Os nomes das skills são propostas, em português e originais; o usuário escolhe. Os de classe e especialização vêm do
design.

### Mago (INT) — Carga Arcana

- **Fantasia**: poder elemental crescente; quanto mais conjura sem parar, mais forte fica.
- **Assinatura**: cada feitiço dá 1 Carga (até 5); cada Carga dá mais dano e custa mais mana. Ficar sem mana zera as
  Cargas. Decisão real: gastar ou segurar.
- **IA**: fica a meia distância; recua quando cercado.
- **Fraqueza**: pouca vida; sofre com monstro rápido que chega perto.
- **Especializações**: Piromante (fogo, queimadura, chão que queima) e Tempestade (raio em corrente, choque).

| Vaga | Skills | Formas |
|---|---|---|
| Principal | Dardo de Brasa (projétil de fogo); Raio em Corrente (salta 3 alvos); Lança de Gelo (perfura e congela) | projectile, chain, projectile |
| Área | Nova Gélida; Coluna de Fogo (chão que queima); Campo Estático (choca quem fica dentro) | nova, ground, ground |
| Buff/aura | Aura de Brasas (queima em volta, base do preset "Aura de Brasas"); Fluxo Arcano (mana e conjuração); Manto de Gelo (armadura que congela quem bate) | aura, buff, buff |
| Suprema | Meteoro (impacto atrasado com aviso); Tempestade (raios aleatórios por 6 s); Inverno Eterno (congela a tela) | slam, rain, nova |

- **Itens**: cajado (2 mãos, mais dano de feitiço), varinha + foco (1 mão + mão secundária); afixos `spellInc`,
  `castSpeedInc`, `manaCostRed`, por elemento já existem.
- **Votos que combinam**: Eco (repetir feitiço), Escudo Arcano (dano na mana).
- **Efeitos**: cada elemento com a sua leitura (fogo laranja e brasas, frio azul e estilhaços, raio branco e ciano), o
  número fica mais quente com as Cargas, a barra de Cargas brilha na 5ª.
- **Presets**: Meteoro Contínuo, Tempestade em Corrente, Aura de Brasas (do design).

### Caçador (DES) — Foco

Arco e adagas na mesma classe (usuário, 2026-12-11: "adicione arqueiros/adagas também"). As duas especializações viram
as duas armas: quem gosta de distância vai de arco, quem gosta de entrar e sair rápido vai de adagas. As armadilhas
ficam com as adagas (emboscada).

- **Fantasia**: precisão; nunca erra o que importa, de longe ou de perto.
- **Assinatura**: o Foco enche a cada ataque. Cheio, o próximo golpe é crítico garantido: no arco, a flecha atravessa
  tudo; nas adagas, o golpe aplica todo o veneno de uma vez. Uma regra só, dois "momentos" diferentes.
- **IA**: com arco, mantém distância e se reposiciona; com adagas, entra, golpeia e recua (sem mobilidade controlada
  pelo jogador: a IA decide).
- **Fraqueza**: pouca vida e pouca defesa. O arco sofre com monstro que chega perto; as adagas sofrem com dano em área
  e com chefe imune a veneno.
- **Especializações**:
  - **Atirador** (arco): projéteis múltiplos, perfurar, crítico.
  - **Emboscador** (adagas): veneno que acumula, armadilhas, golpes rápidos pelas costas.
- **Skills**: 12, como nas outras classes. A vaga principal tem uma de arco, uma de adaga e uma que serve às duas; as
  outras vagas misturam. Skill de flecha pede arco; skill de adaga pede adaga; as armadilhas não pedem arma.

| Vaga | Skills | Formas |
|---|---|---|
| Principal | Flecha Certeira (arco, alvo único, a que mais usa o Foco); Golpe Duplo (adagas, dois golpes rápidos que aplicam veneno); Leque (arco: 3 flechas; adagas: 3 facas arremessadas) | projectile, melee, projectile |
| Área | Chuva de Flechas (arco, área no chão com aviso); Armadilha de Estilhaços; Rodopio de Lâminas (adagas, corta em volta e recua) | rain, trap, nova |
| Buff/aura | Olho Atento (crítico); Armadilha de Rede (prende o grupo por 2 s); Lâminas Envenenadas (mais veneno por golpe) | buff, trap, buff |
| Suprema | Tempestade de Flechas (arco); Campo Minado (6 armadilhas de uma vez); Marca da Presa (o chefe marcado recebe mais dano, as duas armas) | rain, trap, buff |

- **Sistemas novos**:
  - **Veneno**: estado novo que acumula (várias cargas, cada uma com duração própria), ao lado de sangramento,
    queimadura, choque e congelamento. Com teto de cargas por monstro e o número de dano agrupado por tique, para não
    encher a tela.
  - **Duas armas na mão**: adaga na mão principal e adaga na secundária, golpes alternados. Se ficar caro, a mão
    secundária vira "lâmina de arremesso" (implícito de veneno), sem alternar golpes.
- **Itens**: arco (2 mãos) e aljava (mão secundária com implícito de projétil); adaga (1 mão, crítico alto) e adaga
  secundária ou lâmina de arremesso. Afixos `projectileCount` (raro, alto tier), `projectileSpeedInc`, `poisonChance`,
  `poisonDamageInc`, `trapDamageInc`, `trapCdr`.
- **Votos que combinam**: Mão Firme (sem crítico: conflito proposital com o Foco, para o Emboscador de veneno e
  armadilha), Eco.
- **Insígnias**: veneno ganha lugar nas Insígnias (uma de veneno como o Sangramento, e o Estopim pode estourar
  venenos); conferir as regras de encaixe para `dagger` e `trap`.
- **Efeitos**: rastro curto em cada flecha; adaga com corte rápido e gotas verdes; o golpe com Foco cheio tem som e
  brilho próprios; veneno como nuvem verde fina sobre o monstro, mais densa com mais cargas; armadilha visível no chão
  antes de explodir.
- **Presets**:
  - **Chuva de Flechas** (Atirador): forte em limpar rápido, fraco em pouca vida.
  - **Veneno Rápido** (Emboscador): Golpe Duplo + Lâminas Envenenadas; forte em chefe, fraco em dano em área.
  - **Campo Minado** (Emboscador): armadilhas; forte em chefe parado, fraco em monstro rápido.
  - A Armadilha Gélida entra como variante do Campo Minado (conversão em frio pela Insígnia).

### Flagelante (FOR/INT) — Culpa

Troca do Necromante (usuário, 2026-12-11: "Pode deixar lacaios para depois, pensa em outra"). O Necromante e qualquer
classe com lacaios ficam para depois (seção 9). O Flagelante não cria entidade nova: usa só formas que o Mago e o
Guerreiro já trazem.

- **Fantasia**: o cavaleiro que transforma a própria dor em fogo sagrado. Combina com o tom do jogo (Votos, cavalaria,
  Círculos Infernais).
- **Assinatura**: cada golpe recebido dá Culpa (até 100); a Culpa alimenta as skills de fogo e as curas. Quanto mais
  apanha, mais forte bate. Num idle isso é ótimo: não depende de a IA acertar o momento, depende de estar no meio da luta.
- **IA**: corpo a corpo, entra no meio do grupo de propósito (o contrário do Mago e do Caçador).
- **Fraqueza**: sem apanhar, sem Culpa. Chefe que bate pouco e forte, ou monstro que foge, deixa a classe lenta. A
  limpeza também é mais lenta que a do Guerreiro de Redemoinho.
- **Especializações**:
  - **Mártir**: vida como recurso, devolve dano a quem bate (espinhos e retaliação), cura com a Culpa.
  - **Purificador**: fogo em área, chão consagrado que queima monstros e cura o herói.

| Vaga | Skills | Formas |
|---|---|---|
| Principal | Golpe Penitente (corpo a corpo que gasta Culpa para dano extra de fogo); Lâmina Incandescente (converte parte do dano em fogo); Açoite (corrente curta de fogo que salta 2 alvos) | melee, melee, chain |
| Área | Chão Consagrado (chão que queima monstros e cura o herói); Expiação (nova que solta toda a Culpa); Martelo da Sentença (pancada com aviso) | ground, nova, slam |
| Buff/aura | Cilício (mais dano recebido e muito mais Culpa: escolha de risco); Aura de Fervor (fogo em volta); Voto de Dor (retaliação: quem bate leva dano) | buff, aura, buff |
| Suprema | Juízo (coluna de fogo no maior grupo); Absolvição (cura grande proporcional à Culpa); Fogueira (vira uma tocha viva por 8 s: aura enorme, sem cura) | slam, buff, aura |

- **Sistemas novos**: só o gatilho "ao ser atingido" (`struck`) e o recurso que enche com dano recebido. Os espinhos
  (`thorns`) e a retaliação (`reflect`) já existem nos dados de gatilho com coeficiente 0, prontos para ganhar valor.
- **Itens**: maça e martelo (já existem), mangual (novo, 1 mão) e relicário (mão secundária com implícito de Culpa);
  afixos `culpaOnHitTaken`, `thornsInc`, `fireInc` (já existe), `healOnCulpaSpent`.
- **Votos que combinam**: Pacto de Sangue (Mártir), Bastião (bloquear também dá Culpa? decidir no balanceamento).
- **Efeitos**: a barra de Culpa enche em vermelho-brasa a cada golpe recebido (o jogador vê a dor virando poder), a
  Expiação é o "momento" da classe: estouro grande com o número mais quente; chão consagrado com brasas douradas, bem
  diferente do fogo laranja do Mago.
- **Presets**:
  - **Mártir de Espinhos**: Voto de Dor + Cilício + Pacto de Sangue. Forte em sobreviver; fraco em limpar.
  - **Chão Ardente**: Chão Consagrado + Aura de Fervor. Forte em limpar parado; fraco em chefe que se move.
  - **Juízo Final**: Expiação + Juízo, acumula e solta. Forte em chefe; fraco em mapas com poucos monstros.
- **Cuidado**: o Cilício do Penitente (único de cinto do Guerreiro) tem tema parecido. Ou ele passa a ser do Flagelante,
  ou muda de nome, para não confundir.

## 6. Ordem e custo

| Ordem | Classe | Por quê | Sistemas novos | Tamanho relativo |
|---|---|---|---|---|
| 0 | Preparação (seção 3) | Destrava tudo; o Guerreiro não muda | Recurso genérico, escolha de classe, tipo de arma, afixo com dono, loot inteligente | Médio |
| 1 | **Mago** | Reaproveita projétil, elementos, conversões das Insígnias e cadeias de gatilho | Corrente, chão que queima, tag de feitiço, IA à distância | Médio |
| 2 | Caçador | Reaproveita a IA à distância do Mago | Armadilha, projétil múltiplo, veneno, duas armas na mão | Médio-alto |
| 3 | Flagelante | Reaproveita o corpo a corpo do Guerreiro e o chão que queima do Mago | Gatilho "ao ser atingido", recurso que enche com dano recebido | Baixo-médio |

Arte é o maior custo de cada classe (sprite com animações, 12 ícones de skill, ~46 de talento, efeitos). O caminho
barato é o FLUX local da F8; o PixelLab só com a sua aprovação, como já é regra.

O design também diz que, depois do lançamento, entra no máximo uma classe ou especialização por temporada: as três
classes são da Fase 2, e as seguintes viram conteúdo de Era.

## 7. Riscos

- **Equilíbrio entre classes**: cada classe tem 3 presets no simulador; nenhuma pode ficar fora das metas. O Guerreiro
  hoje é a régua.
- **Insígnias**: cada Insígnia precisa de uma regra clara de encaixe para as formas novas (ex.: Corrente não encaixa em
  quem já salta).
- **Leitura na tela**: três classes com projéteis e lacaios deixam a arena mais cheia; a regra da heroína sempre
  achável vale para todas.
- **Nomes**: conferir cada nome novo contra o glossário (nada de PoE, Hero Siege nem Ashensfall).

## 9. Depois: lacaios

Lacaios, torretas e cadáveres ficam para uma etapa própria, depois das três classes. Quando vierem, destravam o
Necromante (Almas; Mestre dos Ossos e Ceifador de Sangue, como no design) e as torretas do Caçador. O que vale guardar
desde já: teto baixo (6–8), lacaio forte em vez de muitos fracos, troca de alvo rápida e o bench "pico" com lacaios
abaixo de 16,7 ms por quadro (lições do PoE 2 na seção 4).

## 8. Perguntas para o usuário

1. A ordem Mago → Caçador → Flagelante está boa? (O Flagelante é o mais barato dos três; pode vir em segundo.)
   O Flagelante foi aprovado (usuário, 2026-12-11: "Apoio esse").
2. As assinaturas (Carga Arcana, Foco, Culpa) e as especializações do design continuam valendo?
3. Cada classe com herói próprio (sprite e nome) ou a mesma heroína trocando de equipamento?

Fontes: [Maxroll](https://maxroll.gg/last-epoch/resources/passives-and-skills) e
[ExitLag](https://www.exitlag.com/blog/last-epoch-classes/) (Last Epoch: 5 classes, 3 maestrias cada, árvore por
maestria), além das referências já citadas em `docs/design.md`.
