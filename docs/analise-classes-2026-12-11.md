# Análise: classes novas (2026-12-11)

Pedido do usuário: "Faça analise parecida para adicionar outras classes no jogo, precisa ver de forma completa, skills,
efeitos, itens e etc".

O design já prevê 4 classes para a Fase 2 (`docs/design.md`, "Classes e skills", linhas 387–443): Guerreiro (feito),
Caçador, Mago e Necromante, cada uma com uma mecânica-assinatura e duas especializações no nível 30. Esta análise mede o
quanto o código está pronto para isso, lista **tudo** que uma classe nova exige e propõe as três classes em detalhe.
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
| **Chão que queima** (área que fica) | Mago (fogo), Necromante (nuvem) | Médio | O chefe já tem `pools`; inverter quem sofre |
| **Projétil que perfura ou se divide** | Caçador, Mago (gelo), Necromante (osso) | Baixo | O `projectile` já existe |
| **Armadilha** (entidade parada que dispara) | Caçador | Médio | Vida curta e teto por herói |
| **Torreta** (entidade parada que atira) | Caçador | Médio | É um lacaio sem andar: fazer depois dos lacaios ou junto |
| **Lacaios** (aliados com IA, vida e alvo) | Necromante (e torreta) | **Alto** | A simulação hoje é um herói contra monstros. Precisa de alvo, vida, morte, escala por nível, teto e leitura na tela |
| **Cadáveres** (corpo que vira recurso) | Necromante | Médio | O corpo já fica 1–2 s na tela; precisa existir na simulação |
| **IA à distância** (manter distância) | Caçador, Mago | Médio | Sem mobilidade controlada pelo jogador (regra do design): a IA recua sozinha |
| **Chuva** (impactos espalhados numa área, com aviso) | Mago (Tempestade), Caçador | Baixo | O chefe já tem `rain`; inverter quem sofre |
| **Feitiço** (tag `spell`, velocidade de conjuração) | Mago, Necromante | Baixo | Afixos e Insígnias por tag já funcionam assim |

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

- **Fantasia**: precisão; nunca erra o que importa.
- **Assinatura**: o Foco enche a cada ataque; cheio, o próximo tiro é crítico garantido e atravessa tudo. Armadilhas e
  torretas não usam Foco: assim as duas especializações jogam diferente.
- **IA**: mantém distância e se reposiciona; arma armadilhas no caminho dos grupos.
- **Fraqueza**: alvo único bom, mas pouca defesa; armadilhas sofrem com monstro rápido.
- **Especializações**: Atirador (projéteis múltiplos e crítico) e Armadilheiro (armadilhas e torretas).

| Vaga | Skills | Formas |
|---|---|---|
| Principal | Flecha Certeira (alvo único, a que mais usa o Foco); Leque de Flechas (3 projéteis); Disparo Perfurante (linha) | projectile, projectile, projectile |
| Área | Chuva de Flechas (área no chão, com aviso); Armadilha de Estilhaços; Salva de Recuo (atira e a IA recua) | rain, trap, projectile |
| Buff/aura | Olho Atento (crítico); Torreta de Besta (torreta por 15 s); Passo Leve (esquiva) | buff, turret, buff |
| Suprema | Tempestade de Flechas; Campo Minado (6 armadilhas de uma vez); Marca da Presa (o chefe marcado recebe mais dano) | rain, trap, buff |

- **Itens**: arco (2 mãos) e aljava (mão secundária com implícito de projétil); afixos `projectileCount` (raro, alto
  tier), `trapDamageInc`, `trapCdr`, `projectileSpeedInc`.
- **Votos que combinam**: Mão Firme (sem crítico: conflito proposital com o Foco, para quem vai de armadilha),
  Eco.
- **Efeitos**: rastro curto em cada flecha, o tiro com Foco cheio tem som e brilho próprios (o "momento" da classe),
  armadilha visível no chão antes de explodir.
- **Presets**: Chuva de Flechas, Campo Minado, Torreta Gélida (do design).

### Necromante (INT/VIT) — Almas

- **Fantasia**: um exército que cresce com a morte dos outros.
- **Assinatura**: cada abate dá 1 Alma (teto 20); invocações e explosões gastam Almas. Mapa cheio de mortes = exército
  maior; chefe sozinho = Almas acabam (fraqueza natural).
- **IA**: fica atrás dos lacaios; usa Explosão de Cadáver onde há corpos.
- **Fraqueza**: depende de mortes; chefe com área mata os lacaios.
- **Especializações**: Mestre dos Ossos (lacaios) e Ceifador de Sangue (dreno de vida e dano contínuo, sem lacaios).

| Vaga | Skills | Formas |
|---|---|---|
| Principal | Toque Drenante (feixe curto que cura); Lança de Osso (projétil que perfura); Praga (dano contínuo que pula ao matar) | beam, projectile, projectile |
| Área | Explosão de Cadáver (gasta corpos); Anel de Ossos (nova); Nuvem Pútrida (chão) | corpse, nova, ground |
| Buff/invocação | Esqueletos (até 4 lacaios); Golem de Carne (1 lacaio forte); Estandarte do Comando (aura para lacaios) | minion, minion, aura |
| Suprema | Legião (8 esqueletos por 10 s); Ceifa (foice gigante em arco); Colheita de Almas (puxa todas as Almas e cura) | minion, slam, buff |

- **Itens**: cetro (1 mão, implícito de lacaio) e grimório (mão secundária); afixos `minionDamageInc`, `minionLifeInc`,
  `minionCount` (raríssimo), `dotInc`, `lifeLeech` já existe.
- **Votos que combinam**: Exército Eterno (lacaios não morrem), Pacto de Sangue (Ceifador).
- **Efeitos**: lacaio com contorno da cor do herói (para não confundir com monstro), número de dano do lacaio menor e
  mais frio que o do herói, Almas como faíscas voando para o herói, corpo que pisca antes de explodir.
- **Presets**: Legião de Ossos, Ceifador Vampírico, Golem de Cadáveres (do design).

## 6. Ordem e custo

| Ordem | Classe | Por quê | Sistemas novos | Tamanho relativo |
|---|---|---|---|---|
| 0 | Preparação (seção 3) | Destrava tudo; o Guerreiro não muda | Recurso genérico, escolha de classe, tipo de arma, afixo com dono, loot inteligente | Médio |
| 1 | **Mago** | Reaproveita projétil, elementos, conversões das Insígnias e cadeias de gatilho | Corrente, chão que queima, tag de feitiço, IA à distância | Médio |
| 2 | Caçador | Reaproveita a IA à distância do Mago | Armadilha, torreta, projétil múltiplo | Médio-alto |
| 3 | Necromante | O mais caro: lacaios mexem na simulação, no render e no desempenho | Lacaios, cadáveres, feixe | Alto |

Arte é o maior custo de cada classe (sprite com animações, 12 ícones de skill, ~46 de talento, efeitos). O caminho
barato é o FLUX local da F8; o PixelLab só com a sua aprovação, como já é regra.

O design também diz que, depois do lançamento, entra no máximo uma classe ou especialização por temporada: as três
classes são da Fase 2, e as seguintes viram conteúdo de Era.

## 7. Riscos

- **Equilíbrio entre classes**: cada classe tem 3 presets no simulador; nenhuma pode ficar fora das metas. O Guerreiro
  hoje é a régua.
- **Lacaios e desempenho**: medir o bench "pico" com 8 lacaios e 200 monstros antes de liberar o Necromante.
- **Insígnias**: cada Insígnia precisa de uma regra clara de encaixe para as formas novas (ex.: Corrente não encaixa em
  quem já salta).
- **Leitura na tela**: três classes com projéteis e lacaios deixam a arena mais cheia; a regra da heroína sempre
  achável vale para todas.
- **Nomes**: conferir cada nome novo contra o glossário (nada de PoE, Hero Siege nem Ashensfall).

## 8. Perguntas para o usuário

1. A ordem Mago → Caçador → Necromante está boa?
2. As assinaturas (Carga Arcana, Foco, Almas) e as especializações do design continuam valendo?
3. Cada classe com herói próprio (sprite e nome) ou a mesma heroína trocando de equipamento?

Fontes: [Maxroll](https://maxroll.gg/last-epoch/resources/passives-and-skills) e
[ExitLag](https://www.exitlag.com/blog/last-epoch-classes/) (Last Epoch: 5 classes, 3 maestrias cada, árvore por
maestria), além das referências já citadas em `docs/design.md`.
