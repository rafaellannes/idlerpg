# Análise: online, mercado, grupo e arena PvP (2026-12-11)

Pedido do usuário: "quero que analise também para os planos futuros, como colocar online e a implementação de um
marketing para troca de itens, a parte social como pary, e também uma arena pvp, para lutar com jogadores e bots".

Isto é análise para a Fase 3 (e um pedaço que cabe na Fase 2). Nada aqui entra antes da revisão da Fase 1, e backend
só com aprovação explícita (CLAUDE.md). Os nomes novos são provisórios: o usuário escolhe.

## 1. O que já está pronto para o online (e o que falta)

O design previu o online desde o começo (`docs/design.md`, linhas 226–257, 737–749, 938–944):

| Já existe | Para que serve no online |
|---|---|
| Simulação determinística, todo aleatório de `sim/rng.ts` com seed | O servidor pode refazer uma luta, um craft ou um mapa e conferir o resultado |
| Item com id, origem (seed, mapa, data), Era e flag negociável/vinculado | Validar item no mercado; impedir item de save editado |
| `EconomyService` como interface | Hoje local; depois a mesma interface chama o servidor |
| Comandos tipados com zod (`bridge/protocol.ts`) | Viram o contrato da API (o design já fala em OpenAPI a partir dos schemas) |
| Economia separada por Era | Cada Era online começa do zero, como a temporada |
| Loadouts exportáveis como texto (RF-35, Fase 2) | O mesmo formato vira a "defesa" da arena PvP |

O que falta e é a decisão mais cara de todas: **o save local pode ser editado.** Tudo que é competitivo ou trocável
(mercado, ladder, arena) só é justo se o servidor puder confiar no personagem. Há três jeitos:

| Modelo | Como funciona | Custo | Risco |
|---|---|---|---|
| A. Servidor simula tudo | Cada jogador tem uma instância no servidor (é o que o CLAUDE.md chama de "instâncias por jogador") | Alto: CPU contínua por jogador, mesmo parado (é idle: roda 24 h) | Baixo |
| B. Cliente simula, servidor confere | O cliente manda o log de comandos + seeds; o servidor refaz por amostragem e sempre que algo vai para o mercado, ladder ou arena | Médio: só refaz quando importa | Médio: precisa do log completo e versão de dados fixa por Era |
| C. Confiar no cliente | Sem conferência | Baixo | Mercado e ranking quebram em dias |

**Recomendação: B**, com duas Eras separadas, como as ligas do PoE e as facções do Last Epoch:

- **Era Solo** (a de hoje): local, offline, sem conta. Pode editar o save, não importa.
- **Era Online**: conta, save na nuvem, log conferido. Só ela tem mercado, ladder e arena ranqueada. Item nunca passa
  da Solo para a Online.

Não medido ainda: quanto custa refazer 1 h de simulação no servidor. Antes de decidir entre A e B, medir com
`scripts/balance.ts` (que já roda sem tela) o tempo de CPU por hora de jogo. Se 1 h de jogo refeita custar menos de 1 s,
B fica barato.

## 2. Mercado (troca de itens)

### O que as referências fazem

- **PoE 2**: troca de moeda num livro de ofertas instantâneo (Currency Exchange); itens por "abas de mercador",
  assíncronas e offline, e o dinheiro cai numa aba de ganhos ([poe2wiki](https://www.poe2wiki.net/wiki/Asynchronous_trading),
  [Mobalytics](https://mobalytics.gg/poe-2/guides/async-trade-update)). A troca de moeda fica desligada no SSF.
- **Last Epoch**: o jogador escolhe uma facção. Com o Merchant's Guild ele troca no Bazar; com o Circle of Fortune ele
  não troca, mas acha mais e melhor. Os dois pagam com Favor, que só vem de matar e de missão, e item comprado não
  serve na outra facção ([Icy Veins](https://www.icy-veins.com/last-epoch/trade-and-item-factions-overview),
  [Maxroll](https://maxroll.gg/last-epoch/getting-started/item-faction-overview)).
- **Hero Siege**: mercado dentro do jogo, central na progressão ([PlayStation Store](https://store.playstation.com/en-us/concept/10010354)).
- **Torchlight Infinite**: mercado sem taxa (`docs/design.md`, linha 216).
- O design já guardou a lição: mercado eficiente e loot empolgante se anulam (`docs/design.md`, linha 257).

### O risco que só um idle tem

Num ARPG comum, o bot é trapaça. **Num idle, o jogo inteiro joga sozinho.** Qualquer pessoa pode abrir 20 contas e
deixar todas farmando: o mercado enche de itens de multicontas e o preço de tudo cai a zero. Isso pesa mais que a
fraude de save. Defesas, em ordem de força:

1. **Crédito de anúncio ganho jogando** (como o Favor): cada anúncio e cada compra custam um recurso que só vem de mapas
   concluídos na Era Online, com teto por dia. Multiconta continua possível, mas cada conta rende pouco.
2. **Limite de anúncios por conta** e conta só negocia depois de um marco (por exemplo, o Salão).
3. **Taxa em ouro** em cada venda: é dreno de ouro, que o balanceamento precisa (meta 80–90%).
4. **Item craftado entra no mercado com o histórico** (decisão do usuário, 2026-12-11: "a ideia é poder vender itens
   craftados também [...] é necessário colocar isso também"). Ver "Itens craftados" abaixo.
5. **Rastreio pela origem**: o servidor sabe de que mapa e de que seed veio cada item. Uma conta que vende mais do que
   seus mapas poderiam ter dado é marcada.

### Proposta

- **Duas metades**, como o PoE 2:
  - **Balcão de materiais**: livro de ofertas para itens empilháveis (Cinza Arcana, Pedras, Martelos, Óleos, Lascas,
    Selos). É troca instantânea; resolve o "material sobrando" que o design já citava.
  - **Feira** (nome provisório): o jogador expõe até N itens com preço em ouro; vende mesmo offline; o ouro cai numa
    caixa de ganhos.
- **Escolha por Era, como o Last Epoch**: ao entrar na Era Online, o jogador escolhe entre **negociar** (Feira e Balcão)
  e **achar sozinho** (sem Feira, com bônus de drop e de Insígnia). Assim o "loot empolgante" continua vivo para quem
  escolhe achar sozinho, e a troca existe para quem gosta.
- **O que não se vende**: Insígnias equipadas e moeda premium (não existe e não vai existir: contrato
  ético em `docs/retencao.md`).

### Itens craftados (pedido do usuário)

O jogador que acertou um item excelente na Bancada (Têmpera, Reforja, Ascensão, Afinar, Crisol) pode vendê-lo. Isso é
seguro porque o design já previu o necessário: **cada ação de craft usa RNG com a seed do item + o contador de ações**
(`docs/design.md`, linha 938). Então o item leva junto o seu histórico:

- **Histórico do item**: o drop original (mapa, seed) e a lista de ações (ferramenta, material, escolhas, como as chaves
  do Crisol). O servidor refaz a sequência inteira e confere que dá exatamente o item anunciado.
- **Conferência dos materiais**: o livro-razão (ledger) da conta mostra que ela tinha os materiais gastos em cada ação. Um
  item "perfeito" feito com 300 Martelos que a conta nunca ganhou é recusado.
- **Crisol**: a fusão consome 2 ou 3 peças; o histórico guarda as doadoras inteiras, cada uma com o seu histórico.
- **Assinatura**: o item mostra "Forjado por <herói>". Quem é bom de craft ganha nome na Era: é recompensa social sem
  dar poder, e vira um papel no jogo (o artesão) para quem gosta mais da Bancada do que dos mapas.
- **Taxa proporcional ao preço**: item caro paga mais taxa em ouro. É o dreno que segura a inflação dos itens de topo.
- **Mostrar o histórico ao comprador** (opcional): quantas ações, quais ferramentas. Ajuda a precificar e é bom conteúdo
  ("este anel levou 40 Reforjas").

O que continua preso: o item que está equipado na hora (precisa tirar antes) e as peças que uma escolha da Era marcar
como vinculadas, se a escolha "achar sozinho" existir.

## 3. Grupo (party)

### O problema

Grupo em tempo real num idle é caro e pouco útil: os dois heróis jogam sozinhos, então "jogar junto" vira assistir
juntos. Exige servidor de instância compartilhada, sincronia e alguém precisa estar com o jogo aberto.

### Três formas, da mais barata à mais cara

| Forma | Como é | Servidor | Valor social |
|---|---|---|---|
| 1. **Companheiro** | Pego a cópia (instantâneo) do herói de um amigo como aliado controlado pela IA por N mapas. Ele ganha uma recompensa pequena quando eu uso a cópia dele | Só guarda instantâneos | Médio: vejo a build do amigo lutando ao meu lado |
| 2. **Bando** (grupo assíncrono) | Até 4 amigos com metas da semana em comum ("abater 3 Corações da Ruptura"); cada um contribui com os próprios mapas, todos ganham | Contadores e recompensas | Alto para idle: cada um joga no seu horário |
| 3. **Grupo ao vivo** | Mesma sala, ao mesmo tempo, com lockstep determinístico | Instância compartilhada e sincronia | Alto, mas raro: os dois precisam estar online |

**Recomendação:** primeiro o Companheiro e o Bando; o grupo ao vivo só se o teste pedir. Regras que valem para todos:

- Loot sempre por jogador (cada um rola o seu), nunca no chão compartilhado: sem "roubar" drop.
- O monstro escala por herói no mapa (vida e quantidade), dentro dos dados, nunca no código.
- O Companheiro precisa de uma IA de aliado no combate. Hoje o combate é um herói contra monstros, então é trabalho de
  simulação.

## 4. Arena PvP (jogadores e bots)

### Como os idle fazem

Nos idle com arena (AFK Arena, Invokers, Guild Idle) a luta é **assíncrona e por instantâneo**: o jogador monta uma
defesa, o outro ataca, os dois são controlados pela IA. Ninguém precisa estar online. Ataques custam fichas que voltam
com o tempo, e o ranking usa Elo ou pontos ([Invokers](https://hitzone.helpshift.com/hc/en/3-invokers-titan-legacy/faq/125-arena/),
[Azur Games](https://azurgames.com/blog/the-nuances-of-matchmaking-in-kingdom-clash-finding-balance-and-fighting-exploits),
[Prydwen](https://prydwen.gg/afk-journey/guides/arena-teams)). Quando não há defesa de jogador suficiente, entra um
adversário gerado.

Isso combina com o Oathbrand: a simulação já é determinística, então **uma luta = duas builds + uma seed.** O servidor
refaz a luta e confere o resultado; o cliente só assiste.

### Proposta: a Liça (nome provisório)

- **Arena 1×1, herói contra herói**, os dois com a IA de sempre (posicionamento, skills, poções). Assistir é o conteúdo,
  como no resto do jogo.
- **Regras próprias de PvP num arquivo de dados** (`pvp.json`): multiplicador de vida, teto de redução, teto de
  atordoamento e de congelamento, duração máxima e desempate. **O PvP nunca muda o balanceamento do PvE.** Essa é a
  lição mais repetida de PoE e Diablo: quem balanceia PvP mexendo nas skills estraga o jogo de quem não liga para PvP.
- **Ecos** (os bots): instantâneos de builds geradas pelos presets do simulador (Martelo, Redemoinho, Muralha e os
  próximos) e, na Era Online, cópias de jogadores reais. Cada Eco mostra a fraqueza da sua build (regra do design:
  toda build tem uma fraqueza visível).
- **Fichas**: N ataques por dia, que voltam com o tempo. Ranking por Era com Elo, divisões e recompensa por divisão.
- **Recompensa de status, não de poder**: moldura do retrato, título, Renome, cosmético. Se a arena der poder, quem não
  gosta de PvP é empurrado para ela.

### O pedaço que cabe antes do online

**Uma Liça offline contra Ecos não precisa de servidor.** Os presets já existem no simulador. Ela pode entrar na Fase 2
como conteúdo de fim de jogo:

- ensina o jogador a ler a própria build ("perdi para o Muralha porque meu dano é todo de fogo");
- testa a IA herói contra herói e as regras de `pvp.json` antes do online;
- quando o online chegar, a mesma tela só troca o adversário gerado por cópias de jogadores.

## 5. Ordem sugerida

| Etapa | O que entra | Precisa de servidor? |
|---|---|---|
| Fase 2 | Liça offline contra Ecos; loadout exportável (RF-35), que já é o formato da defesa; log de comandos reproduzível | Não |
| 3a | Conta, save na nuvem, Era Online, conferência do log; ladder | Sim (o mínimo) |
| 3b | Liça ranqueada (cópias de jogadores + Ecos) | Só guarda instantâneos e refaz lutas |
| 3c | Companheiro e Bando | Instantâneos e contadores |
| 3d | Balcão de materiais, depois Feira (com itens craftados e histórico), com a escolha "negociar ou achar sozinho" | Sim, o mais delicado (multiconta, fraude) |
| Talvez | Grupo ao vivo | Instância compartilhada |

O mercado vem por último de propósito: é o que mais muda a economia, o que mais atrai fraude e o que precisa de mais
dados reais para precificar taxa e limites.

## 6. Custos e riscos

- **Backend**: ver seção 6b.
- **Versão dos dados por Era**: para refazer uma luta ou um mapa, o servidor precisa dos mesmos JSON de balanceamento
  daquela Era. Os dados de cada Era ficam congelados; o rebalanceamento só entra na Era seguinte, ou com migração
  explícita. Afixos já guardam percentil, então itens antigos sobrevivem a isso.
- **LGPD**: conta e telemetria pedem consentimento e dados mínimos (`docs/design.md`, linha 822).
- **Moderação**: nomes de herói e de Bando, denúncia. Chat aberto fica fora: só mensagens prontas no começo.
- **Custo de servidor num idle**: o modelo B só gasta CPU quando algo vai para o mercado, a ladder ou a arena. O modelo
  A gastaria 24 h por jogador.

## 6b. Qual backend (pedido do usuário: "nao precisa ser laravel, pode ser o backend mais recomendavel em questão custo/benefico")

O fator que decide: **a conferência roda a própria simulação do jogo, que é TypeScript.** Qualquer backend em outra
linguagem precisa de um segundo serviço em Node só para isso (era o plano com Laravel, `docs/design.md`, linha 749).

| Opção | A favor | Contra |
|---|---|---|
| **A. TypeScript no servidor (Node com Fastify ou Hono) + PostgreSQL** | Uma linguagem só; o servidor importa `src/sim` e os schemas zod direto (o contrato da API já existe); um deploy; time pequeno mantém | Precisa montar conta/login com biblioteca pronta |
| B. Laravel + PostgreSQL + serviço Node de conferência | Laravel tem conta, filas e painel prontos | Duas linguagens, dois deploys, regras de item em dois lugares se alguém "só copiar" uma validação para o PHP |
| C. Plataforma pronta (Supabase: PostgreSQL + login + tempo real) + funções Node | Login e banco no primeiro dia; plano gratuito para começar | A conferência de 1 h de simulação não cabe em função curta; custo sobe com uso; mais preso ao fornecedor |
| D. Serverless na borda (Cloudflare Workers + banco deles) | Quase zero de custo parado | Limite de CPU por pedido atrapalha refazer mapas e lutas; banco menos maduro para o mercado (concorrência, transações) |

**Recomendação: A.** Node/TypeScript + PostgreSQL, no mesmo repositório do jogo:

- **Conferência** numa fila dentro do próprio PostgreSQL (uma biblioteca de filas sobre o Postgres, sem Redis), com
  processos que importam `src/sim`. Um processo confere mercado, ladder e Liça.
- **Mercado** com transações do PostgreSQL (compra é uma transação: tira o item, move o ouro, cobra a taxa). Os testes
  de concorrência que o design pedia continuam valendo.
- **Login**: e-mail e conta de terceiros (Google, Discord; Steam depois, atrás de interface) com biblioteca mantida.
- **Hospedagem**: começar num servidor pequeno (VPS) ou num host de contêiner, com PostgreSQL gerenciado e backup
  diário. Custo inicial baixo; o que cresce é a CPU das conferências, e ela é medida antes (seção 1).
- **Se o jogo crescer**: os processos de conferência escalam sozinhos (mais máquinas lendo a mesma fila); a API e o
  banco seguem iguais.

Laravel continua barato, mas aqui o custo real não é o servidor: é manter as regras do jogo num lugar só. Por isso A.

## 7. O que preparar já, sem sair da Fase 1

Nada que mude o escopo, só não fechar portas:

1. Manter os testes de determinismo (mesma seed + mesmos comandos = mesmo estado) cobrindo tudo que entra: Insígnias,
   gatilhos, salas, Crisol.
2. Nunca usar o horário real nem `Math.random()` na simulação (já é regra).
3. Toda origem de item registrada (já é regra; conferir que Mercador Errante, Crisol e baús registram).

## 8. Perguntas para o usuário

1. A ordem da seção 5 está boa? Em especial: a **Liça offline contra Ecos na Fase 2**.
2. Na Era Online, a escolha "negociar ou achar sozinho" (como no Last Epoch) ou mercado para todos?
3. Nomes: Feira, Balcão, Bando, Companheiro, Liça, Ecos são provisórios.
