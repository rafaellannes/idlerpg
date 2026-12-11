# Análise: onde gastar as gerações do PixelLab (2026-12-11)

Pedidos do usuário: "Temos q usar os créditos lá até terminarem em algum momento" e "Faça a anaalise antes de gerar
para nao gastar a toa".

Saldo (`get_balance`, 2026-12-11): **728 gerações** de 2.000 no ciclo, renovam em **2027-01-09** (o que sobra se
perde); 0 de crédito em dólar; +5 por dia só depois de zerar. Música e som pedem o Tier 2.

## 1. O que já existe (medido no master)

| Peça | Arte em HD (PixelLab) | Animações |
|---|---|---|
| Heroína | Sim (`heroi.png`, 320 px) | parada, andar, ataque, dano, morte × 5 direções (as outras 3 são espelho) |
| Esqueleto, Diabrete, Cavaleiro, Aparição | Sim | andar, ataque, morte × 5 direções |
| Carcereiro (chefe do Pátio), Castelã (chefe do Salão) | Sim | andar, ataque, morte × 5 direções |
| Guarda do baú, Cria da Ruptura | Sim | andar, ataque, morte × 5 direções |
| Kits de sala | Pátio e Salão | — |
| Baú, santuário, fenda, 35 itens, ícones, molduras | Sim | — |

**A versão de teste (Pátio e Salão) já está quase toda em HD.** O que ainda é desenhado por código e aparece nela:

| Peça | Onde aparece | Hoje |
|---|---|---|
| **Arauto da Ruptura** (chefe do covil) | Covil da Ruptura, a cada 15 mapas ou com o Coração | Cria da Ruptura ampliada 3× (borrada e sem cara de chefe) |
| **Sala do covil da Ruptura** | O mesmo covil | Sala desenhada por código (bioma `rupture` não tem kit) |
| **Elite Conjurador** (F6) | Sala de enxame, 25% das salas especiais | Aparição com a cor trocada para violeta |
| Golpes das skills da heroína | Toda luta: Redemoinho, Salto, Pancada, suprema | Todos usam o mesmo golpe; o giro e o salto são só efeito |

Fora da versão de teste (zonas 3 a 5, ainda fechadas por `zoneLimit: 2`): Gárgula; chefes Gárgula Anciã, Mestre da
Forja e Senhor das Brasas; kits da Cripta, da Forja e do Trono. Todos desenhados por código hoje.

## 2. Quanto cada coisa custa (preço do PixelLab e o que já gastamos)

| Item | Preço de tabela | Custo real medido aqui |
|---|---|---|
| Monstro novo no estilo da heroína (modo pro com a heroína como estilo) | 25 para criar | **~100 por monstro** com as animações e as novas tentativas das direções de costas (300 pelos três do Pátio, `docs/DECISOES.md`) |
| Animação por direção (pixminimax ou modelo) | 1 por clipe | 1 por clipe; as direções de costas pedem 3–4 sementes |
| Animação nova da heroína (5 direções) | 5 | **~10–12** contando as sementes de costas |
| Kit de sala (create-room + tileset + recortes + objetos) | 20–25 + 15–25 + 10 por recorte | **~80–100 por zona** (estimado pelas etapas do Pátio) |
| Esboço de personagem (imagem pro) | 10–25 | Não medido |

## 3. Proposta de gasto (prioridade = o que o jogador vê primeiro)

| # | Item | Por quê | Gerações (estimativa) |
|---|---|---|---|
| 1 | **Arauto da Ruptura** em HD | Único chefe da versão de teste ainda desenhado por código; é o ápice da Ruptura | 110 |
| 2 | **Elite Conjurador** em HD (corpo próprio + gesto de conjurar) | Desafio novo da sala de enxame; hoje é uma Aparição recolorida | 100 |
| 3 | **Golpes das skills da heroína**: giro (Redemoinho), salto, pancada (Fissura/Libertar) e grito | Cada skill com corpo próprio é o "juice" mais barato do jogo: aparece em toda luta | 45 (4 × ~11) |
| 4 | **Kit da sala do covil da Ruptura** | O covil é o momento raro do mapa; hoje parece mais pobre que o Pátio | 90 |
| 5 | **Gárgula** (comum da Cripta e da Forja) | Primeiro passo das zonas 3–5; reaproveitada em duas zonas | 100 |
| 6 | **Kit da Cripta** | A próxima zona inteira passa a ter cara | 90 |
| 7 | **Gárgula Anciã** (chefe da Cripta) | Fecha a zona 3 em HD | 110 |
| — | Reserva (refazer o que sair errado) | | 50 |
| | **Total** | | **695** de 728 |

Fica de fora, de propósito, para o ciclo de janeiro (+2.000): Forja e Trono (kits e chefes), e os heróis das classes
novas. Os heróis de classe só fazem sentido depois que a Fase 2 começar e a silhueta de cada um for aprovada; um
esboço por imagem pro (10–25 cada) pode vir antes, se o usuário quiser ver a direção.

## 4. Regras para não desperdiçar

1. **Medir antes**: no item 1, anotar o gasto real de cada etapa (`get_balance` antes e depois) e corrigir a tabela antes
   de seguir. Se o primeiro monstro passar de 130, parar e me avisar.
2. **Reaproveitar**: criar a partir de personagem de estilo (a heroína ou o monstro da mesma família); `--keep` nas
   direções já aprovadas (0,25 cada em vez de refazer); só 5 direções (as outras são espelho).
3. **Sementes só onde erra**: 1 semente nas direções de frente e de lado; 3–4 só nas de costas e na morte, onde o
   histórico mostra erro.
4. **Revisão por lote**: folha de contatos por monstro antes de animar (a silhueta tem de ler ao lado da heroína na
   escala do jogo); grade por animação antes de importar. Nada vai para `src/assets` sem a minha revisão.
5. **Parar no meio é aceitável**: se a qualidade cair, guardar o resto da cota para janeiro em vez de importar arte
   fraca.
