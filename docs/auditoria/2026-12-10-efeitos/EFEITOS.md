# Frente F3: efeitos e legibilidade da arena (2026-12-10)

Frente F3 do `docs/QUADRO.md`, branch `claude/f3-efeitos-eb7c22`. Partiu da 1ª auditoria: P3.1 (pico ilegível, a heroína
some) e a seção 4B (camadas por evento, profundidade de cadeia 0). Também usou `docs/auditoria/2026-12-10-diversao/DIVERSAO.md`
(S1 a S4) e a vitrine de efeitos. Só desenho e som: `src/render`, `src/audio` e uma linha de ligação em `src/main.tsx`.
Nada em `src/ui`, `src/sim/combat.ts` ou `src/data`.

Skills usadas: `game-feel`, `pixijs`, `pixel-art-pipeline` (nenhuma arte nova gerada: tudo reaproveita as texturas do
FLUX que já existiam), `vitest`, `javascript-testing-expert`, `systematic-debugging` e `verification-before-completion`.

## Commits

| Parte | Commit | O que entrou |
| --- | --- | --- |
| 1. Legibilidade do pico | `a834bdb` | Cópia da heroína por cima dos efeitos (alfa 0,45 com efeito sobre ela, opaca com contorno de 2 tons quando há 7+ efeitos grandes ou 6+ monstros colados); BLQ/ESQ no limite de números; teto duro de 20 números |
| 2. Peso | `6b71760` | Tremida por trauma e pausa de impacto (`render/feel.ts`); crítico com pausa de 45 ms, número saltando e estrela maior; morte por tipo; subida de nível com a heroína acesa |
| 3. Skills novas | `fa68149` | Camada de chão com mistura normal (poeira, névoa, manchas); Febre, Estouro de Sangue, Salto, Revide e Marca legíveis |
| 4. Números | `cd8dbbe` | Sombra de 1 px, mínimo de 2 px de tela por pixel da fonte, cor por elo de cadeia |
| 5. Som | `6b47317` | Teto de 12 vozes com prioridade, tom variado, abates subindo de tom, sons de elite, raro, "melhor que o equipado" e Estouro |
| Revisão | `ce11d75`, `82f0ec0` e o commit deste relatório | Correções da revisão adversarial (abaixo), banco final e este relatório |

## Capturas antes e depois

Todas nesta worktree, fora do git (`docs/auditoria/*/screens/` está no `.gitignore`):

- `screens/antes/` e `screens/depois/`: a vitrine inteira (`npm run test:browser`), antes e depois;
- `screens/lado/`: recortes ampliados lado a lado (antes | depois), feitos com `scripts/auditoria/lado-a-lado.ts`.

| Evento | Arquivo lado a lado | O que mudou |
| --- | --- | --- |
| Pico (Redemoinho rank 10 numa horda que morre, BLQ/ESQ) | `lado/p1-pico.png` | Antes: a heroína era um borrão branco. Depois: ela aparece inteira, com contorno escuro e claro; o ESQ sumiu do monte de números |
| Redemoinho com 3 monstros | `lado/p1-redemoinho.png` | Os crescentes ficam com no máximo 0,55 sobre o corpo dela |
| Crítico | `lado/p2-critico-01.png` | Igual numa imagem parada; o que muda é tempo (pausa, tremida, salto do número): conferido pelo trauma na vitrine |
| Morte de comum, elite, raro e chefe | `lado/p2-mortes-01/05/09/13.png` | Antes: os quatro iguais. Depois: aro azul no elite; aros dourados e coluna no raro; ondas, coluna e clarão na tela no chefe |
| Subida de nível | `lado/p2-nivel.png` | A heroína acende dourada, anel de luz nos pés, "NV31" no lugar de "NV" |
| Febre de Sangue | `lado/p3-febre.png` | Rubor vermelho em volta do corpo dela e névoa no chão (antes quase invisível) |
| Estouro de Sangue | `lado/p3-febre-estouro.png` | Onda rubra, gotas e mancha no chão onde antes havia um borrão |
| Salto Brutal | `lado/p3-salto-antes.png`, `lado/p3-salto-depois.png`, `lado/p3-salto-queda.png` | Mira no ponto de queda, rastro do arco e poeira que cobre o chão do gelo |
| Marca Desperta | `lado/p3-marca.png` | Silhueta em brasa tremeluzindo atrás dela enquanto dura |
| Revide | `lado/p3-revide.png` | Estrela de aço no contragolpe e clarão branco no corpo |
| Números sobre o chão (pedra, gelo, forja) | `lado/p4-numeros-z1.png`, `lado/p4-numeros-z2.png`, `lado/p4-numeros-z2-zoom.png`, `lado/p4-numeros-z4.png` | Antes: algarismos de 5×7 px de tela na janela pequena, sem sombra. Depois: o dobro, com sombra, e a cadeia em amarelo, laranja e vermelho |

## Camadas por evento (recontadas no código)

Mesmas colunas da auditoria (4B.2). Entre parênteses, o que entrou nesta frente.

| Evento | Animação | Flash | Partícula | Tremida | Pausa | Som | Número | Luz | Camadas (antes → depois) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Acerto da heroína | (recuo de 1 px) | branco no monstro | estrela 14 px | — | — | `hit` com tom variado | cor do elemento (com sombra) | — | 4 → 5 |
| Crítico | (recuo) | idem | estrela 28 px (+ miolo branco) | (trauma 0,3, teto 0,45) | (45 ms, só com até 4 alvos, recarga 0,4 s) | `crit` (tom ±2) | dourado, "!", (salta de 1,8×) | — | 6 sem pausa → 7 |
| Morte de comum | clipe e (corpo pisca claro) | (pop de luz) | 8 | — | — | `kill` (tom ±3, sobe 1 semitom por abate seguido) | contador ×N | — | 4 → 5 |
| Morte de elite | igual | (pop) | 12 + (10 azuis, aro e disco azuis) | (0,2, teto 0,4) | (30 ms) | `kill` + (`elite`) | igual | — | 4 → 8 |
| Morte de raro | igual | (pop) | 12 + (16 dourados, 6 brancos, 2 aros) | (0,35, teto 0,55) | (60 ms) | `kill` + (`rare`) | igual | (coluna dourada) | 4 → 9 |
| Morte de chefe | clipe | (pop, clarão na tela) | 28 + (12 brancos, 3 ondas, pedras) | 0,35 → (0,8) | 90 ms + (câmera lenta 0,35 s) | `boss` | — | (coluna alta) | 6 → 10 |
| Drop Comum / Encantado / Primoroso | sem mudança | | | | | | | | 3 / 4 / 7 |
| Melhor que o equipado | seta verde | — | — | — | — | (`better`, 3 notas subindo) | — | — | +1 → +2 |
| Subida de nível | — | (heroína acende dourada) | 18 + (anel nos pés) | — | — | `level` | (NV + nível) | coluna + (luz dela cresce) | 4 → 7 |
| Estouro de Sangue (cadeia, profundidade 1) | — | (clarão) | 10 → (onda, 12 gotas em arco, poça e 3 respingos) | (0,15, teto 0,35) | — | (`burst`, sobe 2 semitons por estouro seguido) | — | — | 2 → 7 |

Escalonamento conferido: crítico > acerto; chefe > raro > elite > comum (a vitrine exige trauma crescente na sequência
elite < raro < chefe); Primoroso > Encantado > Comum (sem mudança).

## Banco de FPS (`scripts/auditoria/bench`, 200 monstros, CPU 4× mais lenta)

Meta da frente: cenário "pico" com média > 60 fps e 1% piores > 60.

Antes = arena do `master` (`git checkout master -- src/render src/audio src/main.tsx`); depois = este branch. As duas medidas
de cada linha rodaram em seguida, na mesma máquina (GTX 1080 Ti, Chromium do Playwright), com a GPU livre e sem outro banco
rodando.

| Pico, CPU 4× | Antes, rodada 2 (`logs/bench-antes-r2.json`) | Depois, rodada 2 (`logs/bench-depois-r2.json`) | Depois, rodada 1 (`logs/bench-depois-gpu-livre.json`) |
| --- | --- | --- | --- |
| Média | 245,4 fps | **221,7 fps** | 223,9 fps |
| 1% piores | 73,6 fps | **67,3 fps** | 74,5 fps |
| Quadro máximo | 26,2 ms | 33,9 ms | 23,5 ms |
| p95 | 6,3 ms | 7,2 ms | 7,6 ms |

Meta cumprida nas duas rodadas "depois" (média e 1% piores acima de 60). Custo das camadas novas no pico: ~10% na média;
os 1% piores variam mais entre rodadas (67–75) do que entre antes e depois. Horda com CPU 4× (200 monstros duros):
antes 284 / 113,8; depois 265,8 / 78 (rodada 2) e 317,2 / 147,8 (rodada 1): a horda varia muito entre rodadas, como a
auditoria já tinha visto.

Medidas que não valem e por quê (ficam nos logs para registro):
- `logs/bench-antes.json` (229,6 / 60,8): primeira medida, antes do rebase no `master` e com o estado da GPU não anotado;
- `logs/bench-depois.json` (62 / 3,8, quadros de 1,25 s até no cenário normal): GPU a 100% com um lote do FLUX de outra sessão;
- `logs/bench-antes-gpu-livre.json` (91,4 / 10,7): o servidor ComfyUI ainda segurava 10 GB de VRAM; foi parado antes da
  rodada seguinte, então essa comparação era injusta e as duas foram refeitas (rodada 2).
- Outra worktree (`determined-morse-0df8db`) rodou o mesmo banco na mesma porta durante a minha espera; o `run.ts` usa a porta
  fixa 4320, e duas medidas ao mesmo tempo estragam as duas. Esperei a porta liberar.

## R7 da reauditoria: 200 monstros e pico com a CPU 4× mais lenta

A reauditoria (`docs/auditoria/2026-12-10-reauditoria/AUDITORIA.md`, R7) mediu 15,5 fps no 1% pior com 200 monstros e
10,6 no pico, com a CPU 4× mais lenta, e apontou a atmosfera e as skills novas. Depuração pela skill
`systematic-debugging`, com o banco ganhando duas medidas novas (`onFrameMs`: tempo do frame da simulação, 10 por segundo;
`drawMs`: update + desenho de cada quadro) e as opções `BENCH_CPU`, `BENCH_SCENES` e `BENCH_OUT` (`scripts/auditoria/bench`).

**Causa (reproduzida): a máquina, não o código.** O mesmo código, com a CPU 4×, em seguida:

| Condição | Horda (média / 1% pior) | Pico (média / 1% pior / quadro máximo) | Log |
| --- | --- | --- | --- |
| GPU livre (1,7–2,4 GB de VRAM) | 369,7 / 144,6 | 214,8 / 66,7 / 25 ms | `logs/r7-head.json` |
| 8 GB de VRAM presos de propósito (9,9 GB no total) | 283 / 118,6 | 217,4 / 77,6 / 26 ms | `logs/r7-head-vram-ocupada.json` |
| 8,9 GB presos (10,35 de 11 GB, como o ComfyUI ocioso) | 287,2 / 120,6 | **79,4 / 8,6 / 143 ms** | `logs/r7-head-vram-cheia.json` |

Com a placa quase sem memória, o pico cai para o mesmo patamar do R7 (84,2 / 10,6 / 122 ms), e o tempo de CPU da arena
sobe junto (`onFrame` p99 de 12 para 59 ms; quadro p95 de 6 para 47 ms): o driver trava as chamadas de WebGL. A memória foi
presa com o PyTorch do ComfyUI (`torch.empty` de 8–8,9 GB, sem gerar nada, 4 min). A reauditoria mediu com a GPU "a 1–14%
de uso", mas o servidor do ComfyUI segurava ~10,4 GB de VRAM parado, e na mesma hora a minha medida da arena do `master`
deu o mesmo (91,4 / 10,7, `logs/bench-antes-gpu-livre.json`).

Segundo fator: a máquina é compartilhada por várias sessões (CPU a 20–60%), e com a CPU 4× um soluço de coleta de lixo
vira um quadro de 100 ms. O mesmo código, 3 rodadas seguidas, deu 72,4, 55,7 e 71,8 fps no 1% pior do pico
(`logs/r7-ruido-*.json`); com instrumentação por seção, um único tick passou de 100 ms dentro do laço dos monstros, que
leva 4 ms em média (`logs/r7-prof.json`).

**Folga (o que o código fazia de lixo no pico):** cada golpe somado destruía e recriava os sprites dos algarismos; cada
golpe criava uma estrela; cada morte comum, 9 sprites; a lista de números recentes era refiltrada a cada golpe. Agora os
algarismos são reaproveitados (pool), a lista é filtrada uma vez por frame e há um teto de 60 efeitos pequenos por frame
(estrela de golpe conta 1, estouro de morte comum conta 3; crítico, elite, raro e chefe ficam fora do teto).

| Pico, CPU 4×, mesmas condições | 1% pior | `onFrame` p99 | Heap |
| --- | --- | --- | --- |
| Antes do teto (3 rodadas) | 72,4 · 55,7 · 71,8 | 11–15 ms | 54–66 MB |
| Depois do teto (3 rodadas) | 84,9 · 81,4 · 79,3 | 6–10 ms | 39–44 MB |

Os três cenários com a CPU 4×, em seguida, com a máquina carregada pelas outras sessões (CPU a 34–59%):

| | Normal (1% pior) | Horda (média / 1% pior) | Pico (média / 1% pior) | Log |
| --- | --- | --- | --- | --- |
| Arena do `master` | 49,8 | 302,2 / 143 | 190,3 / 43,3 | `logs/r7-master.json` |
| Esta frente, final | 417,6 | 292,2 / 139,1 | 215,7 / 68,2 | `logs/r7-final.json` |

Meta da coordenação (60 fps no 1% pior com 200 monstros e CPU 4×): cumprida na horda com folga (139–145) e no pico
(68–85, conforme a carga da máquina). Para medir de novo: GPU sem outro programa segurando VRAM (`nvidia-smi` abaixo de
~3 GB), máquina sem outro banco ou geração rodando, e a mediana de 3 rodadas (`BENCH_CPU=4 BENCH_SCENES=pico`).

## Parte 6: reações em cadeia na arena (gatilhos da F4 parte B)

Pedido da coordenação depois da integração da F4 parte B (`369910e`), aprovado pelo usuário: as cadeias aconteciam, mas
a arena ignorava `trig` e `chain`, as brasas no chão viravam uma rachadura de comprimento zero e a lâmina errante não era
desenhada. Commit `3b1dc49`.

| Evento | O que a arena desenha | Som | Teto |
| --- | --- | --- | --- |
| `trig` arc | raio em zigue-zague de alvo em alvo (`pts`), brilho largo por baixo, estalo em cada alvo | `zap` | 24 gatilhos por frame (especificação C6); acima, só os números |
| `trig` shockwave / explode | onda achatada até o raio (+ poeira) / clarão no miolo e faíscas | `boom` | idem |
| `trig` shards | estalo de cristal no ponto de saída (os cortes voam como projéteis) | `shard` | idem |
| `trig` embers | chama curta; o círculo em brasa fica no chão pulsando, com faíscas | `ember` | idem |
| `trig` summon | coluna fria e anel; a lâmina errante gira e some no fim (`summons`) | `summon` | idem |
| `trig` grant | faíscas douradas e brilho leve no corpo dela | — (frequente) | idem |
| `chain` (3+ elos) | "x5" no fim da cadeia, mais quente com mais elos; anel; com 4+ elos, pausa de 40 ms e tremida | fanfarra subindo com os elos | 2 rótulos por frame |
| Golpe com `d` | número esquenta por elo (amarelo, laranja, vermelho claro) | — | teto de números |
| Guarda do Revide armada | silhueta de aço atrás do corpo (`hero.guard`, campo novo no snapshot) | — | — |
| Sala limpa (`fight` → `toExit`/`done`) | (a marca no chão é da F8) | acorde curto | 1 por segundo |

- Cor do gatilho: pelo elemento; físico esquenta pelo elo (a mesma escala dos números). Cada elo deixa o efeito 10% maior.
- Som de gatilho: um por tipo por frame, 2 semitons acima por elo do mais fundo (até uma oitava).
- "Reduzir tremidas e flashes" corta a pausa e a tremida do fim de cadeia e metade das faíscas; os raios e anéis ficam.
- O 3º elo continua #ff5a3a, não o #b8361a da `game-feel`: o escuro tinha 3,3:1 de contraste com o contorno dos números.
- Capturas: `screens/lado/p6-cadeia.png` (onda do Redemoinho e estilhaços de verdade; 40 ondas num frame viram 24),
  `screens/lado/p6-raio-x5.png` (raio e "x5"), `screens/lado/p6-guarda.png` (antes | depois da guarda armada).
- Teste: `FrameBudget` (teto por frame, propriedade de nunca passar do teto), sons por elo e "sala limpa"
  (`tests/audio/layers.test.ts`), vitrine com a cena "reações em cadeia" exigindo exatamente 24 gatilhos desenhados de 40.

Banco do pico com CPU 4×, antes (`master` `369910e`) e depois, em seguida, com a máquina calma (CPU a 15–17%):
antes 215,1 fps de média / 64,1 no 1% pior / quadro máximo 23,7 ms (`logs/cadeia-calmo-A.json`); depois 214,5 / 64,5 /
23,6 ms (`logs/cadeia-calmo-B.json`). Sem custo mensurável, e acima de 60. Uma rodada só por par: a máquina passou mais de
30 min saturada por outras frentes (dois `balance.ts` de 10 h, `diversao.ts` de 600 min, testes de navegador da F10 e da F5).
As 3 rodadas aos pares feitas nesse período (`logs/cadeia-A*.json`, `cadeia-B*.json`) não valem como número absoluto
(até o `master` deu 5–11 fps), mas em nenhum par o código novo ficou atrás.

## Parte 7: cadeias legíveis

Pedido da coordenação, aprovado pelo usuário ("Sim"), a partir das capturas da cena "cadeia" no `master` `c5d43e0`:
as explosões eram anéis dourados chapados, os números se amontoavam em cima da heroína e ela sumia no fogo do Redemoinho.
Commit `f17c21f`.

| Problema | Mudança | Teste |
| --- | --- | --- |
| Explosões = anéis chapados iguais | Explosão de brasa em pixel art do FLUX local (`art/prompts/lote23-explosao.json`, semente 8302 de 4; `fx/boom.png`, 128×128, 16 cores) nos gatilhos de estouro e onda e no fim de cadeia; abre rápido, cresce 15% por elo e esquenta com ele (a escala dos números) | `tests/render/fxAssets.test.ts` (fundo transparente); vitrine |
| Números amontoados | Golpes de qualquer elemento e da cadeia no mesmo alvo somam num número só, com a cor do elo mais fundo (o crítico só com crítico); com 2 números do mesmo grupo a até 24 px, o próximo soma no mais perto; o número que nasceria no corpo dela vai para o lado, afastado pela largura dele; o contador de abates subiu para 40 px acima dos pés | `crowdMerge`, `awayFromHero` e `findMerge` em `tests/render/numbers.test.ts`, com propriedades (nunca soma em outro grupo ou longe; nunca fica no corpo dela) |
| Heroína some no fogo | A cópia por cima dos efeitos mede a cobertura: todo efeito grande cujo retângulo encosta no corpo dela conta pelo alfa (uma explosão centrada num monstro vizinho também a cobre). Com cobertura 3 ela fica opaca e com contorno; os efeitos sobre ela ficam com no máximo 0,55 antes disso | `tests/render/heroOverlay.test.ts` |
| Mantidos | Contador "x5" e o raio entre elos | vitrine |

Escolha da semente (revisão de imagem da `pixel-art-pipeline`): a 1 era um anel de brasas fino que sumia pequeno; a 3, um
sol liso; a 4, uma estrela de quadrinho; a 2 tem labaredas irregulares com miolo branco e faíscas, a massa que continua
legível em 35–75 px lógicos. Gerada no ComfyUI local, que eu subi e derrubei em seguida (a F8 usou a mesma fila para a
marca nova), para a VRAM ficar livre no banco.

Capturas (antes = `master` `c5d43e0`; depois = este branch), em `screens/lado/`:
- `p7-cadeia-06.png`: as 40 ondas do teste de teto, antes em grade de anéis e depois explosões espalhadas pela horda
  (24 desenhadas), com o "x5" e o raio;
- `p7-cadeia-04.png` e `p7-cadeia-04-zoom.png` (4×): a heroína no meio do Redemoinho, antes atrás de dez números e do
  fogo, depois opaca e com contorno, com os números ao lado;
- `p7-pico-09.png`: o pico de 200 monstros.

**Banco pendente.** A máquina ficou com a CPU entre 60% e 85% (outras frentes) durante toda a parte; o banco do pico com CPU 4× (pares antes/depois, `BENCH_CPU=4 BENCH_SCENES=pico`, VRAM livre, mediana) precisa ser rodado com a máquina calma. Na parte 6, o mesmo cenário deu 64,5 no 1% pior; esta parte troca anéis por um sprite por gatilho (o teto de 24 por frame continua) e tira números (somas por aglomerado), então não deve custar mais, mas não está medido.

## Parte 7b: a build explode a tela (estouro em massa), aba escondida, intensidade, Abrasado

Pilar do usuário (`docs/DECISOES.md`): "é satisfatório a build explodindo a tela assim, é uma meta do nosso game"; números e
proposta em `docs/estudo-survivors.md`, seção 5c. Commits `5ef4d73`, `30f3c95` e o da recarga entre completos.

**Estouro em massa relativo** (`src/render/burst.ts`, testado com propriedade):
- tamanho = mortes no mesmo frame da simulação; abaixo de 5, não é estouro;
- histórico dos últimos 150 estouros da própria build: completo para os maiores ~5% ou um novo recorde; médio para os
  maiores ~30%; o resto, leve (sem nada a mais). Sem histórico (início), completo a partir de 8;
- completo: explosão de brasa grande no centro das mortes, onda em duas voltas, faíscas, clarão curto, pausa de 60 ms,
  tremida (recarga de 0,6 s), "×N" grande acima do contador de abates e o ícone da skill que fez o estouro ao lado dele;
  médio: explosão menor e "×N" normal;
- primeiro estouro de 20+ e cada recorde: "×N!" em dourado;
- som: o completo toca um estouro grave próprio (`mass`, mais agudo no recorde); o médio, um estouro curto e grave;
- frequência: a vitrine e o banco contam os estouros por tratamento (`debugInfo().burstLight/Medium/Full`).

**Aba escondida:** teto de 900 efeitos vivos e 60 corpos (os mais antigos acabam na hora). As mortes que chegam com a aba
escondida somam num estouro da volta, que toca uma vez, completo e com "!", quando a aba volta, e fica fora do histórico.
A vitrine força `document.hidden` por 40 frames de 25 mortes: efeitos e corpos ficam no teto e o estouro da volta toca uma vez.

**Intensidade dos efeitos** (`ArenaOptions.fxIntensity`, 0 a 1): opacidade da luz e da poeira e quantidade de partículas.
Combinado com a F10c: a preferência vai para `prefs.value.fxIntensity` e o `App.tsx` passa para a arena.

**Abrasado:** luz em espiral de brasa por 0,9 s com um aro apertando no chão; na revelação, explosão de brasa, anel, tremida
e pausa de 100 ms (acima do Primoroso), e som próprio (`drop3`, sino grave e arpejo de brasa) no instante da revelação. O
item já caiu quando a cena começa; não há sorteio escondido.

**Pedidos da F4:** o aviso no chão (o de frio sumia no gelo do Salão) ficou com a F4, que redesenha o laço do `f.tele` com
texturas próprias; o contorno que eu tinha posto foi retirado para não haver dois desenhos do mesmo aviso. As doenças na heroína (buffs `ail_*` da F4 parte C) tingem o corpo e soltam partículas,
como nos monstros.

**Crédito da fonte:** hoje o ícone é da skill que a heroína lançou por último. O evento `die` não diz quem matou, então
um estouro feito pelo Estopim (Insígnia) ou por um Abrasado ainda credita a skill. Pedir à frente de combate a fonte da
morte (ou um evento de estouro com a fonte) para o ícone certo.

Capturas (antes = `master` `b2215d7`; depois = este branch), em `screens/lado/`:
- `p7-estouro-02.png`, `p7-estouro-07.png`, `p7-estouro-13.png`: 6, 14 e 40 mortes de uma vez (antes, só os corpos);
- `p7-abrasado.png` e `p7-abrasado-revela.png`: a antecipação e a revelação do Abrasado;
- `p7-aviso-frio.png`: o aviso da Castelã no gelo;
- `estouro-volta.png` (em `art/raw/fx-vitrine`): o estouro da volta da aba.

**Banco "pico" com CPU 4×: não medido de forma válida.** A máquina ficou com a CPU entre 28% e 88% (outras frentes) durante
toda a parte; esperei 10 min por ela acalmar e rodei os pares mesmo assim: até a arena do `master` deu 7,1 fps no 1% pior
(`logs/p7b-A1.json`), e duas rodadas nem terminaram. Precisa ser refeito com a máquina calma, aos pares, com a mediana.
A rodada que terminou mostrou um defeito, corrigido: no pico, o tratamento completo saía 14 vezes em 10 s (sem histórico,
todo estouro de 8+ era completo). Agora há recarga de 1,5 s entre completos (o recorde e o primeiro grande passam sempre).

## Parte 7c: dois ajustes da revisão da coordenação

- **Dois "×N" colados no estouro grande** (`p7-estouro-13`): durante o estouro completo, o contador de combo some por 1,1 s
  e fica só o "×N" do estouro. Captura: `screens/lado/p7c-estouro-13.png`.
- **Números encavalados nas cadeias** (`p7-cadeia-04`: "3 5 3!", crítico e golpe comum de alvos vizinhos, que não somam
  por serem grupos diferentes): o número novo procura lugar livre (`placeNumber`: o próprio lugar, uma e duas alturas acima,
  os lados), com teste de propriedade de que, achando lugar, não cruza nenhum número vivo. Capturas:
  `screens/lado/p7c-cadeia-04-zoom.png` (4×) e `p7c-pico-09.png`.

## Revisão adversarial

Diff relido contra `game-feel`, `pixijs`, `javascript-testing-expert`, `vitest`, `systematic-debugging` e
`verification-before-completion`. O que achou e foi corrigido:

1. **Tremida saturada na horda.** Com trauma somado, mortes de elite (1 em 25 no banco), Estouros e contragolpes vindos às
   dezenas por segundo deixavam a câmera tremendo no máximo o tempo todo. Agora cada tipo de evento tem teto
   (`Trauma.add(amount, cap)`) e recarga por fonte; só chefe, pancadas e o fim da Marca chegam ao máximo. Teste novo de
   propriedade (nenhuma repetição passa do teto do evento), vermelho sem a correção e verde com ela.
2. **Tela parada na horda.** A pausa de 30–60 ms da morte de elite e raro valia para cada morte; no pico isso parava a arena
   várias vezes por segundo. Agora só pausa quando morrem até 4 monstros no mesmo frame, com recarga de 0,3 s (como o crítico).
3. **Clarão do Revide a cada golpe.** O Revide é a skill principal (golpe a golpe), e a guarda só arma depois da recarga
   de 3 s; o brilho de aço a cada escudada piscava sem dizer nada. Saiu. O clarão branco do contragolpe ficou, no máximo
   2 por segundo (o bloqueio que revida, na Muralha, dispara muitos).
4. Pequenos: a cópia da heroína deixou de alocar listas a cada quadro; a textura da silhueta é destruída com a arena.
5. **Números por cima da heroína no pico** (achado nas capturas depois da 1ª rodada da revisão): até 20 críticos, agora
   maiores em janela pequena, empilhavam em cima dela, e ela sumia de novo atrás dos números. O número de golpe nos
   monstros que passa pelo corpo dela fica com alfa 0,4 (dano recebido, BLQ e ESQ continuam opacos) e o teto duro baixou
   para 16 (`82f0ec0`).
6. **Banco "depois" medido com a GPU ocupada** (um lote do FLUX de outra sessão, GPU a 100% e 10,5 GB): quadros de até 1,25 s
   em todos os cenários, até no normal. Refeita com a GPU livre (tabela acima).

## Pendências

- **Guarda armada do Revide**: a arena não sabe quando a guarda está armada (o snapshot não manda `riposteT`); um brilho
  contínuo enquanto ela estiver armada pede um campo no snapshot (frente de combate ou F10).
- **Profundidade de cadeia**: a arena já lê o campo opcional `d` (profundidade, o nome da F4) no `FrameFx` de golpe (cor por elo). Falta a
  frente de combate (F4, parte B) mandar o campo, e com ele o contador "×N" de cadeia e o tom subindo por elo no som.
- **Som base na interface**: os sons de golpe, abate e drop ainda saem do `App.tsx` (não mexi em `src/ui`). Na F10, o
  `switch` de sons do `App.tsx` pode ir para `src/audio` (ao lado de `layers.ts`).
- **Cópia da heroína por cima dos monstros**: com algum efeito grande sobre ela, a cópia (alfa 0,45) também pinta por cima
  de um monstro que está na frente dela. É o preço de ela ficar acima dos próprios efeitos; no pico, a cópia opaca é o que
  deixa achá-la.
- **Horda com CPU 4×** já tinha 1% piores de 13 fps antes desta frente (200 monstros duros, sem morrer): é custo de
  monstros e simulação, não de efeito; fica para a medição de desempenho da horda (S1).
- A vitrine agora mostra o chão da zona de cada cena (a chave da sala inclui a zona): as capturas dos monstros de z1, z3,
  z4 e z5 mudaram de sala em relação às antigas, sem mudança de efeito.
