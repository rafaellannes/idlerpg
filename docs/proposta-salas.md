# Proposta: salas que não se repetem (F6, 2026-12-10)

Pedido do usuário: "precisa melhorar as salas de progresso, porque ficam todas muito iguais, principalmente quando não tem
nível para avançar" (`docs/analise-teste-2026-12-10.md`, item 3). Este documento só propõe: nada de código antes da
aprovação.

**Resumo.** Hoje a heroína passa por ~140 salas na primeira hora e ~620 em 6 h. Os desenhos são 14 no total (7 por zona),
todos um retângulo de 20 × 12, com entrada à esquerda e saída à direita. Metade das salas não tem nada de especial, e os
trechos presos numa área duram de 45 a 62 min. A proposta, em ordem de custo:
1. peças que variam dentro de cada desenho;
2. salas especiais anunciadas, com porta própria;
3. uma peça marcante por zona e por Círculo;
4. um objetivo pequeno quando não dá para avançar;
5. formas novas de sala;
6. um modificador de mapa visível.

## 1. Como está hoje (medido)

O que os dados e o código mostram:
- **Desenhos:** 14 em `src/data/rooms.json`. O Pátio usa 7 (garden, pillars, debris, runes, ring, lanes, scattered) e o
  Salão usa 7, dos quais 5 são os mesmos do Pátio. O chefe tem 2 desenhos. Cada sala sai espelhada ao acaso
  (`mirrorPrefab`), mas o formato é sempre o mesmo retângulo.
- **Paredes:** não há parede dentro da sala na simulação. Só os pilares (`p`) são obstáculos, e a heroína e os monstros
  andam em linha reta. A arte já sabe desenhar parede em qualquer ponto: o kit HD (`src/assets/rooms/patio.json` e
  `salao.json`) encaixa as peças de muro sozinho.
- **Eventos:** altar (20% dos mapas), cofre (15%), mercador (12%) e Ruptura (35%) entram numa sala comum sem mudar o
  desenho dela.
- **Círculos:** nesta versão, os 10 Círculos usam só as zonas do Pátio e do Salão, com a mesma arte e os mesmos desenhos.

Medido com `npx tsx scripts/auditoria/salas.ts parado <minutos> <sementes>` (script novo desta proposta):

| Janela | Salas | Desenhos diferentes | Mesmo desenho seguido | Com evento | Com raro | Com chefe |
| --- | --- | --- | --- | --- | --- | --- |
| 0–10 min | 28 | 8 | 3,6 | 2,6 | 1,8 | 1,6 |
| 10–20 min | 27 | 8 | 2,6 | 2,6 | 1,9 | 5,1 |
| 20–30 min | 21 | 8 | 2,0 | 3,6 | 3,3 | 3,6 |
| 30–60 min | 66 | 10 | 5,9 | 12,6 | 10,1 | 14,5 |
| 60–120 min | 109 | 11 | 8,5 | 21,3 | 20,8 | 25,3 |
| 120–180 min | 95 | 10 | 6,5 | 20,5 | 20,0 | 19,0 |

(Até 60 min: média de 8 sementes; de 60 a 180 min: média de 4 sementes.)

- **Salas sem nada de especial** (sem evento, raro nem chefe): 51–66% na primeira hora e 43–47% em 6 h.
- **Trecho mais longo numa área:**
  - primeira hora: 17–23 min no Pátio (46–65 salas) e 28–40 min no Salão (61–84 salas);
  - em 6 h: 45–59 min no Círculo VI (81–82 salas) em 3 sementes, e 62 min no Salão (130 salas) na quarta.
- Esses trechos são o "quando não tem nível para avançar" do usuário: a heroína repete a mesma área esperando nível ou
  checks, vendo os mesmos 7 desenhos 80 a 130 vezes.

## 2. O que os jogos de referência fazem

| Jogo | Como faz | O que levar |
| --- | --- | --- |
| Path of Exile 1 ([Strongbox](https://www.poewiki.net/wiki/Strongbox), [área Vaal](https://www.poewiki.net/wiki/Vaal_side_area); wiki lida no navegador) | O **Strongbox** é um baú que, ao abrir, solta grupos de monstros, e o loot só sai depois de todos morrerem; os modificadores dele aparecem antes de abrir. A **área lateral Vaal** é uma área opcional e rara dentro da zona, com 1 ou 2 modificadores de área, um chefe e um baú com recompensa garantida | Sala especial que se anuncia antes, com risco e recompensa à vista; desvio opcional raro |
| Path of Exile 2 ([Mobalytics](https://mobalytics.gg/poe-2/guides/endgame-overview), [Maxroll](https://maxroll.gg/poe2/resources/atlas-of-worlds-and-mapping)) | Encontros dentro do mapa: monstro preso num cristal (Essência), Strongbox com modificadores, Exilado Errante, santuários. O mapa termina ao matar os raros e os únicos. As Torres têm traçados próprios | Encontros curtos e reconhecíveis espalhados pelo mapa, além de traçado próprio para as salas importantes |
| Last Epoch ([Maxroll](https://maxroll.gg/last-epoch/monolith/beginner-guide)) | Cada Eco sorteia **um objetivo** ao começar: matar um mini-chefe, matar X inimigos que patrulham, selar um portal do tempo segurando a onda, destruir X torres imunes até matar o guardião, ativar santuários até a emboscada, achar um item num casulo… A Arena pede X ondas. O painel mostra modificadores e recompensa antes de entrar | Objetivo pequeno e variado por mapa, mostrado antes; a emboscada como objetivo |
| Hero Siege ([wiki oficial](https://herosiege.wiki.gg/wiki/Hero_Siege), lida no navegador) | Mundo gerado, variedade de masmorras e de zonas, e os Wormholes como escada de desafio. A wiki não detalha eventos de zona | Pouco além do que o Fervor já faz (escada de desafio) |
| Torchlight Infinite ([Maxroll](https://maxroll.gg/torchlight-infinite/resources/progressing-the-netherrealm), [Sandlord](https://www.gamedeveloper.com/press-release/we-have-lift-off-torchlight-infinite-s-eighth-season-sandlord-is-now-live)) | Netherrealm em planos e Timemarks; a temporada Sandlord trouxe "Legendary Stages", encontros raros com jogo próprio | Encontro raro que muda as regras de uma sala |
| Binding of Isaac ([wiki](https://bindingofisaacrebirth.wiki.gg/wiki/Rooms)) | As salas especiais se anunciam **pela porta**: tesouro e loja trancados (chave), desafio com barras, maldição com espinhos, sacrifício com porta de sangue. O mini-chefe parece uma sala comum e só se revela ao entrar | A porta anuncia o que vem: o jogador reconhece a sala antes de entrar |
| Spelunky ([GMTK](https://amara.org/subtitles/p6MHlmreohsY/en-gb/1/download/How%20and%20Why%20Spelunky%20Makes%20its%20Own%20Levels%20%20Game%20Makers%20Toolkit.en-gb.txt), [Kazemi](https://tinysubversions.com/spelunkyGen2/)) | Uma rota garantida da entrada à saída; cada tipo de sala tem de 8 a 16 moldes feitos à mão, com "peças prováveis" dentro do molde para cada sala sair diferente. Derek Yu admite que o jogador acaba reconhecendo os marcos que se repetem | Molde à mão com peças que variam: muitas variações sem arte nova |
| Masmorras estruturadas ([Minecraft Dungeons](https://www.minecraft.net/en-us/article/the-road-dungeons), [bearblog](https://c0mpiling.bearblog.dev/procedural-generation-part-1-structured-dungeons/)) | Peças fixas em ordem variada; o sorteio puro parece artificial e cansa | Ordem com intenção: começo, meio e marco final |

Lições para o Oathbrand:
1. **Variar dentro do molde** é o que mais rende por custo: a sala continua desenhada à mão, mas nunca sai igual.
2. **O especial se anuncia**: pela porta (Isaac), pelo painel antes de entrar (Last Epoch) ou pelo baú com modificadores
   (PoE). Se a sala especial parece comum até o fim, ela não quebra a repetição.
3. **Um objetivo pequeno dá propósito à repetição** (Last Epoch). No idle, o objetivo precisa ser algo que a heroína
   cumpre sozinha.
4. **Marco reconhecível por área** (Spelunky, Torres do PoE 2): uma peça só daquela zona diz "você está aqui".

## 3. Proposta

### 3.1 Peças que variam dentro de cada desenho (Spelunky)

Cada desenho de `rooms.json` ganha casas que sorteiam o que aparecem, como os moldes do Spelunky. Exemplos:
- `?`: pilar, entulho ou chão;
- `1` a `3`: grupos que aparecem ou somem juntos (uma fileira de velas, uma poça de lava);
- variação de luz: tocha acesa ou apagada.

Isso faz os 14 desenhos virarem dezenas de variações com a arte que já existe. O sorteio usa a semente do mapa (e a
simulação fica determinística). Os pilares já são obstáculos, então a simulação não muda.

### 3.2 Salas especiais anunciadas (Isaac, PoE, Last Epoch)

São raras, e a rota das salas (painel do mapa, item 8 do `docs/PROGRESSO.md`) mostra cada uma com ícone antes de a
heroína chegar. A porta da sala anterior também muda de aparência.

| Sala | Como é | Anúncio | Recompensa |
| --- | --- | --- | --- |
| **Cofre trancado** | O cofre de hoje passa para uma câmara lateral com grade; a chave cai do elite ou do raro da sala | Grade dourada na rota e na parede | A de hoje (2–3 itens, raridade +1, ouro ×8) |
| **Altar em nicho** | O santuário de hoje fica num nicho iluminado na parede de cima, com luz própria | Brilho no nicho, visível da porta | O buff de hoje |
| **Emboscada** | Ao entrar, as duas portas fecham (grades); 3 ondas curtas, cada uma com 1 elite; ao fim, as portas abrem e o baú aparece | Porta com barras (como o desafio do Isaac) | Baú com 1 item garantido e materiais |
| **Tesouro do chefe** | Depois da sala do chefe, uma câmara pequena com o baú dele, sem luta | Marco final do mapa na rota | O drop do chefe de hoje, em baú (fecha o mapa com uma pausa) |

Meta: além dos eventos de hoje, 1 sala especial a cada 2 mapas. A emboscada é a única que prende a heroína, e a regra do
idle continua valendo: ela luta sozinha, e o recuo por mortes vale ali também.

### 3.3 Uma peça marcante por zona e por Círculo

- **Pátio:** um poço quebrado no centro de uma das salas de cada mapa.
- **Salão:** um trono vazio ou um candelabro caído.
- **Círculos:** a marca em brasa da F8 no chão da 1ª sala, com o número do Círculo, e um tom de luz e de cinza próprio de
  cada Círculo (`rooms.json → atmosphere`, só dados). Assim, os 10 Círculos deixam de ser "o Pátio e o Salão de novo".

### 3.4 Objetivo pequeno quando não dá para avançar (Last Epoch)

Quando o objetivo do HUD diz "falta X para avançar" há 3 mapas ou mais, cada mapa sorteia **um objetivo pequeno**, mostrado
na rota e no HUD:
- "mate o elite marcado" (um elite com coroa);
- "abra o cofre trancado";
- "vença a emboscada";
- "limpe a sala da Ruptura antes de ela fechar".

O que entra no contrato ético (`docs/retencao.md`):
- todo objetivo é algo que a heroína cumpre sozinha no idle;
- nada tem prazo em tempo real;
- não cumprir não custa nada.

Recompensa sugerida: 1 material escolhido pela regra da lista de compras e progresso numa barra ("3 de 5 objetivos: uma
Pedra de Ascensão"). A recompensa exata vai para o usuário decidir. Isso conversa com o objetivo do HUD (frente F1).

### 3.5 Formas novas de sala

As formas ficam no mesmo tamanho de 20 × 12 (a câmera e a arena não mudam), com a mesma legenda de `rooms.json`. `G` é
grade, e `=` é ponte.

```text
corredor              arena redonda         duas câmaras          ponte                 ziguezague
####################  ####################  ####################  ####################  ####################
#wwtwwwwwwwwwwwtwww#  #####wwwtwwwww######  #wwtwwwww#wwwwwtwww#  #wwtwwwwwwwwwwwtwww#  #wwwww##wwwwwwwtwww#
####################  ###..............###  #........#.........#  #.......llll.......#  #.....##...........#
####################  ##................##  #..p.....#.....p...#  #......llllll......#  #..k..##...........#
#..x.....k.....x...#  #....r........r....#  #........#.........#  #.....lllllll......#  #.....##....##.....#
E..................D  E..................D  E........G.........D  E.......====.......D  E.....##....##.....D
E.......p..........D  E..................D  E........G.........D  E.......====.......D  E...........##.....D
#...x........x.....#  #....r........r....#  #........#.........#  #.....lllllll......#  #...........##.....#
####################  ##................##  #..k.....#.....k...#  #......llllll......#  #.....##....##.....#
####################  ###..............###  #........#.........#  #.......llll.......#  #.....##....##..k..#
####################  #####..........#####  #........#.........#  #..................#  #.....##...........#
####################  ####################  ####################  ####################  ####################
```

- **Corredor:** os grupos vêm em fila, e a área de efeito pega todos (bom para o momento "a sala morreu junta").
- **Arena redonda:** sem cantos; as ondas entram de todos os lados.
- **Duas câmaras:** a grade do meio abre quando a 1ª câmara fica limpa.
- **Ponte:** a lava corta a sala, e a luta é na ponte.
- **Ziguezague:** a rota faz curva e quebra a linha reta entrada → saída.

Uma sala em L (saída em outra parede) pede mudar a transição entre salas e fica fora desta proposta.

### 3.6 Modificador de mapa visível (o Fervor é a escolha; o modificador é a surpresa)

A partir do Salão, cerca de 40% dos mapas sorteiam um modificador, mostrado na rota antes de entrar e no chão:

| Modificador | Na sala | Troca |
| --- | --- | --- |
| Escuro | Luz da sala e da heroína menores | +raridade |
| Horda | Grupos +30% | +quantidade |
| Cinzas ardentes | Poças que queimam no chão | +XP |

Os números ficam nos dados e passam pelo simulador antes de valer (a `arpg-balance` pede uma alavanca por vez).

## 4. Metas (medir com `scripts/auditoria/salas.ts`)

| Medida | Hoje | Meta |
| --- | --- | --- |
| Salas sem nada de especial | 43–66% | ≤ 30% |
| Mesmo desenho seguido | 8–13% das salas | ≤ 3% |
| Variações diferentes vistas por hora | 8–11 desenhos | ≥ 25 variações (molde × peças) |
| Num trecho preso numa área | nada novo por 45–62 min | 1 sala especial ou objetivo a cada 10 min |
| Mapa (`npm run balance`) | 2–4 min | igual (as salas especiais não podem alongar o mapa além de ~10%) |
| 1ª hora (`npm run personas`) | Pátio aos 8 min, campanha aos 25 min | igual |

O script ganha a contagem de variações (molde + peças sorteadas) e de objetivos pequenos quando cada parte entrar.

## 5. Custo

**Arte** (F8, com o FLUX local, sem PixelLab), por kit de zona (Pátio e Salão):
- grade de ferro (aberta e fechada) para a porta e para a câmara do cofre;
- nicho de parede com o altar e a luz;
- borda de lava e ponte de pedra (o kit do Pátio não tem lava);
- poço quebrado (Pátio) e trono vazio ou candelabro caído (Salão);
- baú do chefe e coroa de elite marcado (ícones pequenos);
- 4 ícones para a rota das salas (cofre, altar, emboscada, tesouro).

São cerca de 10 peças por kit, ~20 no total; os muros de corredor e de arena já existem (encaixe automático).

**Simulação e código** (depois da aprovação), do mais barato ao mais caro:

| Parte | O que muda | Tamanho | Risco |
| --- | --- | --- | --- |
| 3.1 Peças que variam | `rooms.json` (casas sorteadas) e `map.ts` | Pequeno | Nenhum (pilar já é obstáculo) |
| 3.3 Peça marcante e luz por Círculo | `rooms.json`, `room.ts` | Pequeno | Nenhum |
| 3.2 Salas especiais | `events/*.ts` ganham sala própria; grade que fecha (estado da sala); rota com ícone (snapshot) | Médio | Duração do mapa e mortes na emboscada (medir) |
| 3.4 Objetivo pequeno | `snapshot.ts` (objetivo) e `game.ts`; frente F1 junto | Médio | Recompensa que vire obrigação (contrato ético) |
| 3.5 Formas novas | Colisão com parede e rota numa grade de 20 × 12 (busca em largura, 240 casas) para a heroína e os monstros; os monstros só nascem em chão alcançável | Grande | Desempenho com 150+ monstros (banco "pico") e heroína presa em canto (teste de propriedade: sempre há caminho da entrada à saída) |
| 3.6 Modificador de mapa | Dados novos, luz da sala, poças | Médio | Balanceamento (simulador) |

Ordem recomendada:
1. 3.1 e 3.3, baratos e logo visíveis;
2. 3.2 e 3.4, que dão propósito à repetição;
3. 3.5, a mais cara, depois de 3.1 mostrar quanto a variação já resolve;
4. 3.6, por último, junto com o Selo de Mapa da Fase 2, se o usuário preferir.

## 6. Perguntas para o usuário

1. Quais partes entram na Fase 1, e em que ordem?
2. A emboscada com portas que fecham combina com o idle? A heroína luta sozinha, mas é a única sala que prende.
3. Qual a recompensa do objetivo pequeno: material, barra para uma Pedra, ou só um baú?
4. O modificador de mapa entra agora ou fica para o Selo de Mapa da Fase 2?

## 7. Implementado (2026-12-10) e arte para a F8

Entraram 3.1, 3.3, 3.2 e 3.4 (decisões e medidas em `docs/DECISOES.md`).

Desvios desta proposta:
- **Tesouro do chefe:** virou um baú no altar da sala do chefe, e não uma câmara depois dela, porque a sala do chefe termina o mapa e não tem saída.
- **Chave do cofre:** são dois guardiões elite perto do baú; a heroína só abre o cofre com a sala limpa.
- **Emboscada:** ficou com 2 ondas e chance de 25%. Com 3 ondas, os mapas da Muralha ficavam 16–24% mais longos.

Lugares prontos à espera da arte (FLUX local, sem PixelLab), por kit (Pátio `patio.json`, Salão `salao.json`):

| Peça | Onde entra | Hoje, até a arte chegar |
| --- | --- | --- |
| Poço quebrado (Pátio), trono vazio ou candelabro caído (Salão) | `chars.o` do kit (objeto) | Piso de runa e luz própria, com 4 velas em volta |
| Grade de ferro das portas laterais, aberta e fechada | Arena, nas portas da Emboscada (estado `sealed`) | Brilho vermelho nas duas portas |
| Grade da câmara do cofre, aberta | Portão do fundo quando o cofre abre | Portão do kit sempre fechado |
| Nicho de parede com luz (altar) | Desenho `niche`, atrás do santuário | Portão do kit e velas |
| Baú do chefe (mais ornado que o do cofre) | Evento `treasure` na arena | Baú do cofre |
| Coroa ou marca do elite marcado | Monstro com `EV_MARK` | Elite comum (o ícone de alvo na rota) |
| Ícones da rota: Emboscada e Elite marcado | `ui/icons.ts → eventIcon` | Glifos da Fúria e de alvo |
| Número do Círculo gravado no chão | Marca em brasa da 1ª sala | Só o tom do Círculo |
