<p align="center">
  <img src="docs/readme/letreiro.png" alt="Oathbrand" width="489">
</p>

<p align="center">
  <b>Idle ARPG de Eras, no navegador.</b> A heroína luta sozinha; você escolhe o equipamento, a build e até onde ela desce.
</p>

<p align="center">
  <a href="https://rafaellannes.github.io/idlerpg/"><img src="docs/readme/jogar.png" alt="Jogar no navegador" width="236"></a>
  <br>
  <a href="https://rafaellannes.github.io/idlerpg/"><b>Jogar no navegador</b></a>: de graça, sem instalar e sem conta, no computador e no celular
  <br>
  <a href="https://rafaellannes.github.io/idlerpg/roadmap/"><b>Roadmap</b></a>: o que já dá para jogar e o que vem depois
</p>

<p align="center">
  <img src="docs/readme/horda.webp" alt="A heroína gira o Redemoinho no Círculo IX do Pátio em Cinzas, entre esqueletos e demônios: bolas de fogo cruzam a sala, ela bloqueia e se esquiva, e uma explosão de brasa estoura no bando com números de milhares" width="800">
</p>

> Estado: **Fase 1 (MVP), versão de teste.** Duas zonas, o Pátio em Cinzas e o Salão da Geada, os dez Círculos
> Infernais sobre elas e o Covil da Ruptura. Roda 100% no navegador, sem servidor, e pode ser instalado como app (PWA).

As imagens desta página são do jogo rodando, gravadas da tela em tamanho real; só a subida de nível é um close ampliado
2×. Para chegar ao Círculo IX sem semanas de jogo, a heroína subiu de nível pelo laboratório de teste.

---

## A ideia em uma linha

Um ARPG com profundidade de build, cortado para caber em check-ins de 2 a 5 minutos: **poucas decisões, todas fortes**.
Quem não tem três horas seguidas para jogar ainda caça loot, monta build e sente o herói crescer.

| Pilar | Na prática |
| --- | --- |
| **Caçar loot** | todo mapa tem chance real de um drop que muda a build; raridade tem cor **e** forma (■ Comum, ◆ Encantado, ★ Primoroso, ⬟ Abrasado) |
| **Build com poucas decisões fortes** | 3 ramos de Talentos, Votos que mudam a regra do jogo, Insígnias que encaixam nas skills |
| **Progresso sempre** | a heroína nunca para: avança, recua e se equipa sozinha quando você está fora |
| **Uma Era nova, um motivo para voltar** | cada Era traz uma mecânica e um recomeço |

---

## Como é jogar

<img src="docs/readme/abertura.webp" alt="Abertura: a heroína apoiada na espada diante das ruínas, com o braseiro aceso e a neve caindo" width="800">

Tudo começa ao pé do braseiro: escolha a classe, dê um nome e crie o herói. O Guerreiro abre esta Era; as outras
classes aparecem trancadas, com "em breve".

1. **A heroína limpa as salas sozinha.** Cada mapa tem de 4 a 6 salas, com levas, elites, raros, baús, santuários e
   um chefe no fim.
2. **O loot cai com peso.** O feixe tem altura e cor da raridade, o som muda com ela, e uma seta verde avisa quando a
   peça é melhor que a equipada.
3. **Você equipa, forja e distribui pontos.** O jogo calcula DPS, vida efetiva e defesa de cada troca antes de você
   confirmar.
4. **A heroína fica mais forte e desce mais fundo**: Círculo Infernal maior, monstros mais duros, drops melhores.

### Chefes

<img src="docs/readme/chefe.webp" alt="A heroína gira o Redemoinho contra o Carcereiro Ossudo; ele cai num clarão branco, o feixe do loot sobe do corpo e o selo da saída acende em dourado ao lado do baú" width="800">

Cada zona termina num chefe com golpes próprios e aviso no chão. Quando ele cai, o jogo desacelera por um instante, a
tela treme e o loot sobe em feixes. A morte fica registrada na Crônica.

### Loot que se lê de longe

<img src="docs/readme/drop.webp" alt="Um Cinto de Placas Primoroso cai no meio de um bando de esqueletos: a cadeia de explosões varre o bando, o contador salta para x68 e o feixe dourado sobe onde a peça caiu" width="800">

O feixe, a forma e o som crescem com a raridade, e o Primoroso junta luz antes de cair. Um filtro de loot decide o que
guardar, vender ou desmanchar em Cinza Arcana.

### Cadeias de gatilhos

<img src="docs/readme/cadeia.webp" alt="Uma cadeia de gatilhos atravessa um bando de esqueletos com escudos: um abate explode, a explosão mata o vizinho, o contador da cadeia salta para x20 e as curas da heroína somam num número só" width="800">

Talentos, Insígnias e Votos disparam efeitos ao acertar, ao matar e ao critar, e um efeito pode disparar outro. Nesta
build, a Reação em Cadeia, os Corpos que Estouram e o Voto Ruína em Cadeia fazem um abate explodir e a explosão matar o
vizinho. Onde a cadeia termina, um contador mostra quantos elos ela teve.

### Subir de nível

<img src="docs/readme/nivel.webp" alt="Close ampliado 2×: a heroína sobe de nível no meio da luta contra diabretes, com a coluna de luz, o clarão e o +1" width="800">

Subir de nível não abre janela e não interrompe a luta: sobe uma coluna de luz, a heroína brilha e o "+1" aparece
sobre a cabeça dela.

### Ruptura

![Enxame da Ruptura: crias roxas em cima da heroína e o Conjurador abrindo o portal](docs/readme/05-ruptura.webp)

A Ruptura abre no meio do mapa e solta um enxame: cada abate rende Lascas, e com Lascas se forja o Coração que abre o
Covil.

---

## Build

### Equipamento

<img src="docs/readme/equipamento.webp" alt="Equipamento: a heroína no boneco, os espaços de equipamento, dano por segundo, vida e defesa, e a bolsa cheia" width="800">

A heroína veste o que você equipa: a peça aparece no boneco. A carta do item mostra cada afixo com tier e faixa de
valor, e a diferença de dano, vida e defesa contra a peça equipada.

### Bancada: a forja

<img src="docs/readme/reforja.webp" alt="Bancada: o Martelo de Reforja bate numas Grevas Primorosas de nível 51 e os cinco afixos novos acendem um a um, com tier e faixa de valor" width="800">

Receitas fixas, sem sorteio escondido. Cada ferramenta tem papel claro:

| Ferramenta | O que faz |
| --- | --- |
| **Óleo de Polimento** | sorteia de novo o valor de cada afixo, sem mudar o tier |
| **Pedra de Ascensão** | sobe a raridade (Comum → Encantado → Primoroso) e acrescenta um afixo |
| **Martelo de Reforja** | sorteia afixos novos; com o **Grampo**, um afixo escolhido fica preso |
| **Têmpera 0–5** | +4% por nível nos stats base da peça, paga com Cinza Arcana e ouro, e nunca falha |
| **Afinar** | sobe um tier do afixo escolhido, até o teto do nível do item |
| **Crisol** | funde até duas peças doadoras numa peça base |

Cada peça nasce com um orçamento de **Calor**, que limita quanto ela ainda aguenta na bigorna. A forja revela os afixos
um a um, e um T1 ganha brilho e som próprios.

### Talentos e Votos

<img src="docs/readme/talentos.webp" alt="Talentos: o ramo Sangue completo, com dois Votos escolhidos (Pacto de Sangue e Ruína em Cadeia), e os ramos Ferro e Fúria ainda vazios" width="800">

Três ramos de Talentos, com anéis que abrem conforme você investe. Com 22 pontos num ramo vem o primeiro **Voto**: um
nó que muda a regra do jogo, por exemplo o Bastião, a Pira e a Ruína. Skills ganham **Insígnias** de força, elemento e
gatilho, com prévia do ganho antes de encaixar.

### Mapas e Círculos Infernais

![Mapas: a rota do Ato I, o funil dos Círculos Infernais I a X e a carta do Círculo III com a regra, o Fervor e as checagens](docs/readme/09-mapas.webp)

Cada zona desce dez **Círculos Infernais**, cada um com uma regra (por exemplo, toque gelado), mais monstros e mais
raridade. O **Fervor** aperta o mapa em troca de recompensa, e o automático para antes de arriscar a heroína.

### Mercador e Insígnias

![Mercador: estoque, Prateleira de Insígnias, Aposta por espaço com as chances de cada raridade, compra, troca e desmanche](docs/readme/10-mercador.webp)

---

## No celular

<p align="center">
  <img src="docs/readme/13-celular-covil.webp" alt="Covil em 360 px de largura: a heroína entre esqueletos, cavaleiro e espectro" width="300">
  &nbsp;&nbsp;
  <img src="docs/readme/11-celular-equipamento.webp" alt="Equipamento no celular em pé: bolsa com 60 peças, filtros por raridade e menu de baixo" width="300">
</p>

O mesmo jogo, em pé, com a arena grande, alvos de toque de 44 px ou mais e a carta do item abrindo como folha.

---

## Rodar

Precisa de Node 22.

```powershell
npm install
npm run dev          # http://localhost:5173 (em Opções fica o laboratório: níveis e materiais na hora)
```

| Comando | Para quê |
| --- | --- |
| `npm test` | testes unitários, de propriedade e golden (Vitest) |
| `npm run test:browser` | layout real e vitrine de efeitos no Chromium (capturas em `art/raw/fx-vitrine`) |
| `npm run typecheck` | TypeScript estrito |
| `npm run build` | build de produção, com checagem do orçamento de download |
| `npm run balance` | simulador de balanceamento sem tela |
| `npm run personas` | a primeira hora de quem joga, parado e ativo, em 8 sementes |

O endereço `?test=1` abre o modo de teste: semente fixa, tempo congelado e `window.__TEST__`.

## Como é feito

- **Simulação determinística num Web Worker.** Todo aleatório sai de um gerador com semente, e o tempo é o contador de
  ticks (10 por segundo). A mesma semente dá a mesma partida.
- **A interface nunca calcula regra.** Um clique vira um comando tipado e validado (zod), o worker aplica e devolve um
  retrato pronto, com DPS, vida efetiva e comparações.
- **Números de balanceamento em JSON** (`src/data/*.json`), validados por schema. Afixos guardam o percentil, então dá
  para rebalancear itens antigos.
- **Arena em PixiJS 8**, interface em Preact 11 com signals, save em IndexedDB com migrações e backup, e trava de aba.
- **Testado de verdade:** mais de 1.800 testes unitários e 600 de navegador, simulador de balanceamento e personas.

| Pasta | O quê |
| --- | --- |
| `src/sim/` | regras puras: combate, itens, crafting, economia, filtro, eventos de mapa |
| `src/worker/` | worker da simulação, autosave e snapshots |
| `src/render/` | arena PixiJS e efeitos |
| `src/ui/` | telas, HUD e kit de componentes |
| `src/data/` | balanceamento em JSON |
| `src/persist/` | save, migrações e trava de aba |

## Documentação

- [`docs/design.md`](docs/design.md): design do jogo e glossário ("Nomes do jogo")
- [`docs/PROGRESSO.md`](docs/PROGRESSO.md): estado atual e próximos passos
- [`docs/DECISOES.md`](docs/DECISOES.md): decisões tomadas e por quê
- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md): pastas, fluxo e formato do save
- [`docs/arte.md`](docs/arte.md): direção de arte, pipeline e licenças; a seção "Capturas do README" explica como
  as animações desta página são gravadas (`scripts/readme/`)

## Arte e licenças

A pixel art foi gerada com o PixelLab (uso comercial livre pelos termos do serviço) e com FLUX.1 [schnell] (Apache-2.0),
e depois revisada e retocada à mão. Molduras e botões foram desenhados à mão, pixel a pixel. As fontes são OFL, com as
licenças em `public/licencas/`. Detalhes e origem de cada peça: [`docs/arte.md`](docs/arte.md).
