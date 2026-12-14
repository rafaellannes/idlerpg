# Decisões de implementação

Registro curto das decisões tomadas durante o código (o design de jogo está em `design.md`).
Formato: data — decisão — por quê.

- 2026-12-09 — Classe da Fase 1: **Guerreiro** (FOR, Fúria). — O herói "Exilado" usa lâmina; corpo a corpo é o
  mais legível para validar combate, Insígnias e IA.
- 2026-12-09 — Arte do protótipo **gerada por código** (templates pixel + contorno sel-out automático +
  iluminação em faixas com dithering), sem baixar packs LPC. — Mantém o download < 2 MB, sem pendência de
  licença; o render lê sprites por uma camada de atlas, então packs LPC/Mana Seed entram depois sem mudar a lógica.
- 2026-12-09 — Áudio da Fase 1 via **WebAudio sintetizado** (bipes por raridade/level up), sem howler. — Zero assets.
- 2026-12-09 — Carteira (ouro + materiais) e baú pertencem à **Era**, não ao personagem. — "Economia separada por
  temporada" + baú compartilhado.
- 2026-12-09 — Todo item (inclusive Encantado/Primoroso) tem 1–2 implícitos básicos; eles não contam no limite
  de 3/5 afixos. — Pendência #1 do design.
- 2026-12-09 — Escolha da Ruptura é uma **configuração permanente** ("ao encontrar: entrar/ignorar"), não um
  popup. — O jogador não está olhando; a escolha vale para todos os mapas até mudar.
- 2026-12-09 — Árvore da classe na Fase 1: 8 skills (ranks 1–10) + passivas; dados em `data/classes.json`.
  Meta de ~40 nós completa na Fase 2.
- 2026-12-09 — **Inventário cheio**: se o drop guardado for melhor que o equipado (ou valer mais que o pior item
  destravado), o pior item é vendido para abrir espaço; senão o drop é vendido. Tudo passa pela lixeira (desfazível).
  — Bug achado no simulador: com o inventário cheio, todo drop era vendido e o herói parava de evoluir.
  Bolsa de transbordo limitada + opções configuráveis ficaram no backlog (pedido do usuário).
- 2026-12-09 — Curvas de monstro = base × L^pot × cresc^L (vida, dano, XP). — Exponencial pura divergia do poder do
  herói (fácil cedo ou impossível tarde). Números em `monsters.json → scaling`.
- 2026-12-09 — **Avanço/recuo automático** (modo "advance"): zona nova logo após o 1º clear; conteúdo já visto só
  depois de 8 mapas seguidos sem morrer e com todos os checks passando; 2 mortes seguidas → recua um nível.
  — "Progresso sempre": o herói nunca fica preso morrendo enquanto o jogador está fora.
- 2026-12-09 — Herói sai de golpes marcados de chefe depois de 0,5 s de reação (se não estiver atacando).
  — "O herói se posiciona sozinho"; golpe marcado continua ignorando esquiva/bloqueio.
- 2026-12-09 — **Skills do Claude Code só no projeto** (`.claude/skills/`, nunca globais). Terceiros copiados sem
  alteração e só de fontes oficiais/mantenedores com licença: `pixijs` (PixiJS), `vite` e `vitest` (antfu),
  `javascript-testing-expert` (fast-check). Locais: `preact-ui`, `browser-platform`, `zod-v4`, `arpg-balance`.
  Origem, commit e motivos de recusa em `.claude/skills/SOURCES.md`. — Pedido do usuário; diretrizes técnicas §12.
- 2026-12-09 — **Trava de aba sem Web Locks**: posse no localStorage com pulsação (5 s); outra aba viva = aviso,
  não simula. Sem Web Locks e sem storage = não simula. — Diretrizes: nunca duas simulações do mesmo save.
- 2026-12-09 — **Save por evento**: comandos que mudam o save, mapa concluído e subida de nível pedem save; o worker
  agrupa e grava 2 s depois (além do autosave de 30 s e ao ocultar a aba). Falha de save vira mensagem própria
  (`saveFailed`) para a UI avisar. — Diretrizes §6.
- 2026-12-09 — **Registro de comandos** (últimos 100, com tick) + relatório de bug local (seed, tick, comandos, erros).
  Não vai para o save. — Reproduzir bugs com a simulação determinística.
- 2026-12-09 — **Plataformas futuras** (pedido do usuário): versão Windows e Steam depois; online com instâncias
  separadas por jogador, mercado e grupos (party) na Fase 3. Hoje isso só impõe: bundle estático com caminhos
  relativos, nada de CDN, recursos de plataforma (conquistas, nuvem) atrás de interfaces como o `EconomyService`,
  e simulação determinística por seed + comandos (base para validação no servidor). Party em tempo real exigirá
  revisar a arquitetura (instância hospedada no servidor ou no anfitrião) — decisão em aberto.
- 2026-12-09 — **Nome do jogo: Oathbrand** (subtítulo em PT: "A Era da Cinza"). "Ashbound" era só o codinome do
  design. Nome em inglês para a Steam; "Marca do Juramento" liga o Juramento (keystone) ao ferro em brasa e à heráldica.
  Busca na web: nenhum jogo com esse nome (Emberwake foi descartado por já existir). Registro de marca: pendente.
  Banco do save mudou de nome (`oathbrand`): saves de desenvolvimento anteriores não são migrados.
- 2026-12-09 — **Arte**: pack CC0 (0x72 DungeonTileset II, 16 px) para cenário, monstros e itens agora; pixel artist
  depois para herói, chefes e UI. Arte gerada por código fica como reserva/placeholder. — Escolha do usuário.
- 2026-12-09 — **UI/UX**: mockup visual aprovado pelo usuário antes de reformar a interface no código.
- 2026-12-09 — Vida efetiva pesa o **pior** elemento (50% pior + 50% média). — Faz "Equipar melhorias" corrigir o
  furo de resistência que mata, em vez de empilhar a resistência que já sobra.
- **Mockup 1 de UI reprovado (2026-12-09)**: painel fixo cortando a arena e arte 0x72 16 px ficaram genéricos. Nova regra: mundo em tela cheia com UI nos cantos e janelas por cima, como as referências (`docs/arte.md`). Skill `frontend-design` (Anthropic, Apache-2.0) adotada para trabalho visual. Pack de arte definitivo ainda em escolha.
- **Arte gerada localmente (2026-12-09)**: FLUX.1 schnell (Apache-2.0) no ComfyUI da GTX 1080 Ti, sem custo. Arte final passa por `scripts/art/pixelate.mjs`. Dependência nova `pngjs` (dev, MIT, sem dependências) só para ler/gravar PNG nos scripts de arte.
- **Animação pelo PixelLab, plano grátis (2026-12-09)**: o FLUX local não mantém o personagem igual entre quadros, então não serve para animar. Sugestão do usuário, aceita para começar: PixelLab grátis (40 gerações + 5/dia, uso comercial liberado, arte é do usuário) via MCP oficial, partindo dos sprites aprovados. Cenário, objetos e ícones seguem no FLUX local. Pagar o Tier 1 (US$ 12/mês) só se o teste da heroína convencer. Detalhes e custos em `docs/arte.md`.
- **Personagens HD na arena (2026-12-09)**: a arena continua com coordenadas lógicas de 320×192 (tiles de 16 px), mas o canvas renderiza na escala da tela (`renderer.resize(320, 192, escala × devicePixelRatio)`) em vez de ser ampliado por CSS. Os sprites do PixelLab entram a 1/4 (4 px do sprite por px lógico), então a regra e as posições não mudam. — Mantém a simulação e a sala intactas e mostra o detalhe dos sprites.
- **Luz dos personagens por tinta (2026-12-09)**: herói e monstros passaram para cima da camada de escuridão pontilhada; a luz chega a eles por tinta contínua calculada com a mesma fórmula da sala (`lightLevel`). Piso de brilho 0,8 para a heroína (carrega luz) e 0,4 para monstros. — O pontilhado de 1 px lógico virava um xadrez sobre sprites HD e deixava a heroína com cara de fantasma.
- **Atlas como PNG com paleta (2026-12-09)**: `scripts/art/atlas.mjs` grava PNG indexado (até 255 cores + transparente) sem dependência nova (`zlib.crc32` do Node 22). — 215 KB contra 601 KB em RGBA; cabe no orçamento de 2 MB com folga para os monstros.
- **HUD sobre o mundo (2026-12-09)**: a arena ocupa a tela e o HUD fica nos cantos; as abas viraram janelas presas à direita, para o combate seguir visível. Vida, mana, habilidades, poção, fúria e XP ficam num **bloco só no centro de baixo** (o usuário reprovou a versão com globos nos cantos, que espalhava o que se lê junto). Mana à direita, junto das habilidades que a gastam; fúria no trilho da barra. Sem informação repetida (vida só no globo; nome do golpe só sobre a heroína). Análise completa em `docs/ux-hud.md`.
- **Luz da heroína quente e discreta (2026-12-09)**: o círculo azul aditivo de antes parecia uma aura mágica sobre o sprite HD; agora é uma luz de tocha fraca.
- **Sem faixa preta em volta da sala (2026-12-09)**: a sala segue 320×192 em escala inteira; o que sobra da janela mostra a rocha da masmorra (o mesmo topo de parede da borda, repetido sem emenda e alinhado ao tijolo da sala) com vinheta que começa nas quinas da sala. — O usuário achou a tela "muito preta"; o fundo borrado de antes continuava escuro e parecia um erro.
- **Caixa do HUD de 16:9 a 4:3 (2026-12-09)**: em tela alta a caixa cresce até 4:3, não até a tela inteira. — As janelas ganham altura (o inventário cabe) e o HUD emoldura a sala sem se espalhar pelas bordas, que era a outra queixa.
- **Molduras de pixel art do PixelLab (2026-12-09)**: uma célula de ferro (64 px) serve de nine-slice para todos os painéis pequenos e, recortada por dentro (linha de bronze), para as células de item. Fundo liso em CSS no miolo em vez de esticar o miolo da imagem (esticado, o chanfro virava faixa). — Uma peça só dá unidade visual e custa pouco no orçamento.
- **Inventário com o arranjo do Path of Exile (2026-12-09)**: pedido do usuário. Espaços no lugar do corpo e do tamanho do tipo (arma e escudo 2×4, peito 2×3, elmo, luvas e botas 2×2, cinto 2×1, anéis e amuleto 1×1), posição por `grid-template-areas`, ícone em escala inteira (2×) nos espaços grandes. A silhueta da heroína atrás foi tirada: ficava escondida pelos espaços e só sobrava ruído.
- **Ícones de item do FLUX reduzidos a pixel art (2026-12-09)**: `scripts/art/icons.mjs` tira o fundo, gira para a diagonal o que vem deitado, reduz para até 44 px com 20 cores, apaga sobras soltas e grava com o id da base; a interface acha o ícone pelo nome do arquivo (`import.meta.glob`). Cada imagem passa pela revisão antes de entrar (três armas reprovadas e refeitas).
- **Captura em tamanho real para revisão (2026-12-09)**: `scripts/art/shot.mjs` abre o Chromium do Playwright já instalado na máquina pelo protocolo de depuração (WebSocket nativo do Node 22), sem dependência nova. — A captura do painel do navegador encolhe a tela e não deixa julgar pixel.
- **Salas por kit do PixelLab (2026-12-09)**: cada zona ganha um kit gerado uma vez (create-room com kit de 64 px, rocha por create-tileset, lajes e blocos 2×2 por inpaint no miolo de um mosaico da laje base, objetos por map-objects) e a sala é montada em tempo de jogo a partir dos caracteres de `rooms.json`. Muralhas pela grade dupla ("Wang de cantos"): a peça é escolhida pelo padrão 4×4 do kit, a mais específica vence. — A simulação não muda (a sala segue 320×192 e os mesmos caracteres) e a mesma sala pré-desenhada fica diferente a cada semente.
- **Lajes e manchas por inpaint, não por objeto solto (2026-12-09)**: o gerador de objetos não sabe pintar coisas rentes ao chão (cinza e queimado viraram bolhas). Repintar só o miolo de um mosaico da laje base mantém as bordas idênticas, então a variação encaixa em qualquer lugar. Espelhar a laje foi descartado (desenho de caleidoscópio).
- **Escala de pixel inteiro com arte HD (2026-12-09)**: com o kit de 64 px a arena prefere a escala em que cada pixel da arte cai num pixel de tela (4 em 1080p), se não encolher a sala para menos de 80% do possível; senão usa a maior escala e suaviza. — Em 1,25 px de tela por pixel de arte tudo borrava; a sobra em volta agora é rocha HD, não preto.
- **Orçamento de download de 2 MB para 3 MB (2026-12-09, com o usuário)**: o limite de 2 MB veio do pedido inicial de jogo leve, mas com ele a arte ficou ruim; a meta é leve **e** com qualidade visual. O download inicial (zona 1 + interface) passa a 3 MB, ainda medido pelo tamanho bruto; kits e monstros das outras zonas passam a carregar sob demanda quando o segundo kit entrar. As metas de desempenho não mudam (60 FPS com 200 entidades, menos de 300 MB de RAM).
- **Monstros no estilo da heroína (2026-12-09)**: criados do zero pelo modo pro do PixelLab com a heroína como personagem de estilo (mesmo contorno, sombreamento e escala), 25 gerações cada; animações no pixminimax de frente e de lado e no v3 de costas e na morte (o pixminimax vira o personagem de frente para a câmera nos golpes). Só as direções desenhadas vão para o atlas: o resto é espelho ou a vizinha mais próxima. — ~300 gerações para os três monstros do Pátio, com revisão quadro a quadro.
- **Morte no corpo, não no sim (2026-12-09)**: a simulação tira o monstro no quadro da morte e manda um efeito "die" no lugar; a arena casa o efeito com o monstro que sumiu e deixa o corpo tocando a queda antes de sumir. A regra continua toda no worker.
- **A sala só vai no quadro quando muda (2026-12-09)**: quadro forçado depois de comando não reenvia mais a sala (antes cada clique na interface fazia a arena reconstruir a sala e piscar). Proteção dupla: a arena também ignora sala repetida.
- **Luz em poças nas salas HD (2026-12-09)**: a pedido do usuário ("iluminação meio estranha"). Antes, quatro tochas na mesma linha, com queda linear e raio grande, somavam uma faixa alaranjada no terço de cima e deixavam o resto escuro por igual. Agora: queda quadrática (`fall: 2` na luz, a mesma conta na escuridão e na tinta dos personagens), tochas que jogam a luz no chão à frente da parede, muralha que recebe só 25% da luz (o brilho não vaza para a rocha acima), penumbra azulada de noite e brasas pintadas no chão com luz fraca. As salas desenhadas por código não mudam.
- **Limite de zonas nesta versão (2026-12-09, com o usuário)**: a versão vai até a zona 2 (`flags.json` → `content.zoneLimit`), com as outras zonas e os Círculos marcados "em breve" e o avanço automático parando no limite; um save parado além dele volta para a última zona aberta. A Bancada passou da zona 3 para a 2, para o crafting caber. O simulador de balanceamento cria o jogo sem limite. — Polir os detalhes de uma fatia pequena antes de produzir arte e conteúdo para o resto.
- **Heroína nova, A1 (2026-12-09, escolha do usuário)**: a anterior "perdeu a identidade" ao lado dos monstros novos (mais magra, menos detalhe, de costas uma mancha vermelha). Três conceitos pelo modo pro do PixelLab no estilo da anterior; o A1 liga a heroína ao nome do jogo (marca do juramento em brasa visível de frente e de costas, trança clara que lê de costas, aço e bronze da paleta do HUD). Atlas pelo empacotador genérico (`art/prompts/heroina.json`, tela 320 com o pé em 160/292); a arena lê a âncora do atlas em vez de uma constante. Golpe de lado refeito (cortava no 2º quadro com rastro branco).
- **Telas: plano só depois das referências (2026-12-09, pedido do usuário)**: a primeira análise das telas foi escrita sem pesquisar e foi refeita. Fontes: capturas oficiais da Steam (PoE, PoE 2, Hero Siege) e o site do Ashensfall (abertura, heróis e a página de builds, que reproduz o equipamento do jogo); a wiki do PoE 2 e o Mobalytics têm proteção contra robôs e não foram contornados. Conclusões que guiam o plano: janela com textura e faixa de título, nenhum controle nativo do navegador, ícone antes de texto, fonte de jogo com cor por papel, dica rica centrada com rodapé de atalhos, o herói visível, números grandes só onde se decide. Personagem, Skills e Árvore da Brasa viram uma janela com abas (a mesma decisão: a build).
- **Nada igual ao Ashensfall (2026-12-09, pedido do usuário: "precisa modificar o que está muito igual, inclusive na interface, na parte de caçada")**: ele vira referência de qualidade, não de layout nem de nomes; a regra entrou no CLAUDE.md. Comparação pelo texto da wiki e do site dele e por um quadro do HUD lado a lado. Trocados: Juramento (keystone) → Voto (lá é a especialização; "Voto" combina com Pacto de Sangue, Bastião...), Golpe Sísmico → Fissura, Salão do Trono Caído → Salão da Geada, Trono de Brasas → Altar das Brasas, Insígnia da Vigília → Insígnia da Constância, partes de nome de item (Juramento, Vigília, Partido, "do Trono" → Martírio, Clausura, Fendido, "da Cripta"; mesma posição nas listas, então itens salvos continuam válidos). O painel "Caçada" saiu do HUD (tempo e abates na trilha das salas, XP/h na barra de XP, ouro/h junto do ouro, drops na Crônica) e a faixa do topo com logo, moedas e menu de texto vira menu de ícones no canto de baixo. A marca da heroína passa a se chamar "marca em brasa".
- **Selos do menu vêm do worker (2026-12-09)**: `StateSnapshot.attention` diz o que pede atenção em cada janela (ponto de atributo; ponto de skill ou Insígnia que cabe num encaixe livre; item melhor; bolsa cheia). Antes a UI calculava só pontos e melhorias, e as Insígnias ficavam paradas sem aviso. Comando recusado pelo worker vira aviso no canto (`useAct`): recusar em silêncio parecia botão quebrado (caso do desequipar com a bolsa cheia).
- **Menu de janelas embaixo à direita (2026-12-09)**: grade de ícones com tecla, como PoE e Hero Siege; o topo da tela fica livre (a faixa de cima era a do Ashensfall). No celular vira fileira no topo.
- **Primeira hora guiada e automação conquistada (2026-12-09, pedido do usuário: "de início tem que ser progressivo para o jogador entender como equipar, como melhorar, distribuir os pontos")**: passos guiados por dados (`src/data/onboarding.json`, `src/sim/onboarding.ts`); o worker decide o passo e a UI só destaca. Skills, Bancada e Filtro abrem pelo gatilho (1º ponto de skill; 1ª Pedra depois do Pátio e nível 4; bolsa a 75%), não mais por zona vencida. "Equipar melhorias" e "Alocar pontos" automáticos começam travados e liberam depois de 3 equipadas e de 2 distribuições + 1 rank à mão (regra do design: o que se repete vira automação). Pátio com chefe só no 5º mapa, 4–5 salas e sem Primoroso; 1ª vitória no Salão dá Insígnia que cabe na skill principal. Save versão 2 (quem já jogava fica com tudo liberado). O simulador de balanceamento joga como veterano (`skipOnboarding`). Golden do jogo atualizado de propósito (10 min agora vencem só o Pátio).
- **Celular em pé com arranjo próprio e câmera (2026-12-09, escolha do usuário)**: o HUD era uma caixa 16:9 centrada e virava uma faixa de ~290 px no meio do celular, em cima da arena. Agora `isPortrait` (largura ≤ 900 e proporção < 0,8) põe a classe `.retrato`: arena no topo com câmera (`fitViewport` modo 'pan' escala pela altura e mostra ≥ 55% da sala; `panOffset` segue a heroína), HUD em faixas, menu como barra de navegação embaixo (polegar, 44 px), vida no cartão, textos de toque. Princípios das referências de interface no celular: ações embaixo, elementos presos às bordas, HUD mínimo, alvos ≥ 44 px; a queixa mais comum ao Hero Siege no celular é fonte e botão pequenos.
- **Efeitos desenhados que somam luz e números de dano discretos (2026-12-09, escolha do usuário)**: o Redemoinho (anel branco em código), os números (3×5 ampliados 5×, cinzas e amontoados) e os feixes de drop (retângulos) eram os pontos mais feios do teste visual. As referências mostram efeitos em sprite de pixel art (Hero Siege) e nenhum número (PoE). Os efeitos agora são sprites gerados no FLUX local sobre fundo preto (somam luz, o preto some), convertidos por `scripts/art/fx.mjs`. A luz com degradê (coluna) usa redução suave, porque a paleta curta virava retângulo. Os números (`src/render/numbers.ts`) usam fonte 5×7 em pixel inteiro de tela, cor por elemento, crítico separado, soma no mesmo alvo, limite de 12 e opção em Opções.
- **Save: pedido no meio de outro salvamento não se perde e o save desta sessão não é revalidado (2026-12-09)**: o teste de recarregar a página com um save de verdade perdia os últimos segundos. Duas causas no worker: um pedido de salvar que chegava durante outro salvamento era ignorado (agora roda de novo ao terminar), e cada gravação validava o `current` anterior inteiro com zod antes de escrever (agora pula quando esse `current` foi carregado ou escrito nesta sessão; `backupToKeep` em `src/persist/save.ts`). Ainda assim o navegador pode encerrar o worker antes de a gravação do `pagehide` terminar: fechar a aba de repente perde até 30 s (o intervalo do autosave), o que o progresso offline da Fase 2 compensa.
- **Arte da zona 2 por kit e atlas, carregada sob demanda (2026-12-09, pedido do usuário: "Arte da zona 2")**: Salão da Geada (kit do PixelLab como o Pátio) e atlas da Aparição, do Cavaleiro e da Castelã. Um teste exige kit e atlas para tudo o que aparece nas zonas 1 e 2 (zonas em polimento) e outro exige que todo kit tenha laje simples e bloco 2×2 (sem bloco a sala não montava e a arena da zona sumia). Na revisão das capturas: cavaleiros clareados (viravam silhueta preta), runa trocada por geada (parecia mira), Castelã 1,2× (não parecia chefe) e o nome do chefe por cima do enfeite da barra (o til de "Castelã" ficava coberto).
- **Crônica do chefe sem gênero (2026-12-09)**: "{boss} foi derrotado" saía "Castelã Gélida foi derrotado". Virou "Chefe vencido: {boss}". Frases com nome de monstro não podem flexionar pelo nome (Aparição, Gárgula e Castelã são femininos).
- **Orçamento do build: 6 MB no total, com relatório por parte (2026-12-09, decisão do usuário: "Subir o total, vamos precisar analisar a performance porém ao adicionar novas coisas sempre tende a crescer")**: com a arte HD da zona 2 o total passou de 3 MB (3,30 MB). O teto foi para 6 MB, que cobre as 5 zonas do Ato na densidade de arte atual (~0,72 MB por zona). Para o crescimento ficar visível, o `scripts/bundle-budget.ts` mostra o total por parte (código, fontes, arte inicial, pacote de cada zona), o download inicial e a memória de textura decodificada de cada parte (`scripts/bundleParts.ts`, testado).
- **"Equipar melhorias" mostra e conta o que vai fazer (2026-12-09, relato do usuário: "não funciona")**: a moldura de ferro da barra ficava por cima do botão e engolia o clique (o comando funcionava; a tela não deixava chegar nele). Além disso o número contava itens com seta de melhor (chegava a 56) e o botão troca no máximo uma peça por espaço. Agora o worker calcula o plano (`Game.upgradePlan`, o mesmo cálculo que o comando aplica), o número conta espaços e passar o mouse ou focar mostra o que entra em cada espaço e o ganho. O teste visual passou a conferir, em todo momento, se cada controle visível recebe o clique.
- **Trilha das salas com rótulo na sala certa e inimigos restantes (2026-12-09, pedido do usuário: "não dá pra saber exatamente quantas tem, aonde está")**: "Você está aqui" ficava sempre no meio, em qualquer sala. Agora cada sala é uma coluna com o próprio rótulo: vencida com ✓, a atual em brasa com a marca da heroína, a última com o chefe (☠) ou a saída. Embaixo, "Faltam X de Y inimigos nesta sala" (`map.foes` no quadro do worker).
- **Insígnia de presente sempre melhora a skill principal (2026-12-09, relato do usuário: "parece não alterar nada")**: o presente da 1ª vitória no Salão era sorteado entre as que cabem na skill, e as de conversão (Trovão, Brasa, Inverno) reduzem o DPS do começo (−6% a −11%: trocam o dano físico, que Força e arma aumentam, por elemento). Agora o sorteio é entre as que aumentam o DPS em pelo menos 5% (`giftInsignia`, testado) e o aviso diz de onde veio e onde encaixar. A explicação de cada Insígnia na tela fica para a reforma da janela de Skills.
- **Avisos não engolem cliques (2026-12-09)**: no celular a pilha de avisos cobria "Equipar melhorias", nós da árvore e campos de Opções. A pilha e o aviso passaram a deixar o clique passar; só os botões deles recebem clique.
- **1 ponto de atributo por nível, valendo 5× (2026-12-09, pedido do usuário: "estranho ganhar vários pontos ao subir de lvl"; aprovado com "pode seguir")**: antes eram 5 pontos pequenos por nível (+2 de vida por Força) e o primeiro nível chegava com 6 pontos de duas janelas. Agora 1 de atributo e 1 de skill por nível, cada ponto de atributo com 5× o efeito (Força +10 vida e +2,5% físico), atributos iniciais 3/2/1/2 e afixos de atributo ÷5 (1 a 6). A soma do herói no mesmo nível é a mesma (simulador dentro das metas antes e depois). Save v3: a migração devolve os pontos (atributos ao início, pontos livres = nível − 1). O passo guiado de atributos termina com 1 ponto. A ficha descreve o ponto com os números dos dados (os textos fixos saíram do i18n).
- **Movimento mais lento na base e bota que importa (2026-12-09, pedido do usuário: "o boneco se move muito rápido sem uma bota de movespeed")**: base 3,6 → 3,0 casas/s (os monstros do Ato andam 1,6–2,6); afixo de movimento das botas 5–25% → 10–30% e peso 70 → 140 (o afixo mais comum da bota, como no PoE). Teste de dados: sem bota a heroína anda no máximo 1,2× o monstro mais rápido do Ato; com a melhor bota, pelo menos 1,45×. Simulador: mapa médio 100–122 s (antes 99–133), mortes iguais. A análise do sistema inteiro (afixos, skills, árvore, efeitos e regras de consistência) está em `docs/analise-sistemas.md`.
- **Doenças por elemento, resistência dos monstros e conversão que soma (2026-12-09, passo 2 de `docs/analise-sistemas.md`; referências: Last Epoch e PoE)**: cada tipo de dano ganhou doença (`src/sim/ailments.ts`, números em `progression.json → ailments`): físico sangra (até 5 acúmulos), fogo queima (vale a mais forte, 15% de chance base), frio deixa 12% mais lento por acúmulo (até 3) e no máximo pode congelar 1 s (chefe não congela), raio choca (+10% de dano recebido por acúmulo, até 3; 15% base). A armadura do monstro (`dr`) passou a reduzir só o físico; os monstros ganharam resistência por elemento (Diabrete fogo 40%, Aparição frio 40%, Gárgula raio 30%, chefes no próprio elemento). O dano convertido usa os aumentos e os "mais" dos dois tipos (antes perdia o % físico): nenhuma Insígnia de conversão tira DPS, e cada uma traz a doença do destino. Stats novos: % fogo, % frio, % raio e chances de sangrar, queimar, chocar e congelar (os afixos entram no passo 3). A arena mostra a doença no monstro (gelo forte e parado, azulado, brasa e faísca piscando, gotas). Simulador: mapa médio 91–119 s, mortes iguais; o DPS mostrado inclui o dano ao longo do tempo e o choque esperados. O dreno de ouro abaixo de 30% em algumas builds já oscilava antes e fica para a economia.
- **Afixos com assinatura por espaço e famílias novas (2026-12-09, passo 3 de `docs/analise-sistemas.md`; pedido do usuário: "analisar quais afixos entram nos itens… veja a wiki do hero siege")**: cada espaço tem uma assinatura (botas movimento, luvas velocidade de ataque, escudo bloqueio, cinto cura da poção, arma +rank da principal, amuleto +rank em todas, elmo +rank nas de área), conferida por teste. 22 afixos novos, todos com efeito e teste (regra 7): % por elemento, chance de cada doença, penetração por elemento, dano contra chefes, contra inimigos com doença, % de dano recebido a menos (teto 40%, entra na vida efetiva), vida por abate, espinhos, cura e cargas da poção, % de experiência e "+rank" (passa do teto do nível até 13). Velocidade de uso de skills não-ataque existe como stat, sem afixo até a classe conjuradora. Do Hero Siege ficaram anotados para um passo próprio: gatilhos ao golpear, matar ou ser atingido, atributo especial nas raridades altas, runas, conjuntos e itens com custo. Simulador: mapas de 88 a 134 s, mortes até 1,3/h.
- **Marcos das skills com escolha (2026-12-09, passo 4 de `docs/analise-sistemas.md`, aprovado: "Sim, implementar")**: cada skill ganhou marcos nos ranks 2, 4, 6 e 8 (além do 5 e do 10); os do 4 e do 8 são escolha entre 2, grátis e a qualquer hora (`chooseBranch`; sem escolha vale a primeira). Mesmo formato dos marcos de antes (`ranks`), agora com `add` (soma), `set` (substitui) e `options`. Mecânicas novas: crítico da skill, golpe a cada N (Terceiro Golpe), dano contra chefes da skill, Quebra-Armadura (alvo toma mais), Grito de Batalha (próximos golpes mais fortes), Grito Intimidador (monstros causam menos), gritos que fazem sangrar ou chocar, Frenesi e Fúria Imortal depois da suprema, Tornado, onda da aura (Explosão de Ferro), aura que deixa lento quem bate e fenda no chão do Golpe Pesado. Os textos dos marcos usam os números dos dados. Save v4. Balanceamento: os marcos aceleraram a limpeza (o chefe caía em 14–19 s, abaixo da meta de 20 s); a vida dos monstros cresce um pouco mais nos níveis altos (crescimento 1,037 → 1,041: +2% no nível 5, +19% no 44), o choque vale 8% por acúmulo (era 10%), o Martelo do Trovão dá +50% de chance de chocar (era garantido), o Peso do Martelo +10% contra chefes e o Grito de Batalha +35%; a Fissura troca as 2 ondas do rank 2 por +1 de alcance. Simulador nas duas sementes: mapas de 83 a 110 s e chefes de 22 a 36 s, dentro das metas; só o dreno de ouro de uma build fica abaixo de 30% (economia, já oscilava).
- **Zona 2 exige 200 de vida e 20 de DPS; alocação automática libera com 1 distribuição (2026-12-09, simulação crítica pedida pelo usuário)**: as jornadas por persona mostraram o novato guiado morrendo 5 vezes na 1ª hora: o avanço automático o levava ao Salão no nível 3 com 13 de DPS (a zona só pedia 120 de vida). E o passo de atributos fechava com 1 distribuição enquanto a alocação automática pedia 2, então o guiado nunca a liberava e acumulava pontos (6 de 8 parados). Agora a zona 2 pede 200 de vida e 20 de DPS e a alocação automática libera com 1 distribuição e 1 rank de skill (teste liga os dois números). Resultado (60 min, sementes 1 e 3): guiado e veterano com 0 mortes, Salão aos 12–17 min, tudo gasto e equipado; passivo fica no Pátio com 0–1 morte (o guia chama para equipar).
- **Ondas de reforço e golpes especiais dos monstros pela dificuldade (2026-12-09, pedido do usuário: "os inimigos precisam atacar/movesets pela dificuldade, waves")**: cada sala comum tem ondas de reforço que entram pelas portas quando a onda atual está quase morta (sobra até 25%); a sala só termina depois da última. Pátio sem ondas (ensina o jogo; com ondas o novato passivo morria), Salão 1, zonas 3–4 de 1 a 2, zona 5 2, Círculos +1. A trilha mostra "Onda 2 de 3". Cada espécie ganhou um golpe especial com aviso no chão (Esqueleto: investida; Diabrete: rajada de 3; Cavaleiro: salto com impacto; Aparição: explosão de gelo; Gárgula: salto elétrico; Cria da Ruptura: investida; Guarda do Cofre: salto); elite e raro usam sempre (raro com recarga 25% menor), os comuns a partir do nível 9–11 da área. Balanceamento: mortes no começo subiram (avanço automático entrando cedo demais no conteúdo mais duro); as exigências das zonas 3–5 subiram (vida 300/450/560, DPS 60/100/140) e o Cavaleiro bate 1,2× (era 1,4×). Simulador 10 h: abates por hora 4.400–6.100 (eram 3.500–4.400), mapas de 96 a 129 s, mortes de 0,1 a 2,2 por hora, todas as builds no Círculo 3; dentro das metas nas duas sementes.
- **Recarga das skills legível e nome da área em destaque (2026-12-09, pedido do usuário)**: a barra mostra um relógio que gira com os segundos que faltam, apaga o ícone com "sem mana" ou "sem Fúria" (o worker manda o motivo) e pisca quando a skill volta. O nome da área ficou grande, na fonte de título, com filetes de bronze e o nível; ao entrar numa área nova, o nome aparece grande no centro por alguns segundos.
- **Baú, santuário e fenda em HD (2026-12-09, pedido do usuário: "melhorar baús e efeito")**: objetos do PixelLab no lugar dos desenhados em código; o baú abre (arte de aberto) com coluna de luz dourada, estouro e tremor curto.
- **Efeitos dos monstros, monstros dos eventos em HD e salas novas (2026-12-09, pedidos do usuário: "tem monstros amarelo genérico", "efeitos dos monstros", "as salas são muito parecidas")**: os "monstros amarelos genéricos" eram os Guardas do Cofre, desenhados em código a partir do Cavaleiro pintado de dourado (e a Cria da Ruptura, roxa). Os dois ganharam personagem e animações no PixelLab (estilo da heroína) e entram com a zona 1, porque os eventos aparecem em qualquer zona. Efeitos do FLUX (lote 16): bola de fogo e lança de gelo como projétil por elemento (antes, a mesma esfera tingida), círculo de runas tingido pelo elemento nos avisos no chão (antes, disco e anel genéricos), garra ou corte quando o monstro bate, espinhos de gelo nos golpes de frio, moedas no baú. Salas: 4 formatos novos por área (anel de pilares, trilhas de entulho, espalhada, rúnica), além dos 4 de antes; pilares esparsos porque o movimento é em linha reta. Simulador 10 h com tudo: mapas de 94 a 132 s, mortes até 1,2 por hora, dentro das metas (menos o dreno de ouro de uma build, a economia). Personas na 1ª hora: guiado e veterano com 0–1 morte, Salão aos 14–16 min.
- **Janela de Skills como árvore de medalhões (2026-12-09, pedido do usuário: "tela de skills ainda precisa melhorar bem")**: a trilha de texto miúdo virou uma pequena árvore por skill, como as do Last Epoch e do Hero Siege: o ícone da skill, os marcos como medalhões com glifo do efeito (FLUX, lote 17) ligados por ferro que acende até o rank, os marcos de escolha em dois ramos e um quadro de dica com o marco em foco (o próximo a alcançar, se nenhum).
- **Árvore da Brasa em 3 ramos com notáveis (2026-12-09, docs/analise-sistemas.md passo 6; pedido do usuário: "árvore de habilidades pobríssima e sem visual")**: os 12 talentos soltos em faixas viraram 3 ramos lado a lado, como as árvores de classe do Hero Siege e do Last Epoch: Sangue (vida, roubo, sangramento), Ferro (armadura, resistências, bloqueio, espinhos) e Fúria (dano, velocidade, crítico, Fúria). Cada ramo tem nós pequenos (vários pontos) e notáveis (1 ponto, efeito maior, medalhão redondo dourado), e as dependências ficam dentro do ramo. Tudo continua "aumentado": os "mais" ficam com marcos de skill e Insígnias. As faixas (0/5/12/22 pontos gastos) continuam. As 3 builds do bot ganharam os notáveis na prioridade e gastam todos os pontos. Chefes: com os notáveis, o martelo de crítico matava o chefe em 18,9 s (meta 20–75 s; o design pede 30–60 s). A causa não era a árvore: nos Círculos todas as zonas têm o mesmo nível, mas a vida dos chefes variava 2,5× (Carcereiro 30, Senhor das Brasas 70), e o bot farmava o chefe do Pátio. Dois ajustes: chefes das zonas 3 a 5 com cerca de 11% mais vida (Gárgula 50, Mestre da Forja 56, Senhor das Brasas 77) e um piso de vida para chefe nos Círculos (`zones.json → circles[].bossHp` = 56; fora dos Círculos nada muda). Medido e descartado: baixar o crítico de Golpes Selvagens não muda nada em 10 h (nenhuma build chega lá), e baixar a velocidade do Transe de Batalha quase não mexe no tempo do chefe. Simulador 10 h, sementes 1 e 3: as 3 builds dentro das metas, menos o dreno de ouro do martelo numa semente (economia, para depois); chefes de 21 a 37 s; mortes até 1,1 por hora. Personas na 1ª hora: 0–1 morte, Salão aos 12–16 min.
- **Testes de navegador e vitrine de efeitos (2026-12-09, pedidos do usuário: "adiciona os testes de navegador também", "alguns efeitos ficaram bem estranhos, precisa validar")**: o Vitest ganhou um segundo projeto, `browser`, que roda no Chromium do Playwright já instalado na máquina (`npm run test:browser`; `npm test` continua só com os unitários, rápido em qualquer máquina). Dois arquivos: `tests/browser/layout.test.tsx` mede o layout com o CSS de verdade (nada passa da largura da tela, todo controle recebe o clique) e `tests/browser/fx.test.ts` é a vitrine de efeitos: a simulação roda no navegador e alimenta a arena cena por cena (golpes da heroína por rank, golpes especiais e projéteis dos monstros, pancada dos chefes, doenças, raros, aura, baú), grava capturas quadro a quadro em `art/raw/fx-vitrine` e falha se a arena der erro. Conferido que os testes pegam o erro: largura estragada de propósito e camada por cima dos medalhões fazem falhar. O que a vitrine achou e foi corrigido:
  - **caixas pretas**: as texturas de efeito do FLUX tinham fundo preto opaco (feitas para somar luz). Bola de fogo e lança de gelo (camada normal) andavam dentro de retângulos pretos e todo aviso de golpe no chão virava um quadrado escuro. A luz virou transparência com a cor compensada (`scripts/art/lightAlpha.mjs`; cor × alfa = cor de antes, então nada muda onde soma luz), aplicada às 10 texturas e no fim do `fx.mjs`; teste impede textura com fundo preto opaco;
  - **anel de depuração**: o anel era um traço de 2 px ampliado (aviso de onda, grito, impactos, baú). Virou onda de choque com aro cheio e brilho pontilhado para dentro, achatada pela câmera; o reforço entra com poeira na porta, sem anel;
  - **Fenda Sísmica**: discos sobrepostos que viravam barras laranja, e o chão em brasa do rank 10 era um retângulo branco tingido. Virou erupção em sequência (brilho, poeira, pedras) e rachadura em zigue-zague com miolo de brasa;
  - **Grito de Guerra**: duas ondas douradas, poeira e brasas; **baú**: coluna de luz mais larga; **pancadas no chão**: poeira e pedras;
  - **aura**: a Pele de Ferro (sempre ligada) não aparecia em lugar nenhum da arena. O frame agora diz a aura equipada e a arena desenha um aro de aço nos pés da heroína (com contorno escuro, senão some no gelo);
  - **celular**: na janela de Skills o marco do rank 10 ficava escondido numa rolagem lateral; a árvore ficou compacta no celular e cabe inteira nas 8 skills.
- **Glifos dos medalhões (2026-12-09)**: 14 glifos do FLUX (lote 17) para os marcos das skills e os talentos; a velocidade foi refeita (bota alada) porque a primeira saiu quase branca no fundo claro. Contorno claro de 1 px em todos: lanças e gota sumiam no fundo escuro do medalhão.
- **Avanço automático respeita os checks também na 1ª vitória (2026-12-09, pedido do usuário: "Sim, corrigir")**: vencer o chefe de uma zona pela primeira vez levava o herói direto para a próxima só pelo nível, ignorando os checks. No teste visual ele chegava ao Salão no nível 3 com 143 de vida (check: 200), morria para um Cavaleiro e o cartão de morte culpava os checks que o próprio jogo ignorou. Agora a 1ª vitória também pede nível e checks; sem eles o herói fica na zona com o aviso "Ainda fraco para {zona}" e avança no fim do primeiro mapa em que os checks passam (sem a série de 8 mapas; `awaitChecks` no personagem; recuar por mortes ou escolher o mapa à mão desfaz a espera). O item que cai no mapa é equipado antes da decisão. Medido nas personas (8 sementes, 1ª hora): com os checks de antes ainda eram 8 mortes, porque 200 de vida não segura o Salão (Cavaleiro de elite, Aparições, Castelã); exigir o nível da zona baixou para 3; check de vida do Salão 200 → 260 baixou para 2, com o Salão vencido em média aos 15 min (antes 16,6, por causa das mortes). No simulador o tanque ficou 4 h parado na zona 4 só pelo DPS (vida o dobro da pedida): vida acima do check agora baixa o DPS exigido na mesma proporção, até 80% (`autoProgress.dpsFloor`; a janela Mapas mostra o número já reduzido). Na revisão adversarial o piso de 70% subiu as mortes da build de sangue para 2,1/h; comparados 70%, 80% e 100% nas 3 builds e 2 sementes: 80% destrava o tanque igual (nível 41, Círculo 3) com menos mortes (soma 5,5/h contra 6,3/h); 100% deixa o tanque no nível 27. Simulador 10 h, sementes 1 e 3: as 3 builds dentro das metas (menos o dreno de ouro do martelo numa semente); tanque da semente 3 chega ao nível 41 e Círculo 3 (antes 27 e Círculo 1).
- **Bancada nova, a tela (2026-12-09, pedido do usuário: "rework completo na bancada"; análise em `docs/analise-bancada.md`)**: abas Forjar, Mercador e Receitas. Forjar em três áreas: itens (equipados e bolsa) à esquerda, a bigorna com o item no centro, as ferramentas à direita (ícone, quanto tem, custo) com a prévia da escolhida e um botão "Usar". As prévias vêm do worker: Têmpera mostra os stats base antes → depois; Polimento mostra, por afixo, a chance de o valor novo sair maior (1 − sorteio atual, porque o sorteio novo é uniforme); Ascensão e Reforja mostram o que entra e o que sai, com a lista de afixos possíveis. Depois de forjar aparece o antes → depois com o ganho de DPS e vida efetiva (item equipado) ou o ganho se equipar (bolsa); o worker guarda o item de antes só na sessão (`benchLast`, fora do save). Martelada: o cartão remonta pela chave do conteúdo, os afixos se revelam um a um e faíscas sobem (sem movimento com "reduzir movimento"). A última ferramenta usada fica escolhida. No celular: faixa de itens que rola de lado, ferramentas 2×2. Mercador com o desmanche em lote; Journal virou a aba Receitas. Ícones dos materiais (FLUX, lote 18) na bancada e na barra de moedas, no lugar dos losangos.
- **Têmpera com uma casa decimal (2026-12-09, achado pelo teste da prévia)**: os stats base eram arredondados para inteiro, então a Têmpera +1 numa arma de dano 4–8 não mudava nada (8 × 1,04 = 8). Agora uma casa decimal, no cálculo e na tela (8,3). Simulador 10 h sem mudança de meta.
- **Crânio da barra do chefe abaixo do nome da área (2026-12-09, captura do usuário)**: com o nome da área maior, o enfeite da barra do chefe cobria o nome. A barra ganhou 24 px de espaço acima; teste no navegador garante que o crânio fica abaixo do nome.
- **Laboratório de teste (2026-12-09, pedido do usuário: "não consegui testar porque não ganho os pontos")**: seção no topo de Opções com +5 níveis (pelo caminho normal da XP: pontos, aviso, distribuição automática), materiais da bancada e um item Primoroso na bolsa. Só aparece no servidor de desenvolvimento (`npm run dev`), no modo de teste (`?test=1`) ou com `?lab=1`; o worker recusa o comando fora disso (`Game.lab`, ligado na mensagem de início). Números em `config.json → lab`. Na Fase 3 (online) o laboratório não pode existir no cliente. Achado ao testar: com "Alocar pontos automaticamente" ligado (liga depois de distribuir à mão algumas vezes), cada ponto novo é gasto na hora pelo preset; provavelmente é o "não ganho os pontos" do usuário. Para distribuir à mão é preciso desmarcar em Opções; a correção de verdade (o jogador ver e decidir antes, ou a automação esperar) fica na etapa "Progressão para testar".
- **Distribuição automática espera o jogador (2026-12-09, decisão do usuário: "pode ser a primeira")**: antes, com "Alocar pontos automaticamente" ligado, cada ponto novo era gasto na hora e o jogador nunca via pontos para distribuir. Agora o ponto novo fica parado, com o aviso "Pontos novos para distribuir... Se você não usar, o herói distribui sozinho no fim do próximo mapa", e o selo de atenção no menu. No fim de cada mapa (ou na morte, que também fecha o mapa) a automação gasta só os pontos que já esperavam quando o mapa começou; os que chegaram durante o mapa esperam o próximo. Ao avançar para uma área nova, ela usa todos os parados antes de entrar. Custo medido (veterano ausente, que nunca usa os pontos, 8 sementes, 1ª hora): 4 mortes contra 2 e o Salão vencido aos 18,5 min contra 15; as mortes extras acontecem com 1 ponto que chegou no meio do mapa. Quem está jogando vê o aviso e usa os pontos. Se pesar, uma opção é gastar na hora quando a aba está escondida (jogador longe).
- **Bancada: Calor, Afinar e Grampo (2026-12-10, plano aprovado pelo usuário: "pode seguir com o plano"; nomes confirmados pelo usuário em 2026-12-10, trocam só no i18n)**: crafting dirigido, como pedia a análise (`docs/analise-bancada.md`), com referências na Forja do Last Epoch (orçamento por item, ação na linha do afixo) e na trava do Torchlight Infinite.
  - **Calor**: cada item nasce com um orçamento (`items.json → heat`: base 10/20/30 por raridade + 0,3 por nível do item, ± 25%), sorteado da semente por um sorteio próprio (a base e os afixos de quem já existia não mudam). Só as ações dirigidas gastam Calor; Polimento, Têmpera, Ascensão e Reforja sem Grampo, não. Item frio não aceita mais Afinar nem Grampo, então o drop novo continua valendo. Aparece na bancada (barra) e em todo cartão de item.
  - **Afinar** (5ª ferramenta): sobe 1 tier do afixo escolhido na lista do item, até o teto do nível do item. Custa Cinza e ouro por passo de tier (mais caro quanto melhor o tier novo) e 4–8 de Calor, faixa mostrada antes.
  - **Grampo**: com a Reforja escolhida, cada afixo tem "Prender"; o preso fica igual (tipo, tier e valor) e os outros saem. A Reforja com Grampo custa 1,5× o ouro e 3–6 de Calor; prender e soltar é grátis.
  - Save versão 6: item antigo ganha Calor pela mesma fórmula, cheio e sem Grampo.
  - Balanceamento: o bot do simulador afina o pior afixo de cada equipado. Dreno de ouro passou de 16–29% para 42–85% nas 3 builds e 2 sementes (meta ≥ 30%), pela primeira vez todas dentro das metas. O Afinar deixa as builds mais fortes; o martelo voltou a matar chefe em 18,6–19,7 s. Testados Calor menor (8/16/24, +0,25 por nível: dreno caiu para 27% numa semente e o chefe seguiu rápido) e o meio-termo 10/20/30 com piso de vida dos chefes nos Círculos 56 → 64: chefes de 21 a 34 s, mortes até 1/h.
- **Ordens de forja e Cinza para quem joga no idle (2026-12-10)**: automação conquistada como as outras: libera depois de 3 forjas à mão, liga com aviso e dá para desligar em Opções. No fim de cada mapa, tempera e afina (o pior afixo) cada equipado, sem nunca gastar os 40% guardados do ouro (`config.autoForge.keepGold`), e avisa o que fez. Save versão 7 (começa desligada). Ao medir, a automação nunca forjava: quem joga no idle não desmancha nada e a Cinza ficava em 0 (e o ouro parado em 27 mil em 3 h). O filtro Iniciante (o padrão) passou a desmanchar os Comuns em vez de vender: em 3 h as ordens forjam em uns 45 mapas, a Têmpera somada dos equipados chega a 12–24 e o ouro parado cai para 17–19 mil. Golden de 10 min atualizado de propósito (ouro 590 → 586). O simulador não muda (o bot usa o próprio filtro e forja por conta própria; as ordens ficam desligadas nele para medir só a regra do bot).
- **Correções da auditoria de 2026-12-10 (relatório em `docs/auditoria/2026-12-10/AUDITORIA.md`; pedido do usuário: "Sim, corrigir")**:
  - **Save que sumia (P8.1, crítico)**: quando nenhuma cópia abria (aba antiga lendo save novo, cópias corrompidas), o jogo abria a criação sem avisar e, dois saves depois, as cópias antigas eram sobrescritas. Agora a cópia que não abre é movida para `quarentena-<data>-<cópia>` antes de qualquer gravação; o save nunca grava por cima de uma cópia ilegível; aparece um aviso (também na tela de criação) com "Baixar cópia do save"; "Apagar save" não apaga a quarentena. Se uma versão nova consegue abrir uma cópia da quarentena, oferece "Restaurar" (o jogo atual fica guardado em `arquivo-...`) ou "Manter guardado". Backup usado em silêncio (P8.2) agora também avisa. Provado de ponta a ponta com o roteiro da auditoria (cópias marcadas como versão 999, criar outro herói, versão nova restaura o "Original").
  - **Tablet em pé (P7.1, crítico)**: a dica do item ia para fora da tela entre 761 e 900 px; as regras do celular passaram a valer pela classe `.retrato` (o arranjo), não só pela largura. Teste no navegador em 390, 768, 820 e 1280 px.
  - **21 nomes de Encantado (P2.4)**: os afixos novos não tinham nome ("enchName.potionCharges" na tela). Nomes acrescentados e teste que exige nome para todo stat de afixo.
  - **Rápidas**: chave repetida em `zones.json` (e teste que acha chave repetida em qualquer arquivo de dados); ficha com "1,5" em vez de "1.5"; `.gitattributes` para os snapshots (o `npm test` não suja mais a árvore no Windows); CI em `.github/workflows/ci.yml` (tipos, lint, testes, build; os testes de navegador seguem na máquina).
  - **Glossário (regra do projeto)**: "Exilado" e "Exílio" (termo do PoE) viraram "Marcado", "Lâmina Marcada" e "do Desterro"; a aba da árvore da classe virou "Talentos", porque "Árvore da Brasa" é a árvore depois do nível 100 no design.
  - Ficam para decisão do usuário (perguntas da auditoria): conteúdo depois dos 15 min, metas de ritmo oficiais, automação para quem não clica, laboratório no build publicado, "Raro" de monstro.
- **Versão mais longa: Círculos I–X nas zonas da versão e Ruptura alcançável (2026-12-10, decisão do usuário: "criar as zonas mais difíceis... e descer a parte da ruptura")**: a versão (zonas 1 e 2) acabava em ~15 min. Agora:
  - **Círculos I–X** (níveis 8, 12, 16 … 44), as mesmas salas das zonas da versão com mais monstros, ondas, loot melhor e checks maiores; o X chega ao nível dos afixos T1. Abrem ao vencer a última zona da versão (no jogo inteiro continuam abrindo na zona 5) e usam só as zonas da versão (`Game.circleZones()`; a zona com bônus de drop também). Era I–III (22/30/38) só depois da zona 5. Nomes em algarismos romanos.
  - **Covil da Ruptura** (Arauto) do nível 44 para 14, checks vida 520 / DPS 120 / raio 25%: meta logo depois da campanha.
  - Densidade e dificuldade ficam nas salas que já existem, pelos dados de cada Círculo (`zones.json → circles`: nível, grupos, tamanho, ondas, piso de vida do chefe, checks, quantidade e raridade).
  - Medido: simulador com o limite desta versão (novo `npm run balance -- 10 1 all versao`): as builds sobem do nível 17–24 (2 h) a 42–49 (10 h) e chegam aos Círculos IX–X. Piso de vida dos chefes nos Círculos 50/60/70 e 80 do IV em diante (com 40–64 o chefe caía em 16–20 s) (a mudança "Círculos I–III com 5–6 salas" registrada aqui não chegou a entrar: o script não casou com o espaçamento do zones.json; corrigido em 2026-12-10 na entrada "Ritmo do design", que pôs um grupo a mais por sala). Jogador sem bot (automações ligadas, 4 sementes, 2 h): Círculos abrem aos 13–27 min, chega aos Círculos II–III; com checks do Círculo I em vida 420 / DPS 70 e do II em 500 / 100, as mortes caíram de até 11 para 0–3 em 2 h. Blood e tanque dentro de todas as metas nos dois modos; o martelo de crítico segue o mais forte contra chefes (16,6–19,2 s, meta 20), com a vida mais baixa como fraqueza: ajuste da build fica pendente.
- **Laboratório só para testar (2026-12-10, decisão do usuário: "é só pra gente testar as builds sem esperar upar")**: aparece no `npm run dev` e no modo de teste; saiu da versão publicada (`?lab=1` não liga mais).
- **"Raro" de monstro fica (2026-12-10, decisão do usuário)**.
- **Automação para quem não mexe (2026-12-10, decisão do usuário: "Sim, pode ligar, mas dê um aviso"; auditoria P7.2)**: depois de 2 mapas seguidos (vencidos ou perdidos) sem nenhum comando do jogador, o jogo libera e liga as automações que ele ainda não liberou (equipar melhorias, distribuir pontos, ordens de forja) e mostra um aviso que fica até ele fechar, dizendo onde desligar. As que ele já liberou ficam como ele deixou. Qualquer comando zera a contagem (`onboarding.idleMaps`, save versão 8; `onboarding.json → idleAuto.maps`).
- **Ritmo do design, sem folga (2026-12-10, pedido do usuário: "tem que balancear, está muito fácil... tá tudo muito corrido")**: o `npm run balance` passou a cobrar as metas do design como estão (mapa 120–240 s, comum 0,5–1 s, raro 5–8 s, chefe 30–60 s, nível 30 em 4–6 h, dreno de ouro 80–90%) e a medir o tempo para matar por tipo (do primeiro dano à morte) e a primeira hora separada. Novo `npm run personas`: jogador parado e jogador ativo, 8 sementes, 1ª hora com o limite da versão. Medido antes: chefe 13–26 s, raro 3–6 s, mapa 71–108 s, comum morrendo num golpe no Pátio, campanha da versão em 13–27 min, sobra de 300–670 Pedras de Ascensão em 10 h. Mudanças (todas em dados):
  - **Vida dos monstros**: curva `6 → 10 × N^0,75 × 1,038^N` (antes `2,42 × N^1,1 × 1,041^N`): ×4 no nível 1, ×2,5 no 4, ×1,4 no 20, ~igual no 44. Chefes: Carcereiro 30→48, Castelã 42→50, demais ~×1,7; pisos dos Círculos 50/70/90/110/118/124/130/136/140/145.
  - **Dano dos monstros**: curva `2,6 × N^0,7065 × 1,027^N` (antes `4,7 × N^0,55`): −45% no nível 1, −31% no 4, −16% no 14, igual no 44 (lutas mais longas sem matar quem começa). Chefes −20% de dano; Aparição 0,95→0,8; reforços dos chefes a cada 16–20 s (antes 11–14: a luta dobrou e o número de Aparições da Castelã também).
  - **Entrar no Salão** pede DPS 28 (antes 20). **Raro** fica em ×8 de vida; **elite** em ×2,6 (×3 subiu as mortes no Salão).
  - **2 primeiros mapas do Pátio sem elite nem raro** (`zones.json → gentleMaps`, guardas do cofre inclusive): o herói novo morria no 1º mapa para elite e cofre.
  - **XP**: primeiros níveis mais baratos (curva `220 × N^0,5 × 1,1346^N`, XP por abate `2,8 × N^0,49`): 1ª subida de nível aos 2,7–3,2 min (antes 4,3–5,2), nível 30 igual, acima de 40 um pouco mais caro.
  - **Materiais**: Pedra de Ascensão 0,0025→0,0006, Martelo 0,002→0,0005, Óleo 0,005→0,0012 por abate (a sorte acumulada dos drops continua).
  - **Densidade**: um grupo de monstros a mais por sala nos 10 Círculos (as mesmas salas; resposta à pergunta do usuário sobre usar as salas para densidade).
  - **Martelo** (a build que vencia em tudo): Insígnia de raio sem o "+10% mais dano de raio" e choque +10% (antes +25%); choque 8%→6% por acúmulo.
  - Custo maior de Afinar/Têmpera foi testado e desfeito: quem ganha menos ouro (a Muralha, que mata devagar) ficou sem forjar e mais lenta.
  - Resultado, 10 h, sementes 1 e 3, modo versão e jogo inteiro: chefe 31–66 s, raro 3,8–10 s, comum 0,65–1,5 s, mapa 97–172 s, nível 30 em 3,2–6,9 h, 0,4–1,6 morte/h (0–0,1 no tier certo), sobra de 30–113 Pedras. Primeira hora (personas): nível ~12, Pátio aos 8–9 min, campanha da versão aos ~27 min (19–44), 0,6–1,4 morte/h. Cada build com fraqueza visível: Martelo mata chefe em 31–37 s e fecha mapa em ~100 s, com a menor vida; Muralha a mais lenta para limpar (comum 1,1–1,5 s); Sangue no meio.
  - Fora da meta e pendente: **dreno de ouro** (43–100%, varia mais com a semente que com a build: a renda vem por abate e cresce 6% por nível de monstro, e os gastos da Bancada têm teto pelo Calor). Precisa de um dreno que escale (Reforja crescente, custo por mapa) numa etapa própria. Martelo abaixo de 120 s por mapa.
- **Recuo não prende o herói (2026-12-10, achado pelo simulador)**: depois de recuar por mortes, o avanço automático só olhava a próxima zona da campanha; se ela era forte demais, o herói ficava para sempre na zona de baixo (nível 22 por 8 h na zona 3 com a zona 4 vencida). Agora ele sobe uma zona por vez, já vencida ou não.
- **Skills novas e auditoria em pasta datada (2026-12-10, pedido do usuário depois da 1ª auditoria: "pode fazer")**: instaladas sem alteração `verification-before-completion` e `systematic-debugging` (obra/superpowers, MIT, só os arquivos, sem o plugin que traz hook) e `accessibility-engineering` (addyosmani/agent-skills, MIT); escritas `auditoria` (com o prompt de auditoria do usuário em `references/prompt.md`), `game-feel`, `pixel-art-pipeline` e `game-ui`; corrigidas `arpg-balance` (metas do design separadas dos limites do `balance.ts`, Votos), `browser-platform` (quarentena do save, aba duplicada como o código faz) e `preact-ui` (chaves de texto montadas). `memory-leak-debugging` (Chrome DevTools) fica para quando o MCP dele entrar. Regras do usuário: auditoria só mede e propõe, nunca corrige (outra sessão corrige); cada auditoria vai para `docs/auditoria/<AAAA-MM-DD>/` com as capturas fora do git (`docs/auditoria/*/screens/` no `.gitignore`); todo parecer é validado com as skills da área. A 1ª auditoria saiu de `docs/AUDITORIA.md` + `audit/` para `docs/auditoria/2026-12-10/`; as ferramentas reutilizáveis foram para `scripts/auditoria/` (saída em `AUDIT_OUT`), e `personas.ts`/`fatia.ts` saíram de `art/raw/` (fora do git) para `scripts/playtest/`. Análise completa: `docs/auditoria/2026-12-10/skills.md`.
- **Chrome DevTools MCP e skill de memória (2026-12-10, pedido do usuário: "sim, adiciona o chrome devtools")**: servidor `chrome-devtools-mcp` 1.16.0 (Google, Apache-2.0) no escopo local da máquina, fora do git, com versão fixa, sem estatística de uso, sem enviar URLs de trace ao CrUX, com as ferramentas de heap ligadas e perfil temporário do Chrome; comando para recriar em `docs/auditoria/2026-12-10/mcps.md`. A skill `memory-leak-debugging` do mesmo repositório foi instalada sem alteração. Uso: `perf-mem.ts` mede se a memória cresce; a skill e o MCP mostram o que está retido. Os outros MCPs da análise (Context7, Playwright, ComfyUI, Aseprite) não foram instalados; sons e música pelo PixelLab pedem o Tier 2.
- **Skills e auditoria no master (2026-12-10, pedido do usuário: "Sim, levar ao master")**: os commits da sessão de auditoria foram reaplicados sobre `02ea2ee`. A cópia `scripts/playtest/personas.ts` (jornada do tutorial: passivo, guiado, veterano) virou `scripts/playtest/jornada.ts` para não confundir com o `scripts/personas.ts` novo (`npm run personas`: primeira hora parado e ativo); são ferramentas diferentes. A `arpg-balance` deixou de dizer que o `balance.ts` tem limites frouxos (desde `02ea2ee` ele cobra as metas do design) e passou a citar as automações que ligam depois de 2 mapas parados.
- **Telas, parte 1 (2026-12-10, pedido do usuário: "Sim, telas"; skills `game-ui`, `pixel-art-pipeline`, `preact-ui`)**:
  - **Janelas na altura do conteúdo**: a janela tinha sempre a altura toda e sobrava um vazio enorme embaixo nos Talentos e nas Skills; agora tem a altura do que mostra, com teto no espaço até a barra de skills (a Bancada continua com a altura toda, o layout dela depende disso). Nas Skills, o catálogo virou uma faixa de 4 colunas (uma por vaga) acima do detalhe: a coluna estreita da esquerda esticava a janela e deixava metade do detalhe vazia.
  - **Inventário** (referências: Hero Siege, bolsa com todas as casas e rodapé de atalhos; PoE, boneco por encaixe): boneco menor à esquerda e, ao lado, o quadro do herói com DPS, vida efetiva e as 3 resistências; com o mouse numa peça da bolsa o quadro mostra quanto cada número muda se ela for equipada (a diferença já vinha pronta do worker, em `cmp`). As 60 casas aparecem, cheias e vazias; filete de lotação da bolsa; marca de "novo" (brasa) no item que chegou depois de abrir o jogo, até o mouse passar (estado só da interface, `ui/seen.ts`); rodapé de atalhos. A ordem da bolsa deixou de ser `<select>` nativo: novo componente do kit `Choice` (fileira de botões de ferro, setas do teclado), que serve para trocar os outros controles nativos depois (ainda há 20, em Opções, Filtro, Mapas, Ruptura e Personagem: entram na etapa de identidade visual).
  - **Rota do mapa** (o painel das salas era "meio inútil"; referência: o minimapa do PoE 2 mostra os raros e as mecânicas sempre, e jogadores pedem saber o que falta): cada sala mostra o que tem dentro (losango dourado do raro com a quantidade, desenho do cofre, do santuário e da Ruptura, o crânio do chefe no lugar do ☠ de fonte) e uma linha diz o que vem na próxima sala. O worker manda o conteúdo de cada sala uma vez por mapa (`map.plan`, calculado do plano e dos eventos, guardado por mapa).
  - **Janela que quebra não derruba o HUD** (auditoria P8.3): `WindowBoundary` no kit, em volta de toda janela, com "Tentar de novo".
  - **Defeito antigo achado no teste de navegador: o `<html>` inteiro ficava com 112 px no celular e no tablet em pé.** O quadro do retrato da heroína usava a classe `.retrato`, o mesmo nome do modo em pé que o App põe no `<html>`; as regras do quadro (112×113 px, fundo, borda) valiam para a página toda desde 2026-12-09. Os testes de "cabe na tela" passavam porque mediam contra a largura da janela do navegador, não a da página. O quadro virou `.heroi-retrato`; teste novo exige que o `<html>` use a largura toda no modo em pé.
  - **Celular em pé**: a rota e o objetivo iam para baixo da barra de skills (já era assim antes); a coluna sobe para logo abaixo do nome da área e, em pé, a rota perde os rótulos embaixo das salas e o ritmo (o destaque já diz a sala atual). Teste novo mede que o objetivo termina acima da barra.
- **Telas, parte 2: nenhuma peça nativa do navegador nas janelas (2026-12-10; skill `game-ui`)**: os 20 controles que restavam (Opções, Filtro, Mapas, Ruptura e Personagem) viraram peças do kit: `Choice` (fileira de botões de ferro, no lugar de select e rádio), `Toggle` (chave de ferro com a brasa acesa, no lugar da caixa de marcar), `Slider` (corrente com losango de bronze, no lugar do range; setas de 5 em 5, Home/End, clique e arrasto) e `Stepper` ("− valor +", no lugar do campo numérico). Teclado e nome acessível em todos; alvo de 44 px no toque. Os presets do Filtro viraram placas de ferro com a brasa no escolhido. Teste de navegador: as 5 janelas sem nenhum select, caixa de marcar, rádio, range ou campo numérico, e os controles cabendo no celular. Proposta de identidade visual escrita em `docs/identidade-visual.md` (cinza caindo, marca em brasa como material-assinatura, escuridão com poças de luz quente, abertura com cena), esperando o usuário.
- **Variedade de skills: 12 skills, vagas por marco, rank 1 grátis e respec (2026-12-10, pedido do usuário: "Tá faltando variedade de skills também, hoje só tem 2 praticamente"; proposta aprovada: "Pode implementar", com respec e troca livre para experimentar)**: detalhes, referências e medições em `docs/skills-variedade.md`.
  - **4 skills novas**, uma por vaga, cada uma com mecânica que o jogo não tinha: Revide (principal; golpe que arma a guarda: o próximo golpe recebido sai 25% mais fraco e é revidado, o bloqueio vira dano, recarga de 3 s entre revides), Salto Brutal (área; a IA pula num grupo longe quando nada está perto e acerta ao cair; não leva golpe no ar), Febre de Sangue (buff; cada abate soma acúmulo de velocidade e dano e estica a duração), Marca Desperta (suprema; transformação com parte do dano em fogo e explosão no fim). Marcos 2/4/5/6/8/10 como as outras. Referências: Last Epoch (Vengeance, Lunge, Shield Bash), PoE (Leap Slam, Infernal Cry), Hero Siege (Shield Bash, Charge). Nomes conferidos contra o Ashensfall ("Investida", "Caçada" e "Estandarte" ficaram de fora).
  - **Vagas por marco** (`classes.json → slotUnlock`, como os prêmios de chefe do PoE e diferente do Ashensfall, que abre a barra por nível): principal no começo, área no nível 2, buff ao vencer o Pátio, suprema ao chegar ao Salão. Ao abrir, as 3 skills da vaga chegam no rank 1 de graça e a do preset entra na barra, com aviso. A faixa de pontos (`treeTiers`) agora vale só para os talentos.
  - **Respec**: o "−" da janela de Skills devolve 1 rank comprado (comando `refundSkill`), grátis, desde que nenhum talento fique sem os pontos que a faixa dele pede; trocar a skill da vaga é grátis. O reset da árvore mantém o rank grátis e a barra.
  - **Save versão 9**: vagas abertas pelo progresso (e toda vaga em que o herói já tinha skill); os pontos que pagavam o rank 1 voltam.
  - **Mudanças medidas no caminho**: Febre pagando vida como base matava o herói idle no Salão (8–13 mortes contra 3), então pagar vida virou escolha do rank 4 (Pacto); o Revide rearmava a cada golpe e ganhou recarga; a suprema "ao vencer 1 mapa do Salão" só abria no fim da campanha (o 1º mapa tinha o chefe) e virou "ao chegar ao Salão"; o chefe do Salão passou a vir no 3º mapa (sem as mortes, a campanha caía de 27 para 21 min; a vida da Castelã não mexia nisso); vida dos monstros +12% (`scaling.hpBase` 10 → 11,2), porque buff e suprema cedo deixavam mapas e níveis 10–25% mais rápidos.
  - **Resultado**: 4 skills diferentes na 1ª hora em 8 de 8 sementes (a 4ª aos 18–19 min), Pátio aos 9 min, campanha da versão aos 26–28 min, 0,4–0,5 morte/h (antes 0,6–1,4). Simulador 10 h parecido com antes (ver o documento). Pendente: no modo versão o Redemoinho de Sangue chega ao nível 30 mais cedo (2,9–3,5 h contra 4,1 h).
  - **Efeitos**: arena desenha o arco do Salto (a heroína sobe e a sombra fica), a escudada e o revide, a Febre (rubor e estouro de sangue) e a Marca (coluna, aro de brasa e explosão). Na revisão das 12 skills, cada projétil da heroína ganhou arte própria (redemoinho do Tornado, corte voador, lâmina) e a cor do elemento, e o Redemoinho ficou mais transparente por cima dela. A Marca não aumenta a heroína: escala fracionada borra o pixel.
  - **Interface**: só o mínimo na janela de Skills (botão "−", texto de quando a vaga abre e 3 chaves novas de porcentagem; no toque, os botões de rank crescem para 26 px com área de toque de 36 px por fora do ícone, sem cobrir o centro dele); abrir vaga toca o som de desbloqueio. O resto é da sessão das telas.
  - **Revisão adversarial** (skills arpg-balance, pixijs, preact-ui, game-ui, game-feel, zod-v4, browser-platform, javascript-testing-expert): a distribuição automática repunha a barra do preset a cada mapa e desfazia a troca do jogador (agora só preenche vaga vazia; escolher o preset aplica a barra dele uma vez); a sala podia terminar com a heroína no ar e ela andaria flutuando até a porta (a sala só termina com ela no chão); testes novos: todo `{número}` do texto de um marco existe nos dados dele, todo texto montado em tempo de execução existe, e uma propriedade (fast-check) de que nenhuma sequência de comprar, devolver e trocar cria ponto, tira rank grátis ou deixa talento sem a faixa.
  - Golden de 10 min atualizado de propósito: 0 morte (antes 1), ouro 276 → 295, abates 245 → 250.
- **Identidade visual, partes 1 e 2: ar da Era e luz (2026-12-10, aprovado pelo usuário: "pode seguir com as partes 1 e 2"; proposta em `docs/identidade-visual.md`; skills `pixijs`, `game-feel`, `pixel-art-pipeline`)**:
  - **Ar da Era** (`render/atmosphere.ts`): cinza caindo em toda sala (balança e volta pelo alto) e brasas subindo das fontes de fogo da sala (tochas, brasas no chão, lava), somando luz; texturas do FLUX local (lote 21), como as outras partículas. Só aparência, com o aleatório da arena.
  - **Luz**: sala mais escura com poças de luz quente. Ambiente do Pátio 0,55 → 0,32 e do Salão 0,45 → 0,30; escuridão máxima das salas HD 0,68 → 0,80; a luz que a heroína carrega dobrou de raio e força e passou a iluminar também os personagens perto dela (tinta), não só o chão. Piso de brilho dos monstros 0,40 → 0,62, para a horda continuar legível no escuro.
  - **Borda**: nuvens de fumaça escura espalhadas em volta da sala (fora dela), deslizando devagar e refeitas quando a tela muda de tamanho, e a rocha de fora mais apagada: a grade de blocos some. Nuvens soltas e não uma textura repetida (o FLUX não faz textura que emenda). Na 1ª versão a cinza ficou branca demais (parecia neve) e a fumaça, posta antes de a arena saber o tamanho da tela, ficava colada na sala; corrigidos pelas capturas lado a lado.
  - **Números por bioma** em `rooms.json → atmosphere` (validados por zod): quantidade de cinza, brasas e nuvens, cores, escuridão máxima e luz da heroína; `atmosphereDefault` para os biomas que ainda não têm a sua. O worker manda junto com a sala (`RoomView.atmosphere`).
  - "Reduzir tremidas e flashes" deixa 35% das partículas.
  - Medido: banco de FPS (`scripts/auditoria/bench`, 200 monstros, CPU 4× mais lenta), antes e depois, duas rodadas depois: pico p95 9,4 ms → 7,3–7,5 ms; a horda variou demais entre rodadas (p95 22 e 4,8 ms; antes 7,6), sem custo mensurável da atmosfera (~100 sprites). Celular em pé conferido (arena, rota e objetivo).
- **Sessões em paralelo, cada uma no seu branch (2026-12-10, pedido do usuário: "faz tipo um git flow para poderem trabalhar simultâneo")**: uma tarefa = uma sessão = branch `claude/<tarefa>` numa worktree; a pasta principal só integra e joga; o `master` só avança por fast-forward com `scripts/git/integrar.mjs` (tipos, lint, testes e build na worktree, uma integração por vez). Sem `develop`: um usuário e nenhuma versão publicada; entra com `release/` quando houver. Portas 5174 e 5175 para as worktrees no `.claude/launch.json`. Motivo: as sessões de telas e de skills escreviam na mesma pasta e no mesmo branch e mexiam no mesmo arquivo. Detalhes em `docs/FLUXO-GIT.md`.
- **Únicos, aposta e metas de diversão (2026-12-10, decisões do usuário: "Jurado pode ser, únicos entram na Fase 1", "Aposta sim", metas "sim")**: a raridade acima de Primoroso se chama **Jurado** (itens feitos à mão, com mecânica própria; especificação na frente F2, implementação na F5, depois do sistema de gatilhos). O Mercador ganha aposta com ouro do jogo: espaço escolhido, raridade sorteada com a chance visível, limite por área renovado por mapas jogados, nunca com dinheiro real e fora da compra automática. Metas de diversão do projeto, medidas por `scripts/auditoria/diversao.ts` (10 h, personas parado e ativo, versão do jogador): ≥ 1 novidade a cada 10 min até 3 h; maior intervalo sem recompensa ≤ 10 min (mediana) até 6 h; objetivo parado ≤ 30 min; Lascas < 300 e no máximo 5 Insígnias iguais em 10 h; ≥ 1 abate de 10+ monstros em 1 s por mapa depois de 30 min; nenhuma skill com mais de 60% dos lançamentos depois de 1 h; o jogador ativo ≥ 15% à frente do parado em 6 h. Base de comparação: `docs/auditoria/2026-12-10-diversao/DIVERSAO.md`.
- **Fervor na Fase 1, bênção na Fase 2, identidade 3 e 4 na fila (2026-12-10, decisões do usuário: "OK" à recomendação "só o Fervor na Fase 1"; "3 e 4 na fila também")**: o Fervor do mapa (dificuldade escolhida de 0 a 10, com mais monstros, raros e ondas em troca de mais loot e XP; o modo automático sobe até onde a build aguenta) entra depois da horda da frente de combate; a bênção de 1 entre 3 por Círculo fica para a Fase 2, porque os Jurados já trazem escolha e crescimento. As partes 3 (marca em brasa no chão das portas e do altar) e 4 (abertura com cena e logotipo, ~25–50 gerações do PixelLab) de `docs/identidade-visual.md` vão para a frente F8, junto com a arte da lâmina das Lâminas Espectrais.
- **A raridade nova se chama Abrasado, não Jurado (2026-12-10, decisão do usuário: "Abrasado OK")**: a frente F2 achou que "Jurado" choca com o Ashensfall ("Juramento", "Lâmina Jurada", "Sangue Jurado"), o mesmo motivo que fez "Juramento" virar "Voto". Abrasado / Abrasada (inglês *Scorched*) liga à Era da Cinza e não aparece no texto salvo do Ashensfall nem em outro nome do jogo. Substitui o nome da decisão anterior sobre únicos. As três decisões pequenas da especificação ficam "sim": Polimento funciona no Abrasado, existe o efeito `grant` (dar poção ou Fúria) e a aposta só oferece os Abrasados do Arauto depois de achados.
- **Frente F1: economia, objetivo e lojinha (2026-12-10, quadro `docs/QUADRO.md`; evidências em `docs/auditoria/2026-12-10-diversao/DIVERSAO.md`, D3, D4 e D5, e no adendo, seção 2; skills `arpg-balance`, `browser-platform`, `zod-v4`, `preact-ui`, `game-ui`, `vitest`, `javascript-testing-expert`)**:
  - **Bolsa cheia avisa uma vez por conta** (marca `invFull` em `seenTips`) e depois a bolsa mostra "N vendidos (bolsa cheia)", conta por herói que zera quando chega item com espaço. Motivo: 583–784 avisos amarelos em 10 h por uma coisa que o jogo já resolve (regra de avisos da `game-ui`).
  - **Objetivo que anda**: o principal diz o que falta (nível e cada check, "tem/precisa"), pela mesma regra do avanço automático (`Game.readiness`); pronto e no modo avançar, diz em quantos mapas sobe, com barra. Alterna a cada mapa (contador de mapas, determinístico) com metas curtas quando há o que fazer: Covil (Lascas para um Coração ou Coração pronto, com o que falta nos checks dele), Insígnia que cabe numa skill equipada, item que dá para forjar. A alternância é do worker; a tela só desenha.
  - **Covil no modo avançar** com a mesma regra de prontidão do avanço (nível com folga e todos os checks). Espera 15 mapas depois de vencer e 20 depois de perder (`events.rupture.autoLair`), para o Covil (nível fixo 14) ser um evento e não metade dos mapas, e para não gastar Corações em sequência numa build que passa nos checks mas morre. O bot do simulador deixou de forjar e entrar sozinho: o jogo faz.
  - **Forja do Coração e lista de compras como automações conquistadas** (1 Coração à mão; 2 compras ou trocas à mão). **Regra nova, a confirmar com o usuário: tarefa parada.** A persona ativa da medição mexe todo mapa (equipar e sugerir pontos), então a regra do jogador parado (2 mapas sem comando) nunca valia para ela, e as Lascas e Insígnias continuavam aos milhares. Agora, 5 mapas seguidos com a tarefa de uma dessas automações pendente (Lascas para um Coração; sobra para a lista) ligam só aquela automação, com aviso. Quem liberou e desligou à mão não é religado (`onboarding.json → taskAuto`).
  - **Trocas com taxa fixa, sem sorteio**: 10 Lascas → 1 Cinza; 100 Lascas → 1 Coração (o mesmo `heartCost`); Pedra → 8 Cinza; Martelo → 6; Óleo → 2 (o Óleo entrou pela regra do panorama: também empilhava, 80–131 em 10 h); 3 Insígnias iguais → 1 à escolha. Cinza foi o destino porque era o material que faltava a quem joga parado (6–84 no fim de 10 h) e alimenta Têmpera e Afinar.
  - **Estoque por área** é função pura da semente, da renovação e da área (`src/sim/shop.ts`); o save guarda só a renovação (`shop.gen`), os mapas desde a última e os índices comprados. Renova a cada 10 mapas concluídos, nunca pelo relógio (contrato ético: sem castigo por ausência nem pressa). Preço = base por raridade × 1,06 por nível do item, o mesmo crescimento do ouro dos monstros, para o gasto acompanhar a renda.
  - **Lista de compras**: troca Insígnias acima de 2 + 3 (repetindo até nenhuma passar), Lascas acima de 120 e Pedras/Martelos/Óleos acima de 5/5/10 viram Cinza, e compra do estoque e do Mercador Errante só as melhorias (mesma comparação do "Equipar melhorias"), num orçamento de 80% do ouro calculado uma vez por mapa. Avisa compras e trocas de Insígnia, não as conversões de rotina (não fazer outro aviso por mapa).
  - **Mercador Errante**: evento de mapa depois que a Bancada abre, 12% dos mapas, sorteado depois dos outros eventos (não muda quais eventos os mapas de antes tinham). Ofertas com preço à vista e item gerado pela semente mostrada (sem sorteio na compra), item a 75% do preço do estoque. As ofertas acabam com o mapa; a lista compra no fim do mapa. O jogo lê o evento pelo mapa em andamento, sem gancho novo em `combat.ts` (arquivo da sessão de skills); a arena ainda não o desenha (pendente para depois da integração de `arena.ts`), a rota usa a moeda de ouro.
  - **Dreno de ouro: Avivar o Calor, decisão do usuário em 2026-12-10** entre três opções (avivar, taxa por mapa nos Círculos, estoque sem T4–T5). A sonda mostrou que o Afinar era o maior gasto (178–233 mil em 10 h) e parava porque o Calor dos equipados acabava (0–3) com afixos ainda abaixo do teto. Avivar devolve o Calor cheio por 2.500 × (1 + 0,1 × nível do item) × 2^(vezes já avivado). As ordens de forja e o bot avivam no máximo um por mapa, o equipado com afixo abaixo do teto e sem Calor para o Afinar mais leve, guardando 40% do ouro (a mesma regra das ordens). O estoque sem T4–T5 foi testado junto e descartado: 53–81%, instável e acelerou o nível 30.
  - **Dreno ainda fora de 80–90% em algumas builds** (ver PROGRESSO): até ~6 h o dreno passa de 95%; o ouro só empilha depois que o bot chega ao Círculo X, o último desta versão, e o equipamento fica no teto do nível do item, sem nada útil para comprar. Fechar isso pede conteúdo depois do Círculo X ou troca de base (item de nível maior para afinar), não outro sumidouro.
  - **Save versão 10** (uma migração para a frente toda, `MIGRATIONS[9]`; a 9 é das skills, renumerada no rebase sobre o master): `bagSold` e `lairWait` por herói, `autoHeart`, `autoShop` e `shopList` nas opções, `pending` na primeira hora, `shop` na conta e `kindled` em cada item.
  - Golden das receitas atualizada de propósito: só entrou a receita nova (Avivar), as outras saídas ficaram iguais.
- **Frente F1, parte 8: aposta com ouro no Mercador (2026-12-10, decisão do usuário repassada pela coordenação; especificação `docs/especificacao-unicos-gatilhos.md`, 3.11)**: o jogador escolhe o espaço, vê a chance de cada raridade e paga em ouro do jogo; a peça sai do nível da área e a raridade no sorteio. Tabela em `economy.json → gamble.rarities` (Comum 55, Encantado 35, Primoroso 10, por peso), com 0% para o que passa do teto da zona (o Pátio não dá Primoroso, como nos drops); a tela e o sorteio usam a mesma função (`gambleChances`). Preço 300 × 1,06 por nível da área (o mesmo crescimento do estoque: valor esperado perto do preço, a troca é a escolha do espaço contra o risco do Comum). Limite de 5 apostas por área, que volta junto com o estoque a cada 10 mapas jogados, nunca pelo relógio. Sorteio determinístico (semente, renovação, área, número da aposta). A lista de compras nunca aposta. Sem o Abrasado: a parte I11 da F5 acrescenta `gamble.unique`, sorteado antes desta tabela, que passa a valer × (1 − p); a validação dos dados já aceita qualquer raridade que o item aceitar. A chave segue a especificação commitada (`gamble.unique`, `pity['gamble:unique']`), não `gamble.scorched` da mensagem anterior da coordenação. Sem proteção contra azar para o Primoroso da aposta (o contrato pede em raro que importa): fica como sugestão para o usuário.
- **Interface: estrutura de jogo, não de site (2026-12-10, usuário: "parece um site", "só mudou a cor, a UI/UX continua a mesma coisa" e, sobre o esqueleto, "Sim, é esse")**: as janelas soltas viram uma Tela do Herói em tela cheia, com um trilho de ícones grandes e o jogo escurecido atrás. O Equipamento tem a heroína grande no centro com os espaços em volta do corpo (silhueta no espaço vazio), três números grandes (dano, vida, defesa) com a prévia de cada item vinda do worker, baú com brilho de raridade, fornalha para desmanchar, ação direta (arrastar, dois cliques, botão direito) e carta de item com faixa de raridade; sem botão com verbo escrito, lista ou rolagem. Referência: `docs/auditoria/2026-12-10-ui/prototipo-equipamento/`. As outras telas seguem a mesma linguagem, uma por vez, com aprovação do usuário. Trocar só a pele (moldura, cor) foi testado e rejeitado.
- **Poções e balanceamento depois das skills novas (2026-12-10, frente F4 parte A de `docs/QUADRO.md`; evidências em `docs/auditoria/2026-12-10-diversao/ADENDO-unicos-loja-pocoes.md`, achados P1 e P2)**:
  - **A vida efetiva conta a poção (P2)**: `computeEhp` soma cargas × cura × `config.json → potion.useFactor` (0,5: nem toda carga é usada em cada luta). O número na tela sobe ~50%, e a dica dele diz que conta a cura esperada das poções (janela de Personagem e `title` do inventário e do HUD; pedido da revisão da coordenação). O avanço automático não muda: os checks usam a vida crua. Antes, o "Equipar melhorias" nunca escolhia afixo de poção (0 de 4 cintos finais na auditoria); agora 10 de 12 cintos finais têm (sementes 1, 3, 11 e 12, 3 builds, 10 h). Regeneração, roubo de vida e vida por abate também ficam fora da vida efetiva: achado para a coordenação (contar esses pede supor a duração da luta e o DPS).
  - **Cargas por tier (P1)**: elite +1, raro +2 e chefe +2 ao morrer (`potion.chargesOnKill`). A carga do chefe ao morrer chega tarde, porque o mapa acaba com ele, e as mortes com frasco vazio que sobravam eram de desgaste em luta de chefe. Por isso o chefe também devolve 1 carga cada vez que a vida dele cai abaixo de 75%, 50% e 25% (`potion.bossSteps`), como os frascos que carregam ao acertar inimigos únicos. Testado e desfeito: 4 cargas máximas cortavam as mortes pela metade sem mudar a fração de frasco vazio (deixava o jogo mais fácil sem atacar a causa).
  - **Resumo e cartão de morte**: o worker guarda as cargas de Cura que sobraram, o máximo e o conselho (chaves de texto). Com o frasco vazio, o cartão diz "Sem poção" e sugere cinto de poção ou outra poção numa vaga do cinto; com carga sobrando, diz que foi um golpe grande.
  - **Tipos de poção, em dados** (nomes provisórios, sem nome de PoE/Hero Siege/Last Epoch/Diablo): a Cura fica fixa (bebe abaixo do limite de vida, como antes) e o cinto abre vagas (`potions.json → beltSlots`: corda e couro 1, placas 2) para Regeneração (60% da vida em 6 s), Fúria (enche a Fúria e +20% de velocidade de ataque por 6 s) e Guarda (escudo de 30% da vida por 8 s), 2 cargas cada, recarga própria, com as cargas extras de item. Gatilhos: vida abaixo do limite, chefe na tela, Fúria cheia. Cada tipo é uma lista de efeitos opcionais (`lifeOverTime`, `furyFill`, `ward`, `mods`) e cada gatilho aponta para uma condição que o código conhece (`POTION_CONDITIONS`), então uma poção nova entra só com dados e um gatilho novo com uma condição a mais; uma vaga com id que os dados não têm fica parada, sem quebrar o save. A vaga nasce vazia: quem não mexe joga como antes. Configuração na aba IA do herói, só com `Choice` do kit. Save versão 11 (`ai.potions`, `MIGRATIONS[10]`; a 10 é da F1, renumerada no rebase sobre o master com a F1). O gole emite o evento `potion` com o tipo; o desenho na arena fica para a frente de efeitos (F3), e o som é o da Cura por enquanto.
  - **Antídoto e doenças na heroína ficam para a parte C (decisão da coordenação, 2026-12-10)**: chegaram a entrar (fogo queima, frio deixa lenta e congela, físico de elite, raro e chefe sangra), mas somar uma fonte nova de dano misturava as medições desta parte. Saíram do código; entram na parte C com a regra nova por Círculo e os golpes próprios de chefe, como novidade da 1ª hora em diante. O golden de 10 min ficou igual ao do master.
  - **Trava nos Círculos (pendência herdada da F0b)**: a causa não era o Martelo. Os checks de resistência pediam as 3 resistências iguais (VII: 40% efetiva, ou seja, 51% bruta), mas nos Círculos desta versão o raio só aparece nas Rupturas e o frio só no Salão, e o "Equipar melhorias" troca peças sem olhar o check (o Redemoinho caiu de 55 para 39 de fogo numa troca). Qualquer mudança de equipamento mudava quem ficava preso: depois da P2, o Martelo da semente 3 destravou e o Redemoinho da semente 3 travou no VI. Sonda (forçar a resistência efetiva e jogar 1 h em cada Círculo): com 0–40% ninguém morre no VI nem no VII; no VIII a Muralha morre 15×/h com 0%, 5×/h com 20% e 0 com 40% (fogo dos diabretes e raio da Ruptura); no X o que mata é físico e nível. Checks de resistência efetiva do II ao X: 5/8/10/12/12/12/35/42/50 (antes 10/15/20/25/32/40/46/52/58; o X pedia 75% bruta, o teto). O VIII continua barrando quem não tem resistência (o Martelo da semente 5 e uma partida da persona parada param no VII), porque ali o perigo é real. Proposta para a coordenação (código): check só dos elementos que a zona do Círculo usa, e o "Equipar melhorias" olhar o check que falta.
  - **Ritmo de nível**: no modo versão o nível 30 chegava em 2,9–3,6 h (Redemoinho e Muralha). A XP por abate cresce mais devagar com o nível do monstro (`monsters.json → scaling.xpGrowth` 1,03 → 1,009: −3% no nível 4, −22% no 28) e o custo de nível sobe um pouco (`progression.json → xpCurve.growth` 1,1346 → 1,1385). Medido em 6 sementes, porque uma semente só varia ±0,6 h pelo equipamento sorteado: nível 30 em 4,0–6,3 h (mediana 4,7; só a Muralha da semente 4 passa de 6 h); nas sementes 1 e 3, 4,05–5,86 h em todas as builds; nível 40 em ~9–10 h. O espalhamento entre as builds (~1,45×) é quase o da janela de 4–6 h: a Muralha limpa devagar (comum em 1,6–1,9 s, fora da meta de 0,5–1 s), o que pede um ajuste dela numa próxima parte. No jogo inteiro (sem o limite da versão) ficou mais lento: 5,0–6,8 h até o 30; rever quando as zonas 3–5 abrirem. Depois do rebase sobre a F1 (`00e9d6c`: lojinha que compra itens, Avivar o Calor e Covil automático), o nível 30 voltou a chegar um pouco antes (mediana 4,5 h em 6 sementes; o Redemoinho da semente 1 em 3,5 h) e a média de mapa subiu para 166–226 s com o Covil; o reajuste do ritmo fica para o fim da parte B, porque a horda maior muda os abates por hora e um ajuste agora seria refeito.
  - **HUD**: o quadro mandava sempre 3 como máximo de cargas (agora o do herói, com o cinto); Febre de Sangue, Marca Desperta e Frenesi apareciam como chave crua no cartão da heroína (teste novo cobre todo buff que a simulação cria).
  - **Melhoria da poção na Bancada (parte 5)**: não feita, porque a F1 está mexendo no Mercador da Bancada.
- **Teto de raridade é do conteúdo, não da zona base (2026-12-10, F1 parte 9, pedido da coordenação; skill `systematic-debugging`)**: o `rollRarity` aplicava `zone.rarityMax` em qualquer conteúdo, e o conteúdo de Círculo leva a definição da zona base; então os Círculos sobre o Pátio (`z1@N`) nunca davam Primoroso (0 em 200 mil sorteios no Círculo III e no VIII, contra 129 e 172 sobre o Salão), e o Primoroso sorteado virava Encantado. Os outros campos de começo de jogo da zona (mapas gentis, chefe no 5º mapa, desbloqueios) já eram protegidos com `circle === 0`; o nível do item e o tier de afixo vinham certos (nível do Círculo). Correção na fonte: `ContentInfo.rarityMax`, calculado no `contentFor` (teto da zona só na campanha; Círculos e Covil sem teto), usado pelo drop, pela aposta, pelo estoque do Mercador e pelo Mercador Errante. Os dois últimos não aplicavam teto nenhum e ofereciam Primoroso no Pátio da campanha; agora seguem a escada. Efeito em 10 h no simulador: 33–140 Primorosos a mais nos Círculos sobre o Pátio por corrida; Primorosos guardados 11/11/11 → 11/12/12 (semente 1) e 10/10/10 → 12/13/13 (semente 3); nível 30 mais cedo (living_wall 4,33 → 3,59 h e 4,19 → 3,92 h, saindo da meta de 4–6 h); primeira hora igual. Não compensei nos dados: o ritmo medido antes estava distorcido pelo bug (a semente 3 passa ~75% do tempo de Círculo no Pátio), e o ritmo geral fica com a frente de balanceamento (F4).
- **Lâmina das Lâminas Espectrais (2026-12-10, frente F8; pendência da F0b)**: arte do FLUX local em vez da barra por
  código, como os outros projéteis.
  - A primeira versão, na proporção da imagem gerada, virou um risco de 1 px lógico na arena, mais fraco que a barra
    antiga: as artes de efeito têm 4 px de arte por pixel lógico.
  - A lâmina foi encurtada para 0,3 do comprimento e teve a ponta afinada de novo (`fx.mjs --squash --tip`). Ficou com
    ~12×3,5 px lógicos, a espessura de antes, agora com ponta e corpo.
  - Em cinza, porque a arena tinge pelo elemento (ciano físico, frio, raio, fogo).
- **Marca em brasa no chão (2026-12-10, frente F8, parte 3 de `docs/identidade-visual.md`)**: a entrada de cada sala
  já vem acesa (é a saída da anterior), e a saída acende quando a sala fica limpa. A sequência de marcas acesas vira
  o rastro do juramento. Na sala do chefe, o altar fica no alto, em frente ao portão.
  - O render só lê a fase da corrida; nada mudou na simulação.
  - Se chega reforço, a saída apaga e acende de novo.
- **Tela de Atributos pelo esqueleto aprovado; cada tela começa por um esqueleto em HTML (2026-12-10, usuário: "vai gerar em html antes igual essa?" e "Gostei da tela de Atributos")**: cada tela nova é primeiro um esqueleto clicável em HTML feito só com a arte que existe (`docs/auditoria/2026-12-10-ui/prototipo-*`, montado por `montar-prototipo.cjs`), aprovado pelo usuário antes do código. Atributos: a heroína no centro, como no Equipamento, com 4 emblemas em volta; os pontos livres são brasas que voam até o emblema clicado; a prévia de +1 ponto aparece nos três números; a ficha tem Ataque, Defesa e Outros, com a origem de cada número na carta; as resistências são barras em gomos que mostram a penalidade do Círculo. A telemetria sai para Mapas ou para a Crônica, e a lista de heróis vai para a abertura. O ícone de Vida é a gota, não o Coração da Ruptura. O ritmo até o nível 30 fica para o fim da parte B da F4, numa medição só, porque a horda maior muda os abates por hora.
- **Ícones, parte 2: um ícone por talento e 4 glifos refeitos (2026-12-10, frente F0a; skills `pixel-art-pipeline`, `game-ui`)**: os 20 talentos ganharam desenho próprio (`src/assets/talents/<id do nó>.png`, `ui/icons.ts → talentIcon`), antes todo nó de Sangue tinha a mesma gota e todo nó de Ferro o mesmo escudo. Gerados no FLUX local (lotes 20 e 22) no estilo detalhado dos ícones de skill, com pedido de peça bem iluminada (o nó não comprado aparece em cinza e o ícone escuro sumia), reduzidos no tamanho de exibição (28 px; notáveis 36) e com o contorno claro de 1 px. Revisados em folha com a versão colorida e a cinza de cada nó; descartados o gancho (silhueta preta) e o amuleto de uma gema só (refeito com três). Glifos de fogo, raio, atordoar e escudo refeitos no mesmo estilo (as 1ªs versões liam pior que as antigas). Teste: todo talento tem ícone, nenhum ramo repete, nenhum PNG sem talento. A tela de Talentos só usa o ícone novo (com o glifo como reserva); o redesenho dela fica com a F10.
- **Save: confiar sem validar só na cópia que o próprio jogo gravou (2026-12-10, F1 parte 10, achado R4 da reauditoria; skill `browser-platform`)**: com `trustCurrent`, o `backupToKeep` devolvia o `current` anterior sem conferir, então uma cópia ilegível que algo de fora pôs em `current` com o jogo aberto virava o backup e o backup bom se perdia (e a quarentena do `current` também era pulada). Validar sempre custaria pouco (2,7 ms para um save de 189 KB com bolsa e baú cheios e 1.253 eventos no registro, contra 5,4 ms só da cópia que o IndexedDB faz), mas a decisão de 2026-12-09 pulou a validação por causa do save do `pagehide`; então ficou a segunda correção da auditoria: o jogo guarda o `savedAt` da última cópia que gravou (`lastWrittenAt` em `src/persist/save.ts`) e só pula a validação se o `current` for ela. Qualquer outra cópia é validada uma vez, e a mesma validação decide a quarentena e o backup. A invariante da auditoria (`scripts/auditoria/invariants.test.ts`) passa.
- **Aposta: Primoroso garantido na 20ª aposta seguida sem ele (2026-12-10, F1 parte 11, decisão do usuário "como recomendado"; skills `arpg-balance`, `zod-v4`)**: depois de 19 apostas seguidas sem Primoroso numa área onde ele pode sair, a próxima é garantida (`gamble.exquisite.guaranteeAt: 20`, com a mesma semântica do `gamble.unique.guaranteeAt` da F5). Contador `pity['gamble:exquisite']` no `pity` que já existe (sem migração), um só para todas as áreas, que sobe só em aposta que podia dar Primoroso e zera quando sai Primoroso ou melhor (formato proposto à F5 para o `gamble:unique`). O teto da zona continua valendo: no Pátio da campanha a aposta não dá Primoroso nem conta. Na aposta garantida, a tabela da tela e a do sorteio são a mesma (Primoroso 100%). Por que 20: uma sonda de 10 h (sementes 1 e 3, três builds, bot que aposta tudo o que o limite por área deixa em toda área, 38–63% da renda de ouro) deu 17–27 Primorosos pela aposta contra 168–232 pelo drop, 8–11% do total (sem a garantia, 8–10%). Apostando 25% do ouro por mapa na área do mapa, 1–2%. A garantia acerta em 2–4 de cada ~20 Primorosos da aposta e corta a pior sequência de 20–40 para 19 apostas; com 10% de chance, a média cai de 10 para 8,8 apostas por Primoroso. A aposta segue fonte secundária.
- **Cinza Arcana: Têmpera e Afinar custam pelo nível do item (2026-12-10, F1 parte 12, achado da medição de diversão 2 da coordenação: Cinza no fim de 10 h em 1.777–8.872; skills `arpg-balance`, `zod-v4`)**: o custo em Cinza passou de fixo para a base da receita × (1 + nível do item / 7,5) (`economy.json → ash.costIlvlDiv`; Têmpera 6 × nível alvo, Afinar 7 × passos de tier). Um item de nível 5 custa o mesmo de antes (10 por nível de Têmpera, ~12 por passo de Afinar); um de nível 1 custa menos; um de nível 55 custa 50 por nível de Têmpera. Substitui a conta "Cinza 10 × nível alvo" de `docs/design.md`. Os dados recusam um custo que cresça mais devagar que o desmanche rende (`costIlvlDiv ≤ ilvlDiv`).
  - **Origem** (sonda de 10 h com as personas da diversão, sementes 11–14): até umas 6 h a Cinza é o gargalo (as ordens de forja gastam tudo; 34–542 em caixa às 6 h na persona parada). Depois os dez equipados chegam à Têmpera 5 e ao teto do Afinar: nas últimas 4 h entram 4.500–7.700 (desmanche 63–70%, trocas da lista de compras ~30%, Mercador Errante até 2%) e saem 1.800–2.700. O desmanche rende × (1 + nível/15), × 4,7 no nível 55, e o custo era o mesmo em qualquer nível.
  - **Alavancas medidas uma de cada vez** (Cinza no fim, persona parada): desmanche crescendo menos (÷ 40 em vez de ÷ 15) 2.602–4.454; custo na mesma escala do desmanche (÷ 15, base 6/7) 55–3.282; ÷ 10 177–2.624; **÷ 7,5: 61–817**. A lista de compras parar de converter só troca a pilha de lugar (as Lascas iriam a ~10 mil em 4 h) e não foi usada.
  - **Medição oficial** (`scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao`, master `3b21e81` → este branch): Cinza no fim 1.777–5.986 → 61–817 (parado) e 3.873–8.872 → 25–1.448 (ativo; os 1.448 da semente 11 vêm de 4.208 juntados nas primeiras 6 h, em que a persona ativa não forja à mão e as ordens de forja ainda não ligaram). Recompensas, abates e tempo de mapa iguais; sustos por mapa da parada em 1–2 h de 0,05 para 0,13 e mortes em 10 h de 0–2 para 0–5 (parado) e 1–3 para 1–2 (ativo). O ouro parado no fim sobe (parado 82–299 mil → 253–455 mil, ativo 175–444 mil → 178–490 mil): forjando menos, a heroína também gasta menos o ouro da Têmpera e do Afinar. O ouro depois do Círculo X continua anotado para a Fase 2.
  - **Primeira hora** (`npm run personas`): igual (nível 13,5 e 13,8, Pátio aos 8 min, campanha aos 25 min; mortes da parada 0,1 → 0,3 por corrida); jornada do tutorial (`scripts/playtest/jornada.ts 60`, sementes 1 e 3) igual, 0 mortes e nível 12–14 nas três personas. A sonda conta 13–22 Têmperas na primeira hora (antes 11–24); Afinar não aparece na primeira hora em nenhum dos dois.
  - **Meio do jogo**: as ordens de forja fazem uns 30% menos Têmperas e Afinares entre 1 h e 6 h. O simulador (`npm run balance -- 10 <semente> all versao`, sementes 1–5) não muda nas médias: nível 30 em 3,8–4,3 h, raro e chefe no mesmo tempo, mortes/h na mesma faixa. A `blood_whirl` da semente 1 piorou (2,5 mortes/h, chefe em 81 s) e a das sementes 2 e 3 melhorou: variação de trajetória, o bot nunca fica sem Cinza.
  - **Fica aberto**: quem desmancha tudo pela Fornalha com as ordens de forja ligadas (sonda "desmancha") cai de 7.392–8.914 para 40–2.578, mas 2 de 4 sementes passam de mil. O bot do simulador termina com 17–48 mil antes e depois, porque a regra dele só tempera 4 peças (não é o jogo). Próxima alavanca, se a coordenação quiser: Encantado rendendo menos no desmanche.
- **Pátio curto e explicado (2026-12-10, F1 parte 13, P0 do teste do usuário: "ficamos muito tempo presos no mapa 1 sem entender por que não podemos avançar", `docs/analise-teste-2026-12-10.md`, 1b; skills `arpg-balance`, `game-ui`, `preact-ui`, `zod-v4`)**:
  - **Medido antes** (`npm run personas`, 8 sementes; `scripts/personas.ts` e `scripts/playtest/jornada.ts` passaram a medir a entrada no Salão): o chefe do Pátio cai aos 7–9 min (mapa 5), mas a heroína só entra no Salão aos 9–24 min (média 18), depois de 6 a 15 mapas no Pátio. Ao vencer o Pátio ela está no nível 3, com 4 a 7 dos 10 espaços preenchidos, vida 170–238 de 260 e DPS 10–24 de 28. O HUD dizia "explore o Salão" (o objetivo de exploração do Salão passava na frente porque ela ainda não tinha mapa lá) e alternava com metas curtas.
  - **Objetivo**: quando os checks da próxima área seguram a heroína, o HUD diz "Para ir ao Salão da Geada: / Falta: DPS 18/28 · Vida 170/260 — equipe a peça melhor (Arma)" e não alterna com metas curtas. A dica vem do worker, na ordem do que mais ajuda: equipar a peça melhor da bolsa, distribuir pontos, Ascensão ou Têmpera na Bancada (a Têmpera só quando as ordens de forja não fazem), espaço vazio, resistência que falta, jogar mais. A mesma dica aparece no Círculo bloqueado. No retrato o objetivo tem 4 linhas (com 3 a dica sumia). A exploração só aparece quando a heroína já está na área.
  - **Alavancas medidas uma de cada vez**. Esperar menos (`advanceAfter`) não muda nada: depois do chefe o avanço tenta a cada mapa, e quem segura são os checks. Baixar os checks não serve: entrando logo depois do chefe, a heroína morre 2 vezes em 7 das 8 sementes (14 das 15 mortes por elite ou raro). Com os primeiros mapas do Salão mansos ainda morre ao chefe e a comuns em metade das sementes. Ela precisa sair do Pátio mais forte:
    1. **Peça garantida para espaço vazio** (`zones.json → z1.emptySlotDrop: 1`): todo mapa concluído no Pátio com espaço vazio, e sem peça na bolsa que caiba nele, dá um Encantado de nível do mapa para um desses espaços, como drop do mapa (passa pelo filtro, que guarda o que é melhor que nada, e o equipar automático já pega). Entrada no Salão: média 18 → 14 min (parado) e 15 min (ativo), mortes da primeira hora 0,3 → 0.
    2. **Experiência em dobro no Pátio** (`zones.json → z1.xpMult: 2`; os Círculos jogados no Pátio seguem o multiplicador do Fervor): os monstros do Pátio são de nível 1 e quase todos comuns, e o nível 5 pede 3 vezes a experiência do nível 3. Com as duas: entrada no Salão aos 7–15 min (média 11 parado, 12 ativo), 5 a 9 mapas no Pátio, 1 morte em 16 corridas; jornada aos 7 min (semente 1) e 12 min (semente 3); campanha da versão aos 18 min em vez de 25; nível na primeira hora 14,0–14,3 (antes 13,5–13,8).
  - **Simulador** (`balance 10 1|3 all versao`): nível 30 em 3,3–4,4 h (na média 0,1–0,3 h mais cedo; a blood_whirl adiantou na semente 1 e atrasou na 3). O nível 30 abaixo de 4 h já aparecia na thunder_hammer antes.
  - **Golden de 10 min atualizado de propósito** duas vezes: peça garantida (bolsa 7 → 9, abates 411 → 424) e experiência em dobro (nível 4 → 6, abates 424 → 494). O teste da distribuição automática deixou de supor que a heroína não sobe de nível no segundo mapa.
  - **Não feito**: o chefe do Pátio abrir o Salão sem checks (as mortes acima mostram que ela ainda não aguenta); com as duas alavancas ele já é o marco na maioria das sementes (entra 0 a 4 mapas depois dele).
  - **Remedido depois do rebase sobre o master `3c86a1a`** (implícitos da F5, parte C da F4): o master sem as alavancas já entra no Salão aos 14 (parado) e 15 min (ativo); com elas, aos 8–11 min (média 10 e 9), 6 a 9 mapas no Pátio, nenhuma morte em 16 corridas; jornada aos 11,1–11,5 min nas sementes 1 e 3. Golden de 10 min gerado de novo sobre esse master (nível 4 → 6, abates 423 → 539).
- **Efeitos e legibilidade da arena, frente F3 (2026-12-10, quadro da coordenação; skills `game-feel`, `pixijs`)**: relatório, capturas e banco em `docs/auditoria/2026-12-10-efeitos/EFEITOS.md`.
  - **Heroína por cima dos próprios efeitos** (auditoria P3.1): em vez de mudar a ordem das camadas (ela ficaria por cima de todos os monstros o tempo todo), uma cópia dela desenhada acima dos efeitos que somam luz, só quando há efeito grande sobre o corpo: alfa 0,45 (os efeitos ficam com no máximo 0,55 sobre ela) e, com 7+ efeitos ou 6+ monstros colados, opaca com contorno de 2 tons (escuro e claro, 1 px de tela cada), segurado 0,4 s. O contorno usa a silhueta branca do atlas dela, feita uma vez no carregamento. Preço: com efeito sobre ela, a cópia pinta por cima de um monstro que está na frente.
  - **Tremida por trauma** (Eiserloh, GDC 2016) no lugar de `shake = max(...)`, com teto por tipo de evento e recarga por fonte: sem o teto, a horda (elites morrendo, Estouros, contragolpes) deixava a câmera no máximo o tempo todo. Pausa de impacto vale o maior pedido; crítico pausa só acertando até 4 alvos e elite/raro só quando morrem até 4 no frame, com recarga. Valores em `render/feel.ts` (aparência, não balanceamento).
  - **Morte por tipo**: elite aro azul e pausa de 30 ms, raro aros e coluna dourados e 60 ms, chefe ondas, coluna, clarão na tela, 90 ms e 0,35 s de câmera lenta. "Reduzir tremidas e flashes" corta tremida, pausa, câmera lenta e o clarão na tela; o brilho do golpe e o brilho no corpo da heroína ficam.
  - **Poeira com mistura normal** numa camada de chão embaixo da escuridão da sala: somada como luz, sumia no gelo claro do Salão.
  - **Cor por elo de cadeia** amarelo #ffc04a, laranja #ff8a2a, vermelho #ff5a3a: o vermelho #b8361a da proposta da auditoria tinha contraste 3,3:1 com o contorno dos números (teste exige 4,5:1). A arena lê o campo opcional `d` (profundidade) no golpe, o nome que a F4 usa; a frente de combate manda o campo quando os gatilhos entrarem.
  - **Números**: sombra de 1 px e no mínimo 2 px de tela por pixel da fonte a partir da resolução 2 (antes, 1 px numa janela pequena).
  - **Som**: teto de 12 vozes com prioridade chefe > drop > abate > golpe (o mais importante corta o menos importante); sons em camada (elite, raro, melhor que o equipado, Estouro) ligados em `main.tsx`, porque `src/ui` (onde estão os sons base) vai ser refeito na F10.
  - **Vitrine**: a chave da sala inclui a zona; antes, jogos novos com a mesma semente reaproveitavam a sala da cena anterior e várias capturas mostravam o chão errado.
- **Números por cima da heroína e banco da F3 (2026-12-10)**: no pico, a pilha de críticos cobria a heroína inteira; o número de golpe nos monstros que passa pelo corpo dela fica com alfa 0,4 (dano recebido, BLQ e ESQ ficam opacos) e o teto duro de números baixou de 20 para 16. Banco com a GPU livre, antes e depois em seguida: pico com CPU 4× de 245,4 fps / 1% piores 73,6 para 221,7 / 67,3 (outra rodada: 223,9 / 74,5), meta > 60 cumprida. Medidas com a GPU ocupada por lote do FLUX ou com o ComfyUI segurando 10 GB de VRAM não valem (quadros de mais de 1 s até no cenário normal): o banco precisa da GPU livre e de uma medição por vez (porta fixa 4320).
- **R7 da reauditoria: queda com a CPU 4× era da máquina, e a arena ganhou folga (2026-12-10, F3)**: reproduzido que a queda para ~10 fps no 1% pior vem da VRAM quase cheia (outro programa, o ComfyUI ocioso, segurando ~10,4 de 11 GB): com 8,9 GB presos de propósito, o mesmo código cai de 66,7 para 8,6 no pico; com 8 GB, não cai. A máquina compartilhada (CPU a 20–60%) ainda varia o 1% pior em ±15 fps entre rodadas. Para dar folga ao pico, a arena reaproveita os sprites dos algarismos, filtra a lista de números uma vez por frame e tem teto de 60 efeitos pequenos por frame (estrela de golpe e estouro de morte comum; crítico, elite, raro e chefe ficam fora): 1% pior do pico de 55,7–72,4 para 79,3–84,9 nas mesmas condições. O banco mede agora o tempo do frame da simulação e do quadro, e aceita `BENCH_CPU`, `BENCH_SCENES` e `BENCH_OUT`; regra para medir: VRAM livre, nenhuma outra medição ou geração rodando, mediana de 3 rodadas.
- **Emblemas de atributo (2026-12-10, frente F8, pedido da coordenação para a tela de Atributos aprovada)**: touro
  (Força), olho de fera (Destreza), tomo com chama (Inteligência) e coração (Vitalidade).
  - Escolhidos para não repetir os glifos que já existem:
    - o punho em chamas da fúria;
    - a maça do power;
    - a adaga do crítico;
    - a asa da bota de velocidade;
    - a gota do sangue, que a ficha usa para a Vida.
  - Todos num quadro de 28×28: a tela mostra todo emblema a 56 px de altura, e com desenhos de alturas diferentes
    (19 a 28 px) a escala sairia fracionária e borraria.
- **Gatilhos, horda e Embalo (2026-12-10, frente F4 parte B; especificação aprovada em `docs/especificacao-unicos-gatilhos.md`, partes C1–C7, e achados S1 e S4 do parecer de diversão)**:
  - **Sistema de gatilhos** (`src/sim/triggers.ts`, `src/data/triggers.json`, zod): fila FIFO por tick com profundidade 4, 48 eventos por tick, fila de 256, recarga por fonte, "uma vez por cadeia", sorteio próprio e estatísticas; ganchos no `MapRun` (acerto, crítico, queimar, chocar, congelar, abate, bloqueio e morte do lacaio); efeitos `explode`, `shockwave`, `arc`, `shards`, `embers`, `summon` e `grant`; números dos efeitos juntados por monstro no tick com a profundidade (`d`); contador de cadeia (`chain`) a partir de 3 elos. Sem gatilho ativo a luta fica igual (mesmo sorteio do combate e mesmos efeitos), e a fila só monta eventos dos tipos que algum gatilho escuta. Propriedades com fast-check (profundidade, limite por tick, término, determinismo, uma vez por cadeia, recarga, coeficiente 0), conferidas desligando cada regra.
  - **Desvio da especificação:** `fixedChance` no gatilho (a chance não usa o coeficiente do evento). Sem isso, o estouro da Febre migrado sairia em metade dos abates do Redemoinho (coeficiente 0,5) e por sangramento; com ele, a Febre fica como antes. Duas diferenças da Febre migrada: o raio agora cresce com a área e o estouro sai no fim do tick.
  - **Conteúdo:** 3 Insígnias de cadeia (Fagulha: ao chocar, arco de raio; Estilhaço: ao critar, estilhaços; Rescaldo: ao matar, brasas de fogo; "Faísca", da especificação, é a tradução de uma skill do PoE), o notável Guarda Erguida dá Fúria ao bloquear, e o marco 5 do Redemoinho (Turbilhão) ganha uma onda de choque ao matar com o giro (chance 0,5, 60% da vida de quem morreu, coeficiente 0,8). O marco é a fonte de cadeia da build padrão: as personas não encaixam Insígnia, então Insígnia sozinha não muda nada para quem joga parado. Nomes provisórios.
  - **Horda maior (S1):** o comum tem 60% da vida, do XP e do loot e 70% do dano, e os grupos são ~1,6× maiores (o total da sala fica parecido). A Ruptura tem até 24 vivos (+6 por Círculo), 2–4 por leva. Pico de vivos na 1ª hora de 13–16 para 19–27, e de 36–37 para 64–66 depois de 6 h; abates por hora de ~5 mil para 7–11 mil.
  - **Embalo (S4, nome provisório; "Brasa" e "Fervor" já têm outro uso):** +1 acúmulo a cada 10 abates, até 10, com +3% de velocidade de ataque e +2% de área cada ("aumentado", não "mais"); perde 1 a cada 3 s parada fora de combate (não na luta de chefe) e zera a cada mapa (`config.json → momentum`). Aparece no cartão da heroína.
  - **Ritmo (decisão da coordenação: reajustar no fim da parte B, com a Muralha):** Salto Brutal com recarga 7 → 5,5 s (a Muralha limpava devagar; comum de 1,3–1,8 s para 0,66–0,9 s) e custo de nível 1,1385 → 1,151. Nível 30 em 4,07–5,05 h nas sementes 1 e 3 do modo versão; 3,86–5,12 h (mediana 4,4) em 6 sementes.
  - **Medido** (`diversao.ts`, 10 h, sementes 11–14): cadeias de 3+ elos por mapa 0,02–0,45 entre 1 e 3 h e 1,0–1,5 depois de 3 h; abates de 10+ em 1 s por mapa 0,06 aos 30–60 min, 0,4–0,6 aos 2–3 h e 1,7–4 depois de 3 h; profundidade máxima 4, 0 descartados, 0 adiados; 0,13–0,2 morte/h e nenhuma com o frasco vazio. As metas "≥ 1 cadeia por mapa depois de 1 h" e "≥ 1 abate de 10+ em 1 s por mapa a partir de 30 min" só batem depois de 3 h: o começo tem grupos pequenos e a onda do Turbilhão chega no rank 5.
  - **FPS** (banco pico, CPU 4×, rodado sozinho na máquina): antes 226 fps, 1% pior 68,6, p95 6,6 ms; depois 190 fps, 1% pior 39,1, p95 10,2 ms (efeitos por tick no teto de 250). Combinado com a F3: a arena dela já tem teto de 60 efeitos pequenos e 16 números por quadro e pinta o número por elo; o desenho de `trig` e `chain` entra depois desta parte.
  - **Golden de 10 min** atualizado de propósito: abates 250 → 411, mapas 5 → 7, nível 3 → 4 (horda e Embalo; a 1ª hora medida nas personas ficou igual).
  - **Achado no caminho:** o texto da Insígnia de raio mostrava "{more_light}" cru desde o ajuste do Martelo; teste novo cobre todo texto de Insígnia.
- **Tela de Skills pelo esqueleto aprovado (2026-12-10, usuário: "Ficou boa, só não ficou muito claro como troco as skills e como redistribuo os pontos", depois "Sim, aprovada")**: barra com as 4 vagas embaixo; a skill em foco com a trilha de 10 ranks, os marcos e as escolhas dos ranks 4 e 8; as 3 opções da vaga no canto, com "na barra" na que está em uso e o botão "Pôr na barra" (ou "Aprender com 1 ponto"); Insígnias só as que cabem; a ampulheta redistribui todos os pontos com confirmação, e o botão direito devolve o último. Aqui um botão com verbo ficou, porque a ação precisava ser óbvia: a regra "sem botão com verbo" vale para listas e painéis, não para a ação principal da tela. Talentos e IA do herói saem desta tela (`docs/auditoria/2026-12-10-ui/prototipo-skills/README.md`).
- **Equipamento aprovado, F5 e F6 abertas, cadeias cedo e economia (2026-12-10, usuário: "1 aprovado, 2 sim, 3 a primeira, 4 como recomendado, 5 pode")**: o Equipamento implementado pela F10 foi aprovado e entra no master; abrem as frentes F5 (itens únicos Abrasados) e F6 (Fervor do mapa), e a F3 volta para desenhar `trig` e `chain`; para as cadeias e os abates em massa aparecerem antes das 3 h, a heroína ganha uma Insígnia de cadeia de presente, encaixada sozinha por volta da 1ª hora (ensina o sistema sem deixar o começo mais difícil; as outras opções eram grupos maiores no começo ou a onda do Redemoinho mais cedo); os nomes provisórios da economia ficam (Calor, Afinar, Grampo, ordens de forja, Mercador Errante, Avivar o Calor, Lista de compras); a regra da tarefa parada fica; a aposta ganha garantia de Primoroso depois de N apostas sem ele; o próximo esqueleto é Talentos.
- **Interface nova, partes 1 a 3 (2026-12-10, frente F10; estrutura aprovada pelo usuário: "Sim, é esse")**:
  - **Tipografia:** Alegreya no texto e Alegreya SC nos números (`lining-nums tabular-nums`; o subconjunto já guarda os
    algarismos de largura igual, conferido no navegador); escala de 6 tamanhos em `--fs-s/m/l/xl/t/d` (12, 14, 16, 20, 24,
    48). Por quê: as fontes de sistema e os 10–16 tamanhos por tela eram a causa medida nº 2 da "cara de site" (UI.md).
    O "Tamanho do texto" de Opções multiplica os tokens no corpo e nas janelas; o HUD fica fixo (caixas de tamanho fixo).
  - **Um aviso por vez:** o mais novo substitui o anterior; uma dica com "Entendi" só sai para outra dica; todos vão para
    a Crônica (menos a subida de nível, que o frame já registra), uma linha por entrada com o texto inteiro no `title`.
  - **Atalhos de uma tecla** ficam nas preferências da interface (localStorage, não no save); desligados, pedem Shift.
    "Reduzir tremidas" começa ligado com `prefers-reduced-motion` só quando não há preferência guardada.
  - **Tela do Herói:** o jogo segue rodando atrás, escurecido; o HUD some e fica inerte enquanto ela está aberta. As telas
    ainda não refeitas usam uma coluna de ferro centrada até ganharem o seu esqueleto.
  - **Equipamento:** a "Defesa" é a vida efetiva (o dano que aguenta com armadura, bloqueio, esquiva e resistências), com a
    explicação na dica; armadura sozinha ignoraria resistência e bloqueio. A prévia vem pronta do worker em `cmp.delta`
    (DPS e vida arredondados como na ficha, vida efetiva), no melhor espaço para a peça. A área de baixo se chama **Bolsa**,
    não "Baú" como no esqueleto: o jogo já tem o "Baú da Era" (guardar) e chama a bolsa de Bolsa em todos os textos.
    A busca e a ordenação saíram; ficou o filtro por raridade (✦ ■ ◆ ★), como no esqueleto. Vender e desmanchar em lote
    viraram clique no ouro e na fornalha, com confirmação. Arrastar usa eventos de ponteiro (não o arrastar nativo do
    navegador, que não funciona no toque); no toque, segurar 350 ms antes, para a bolsa continuar rolando, e o menu de
    contexto do toque longo não equipa. A carta presa (por clique ou toque) carrega as ações; com o mouse, a carta abre ao
    lado da peça, sem cobri-la. Ícones no tamanho nativo (até 44 px) e a heroína em escala inteira, nada de escala
    fracionada; arma e escudo em dobro só quando o espaço alto comporta.
  - **Comparação de itens** passa a contar os +rank de skill do equipamento hipotético (antes, os do equipamento atual).
- **Prévia por passar o mouse nunca mexe no layout e não existe no toque (2026-12-10, F10, achado R1 da reauditoria)**: a
  prévia que empurrava a bolsa fazia o toque errar o item no celular e no tablet em pé. Em `.retrato` e com `(hover: none)`
  (`canHover()` em `ui/touch.ts`) o primeiro toque escolhe a peça e a escolha é a prévia; o espaço da diferença fica sempre
  reservado. Toque e clique se testam com ponteiro de verdade (projeto `browser-toque`, `userEvent.click`), nunca com
  `element.click()`. Regra acrescentada na skill `game-ui`. O cartão de morte fica no canto de baixo à esquerda (no lugar
  da Crônica, que registra a morte), não no centro da arena.
- **Bancada só com a forja; Mercador em tela própria (2026-12-10, usuário: "Sim, aprovada" ao esqueleto `docs/auditoria/2026-12-10-ui/prototipo-bancada/`)**: prateleira de ferramentas à esquerda, a peça na bigorna com o Calor em 20 gomos (o gasto do próximo uso aparece listrado), a carta com os tiers e as faixas, o Grampo e o Afinar direto no afixo, a prévia com custo e o botão que diz o que acontece ("Usar o Martelo de Reforja"); clicar na peça também usa. O Mercador (estoque, Errante, aposta, trocas e desmanche em massa) sai da Bancada e ganha ícone próprio no trilho, para cada tela fazer uma coisa só. As Receitas viram a carta de cada ferramenta.
- **Presente de cadeia e chefe mais curto (2026-12-10, frente F4; o usuário escolheu "uma fonte de cadeia que chega cedo, uma Insígnia de presente já encaixada por volta da 1ª hora")**:
  - **Presente:** a 1ª vitória no Salão (zona com `firstClearInsignia`, por volta dos 25 min) dá a Insígnia Estopim (nome provisório) e a encaixa sozinha na vaga vazia da skill principal, com um aviso só ("já encaixada na skill principal... Para tirar ou trocar: Skills (T)"). Com as duas vagas ocupadas, ela fica guardada. O jogador tira e troca depois como qualquer Insígnia. Configurado em `onboarding.json → insigniaGift`, validado por zod e pela referência cruzada em `sim/data.ts`; sem o campo, volta a regra anterior (a Insígnia que mais aumenta o DPS da principal, guardada).
  - **Estopim:** ao matar, 50% de chance de quem morreu explodir com 100% da vida dele, raio 2,2, coeficiente 0,85. A explosão pode matar e disparar outra; a chance de cada elo cai pelo coeficiente (0,5, depois 0,5 × 0,85, e assim por diante). A primeira versão (50% da vida, raio 1,6, chance 0,6, coeficiente 0,7) dava só 0,3 cadeia de 3+ elos por mapa com 1–2 h.
  - **Chefe:** passava de 60 s (64–74 s). Alavanca: `monsters.json → tiers.boss.hp` 1 → 0,78, com a vida base dos dois chefes da campanha subindo (Carcereiro 48 → 61, Castelã 50 → 64) para o tempo deles na 1ª hora não mudar. Os chefes dos Círculos usam o piso `bossHp` de `zones.json`, bloco que a F6 está mexendo; por isso a mudança ficou no multiplicador do tier. Agora 37–60 s.
  - **Ritmo:** a explosão acelera a limpeza, então o custo de nível subiu 1,151 → 1,159. Nível 30 em 4,02–5,11 h (mediana 4,44) nas 3 builds em 6 sementes (modo versão); mapas de 140–185 s; a 1ª hora das personas ficou igual (nível 13,5–13,8, Pátio aos 8 min, campanha aos 25 min, 0,1 morte). Remedido depois do rebase sobre o master com a F10 (a comparação de itens passou a contar os +rank de skill): 4,02–5,15 h nas sementes 1 e 3, chefe em 37–57 s, 1ª hora igual.
  - **Fora da meta, mas de antes:** o comum morre em 0,43–0,49 s no Redemoinho e no Martelo (meta 0,5–1 s). No fim da parte B já era 0,43–0,56 s (a horda deixou o comum com 60% da vida); o Estopim não mudou isso de forma visível. Fica para a parte C, junto do dreno de ouro (45–99%, F1).
  - **Medido** (`diversao.ts`, 10 h, sementes 11–14, parado e ativo): cadeias de 3+ elos por mapa 0,4 aos 30–60 min, 0,96–0,98 de 1 a 2 h, 2,9–3,0 de 2 a 3 h e 5,0–5,3 de 3 a 6 h (antes: 0,02–0,45 até 3 h). Abates de 10+ em 1 s por mapa 0,11–0,16 aos 30–60 min, 0,19–0,2 de 1 a 2 h, 0,75–0,82 de 2 a 3 h e 1,4–1,6 depois de 3 h. Profundidade máxima 4, nada descartado nem adiado. Mortes em 10 h: 4 parado, 7 ativo (uma com o frasco vazio).
  - **Meta não batida:** "abates de 10+ em 1 s, pelo menos 1 por mapa a partir de 30 min" só chega depois de 3 h. No começo os grupos têm 5–9 monstros (`zones.json → packSize`) e a explosão só pega quem está perto; juntar 10 mortes em 1 s pede grupos maiores ou mais juntos nas primeiras zonas, e esse bloco do `zones.json` é da F6 agora. Fica como proposta para a coordenação.
- **Reações em cadeia na arena (2026-12-10, F3 parte 6, aprovado pelo usuário: "2 sim")**: a arena desenha os `trig` da F4 por tipo (raio de alvo em alvo, onda, estouro, estilhaços, brasas no chão, invocação, ganho no bloqueio), com teto de 24 por frame (especificação C6; acima, só os números), e o fim de cadeia de 3+ elos com "x5" mais quente pelos elos, anel e, com 4+, pausa de 40 ms e tremida (desligáveis). Som: um por tipo de gatilho por frame, 2 semitons por elo; fanfarra no fim da cadeia; "sala limpa" quando a luta da sala acaba (pedido da F8). A guarda armada do Revide ganhou um campo no snapshot (`hero.guard`, só aparência) e aparece como silhueta de aço. O 3º elo segue #ff5a3a (contraste com o contorno dos números), não #b8361a.
- **Mapas e Mercador pelos esqueletos aprovados (2026-12-10, usuário: "Sim, aprovado" aos dois)**: Mapas com a rota do Ato I numa estrada, os Círculos como um poço de 10 anéis (I na borda, X no fundo; vencidos em brasa, o atual aceso, os que a build não aguenta apagados), o destino com o retrato do chefe, os checks em três ícones (vida, dano, pior resistência depois da penalidade), o Fervor em 10 brasas e o aviso antes de ir com check falhando; embaixo, o automático, o Covil e as Rupturas. Mercador com o Errante, o estoque por área com etiqueta de preço e prévia, a aposta com a garantia de Primoroso em gomos e o balcão de comprar, trocar e desmanchar. Esqueletos em `docs/auditoria/2026-12-10-ui/prototipo-mapas/` e `prototipo-mercador/`.
- **Fervor do mapa (2026-12-10, frente F6)**: dificuldade 0–10 por Círculo (`zones.json → fervor`; só nos Círculos, abre com eles). Por ponto: +0,2 grupo por sala (arredondado para baixo), grupos +5%, +6% de itens, +5% de raridade e +3% de XP; +1 raro por mapa a cada 2 pontos e +1 onda por sala a cada 3; checks de vida +3% e de DPS +8%. No modo avançar, o automático sobe 1 ponto a cada 3 mapas limpos até **3 pontos abaixo** do limite dos checks (`auto.below`) e desce antes do mapa se passar do teto; 2 mortes descem 1 ponto do Fervor antes de descer de Círculo e seguram a subida por 10 mapas. Escolher à mão desliga o automático. O `below` desvia do pedido ("até o mais alto em que passa nos checks") por dois motivos medidos: com o teto no limite, a parada pegava quase todo o ganho (quem decide ficava +0–5%), e o nível 30 caía para 3,5 h. Save 12. Medido (`diversao.ts`, 10 h, sementes 11–14): em 6 h, parada nível 31,5 e Círculo 7,0 (sem Fervor: 30,5 e 6,5); "decide" (o limite dos checks na hora) 34,25 e 7,25, ou seja **+8,7% de nível e +3,6% de Círculo, abaixo da meta de 15%** do D2; em 10 h, +8% de nível e +9% de Círculo. Ela morre mais (2–5 até 6 h contra 0–4), que é o risco da escolha. XP de 6% por ponto foi testada e desfeita (não ajudou quem decide e acelerou o bot). Bot (`balance`, sementes 1 e 3): nível 30 em 3,68–4,88 h (master: 4,10–5,05), 2 de 6 abaixo de 4 h; abates/h +10–40%; mortes 0–1,1/h. Personas da 1ª hora iguais ao master. Pico de vivos com Fervor: 117–145 (parada), até 188 (decide).
- **Fervor do mapa (2026-12-10, frente F6)**: dificuldade 0–10 por Círculo (`zones.json → fervor`; só nos Círculos, abre com eles). Por ponto: +0,2 grupo por sala (arredondado para baixo), grupos +5%, +6% de itens e +5% de raridade; +1 raro por mapa a cada 2 pontos e +1 onda por sala a cada 3; checks de vida +5% e de DPS +8%. A XP a mais vem dos abates a mais: o bônus de XP por ponto existe nos dados, mas está em 0 (com 3% o multiplicador contava duas vezes e acelerava o ritmo). No modo avançar, o automático sobe 1 ponto a cada 3 mapas limpos até **3 pontos abaixo** do limite dos checks (`auto.below`) e desce antes do mapa se passar do teto; 2 mortes descem 1 ponto do Fervor antes de descer de Círculo e seguram a subida por 10 mapas. Escolher à mão desliga o automático. O `below` desvia do pedido ("até o mais alto em que passa nos checks"): com o teto no limite, a parada pegava quase todo o ganho e quem decide ficava só 0–5% à frente. Save 12.
  - **Ritmo**: o Fervor automático dá ~30% mais abates por hora ao bot veterano, que passa nos checks até o Fervor 9–10 já em 3 h e espera o nível para subir de Círculo. Para compensar, o custo de nível sobe de 1,159 para 1,165 (`progression.json → xpCurve.growth`) e o check de vida do Fervor de +3% para +5% por ponto (com +3% o Martelo morria 1,1/h no tier certo). Nível 30 em 3,76–5,31 h nas 3 builds e nas sementes 1–4 (master: 4,02–5,15 h; mediana ~4,3 h contra 4,4 h), com 2 de 12 corridas um pouco abaixo de 4 h; mortes no tier certo 0–0,7/h. 1ª hora (personas, 8 sementes): parada no nível 13,3 (master 13,6), ativa igual, campanha aos 25 min.
  - **Diversão (`diversao.ts`, 10 h, sementes 11–14)**: em 6 h, sem Fervor nível 30,75 e Círculo 6,5; parada (automático) 31,5 e 6,75; "decide" (o limite dos checks na hora) 32,25 e 6,5. **Meta do D2 (+15% em 6 h) não batida**: +2,4% de nível; em 10 h, +3,3% de nível e +9% de Círculo (8,75 contra 8,0). Quem decide morre mais (2–4 até 6 h contra 0–1), que é o risco da escolha. Testados e desfeitos: XP de 6% por ponto (não ajudou quem decide e acelerou o bot) e o automático 5 pontos abaixo (não segurou o ritmo).
  - **Abates em massa (meta da F4: 10+ em 1 s, ≥ 1 por mapa a partir de 30 min)**: por mapa, sem Fervor 0,12 (30–60 min), 0,14 (1–2 h), 0,84 (2–3 h), 1,5 (3–6 h); parada com o Fervor 0,12, 0,19, 0,87, 2,56; decide 0,11, 0,33, 0,73, 5,31. O Fervor automático quase não age antes de 2 h (média 0,1–0,5), então não resolve os 30 min. Grupos menos numerosos e maiores nos Círculos I–IV (3–5 grupos de 7–11, o mesmo total) foram testados: 0,16 / 0,39 / 1,14, sem chegar a 1 antes de 2 h, e o nível 20 chegava até 0,3 h antes. Desfeito: de 30 a 60 min o limite é a limpeza da build no nível 14–18 (área, cadeia), não o número de monstros. Proposta: ferramenta de limpeza mais cedo (item 4 de `docs/endgame-juice.md`), não densidade.
  - Pico de vivos com Fervor: 117–130 (parada), até 172 (decide); o banco "pico" testa 200.
- **Filtro aprovado; Fervor e limpeza cedo (2026-12-10, usuário: "Sim, aprovado" ao esqueleto do Filtro; "Sim, assim" às duas correções)**: o Filtro vira portões de ícones com os últimos itens caindo nos três destinos (`docs/auditoria/2026-12-10-ui/prototipo-filtro/`). A F6 integrou o Fervor 0–10, mas ele não bate as metas: 10+ abates em 1 s de 30 min a 1 h (~0,12 por mapa; o limite é a limpeza da build no nível 14–18) e a D2 (quem decide ganha só +2,4% em 6 h, contra +15%). Correções: a F4, na parte C, traz uma ferramenta de limpeza "ao matar" antes de 1 h; o Fervor automático para 2 pontos abaixo do limite da build, para quem sobe à mão ganhar com o risco.
- **Atributos (2026-12-10, F10; esqueleto aprovado: "Gostei da tela de Atributos")**: a aba se chama Atributos (era
  Personagem). A origem de cada número vem do worker por fonte (itens, talentos, auras, cada atributo), com as mesmas
  contas de `computeStats` em `src/sim/origin.ts` e um teste de propriedade de que as fontes somam a ficha; não mexe em
  `computeStats` (o golden não muda). A sugestão da tela só põe pontos de atributo (`suggest` com `only: 'attrs'`); a
  ordem da sugestão virou função pura (`planAttrSequence`), a mesma que o jogo aplica. O aviso "+1 ponto aqui não muda o
  seu dano" só aparece em atributo que dá dano (Força, Inteligência). A carta dos emblemas da direita abre à esquerda,
  para não cobrir a prévia nos três números. Heróis desta Era ficam em Opções e o ritmo da sessão em Mapas até as telas
  deles (o README do esqueleto manda os heróis para a abertura da F8).
- **Fervor automático 2 pontos abaixo do limite (2026-12-10, decisão do usuário: "Sim, assim", pela coordenação, para o achado D2)**: `zones.json → fervor.auto.below` 3 → 2, com teste que fixa a decisão; o recuo por mortes continua. A janela de Mapas diz "sobe sozinho até o Fervor X, 2 abaixo do seu limite N" (`maps.fervor.below` e `target` no snapshot, para a tela nova de Mapas da F10). Medido (`diversao.ts`, 10 h, sementes 11–14): em 6 h, parada nível 30,75 e Círculo 6,75 (sem Fervor 30,75 e 6,5), quem decide (o limite dos checks na hora) 32,25 e 6,5, ou seja +4,9% de nível; em 10 h, parada 36,5 e 7,75, quem decide 38,75 e 8,75 (+6,2% de nível, **+12,9% de Círculo**). A meta de 15% ainda não foi batida; o Círculo em 10 h é o que mais se aproxima. A parada não trava: na semente 14 a build ficou 3 h no Círculo VI presa pelo DPS (202–249), com o limite dos checks em 0–1, e jogou como sem Fervor. Ritmo (bot, sementes 1–4, 3 builds): nível 30 em 3,96–5,62 h (1 de 12 um pouco abaixo de 4 h), mortes no tier certo 0–0,6/h; 1ª hora igual (nível 13,3, campanha aos 25 min). XP e custo de nível ficam como estão (1,165); a F4 revê na parte C se precisar.
- **Abates em massa: a medida contava quase nada (2026-12-10, frente F4 parte C)**: em `diversao.ts`, os limites de 5+ e de 10+ abates em 1 s dividiam o mesmo bloqueio de 1 s. A janela era contada como 5+ no 5º abate e o 10º, no mesmo segundo, caía no bloqueio: 20 mortes no mesmo tick davam 0 janelas de 10+. Só contava quando uma rajada passava de 1 s depois de outra já contada. Corrigido com um bloqueio por limite (`scripts/auditoria/bursts.ts`, com teste de exemplos e de propriedade que falhava antes). As outras colunas (5+ em 1 s, cadeias de 3+, maior segundo) não mudam.
  - **Remedido no master `bc37b61`** (`diversao.ts`, 10 h, sementes 11–14), 10+ abates em 1 s por mapa, parado / ativo: 15–30 min 1,03 / 0,94; 30–60 min 2,98 / 2,98; 1–2 h 5,2 / 4,5; 2–3 h 12,0 / 8,2; 3–6 h 22 / 18. De 30 a 60 min, 96–98% dos mapas têm pelo menos um segundo com 10+ mortes; o maior segundo do mapa tem 14 mortes na mediana (8 no pior mapa).
  - **Consequência:** a meta "10+ abates em 1 s, pelo menos 1 por mapa a partir de 30 min" já era batida. Os números baixos de antes (0,06–0,2 por mapa até 2 h, na parte B, no presente de cadeia e na F6) eram da medida com defeito. A conclusão da F6 ("de 30 a 60 min o limite é a limpeza da build") e o pedido de uma ferramenta de limpeza antes de 1 h partiram desse número: a ferramenta não foi feita e a decisão volta para a coordenação.
- **Abrasados, a raridade dos únicos (2026-12-10, frente F5; especificação `docs/especificacao-unicos-gatilhos.md`, partes 2 e 3, itens I1–I6, I10 e I11)**:
  - **O que entrou:** os 8 Abrasados do Guerreiro em `src/data/uniques.json` (zod em `schemas.ts`; base, chefe, fontes, 1º garantido, builds e as chaves do despertar conferidos em `data.ts` pela mesma função que o jogo usa, `src/sim/awaken.ts`, que também pega erro de digitação num campo do gatilho). Raridade 3 no save (versão **13**: `item.unique` e `uniqueLog`, migração 12 → 13; a 12 é do Fervor da F6). Modificadores fixos `uq0..N` guardam só o percentil. Desvantagem em mods negativos e a regra `noLeech` (zera também o roubo da skill e da Insígnia). Gatilhos do Abrasado no `resolveTriggers` com a fonte `u:<id>` e os números do despertar; dois iguais equipados somam os mods, não a mecânica. Despertar por abates com o item equipado (500, 2.000, 6.000), com aviso e os gatilhos do mapa atualizados na hora.
  - **Drop:** tabela por chefe (faixa, depois o item, `newBias` ×2 para o que falta no Registro), 1º garantido na 1ª vitória do Círculo I pelo preset (Cilício para o Sangue e o padrão, Porta para a Muralha, Sineiro para o Martelo), e o drop raro em qualquer item fora da campanha. O sorteio dos Abrasados usa um fluxo próprio (`hash32(semente do mapa, 'uniq')`): sem Abrasado, o loot sai igual ao de antes e os golden não mudaram. A chance por vitória e "garantido em até N" aparecem nos Círculos do Mapa, pelas mesmas funções do sorteio.
  - **Aposta:** `economy.json → gamble.unique` sorteado antes da tabela de raridade (que passa a valer × (1 − p)); a garantia de Primoroso da F1 (`gamble:exquisite`) segue o mesmo formato, um Abrasado também a zera e, com as duas garantidas na mesma aposta, sai o Abrasado; proteção `pity['gamble:unique']` que só sobe em aposta que podia dar Abrasado, garantia na 40ª, nenhum Abrasado antes do 1º achado, faixa 3 (Arauto) só depois de achada, luvas sem linha. O snapshot dá a tabela por espaço (`bySlot`), a mesma do sorteio.
  - **Regras de item:** a Bancada recusa Ascensão, Reforja, Afinar, Grampo e Avivar o Calor ("Abrasado não se reforja"); Têmpera e Polimento valem. O Abrasado não passa pelo filtro; com a bolsa cheia vai para o baú e, com o baú cheio, a bolsa aceita acima do limite (nunca a lixeira). "Equipar melhorias" e a venda em lote nunca o tocam; vender ou desmanchar à mão pede confirmação. O bot do simulador equipa o Abrasado cujo `builds` cita o preset.
  - **Desvios da especificação, todos de balanceamento e medidos** (`npm run balance -- 10 1|3 all versao`; sem Abrasado, o resultado bate com o `master`):
    - `fixedChance` no `charon_toll` e no `penitent_toll`: a morte da Lâmina sai com coeficiente 0,4 e o abate do Redemoinho com 0,5, e a especificação descreve os dois como certos ("quando uma se desfaz", "matar um elite devolve"). Mesmo desvio da Febre na F4.
    - `globalChance` 0,002 → **0,00025**: a conta da especificação usava 100–150 itens por hora; com a horda da F4 caem muito mais, e o drop global sozinho dava ~2,3 Abrasados/h (1,3–4,0/h no total).
    - Porta de Dite: recarga da onda 1,0 → **3,0 s** e dano 0,9 → **0,5** do golpe principal. Sozinha, com os números da especificação, ela levava a Muralha da semente 3 do nível 30 em 5,05 h para 3,71 h (comum 0,66 → 0,39 s), acima do orçamento de +25%, e é o 1º garantido da Muralha (equipada desde os 30 min). Cada frente que entrou depois deixou a onda mais forte: o Estopim da F4 faz as ondas abrirem cadeias, e o Fervor da F6 junta grupos mais densos. Com os dois ajustes, sobre o master com o Fervor, a Porta sozinha leva a Muralha de 4,75 para 4,24 h e de 5,31 para 4,53 h.
    - Carcereiro e Castelã **dividem o contador** da proteção (`pityKey: "circles"`) e garantem em **40** (era 50 por chefe). Quem alterna de zona (a zona de bônus gira) subia cada contador na metade do ritmo e passava 2,9–3,3 h sem Abrasado. A tabela continua a do chefe da zona escolhida. O Arauto segue com o contador dele (8%, garantia em 15).
  - **Medido** (10 h, sementes 1 e 3, modo versão, sobre o master `97dd28c`, com o Estopim da F4 e o Fervor da F6 a 2 pontos do limite): 1,2–1,6 Abrasado/h (o Fervor sobe a raridade e as vitórias por hora); 1º em 28–44 min (a 1ª vitória do Círculo I); maior intervalo 1,31–2,27 h; Registro 5–7/8; nível 30 em 3,85–4,49 h, contra 4,05–5,31 h no master. Sangue 4,45/4,05 → 4,48/3,85 h; Muralha 5,31/4,99 → 4,49/4,22 h; Martelo 4,30/4,35 → 3,90/4,01 h. Ficam abaixo de 4 h o Sangue da semente 3 (−5%, master em 4,05 h) e o Martelo da semente 1 (−9%), dentro do orçamento de +25%, com o master já perto da borda. O ganho do Elmo do Sineiro vem do "+1 rank nas skills de área" (o mesmo afixo de um elmo Primoroso); cortar o dano do arco quase não mudava o mapa, então o arco ficou como na especificação. Nenhuma build perde a fraqueza: o Sangue continua o mais lento contra chefe.
  - **Fica para depois:** previsão de dano da mecânica (`mechDps`, I7), tela do Registro (I8), arte do escudete, do anel de brasas e dos 8 ícones (I9, com aprovação; hoje o ícone é o da base), feixe próprio e som `drop3` (o drop usa o feixe do Primoroso maior, na cor de brasa, e o som `drop2`).
- **Bancada nova (2026-12-10, F10b; esqueleto aprovado: "Sim, aprovada")**: a Bancada é só a forja, no desenho de
  `docs/auditoria/2026-12-10-ui/prototipo-bancada/`. Desvios do esqueleto, todos por medida ou regra: (1) a chance de cada
  valor subir no Polimento fica ao lado do afixo, na carta, e não numa lista repetida na prévia (com 2 implícitos e 5
  afixos a lista dobrava a altura e a carta rolava em 1440 × 900); (2) o Calor tem no máximo 20 gomos, e com Calor maior
  cada gomo vale mais de 1 ponto (com 38 de Calor, 38 gomos viravam fios); (3) a peça Comum do jogo tem Calor (o worker
  manda `heatMax` > 0), então a frase "peça Comum não tem Calor" só aparece quando `heatMax` é 0; (4) a carta de cada
  ferramenta da prateleira (mouse ou foco) é a receita dela (`recipeDesc`), o que era a aba Receitas; (5) os afixos
  possíveis com a chance (`preview.pool`) saíram da tela, como no esqueleto. O worker passou a mandar a prévia da Têmpera
  nos três números (`temper.delta`, só com a peça na heroína; a Têmpera é a única ferramenta sem sorteio), o resultado de
  cada forja nos três números (`last.delta`) com um contador (`last.n`) e quantos afixos cabem na raridade
  (`maxAffixes`). Até o Mercador ganhar a tela própria no trilho, o Mercador antigo abre por um botão na faixa das peças
  ("Mercador") e volta por "Voltar à forja"; sair da Bancada fecha ele. Abrasado na bigorna (F5): a etiqueta concorda
  com a peça (`rarityLabel`), a carta mostra a mecânica (`UniqueBlock`, exportado do kit) e as ferramentas que ele recusa
  ficam apagadas pelo motivo do worker; sem Calor, a carta diz "esta peça não tem Calor".
- **Pilar de design: a build explodindo a tela (2026-12-10, usuário: "é satisfatório a build explodindo a tela assim, é uma meta do nosso game")**: ele notou, por acidente, que ao voltar para a aba os efeitos guardados estouram todos juntos, e achou isso o ponto alto. Vira meta do jogo: momentos em que muita coisa morre de uma vez precisam virar **um estouro grande e legível**, e não trinta efeitos pequenos amontoados. Cresce com a build (mais abates, cadeias mais fundas, estouro maior), sem esconder a heroína e com teto de desempenho. Na medida: os abates de 10+ em 1 s e o maior abate em 1 s viram metas que precisam crescer com as horas, e a vitrine mostra o estouro em massa. O relatório da volta (o resumo do que aconteceu com a aba escondida) foi adiado ("pode deixar pra depois").
- **Escala entra antes de fechar a Fase 1 (2026-12-10, usuário: "Sim, antes")**: depois do teste do usuário ("temos poucas maneiras de escalar"; análise em `docs/analise-teste-2026-12-10.md`, item 4), entram na Fase 1: **Votos** (3 a 5, trocas grandes com fraqueza visível, a fonte dos multiplicadores "mais" que o design prometia), **árvore de Talentos maior** (60 a 80 nós, notável a cada 5–8 pontos, Votos nas pontas, ~100 pontos no nível 100 para ~180 de árvore) e o **recombinador da forja** (2–3 itens da mesma peça, base escolhida, afixos marcados com chance à vista que cai quanto mais se marca, o resto sorteado de novo; nunca destrói tudo; nome do glossário a decidir). Ordem: proposta medida e esqueleto HTML aprovado antes do código (regra das telas); a tela de Talentos aprovada para 20 nós será refeita. A curva de poder por hora (DPS × abates/min por build) vira medida do simulador. "Acumular e liberar" fica como candidato a Voto ou à suprema.
- **Crisol aprovado (2026-12-10, usuário: "Aprovado")**: o recombinador da forja segue o esqueleto `docs/auditoria/2026-12-10-ui/prototipo-crisol/` (sexta ferramenta da Bancada; 2–3 peças do mesmo tipo; base escolhida com coroa; afixos marcados com chance à vista 85/65/45/30/20% pelo número de marcados; o resto sorteado de novo no pool da peça; doadoras somem, com confirmação se Primorosa ou equipada; custo em Cinza pelo nível do item; sem Abrasado nem Comum). Nome "Crisol" provisório até o usuário confirmar. Regras na simulação: F5, depois dos implícitos por base; tela: F10b, depois do Mercador.
- **Salas na Fase 1 (2026-12-10, respostas do usuário à `docs/proposta-salas.md`)**: entram as **peças que variam** (3.1), a **peça marcante por zona e Círculo** (3.3) e as **salas especiais** (3.2: cofre trancado, altar em nicho, emboscada, tesouro do chefe). A **emboscada** fica, com portas que fecham e o recuo normal por mortes. O **objetivo pequeno** (3.4, depois de 3+ mapas sem poder avançar) dá uma recompensa **sorteada entre** material, progresso na barra para uma Pedra de Ascensão (5 objetivos) e um baú; as três possibilidades ficam à vista (contrato ético). As **formas novas** (3.5) ficam para depois de medir as peças que variam. O **modificador de mapa** (3.6) vai para a Fase 2, junto com o Selo de Mapa.
- **Parte C da F4: doenças na heroína, golpes próprios de chefe e regra por Círculo (2026-12-10; achado D1 do parecer de diversão e item 9 do PROGRESSO; decisão da coordenação de deixar o Antídoto e as doenças para esta parte)**:
  - **Doenças na heroína** (`config.json → heroAilments`, regra em `sim/heroAilments.ts`): só a partir do nível 8 do conteúdo, ou seja, nos Círculos. A campanha (os Fundamentos) fica igual, e o golden de 10 min não muda por causa delas.
    - Fogo queima (20% do golpe por segundo, 3 s).
    - Golpe físico de elite, raro e chefe sangra (10% por segundo, 3 s; chance 15/25/35%).
    - Gelo deixa lenta (25% menos velocidade de andar, atacar e conjurar, 2 s) e congela por 0,6 s quando o golpe passa de 12% da vida.
    - Raio aumenta o dano recebido em 15% por 2 s.
    - Cada doença é um buff `ail_<id>`, então o cartão da heroína já mostra o nome e o tempo. Congelada, ela não age. O dano das doenças sai num número por segundo.
    - Medido no Martelo, por hora de Círculo: sangramento 88, gelo 174, choque 43, queimadura 84.
    - O sangramento começou com 4 s, 12% e 20/30/40%. Assim o Martelo, cuja fraqueza já era o elite físico, morria 18 vezes em 10 h contra 13 no master. Ficou mais brando e voltou a 8 (semente 1) e 7 (semente 3).
  - **Antídoto** (poção do cinto, `potions.json`, efeito `cure`): tira todas as doenças e protege delas por 4 s.
    - Gatilhos novos: ao pegar fogo, ao ficar lenta ou congelada, ao sangrar, e qualquer doença (condições `burning`, `chilled`, `bleeding`, `ailing`).
    - Morrer por doença (ou congelada) fica registrado na morte, e o cartão sugere o Antídoto primeiro.
  - **Golpes próprios de chefe** (`monsters.json → abilities`, tipos novos `line`, `ring`, `rain`, `pools`, todos com aviso no chão):
    - corrente em linha que avança: Carcereiro e Arauto da Ruptura;
    - coroa de gelo em anel: Castelã;
    - chuva de raios em volta da heroína: Gárgula Anciã;
    - poças de fogo que ficam 4 s no chão: Mestre da Forja e Senhor das Brasas.
    - A arena desenha os avisos e as poças com o que já existia (o círculo na cor do elemento e o chão em brasa), sem mexer no `arena.ts`. Por isso a poça é só de fogo (o schema recusa outro tipo).
    - A heroína sai das poças. Quando sair em linha reta a leva para outro aviso, ela procura o ponto livre mais perto. O teste de propriedade com a corrente falha com a fuga antiga.
    - No meio de um golpe ela continua sem desviar, como antes (o golpe dela dura até ~0,9 s).
  - **Regra por Círculo** (`circleRules.json`, arquivo próprio para não cruzar com o bloco de Círculos do `zones.json`, que a F6 mexe; nomes provisórios):
    - uma regra diferente em cada Círculo: I Vingança, II Brasas, III Toque gelado, IV Instáveis, V Guarda, VI Pressa, VII Tempestade, VIII Inferno, IX Caçada, X Ruína;
    - cada regra é feita de efeitos em dados: vizinhos aceleram quando um monstro morre; explosão com aviso ou poça de fogo onde ele caiu; golpes com frio a mais; elite e raro protegendo os vizinhos; pressa;
    - em 7 das regras o chefe ganha um golpe a mais;
    - o aviso da regra sai ao mudar de Círculo (não fica no save: depois de carregar, o 1º mapa avisa de novo; ir ao Covil e voltar não repete);
    - a janela de Mapas mostra a regra no cartão de cada Círculo, antes de entrar (uma linha, combinada por mensagem com a F10). Campanha e Covil ficam sem regra.
  - **Ritmo**: com tudo isso, a heroína passava tempo demais desviando. O chefe do Redemoinho na semente 1 chegou a 66 s e a Muralha ao nível 30 em 6,07 h.
    - Testei duas alavancas, cada uma sozinha. Menos explosões e poças ao morrer não mudou nada (6,03 h, 66,8 s).
    - Os golpes próprios e extras de chefe 30% mais espaçados resolveram as duas coisas: chefe em 46–57 s e nível 30 em 4,28–5,27 h nas 3 builds (sementes 1 e 3; master: 4,00–5,31 h).
    - Mortes até 1,6/h, no tier certo até 0,4/h.
    - A 1ª hora (personas, 8 sementes) ficou parada no nível 13,1 e ativa no 13,5 (master 13,3 e 13,8), com 0–0,1 morte, o Pátio aos 8 min e a campanha aos 24–25 min.
  - **Novidade** (`diversao.ts`, sementes 11–14, parado / ativo): a regra nova de um Círculo e a 1ª vez de cada doença contam como novidade.
    - Por 10 min: 1–2 h 1,5 / 1,7 e 2–3 h 1,2 / 1,0 (master 1,0 / 0,7 e 0,7 / 0,6). A meta do D1 (pelo menos 1 até 3 h) é batida.
    - Depois de 3 h: 0,4–0,5 (master 0,3–0,4).
  - **Golden de 10 min**: igual ao do master (411 abates). Com a corrente a cada 9 s, o Pátio dava 409; com a recarga final, voltou.
  - **Depois do rebase sobre o master `4ea1de4`** (com os Abrasados da F5 e a margem do Fervor da F6; sementes 1 e 3):
    - nível 30 em 3,75–4,83 h (mediana ~4,5). O master sozinho dá 3,85–4,49 h (mediana ~4,1) e já tem 2 corridas abaixo de 4 h; os valores abaixo de 4 h não vêm desta parte;
    - chefe em 35–57 s (master 29–50 s);
    - mortes até 1,8/h, no tier certo até 0,8/h;
    - 1ª hora: parado no nível 13,1, ativo no 13,5, Pátio aos 8 min, campanha aos 24–25 min.
  - **FPS** (banco com CPU 4×, mediana de 3; a máquina oscilou, com uma rodada ruim em cada lote):
    - pico com a parte C: 1% pior 52–58 fps. O master, medido hoje na mesma máquina, deu 47, e nenhuma medida passa de 60 nesta máquina hoje.
    - cena nova "regra" do banco (o pico com a regra Inferno, poças ao morrer): 33–50.
    - Nem um teto de 16 poças (`circleRules.json → maxPools`) nem tirar a fuga da heroína mudaram a cena da regra. A causa fica para a F3 (avisada por mensagem). O teto fica pela leitura da sala no pico.
  - **Arena**: os avisos e as poças usam o desenho que já existia. Na vitrine (`chefe-golpes-*.png`, cena nova em `tests/browser/fx.test.ts`), a coroa de gelo aparece bem no impacto, mas o aviso de frio quase some no piso de gelo do Salão. Pedido à F3: contraste próprio para o aviso de frio e a heroína pintada com a doença.
- **Parte C da F4, ajuste final: desafio, estouro da Febre e ritmo (2026-12-10; pedidos da coordenação depois da 2ª medição de diversão, `docs/auditoria/2026-12-10-diversao-2/COMPARACAO.md`)**: medido com `diversao.ts` (sementes 11–14, parado e ativo, 10 h), `npm run balance` nas sementes 1–4 e `npm run personas`, uma alavanca de cada vez em cópias separadas.
  - **Por que há pouco susto**: a vida mínima de quase todo mapa de Círculo para em ~0,41–0,44, porque a heroína bebe a Cura em 40%. O susto (abaixo de 35%) só vem de um golpe grande que atravessa esse ponto.
  - **Ficaram:**
    - estouro da Febre com recarga de 0,35 s, raio 1,6 → 2,0 e 1,3 do golpe (antes um estouro por abate): de 54–68% dos lançamentos depois de 3 h para 28–35%, com o chefe e o nível 30 do Redemoinho iguais. Com chance menor (0,3 ou 0,25), o chefe do Redemoinho ficava 10–24 s mais longo, porque o sangramento dele vem dos invocados que morrem; a recarga só corta a rajada da limpeza em massa;
    - congelamento a partir de golpe de 6% da vida por 0,8 s (antes 12%, que nunca acontecia);
    - custo de nível 1,165 → 1,170: nível 30 em 4,02–5,06 h nas 12 corridas (antes 3,75–4,83, com 4 abaixo de 4 h depois dos Abrasados); chefe em 31–62 s.
  - **Sustos por mapa** (parado / ativo): 1–2 h 0,05 / 0,08; 2–3 h 0,17 / 0,14; 3–6 h 0,15 / 0,17; 6–10 h 0,09 / 0,20. Juntando 1 a 3 h, ~0,10 / ~0,11, no limite de baixo da meta (0,1–0,3). No master antes da parte C: 0,05–0,21 / 0,03–0,08. Mortes de 0 a 1,5 por janela de 3–4 h; no simulador, até 0,6/h no tier certo, menos o Redemoinho da semente 1 (1,4/h, a fraqueza dele contra cavaleiros elite, que já existia).
  - **Descartados** (medidos um a um, nenhum mexe nos sustos de 1 a 2 h além do ruído de ~100 mapas por janela):
    - golpe a mais nos chefes dos Círculos I e II: a heroína desvia dos avisos, e o chefe do Redemoinho chegou a 76 s;
    - fúria do chefe nos Círculos (abaixo de 35% da vida): só dano não mudou nada; dano e velocidade punham os sustos na meta, mas a luta ficava 6–17 s mais longa; com o chefe a 85% da vida, o Martelo chegava ao nível 30 em 3,4 h. O código está em `F4-furia-chefe.patch` na pasta de notas, se a ideia voltar;
    - Vingança do Círculo I mais forte (50%, raio 3): parado sobe para 0,11 e ativo cai para 0,05, e o ritmo e o chefe pioram.
  - **1ª hora** igual: parado no nível 13,3, ativo no 13,3, Pátio aos 8 min, campanha aos 24–25 min, 0–0,1 morte. Sem mexer no z1 nem em `affixes.json`/`items.json` (F1 e F5).
  - **FPS**: nada mudou no desenho e a cena "pico" do banco não usa a Febre; não remedido.
  - **Depois do rebase sobre a Cinza da F1** (`d8a1f12`: Têmpera e Afinar custam Cinza):
    - estouro da Febre em 25–33% depois de 3 h;
    - nível 30 em 3,68–5,18 h. Só a Muralha da semente 2 fica abaixo de 4 h, por sorte de equipamento (a mesma build fica em 4,34–4,71 h nas outras sementes). Com custo 1,173, ela só chegava a 3,86 h e o chefe do Redemoinho na semente 1 ia a 75 s, então o custo ficou em 1,170;
    - chefe em 33–61 s;
    - sustos (parado / ativo): 1–2 h 0,00 / 0,08; 2–3 h 0,11 / 0,17; 3–6 h 0,21 / 0,24; 6–10 h 0,18 / 0,20. A faixa de 1 a 2 h (Círculos I–III) segue abaixo da meta; nenhuma das quatro alavancas testadas a moveu além do ruído;
    - 1ª hora igual (nível 13,0 / 13,3, Pátio aos 8 min, campanha aos 24–25 min).
- **Skills aprovada (2026-12-10, usuário: "Aprovada")**: a tela de Skills da F10 com o ponto sem destino resolvido (aviso + "Ir para Talentos", guia apontando para Talentos) e a bolsa de 60 vagas sem rolagem no computador; integra depois de dois acertos pedidos na revisão (botão de ação do kit; balões do guia sem atalho de tecla no toque). **Sustos de 1–2 h** (F4 parte C não alcançou com 4 alavancas): primeiro medir com a emboscada da F6, já aprovada; se continuar abaixo, um golpe grande de raro com aviso curto, nunca sem aviso (legibilidade), antes de mexer na regra da poção.
- **Mercador aprovado (2026-12-10, usuário: "Sim, mercador aprovado")**, com o botão "Comprar por N" pedido na revisão. Problema apontado pelo usuário: "quando ele aparece quase não dá para saber se não estiver prestando atenção, ou às vezes o mapa termina". Decisão (coordenação, alinhada ao idle: não punir quem não está olhando): as ofertas do Mercador Errante **ficam por 3 mapas** (com "some em N mapas" à vista), o botão do Mercador no menu ganha **marca acesa com o número de ofertas** enquanto durarem, o aviso diz onde (tecla V, não "Bancada"), e na arena o Mercador Errante aparece com luz e som próprios (arte com a F8). A lista de compras automática continua.
- **Curva de poder por hora como medida (2026-12-10, F11)**: `scripts/escala.ts` mede, por build e por hora, o poder =
  √(DPS da skill principal × vida efetiva contra um monstro de nível 30 sem penalidade). A referência é fixa porque a vida
  efetiva contra o conteúdo cai quando o Fervor sobe e fazia a build forte parecer fraca. O efeito de um Voto é medido na
  mesma heroína, com e sem o Voto ("e se"), porque duas corridas divergem nos drops (até ±30% na mesma semente). Proposta da
  árvore em `docs/proposta-arvore.md`, aguardando o esqueleto da tela e a decisão D1 (pontos de Talento separados).
- **Árvore nova: pontos separados e nomes dos Votos (2026-12-10, respostas do usuário à `docs/proposta-arvore.md`)**: **pontos de Talento separados** dos ranks de skill (D1: Talento = 1 por nível a partir do 2 + Renome, só para a árvore; skill continua 1 por nível, só para ranks; save sobe de versão). Nomes: o Voto das cadeias de explosão (proposto "Estopim", que já é o nome de uma Insígnia) chama-se **Ruína em Cadeia**; o Voto de acumular e liberar chama-se **Pira Adormecida** (no lugar de "Brasa Contida", parecido com Fúria Contida). Entram no glossário com Pacto de Sangue, Bastião e Mão Firme. A simulação da etapa 2 (F11) pode começar já; a tela de Talentos espera o esqueleto novo.
- **Skills (2026-12-10, F10; esqueleto aprovado)**: no ícone grande, um clique sobe 1 rank e não há duplo clique (o
  esqueleto também trocava a skill com dois cliques ali, e os dois cliques simples antes gastavam 2 pontos); trocar é
  arrastar, dois cliques na opção da vaga ou "Pôr na barra". No toque o ícone grande abre a carta com a descrição e
  "Subir 1 rank" (sem mouse não havia como ler a skill); as marcas sobem direto, como os emblemas de Atributos. As
  cartas abrem também no foco do teclado. Os glifos dos medalhões mantêm o contorno claro de 1 px da decisão dos
  glifos escuros (o esqueleto não tinha). A brasa do poço (`fx/ember`, branca no atlas) é tingida de laranja como nos
  esqueletos, também em Atributos. No celular de 360 px, 9 telas a 44 px não cabem no trilho de baixo: ele rola de lado,
  com a tela ativa à vista e a ponta esmaecida onde houver linha do tempo de rolagem. O limiar da Suprema
  (`ultimatePack`) foi para os dados; o texto "5 ou mais" virou parâmetro.
- **Ações da carta do item (2026-12-10, F10; pedido da coordenação, achado "parece site")**: fileira de ícones com a arte
  que já existe; o cadeado usa o glifo do escudo até haver arte de cadeado (pela `pixel-art-pipeline`, com aprovação) e o
  baú (64 px) aparece pela metade exata. No computador os 6 ícones cabem numa fileira da carta de 320 px (48 px cada);
  no toque o rótulo escrito não cabe em 6 colunas de celular, então são 3 colunas (6 quando a carta passa de 480 px), e
  as ações ficam presas no pé da carta, que rola por dentro.
- **Clique atrasado do toque lento (2026-12-10, F10)**: depois de escolher a peça no fim de um toque lento, o próximo
  clique da página é engolido (captura, uma vez, até 600 ms), e não só o da própria peça: a carta abre sob o dedo e o
  clique cairia nela.
- **Para onde vai o ponto (2026-12-10, F10; teste do usuário)**: a regra de onde o ponto de skill entra fica no worker
  (`pointSink`, pela mesma `nodeAvailability` dos comandos); a tela e o guia só leem. O passo do guia continua sendo o
  mesmo (`skills`, que termina com qualquer `allocNode`); só o alvo e o texto mudam quando nenhuma skill pode subir.
- **Bolsa de 60 vagas (2026-12-10, F10; teste do usuário)**: as vagas livres aparecem apagadas e não recebem clique (a
  bolsa é uma lista, não uma grade com posição); o número de colunas é escolhido por consulta de contêiner entre os que
  dividem 60, para a bolsa ser um retângulo.
- **Botão de ação do kit e guia no toque (2026-12-10, F10)**: `ActionButton` no kit para a ação principal de uma tela
  (44 px, borda de brasa); o `Button small` fica para ações secundárias (parecia link ao lado de um aviso). O balão do
  guia usa sempre a variante `.touch` no toque (`pointer: coarse`): sem atalho de tecla, dizendo onde tocar; a variante
  é obrigatória para todo passo (teste).
- **Cadeias legíveis (2026-12-10, F3 parte 7, aprovado pelo usuário: "Sim")**: a explosão dos gatilhos e do fim de cadeia é arte do FLUX local (`fx/boom.png`, lote 23, semente 8302), tingida pelo elo e maior a cada elo, no lugar dos anéis dourados. Números: elementos e cadeia somam no mesmo alvo (o crítico só com crítico), aglomerado de 2 números do mesmo grupo a 24 px soma no mais perto, e o número que nasceria no corpo da heroína vai para o lado. A heroína fica opaca e com contorno pela cobertura dos efeitos sobre o corpo (soma dos alfas ≥ 3), não pelo número de efeitos centrados nela.
- **Estouro em massa relativo à build (2026-12-10, F3 parte 7, pilar do usuário "a build explode a tela"; estudo em `docs/estudo-survivors.md` 5c)**: mortes do mesmo frame viram um evento no centro delas, com tratamento pelo histórico recente da própria build (completo para os maiores ~5% ou recorde, médio para os maiores ~30%), porque com limiar fixo o estouro vira rotina depois de 3 h. Primeiro 20+ e recorde ganham "!" dourado. Com a aba escondida, efeitos e corpos têm teto (900 e 60) e as mortes guardadas estouram uma vez na volta, fora do histórico. Intensidade dos efeitos na arena (`fxIntensity`, 0 a 1) para as Opções da F10c. Abrasado com ritual próprio (0,9 s de luz em espiral, explosão, som `drop3`). O recorde e o "primeiro 20+" ainda são da sessão da arena; para valer na Era inteira, o worker precisa guardar o recorde (F10 e frente de combate).
- **Implícito por base, a arma nunca tem resistência (2026-12-10, frente F5; análise do teste do usuário, item 2: "vi uma arma com resistência a fogo"; detalhes e tabelas em `docs/analise-afixos-por-peca.md`)**:
  - **Causa:** o implícito vinha de um sorteio por espaço (`affixes.json → implicits`, 1–2 por peça), e 55% das armas nasciam com uma resistência. Os afixos explícitos já estavam certos.
  - **Agora:** cada base tem o implícito da sua identidade (`items.json → fixedImplicits`, obrigatório): a arma tem dano (somado, %, crítico ou dano crítico); cada peça de armadura tem vida ou armadura e uma resistência fixa por espaço (fogo no peitoral e nas botas, frio no elmo e no cinto, raio nas luvas e no escudo); cada joia tem dano, vida ou resistência. O pool de implícitos saiu. Os dados conferem que o implícito está na lista da peça (`DATA.slotStats`), e um teste de propriedade confere que nenhum item gerado tem stat fora dela. Save 14: item antigo ganha o implícito da base pela semente.
  - **Desvio da sugestão "armaduras: armadura, evasão ou vida", medido:** com um implícito só de defesa, o equipamento do Martelo tinha 5–7 fontes de resistência contra 12–15 antes e travava no check de frio do Círculo I (nível 30 em 6,4 h em vez de 3,9 h). Sem o dano físico que o sorteio antigo dava às luvas e às joias, as personas não chegavam aos 70 de DPS do Círculo I na 1ª hora (nível 11,4 em vez de 13,5). Por isso: a resistência fixa nas armaduras, dano nas luvas de couro, nas manoplas com espinhos e no amuleto de osso, e valores no orçamento antigo (1,5 implícito por peça). A evasão saiu: vale 1–7% e não fazia diferença como implícito de base baixa.
  - **Medido** (10 h, sementes 1 e 3, modo versão, sobre o master com a parte C da F4): nível 30 em 3,98–5,16 h, contra 4,23–5,18 h no master (variação de semente ±0,4 h); mortes no tier certo ≤ 0,6/h; 1ª hora das personas igual (nível 13,4/13,8 contra 13,0/13,3, campanha aos 21 min contra 24–25, mortes 0,1/0). Golden de item, receita e jogo atualizados de propósito (o implícito consome outros números do sorteio).
  - **Filtro:** a regra de stats passa a olhar só os afixos. Com o implícito fixo da base, "tem resistência a fogo" guardaria todo peitoral; o implícito agora diz só qual é a base.
  - **Panorama do pool explícito:** medido por espaço e build (tabela no documento). A build física acha o que quer; a elemental se dilui (arma com 2 stats úteis ao Martelo em 16%, anel em 5%). Proposta: o drop continua largo, com afinidade de elemento numa parte própria (armas misturadas 32% → 10%), e a mira vem do recombinador por família (1 afixo de raio travado: 16% → 43% de arma com 2 stats úteis). Nada disso implementado ainda.
- **Crisol na simulação (2026-12-10, frente F5; esqueleto aprovado em `docs/auditoria/2026-12-10-ui/prototipo-crisol/README.md`)**:
  - **Regra** (`src/sim/crucible.ts`): a base (bolsa ou equipada) e 1 ou 2 doadoras do mesmo tipo, sem Abrasado nem Comum; a doadora não pode estar travada. A base dá tipo, nível, raridade, Têmpera e número de afixos (no mínimo os marcados, no teto da raridade). Cada marcado vem com a chance da tabela pelo número de marcados (`economy.json → crucible.keepChance`: 85, 65, 45, 30 e 20%) e mantém tier e valor. O resto é sorteado no pool da peça, sem repetir afixo nem stat, no tier do nível da base, com peso ×3 (`familyBias`) nas famílias de afixo que as peças de entrada tinham (`affixes.json → families`: ataque físico, fogo, frio, raio, defesa, resistência e utilidade). As doadoras somem e a equipada deixa o espaço vazio. Custo: 30 de Cinza por peça × o nível do item, como a Têmpera. Sorteio pela semente e pelas ações da base e pelas sementes das doadoras.
  - **Comandos:** `crucibleSet` guarda a seleção da tela, só na sessão, como o `benchSelect`. `recombine` leva base, doadoras e marcados nos campos e é validado pela mesma função da prévia; pede confirmação (`confirm.crucible`) quando uma doadora é Primorosa ou está equipada.
  - **Snapshot** `crucible`, na raiz: a seleção, as peças que entram com o motivo, os afixos para manter (marcado ou bloqueado, com o motivo), a prévia (chance de cada marcado e de todos, sorteados no mínimo e no máximo, teto de marcados, custo, e de que família vem o resto) e a última fusão (item novo, "veio", "novo" ou "caiu" por afixo, e a diferença dos três números com a base equipada). Formato combinado com a F10b.
  - **Mira medida** (Primoroso no nível 44; chance de sair uma peça com 2 stats úteis à build; 20 mil sorteios por casa):

    | Espaço / build | Drop ou Reforja | Grampo (1 útil preso) | Crisol, 1 marcado | Crisol, 2 marcados |
    | --- | --- | --- | --- | --- |
    | Arma / Sangue | 50% | 73% | 74% | 85% |
    | Arma / Martelo | 17% | 43% | 42% | 67% |
    | Amuleto / Sangue | 16% | 43% | 43% | 67% |
    | Amuleto / Martelo | 11% | 36% | 34% | 61% |
    | Anel / Sangue | 8% | 29% | 30% | 59% |
    | Anel / Martelo | 5% | 23% | 23% | 56% |

    Com 1 marcado, o Crisol empata com o Grampo: perde os 15% de chance de o marcado não vir e recupera com o peso das famílias. O ganho próprio dele é juntar 2 peças, cada uma com um afixo bom: 56–85%, contra 5–50% no drop.
  - **Medido** (bot que funde só peças da bolsa e veste o resultado se for melhor; 10 h, sementes 1 e 3; `botOptions.crucible`, desligado no simulador padrão):
    - consumo: 3,5–9,6 fusões por hora, uma doadora cada, e 1,1–3,2 mil de Cinza por hora;
    - a Cinza no fim de 10 h cai de 19–40 mil para 4–26 mil: o Crisol é o destino da Cinza parada;
    - o nível 30 fica igual em todas as corridas, e DPS e vida ficam parecidos.

    Com essa regra simples, o bot não chega mais rápido aos afixos que a build quer. A mira medida antes (uma arma com 1 afixo de raio travado: 16% → 43% de chance de 2 stats úteis) depende de o jogador escolher bem o que marcar. A primeira versão do bot fundia a peça equipada e piorava o equipamento (DPS da Muralha 1453 → 686), porque os afixos não marcados da base são sorteados de novo e se perdem.
- **Mercador em tela própria (2026-12-10, F10b; esqueleto aprovado: "Sim, aprovado")**: o Mercador sai da Bancada e
  ganha o trilho (tecla V, depois da Bancada; abre junto com a Bancada). Fica fora da barra do HUD: em pé ela só cabe 8
  botões de 44 px; abre pelo trilho da Tela do Herói e pela tecla. As regras do trilho em pé para 9 e 10 telas são as da
  F10 (mesmo texto, duas fileiras de 5). Desvios do esqueleto: (1) com mouse, um clique numa oferta do Errante compra (como
  no esqueleto); no toque, o primeiro toque escolhe e o botão "Comprar" compra (regra do toque da game-ui); (2) a troca de
  Insígnias, que o esqueleto leva para a tela de Skills, fica provisória no balcão (botão "Escolher" abre uma janela do
  kit) até a tela de Skills ter a sacola; (3) desmanchar em lote pede confirmação com o número de peças e a Cinza, como a
  fornalha do Equipamento. A peça da aposta vem do worker (`shop.gamble.last`, com contador): comparar a bolsa antes e
  depois pegaria um drop que chegasse no mesmo instante. O rendimento do desmanche (`disenchantBatch`) usa a mesma regra
  do comando (`batchVictims`: nunca travadas, temperadas nem Abrasados), com teste de propriedade. Acerto da coordenação depois das
  capturas: o botão "Comprar <peça> por N" fica sempre à vista embaixo do estoque (sem escolha, vale a primeira peça à
  venda; essa reserva não liga a prévia nos três números), apagado e com "Falta ouro: você tem N" quando falta; o duplo
  clique continua como atalho no computador, e a dica muda com o aparelho (no toque não fala de dois cliques).
- **Árvore de Talentos nova aprovada (2026-12-10, usuário: "Aprovado mas não achei onde faz o respec dos pontos")**: esqueleto `docs/auditoria/2026-12-10-ui/prototipo-talentos-2/` (66 nós, anéis por ramo, 5 Votos com ganho e fraqueza, confirmação do Voto). O Redistribuir, que era só um ícone de ampulheta, vira **botão com nome e preço** ("Redistribuir · 1 grátis nesta Era") ao lado dos pontos; a mesma regra vale para a tela de Skills (botão com nome, nunca só o ícone). Tela: F10, sobre a simulação da F11.
- **Tirar 1 ponto de um talento (2026-12-10, usuário: "só tem como distribuir todos? sem escolher um para trocar?")**: na árvore nova, cada talento comprado tem o "−" (e o clique direito; no toque, "−1" na carta) que devolve 1 ponto **grátis**, como os ranks de skill (`refundSkill`), desde que nenhum talento comprado dependa dele (`req`/`reqAny`) e nenhum anel do ramo feche para quem já está comprado (o mesmo `refundCheck`, por ramo). Tirar o Voto tira a fraqueza junto. O Redistribuir continua para devolver tudo de uma vez.
- **Ideia para depois: selar o item (2026-12-11, usuário: "outra opção para melhorar o item algo tipo corrupção: tem a chance de vir um modificador exclusivo que seja bom, validar os afixos, e a partir disso o item não pode ser mais alterado; para poder reforjar, pensar numa maneira que gaste algum recurso")**. Registrada, sem data. Rascunho: um material raro "sela" o item com resultado sorteado e à vista antes de usar (contrato ético): pode ganhar um modificador exclusivo de selo, subir ou fixar o valor dos afixos, ou nada; depois de selado, a Bancada e o Crisol recusam o item. Para reabrir (reforjar um item selado), um custo alto e raro (por exemplo, Coração da Ruptura + Cinza), que devolve o item ao estado normal sem o modificador do selo. Nome do glossário a decidir (nunca o nome do Path of Exile): sugestões "Selar na Brasa" / item "Selado". Antes de planejar: pesquisar a corrupção do Path of Exile, os Vaal/Tainted do PoE2 e o Forging Potential do Last Epoch; medir no simulador.
- **Marca do chão refeita (2026-12-10, frente F8, pedido da coordenação)**: a marca virou uma peça gravada na pedra,
  com rachaduras, no tamanho da porta.
  - **Acender**: as rachaduras acendem do anel para fora, com a distância medida a partir do centro do anel. Medir ao
    longo das rachaduras foi testado e descartado: um arco do anel acendia por último, com uma faixa branca.
  - **Cores**: forçadas para a rampa do fogo do jogo, pela intensidade da luz. A imagem do gerador puxava para o
    vermelho, e a cor lida direto da luz convertida saía creme.
  - **Ligação**: a marca continua em `src/render/brandMark.ts`, com 4 imports na `arena.ts`. O `room.ts` assa a sala
    em imagens fixas, e a marca precisa animar.
- **Testes de toque isolados por tempo (2026-12-10, frente F8, causa da falha instável do `test:browser` na integração
  da marca)**: o último toque de um teste, no mesmo ponto, se juntava ao primeiro toque do teste seguinte e virava
  duplo toque (`click` com detail 2 e `dblclick`). Na bolsa, isso equipava a peça em vez de abrir a carta. Reproduzido
  3 de 3 sem intervalo; com 650 ms, 3 de 3 viraram toque simples.
  - **Conserto**: os comandos `tap`, `touchHold` e `touchDrag` (`vitest.config.ts`) anotam a hora do último toque. O
    `beforeEach` de `tests/browser-toque/setup.ts` espera passar 650 ms desde esse toque. Só atrasa quando o toque
    anterior foi recente.
  - **Por que não no jogo**: dois toques rápidos de quem joga, no mesmo item, são de fato um duplo toque. O defeito era
    o teste herdar o toque do anterior.
- **Aviso no chão legível em qualquer piso (2026-12-10, F4; pedido da coordenação depois da vitrine `chefe-ember_lord-05/08`; skills `game-feel` e `pixijs`)**: o aviso era só o círculo de runas tingido pela cor do elemento com um miolo pontilhado fraco. O frio (azul-claro 0x7ad8ff) e o físico (quase branco) sumiam no gelo do Salão, e todo aviso ficava embaixo da escuridão da sala: fora da luz, escurecia junto com o piso.
  - **Agora** (regra em `src/render/warnStyle.ts`, com teste):
    - cinco camadas: sombra que escurece o piso dentro da área, contorno escuro, as runas (enfeite), a área na cor do golpe que enche do centro até a borda conforme o golpe chega, e a borda forte por cima;
    - numa camada própria da arena, acima da escuridão e abaixo dos personagens: o perigo lê com ou sem luz, e a heroína continua por cima;
    - cor por tipo de golpe, saturada: físico 0xff5a3a, fogo 0xf07a24, frio 0x8ab8ff, raio 0xffd84a. As áreas da própria heroína ficam douradas e mais suaves;
    - a borda pisca nos últimos 30% do aviso; com "Reduzir tremidas e flashes", fica firme.
  - **Teste de contraste**: o teste usa tons de piso medidos nas capturas (o mais escuro, o do meio e o claro do Salão e do Pátio). A borda ou o contorno precisam ter contraste ≥ 3 contra cada um. O primeiro vermelho (0xe0402a) e o primeiro azul (0x4a7ae0, depois 0x6a9cf0) não passavam no piso de tom médio, ou saíam escuros demais na vitrine.
  - **Poças que machucam** (fogo de chefe e de regra de Círculo): antes iam na lista das brasas da heroína, embaixo da escuridão. Agora vêm num campo próprio do quadro (`haz`) e são desenhadas como área de perigo firme, com fogo que tremula de leve (parado com "Reduzir tremidas e flashes").
  - **Vitrine**: cena nova "avisos no chão em cada piso" (Pátio, Salão e Círculo IV, com pancada, coroa de gelo, corrente, chuva e poças). Antes e depois lado a lado em `art/raw/fx-vitrine/aviso-comparacao-*.png`.
  - **FPS**: a máquina estava carregada por outras sessões (1% pior de 3 a 30 fps nas duas versões), então medi antes e depois intercalados, em 3 pares com a CPU 4×. Em todos os pares o depois ficou igual ou melhor (pico: 1% pior 5/15/3 → 21/27/29; regra: 4/5/13 → 26/6/17). O número absoluto precisa ser remedido com a máquina livre.
- **Fonte da morte e recorde de estouro da Era, da simulação para a F3 (2026-12-11, F4; pedido da coordenação para o estouro em massa da F3; formato mandado à F3 por mensagem)**:
  - **Fonte**: o efeito `die` ganha `by`. Formato "tipo:id": `skill:<skill>` para o acerto direto ou o gatilho de marco da skill (o estouro da Febre conta para a Febre), `ins:<Insígnia>`, `u:<Abrasado>`, `node:<talento>`. Ou uma etiqueta fixa: `thorns`, `reflect`, `dot` (sangramento ou queimadura), `ground` (fenda). Vem da chave do gatilho (`killSource`), que já existia; o `vanish` fica sem.
  - **Recorde**: a simulação é a autoridade. Estouro = mortes na janela de 1 s, a mesma do `diversao.ts`.
    - Quando passa do recorde da Era, sai `{ t: 'record', n, first20, x, y }` no quadro (um por tick, com o maior número do tick), e o jogo guarda em `era.burst` (`record`, `first20Tick`).
    - O `StateSnapshot` manda `burst: { record, first20 }`.
    - Save versão 15 (`MIGRATIONS[14]`, recorde zerado).
  - **Combinado com a F3**: o `by` é o do elo que matou (o Estopim que explodiu), não o da raiz da cadeia, e o `record` sai no centro das mortes da janela (somas correntes, custo constante por morte). A arena usa a fonte mais frequente do frame para o ícone; o `burst` do snapshot fica para a Crônica e a interface.
- **Engolir o clique atrasado só até o próximo toque (2026-12-10, F10)**: se o navegador não manda o clique depois do
  toque lento, o engolidor sai no próximo `pointerdown` (antes, ficava 600 ms e comia o toque seguinte em outra peça;
  achado por um teste que falhava às vezes depois do teste do toque lento).
- **Redistribuir com nome e preço (2026-12-11, F10; o usuário não achou a ampulheta)**: em Skills e em Atributos, o
  Redistribuir é um `ActionButton` com a ampulheta e o texto "Redistribuir · 1 grátis nesta Era" (ou "· custa N de
  ouro"); a carta de ajuda continua ao passar o mouse. O `ActionButton` passou a aceitar os atributos de botão
  (eventos, `aria-describedby`). No celular o texto quebra linha.
- **Explosão em massa mais cedo: sala de enxame e gatilho cedo na árvore (2026-12-11, usuário: "Sim, os dois", depois de perguntar pelos "gatilhos efeitos em massa, mais hordas")**: a meta da F4 (10+ abates em 1 s, ≥ 1 por mapa a partir de 30 min) só chega depois de 2–3 h (0,1 por mapa aos 30–60 min), porque os grupos do começo têm 5–9 monstros; grupos maiores já foram testados e aceleravam o nível. Entram duas peças:
  - **Sala de enxame (F6)**: sala especial com 20–30 monstros fracos (vida ~25–35% do comum) bem juntos, a partir da 2ª zona, dentro do teto de especiais (≤ 30%), com XP e drop por monstro reduzidos para o ritmo não mudar.
  - **Gatilho cedo (F11)**: talento notável nos primeiros 5 pontos de cada ramo, "ao matar: explode" com chance e dano baixos, crescendo com os nós seguintes e a Ruína em Cadeia.
  - **Visual (F3b)**: estouro agrupado e legível no enxame, leitura antes da luta, e o gatilho cedo menor que o fim de cadeia (comum < cadeia < Voto).
  - **Medir**: `diversao.ts` (sementes 11–14) e `npm run personas`; nível 30 continua em 4–4,5 h.
  - **Ajuste do usuário (2026-12-11: "pode ser um 'elite' que conjura esses monstros menores da explosão, quanto ele é um desafio mais forte")**: a sala de enxame tem um **Elite Conjurador** que invoca ondas de crias fracas (teto ~25–30 vivas) até morrer; matar o elite encerra as ondas e dá a recompensa da sala. As crias amontoadas são o combustível da explosão; a pressão delas mais o elite é o desafio. Visual (F3b): aura de conjurador, aviso no chão antes de cada onda, surgimento curto, morte do elite maior que a de um elite comum.
- **Insígnias reorganizadas (2026-12-11, usuário: "Aprovo tudo" à `docs/analise-insignias-2026-12-11.md`; antes: "tá meio confuso ainda" e "Adicionar efeito nas insígnias também")**: entram as seis partes da análise.
  - **A. Três famílias**: Força (losango), Elemento (círculo na cor; uma por skill) e Gatilho (estrela em brasa). Todos os nomes passam a "Insígnia do/da X".
  - **B. Regras em palavras**, sem "tags", com o motivo vindo do worker. A aura mostra "Auras não recebem Insígnias".
  - **C. Dependências à vista**: a Fagulha mostra quanto a skill choca, o Estilhaço a chance de crítico, e trocar de elemento pede confirmação.
  - **D. Prévia em três números** (dano no alvo, limpeza, defesa); o "▲" aparece quando qualquer um sobe.
  - **E. Ganhar com escolha**: drop sorteado; no Mercador, prateleira com 3 ofertas por mapa (escolhe 1) no lugar da "aleatória por 2.500", com a troca 3→1 junto; uma Insígnia de cada família garantida na 1ª hora (Estopim no Salão, Força no 1º chefe, Elemento no Pátio).
  - **F. Efeito na tela para cada Insígnia** (tabela na análise), abaixo das cadeias e dos Votos na escala, mais o brilho de runas no 1º golpe depois do encaixe.
  - **Quem faz**: F13 (simulação: famílias, motivos, dependências, prévia), F10 (tela, pelo esqueleto `prototipo-insignias/` aprovado antes), F1 (prateleira e garantias), F3b (efeitos), F8 (gemas por família, se preciso).
- **O jogador que usa o Crisol, nas personas ativas, e o custo em Cinza (2026-12-11, frente F5, pedido da coordenação)**:
  - **Bot** (`src/sim/bot.ts → playerForge`, `useCrucible`; `presets.json → wants`): forja à mão Têmpera, Crisol e Afinar. O Crisol junta 2 peças da bolsa do mesmo tipo que trazem 2 stats que o preset quer (as listas da medição da mira) e que o equipado ainda não tem, marca os 2 e nunca mexe no equipado; o "Equipar melhorias" veste o resultado se for melhor. Entra antes da Têmpera, guardando só o próximo passo mais barato dela. Ligado nas personas ativas de `diversao.ts` e `personas.ts` (com as ordens de forja desligadas, senão o jogo gasta a Cinza antes); controle `semcrisol` no `diversao.ts`.
  - **Achado:** a persona ativa **nunca temperava** (Têmpera 0 nos equipados). A primeira comparação dava DPS ×3 com o Crisol, mas o ganho vinha das ordens de forja, liberadas pela 3ª forja (as fusões contam como forja). Agora a persona ativa forja à mão (os dois braços).
  - **Custo:** `crucible.ashPerItem` 30 → **15**. A 30, saíam 3–5 fusões em 10 h; a 15, 9–18.
  - **Medido** (`diversao.ts`, 10 h, sementes 11–14, `ativo` contra `semcrisol`):

    | | Sem Crisol | Com Crisol |
    | --- | --- | --- |
    | 3 h: DPS / vida efetiva (média) | 162 / 4.300 | 165 / 4.400 |
    | 10 h: DPS / vida efetiva (média) | 522 / 11.380 | 567 (+9%) / 11.459 (+1%) |
    | 10 h: DPS por semente | 489, 515, 501, 583 | 601, 637, 559, 471 (+23%, +24%, +12%, −19%) |
    | Têmpera somada no fim (de 50) | 41–46 | 37–46 |
    | Fusões e Cinza do Crisol em 10 h | — | 9–18 fusões (uma doadora cada), 600–1.300 |

    As personas da 1ª hora não mudam (nível 13,5, campanha aos 21 min).
  - **A meta "o Crisol ser o principal escoadouro de Cinza no meio do jogo" não é atingida:** a Cinza entra a ~700–900 por hora e a Têmpera sozinha pede ~7 mil em 10 h (não chega ao teto). O Crisol fica com ~9% do gasto e o Afinar com 20–40%. Pelo custo não dá para virar o principal sem deixar o jogador sem Têmpera: a alavanca seria mais Cinza entrando ou Têmpera mais barata (frente F1). Ele passa a ser o destino depois que a Têmpera chega ao teto (a sobra de 24–46 mil no bot do balance).
- **Mapas pelo esqueleto (2026-12-10, F10c)**: a Ruptura deixa de ser aba (o esqueleto aprovado não a tem no trilho); a tecla R abre os Mapas. "Pior resistência" de cada destino é a de menor folga (tem − precisa), decidida no worker (`worstRes`). Os destinos de um Círculo mostram os checks com o Fervor escolhido naquele Círculo (é o que vale no próximo mapa e o que o aviso de "Ir para cá" usa); o anel do poço fica aceso ou apagado pelos checks sem Fervor ("a build aguenta o Círculo"). O jogo não guarda Círculo vencido, então o anel "vencido" do esqueleto virou "a build passa nos checks" (mesma cor). O ritmo da sessão saiu da tela (não está no esqueleto).
- **Mercador Errante dura 3 mapas (2026-12-11, F10b, pela decisão da coordenação de 2026-12-10)**: as ofertas saem do mapa
  e ficam guardadas no save (`wanderer: {offers, mapsLeft}`, save 16; a migração põe `null`). O prazo é
  `events.json → merchant.offerMaps` (3), contado no começo de cada mapa: some no fim do 3º mapa depois do encontro, ou antes
  se todas forem compradas; um Errante novo substitui o anterior. A lista de compras automática compra das ofertas guardadas.
  O snapshot manda `merchant.mapsLeft` e `left` (ofertas não compradas): a tela diz "as ofertas somem em N mapas" ("no fim
  deste mapa" no último), e o botão do Mercador no trilho e no menu do HUD ganha uma marca com o número, **acesa e parada**
  (sem piscar, pelo contrato ético de `retencao.md`). O aviso diz onde ir: "tecla V" no computador e "botão da moeda no menu"
  no toque (`toast.merchant.touch`), sem falar em Bancada. Na arena, ao entrar na sala do Errante: coluna dourada, moedas
  subindo e um som próprio (moeda e sino, `sfx 'merchant'`); no chão fica um brilho de lanterna com uma pilha de moedas no
  lugar reservado para a figura da F8. O Mercador voltou ao menu do HUD; com 9 ou 10 botões o menu do celular em pé fica em
  duas linhas e a arena encolhe 46 px (`--nav-h`, `--arena-h`) para o objetivo continuar à vista.
- **Insígnias A–D na simulação (2026-12-11, F13)**:
  - **Motivo**: `insigniaRefusal` é a única regra de encaixe; o comando recusa com a mesma chave `ins.no.*` que a tela mostra (`err.insigniaTags` saiu).
  - **Um elemento por skill**: o segundo, no outro encaixe, pede `confirm.swapElement` e, confirmado, entra no lugar do primeiro (o outro encaixe fica). O mesmo elemento duas vezes é `err.elementTwice`. Num save antigo com dois, vale o primeiro. A conversão do marco continua pela regra de `mergeConvert`. `CommandResult` ganhou `errParams` (valores são chaves de texto).
  - **Prévia**: `clear` é uma estimativa média num grupo de referência (`config.json → insigniaPreview`: 8 monstros num raio de 3, cada um com 4 golpes de vida; reencadeamento até 0,8), com área, alvos, recarga, execução (na fração de vida abaixo do limite) e gatilhos (chance × coeficiente da skill, `icd`, encadeamento do abate pelo `procCoef`). `single` e `clear` são relativos; `defense` é diferença de fração (vida roubada por segundo + tempo atordoado). Buffs e auras ficam em 0 (Ritmo e Constância neles não marcam nada).
  - **Presente**: o Estopim fixo de `onboarding.json` não muda; só o sorteio sem ele passou a escolher por `clear`.
  - **Quadro**: `ins` (ids) no `cast` e no `hit` direto; `fresh` no 1º uso depois de um encaixe (só da sessão); `exec` no golpe com o bônus do Carrasco; `extra` no alvo que só a Corrente alcança. Nada disso muda o RNG: o golden de 10 min não mudou. Save não mudou.
  - **Em `src/ui`**: só o mínimo para não quebrar: a seta lê `gain.single` e o `useAct` confirma o `setInsignia`.
  - **Insígnia que não faria nada não encaixa (2026-12-11, coordenação)**: `insignias.json → exclude` (por tag ou forma, com o motivo). Revisadas as 17:
    - Corrente: só corpo a corpo sem área (Cutelo, Golpe Pesado, Revide). Nas de área todos já são atingidos; nas Lâminas, que atravessam 99, não somava nada.
    - Pressa: fora do Redemoinho e do Salto, de tempo fixo. Na Onda Sísmica, no Desencadear e nas Lâminas continua: só encurta o gesto (pouco, e a prévia do alvo superestima, porque o `mainDps` ignora a recarga).
    - Impacto: fora do Salto, que já atordoa sempre.
    - Não coberto, porque depende do marco escolhido e não da skill: converter para um elemento diferente com o mesmo percentual do marco (vale o do marco; a Brasa sobre o Trovão do marco não converte nada); Impacto no Desencadear do rank 5 (o atordoar geral já é maior).
    - O preset da Muralha troca a Corrente das Lâminas pelo Carrasco.
- **Insígnias: a família é o material da peça (2026-12-11)**: o usuário rejeitou o 1º esqueleto ("Não ficou legal, nem dá pra identificar direito as famílias, o elemento e o gatilho não têm nada a ver... Não gostei"), em que as famílias eram três formas desenhadas em CSS (losango, círculo e estrela). Escolheu "mesma peça, metal diferente": as 17 Insígnias usam a mesma silhueta, um medalhão em pixel art feito pela F8 no FLUX local, e a família é o material que preenche a peça inteira:
  - **Força**: bronze escuro com placa vermelho-sangue.
  - **Elemento**: prata com a pedra na cor do elemento.
  - **Gatilho**: ferro em brasa rachado.
  - **No centro**: o glifo próprio de cada uma, que deixa de se repetir.
  - **Próximos passos**: o esqueleto `prototipo-insignias/` é refeito com essa arte antes de pedir nova aprovação. A simulação (F13) segue sem mudança.
- **Corrente só em skills sem área (2026-12-11, coordenação, achado da F13)**: a Insígnia da Corrente (+1 alvo) cabia em Redemoinho, Onda Sísmica, Salto e Desencadear sem fazer nada, porque a área já atinge todos. Uma Insígnia que cabe e não faz nada é a confusão que a reorganização tira. Por isso ela passa a não caber em skills de área, e o motivo aparece em palavras. A F13 revisa as outras 17 com o mesmo critério.
- **Comum rápido nas builds de limpeza (2026-12-11, coordenação, provisório até o teste do usuário)**: medido pela F11 em 34fe014.
  - Martelo e Redemoinho matam o comum em 0,35–0,5 s. Quem mata é o golpe principal e os únicos, não a área; no Círculo 8–9 o comum cai com ~1 acerto.
  - Cortar a área e aumentar a vida do comum em ×1,25 não fecharam "comum ≥ 0,5 s" junto com "chefe ≤ 40 s", e o ruído é de ±20%.
  - Decisão: 0,35–1 s vira a meta do comum para builds de limpeza (alvo único e defesa continuam em 0,5–1 s), dentro do pilar "a build explodindo a tela". O `balance.ts` ganha "abates por minuto no mapa" por build.
  - A fraqueza visível dessas builds tem de aparecer no chefe ou na sobrevivência.
  - Se no teste o usuário achar fácil, a alavanca seguinte é a (c): vida do comum bem maior só acima do nível 15.
- **Filtro pelo esqueleto (2026-12-11, F10c)**: "melhor que o equipado vai para a bolsa" virou regra fixa do jogo (`decideDrop`, antes de qualquer regra, como o Abrasado), porque um filtro próprio que desmancha tudo jogava fora o upgrade; os filtros prontos perderam essa linha. A prévia usa os últimos 30 itens que caíram (só na sessão, não vai ao save; zera ao trocar de personagem) e o rendimento por hora é a soma dessa amostra escalada pelo tempo dela (zero com menos de 1 minuto). As fichas de raridade editam uma faixa contínua: desligar a do meio corta a faixa dali para baixo. Cada regra mostra a frase em palavras e as condições sem efeito vêm do worker (`deadConditions`: raridade que uma regra de cima já pega inteira, Comum com tier pedido, "melhor" numa regra), apagadas e com o motivo; o Equilibrado deixou de nascer com o ★ morto na regra 3 (mesmo comportamento) e um teste impede filtro pronto com condição morta.
- **Online: item craftado é negociável (2026-12-11, usuário)**: "a ideia é poder vender itens craftados também [...] é necessário colocar isso também". O item vai ao mercado com o histórico (drop + cada ação de craft com a seed e o contador); o servidor refaz e confere os materiais no livro-razão. Sai a proposta de vincular item com Têmpera 4–5 ou Ascensão. Detalhes em `docs/analise-online-2026-12-11.md`.
- **Backend livre (2026-12-11, usuário)**: "nao precisa ser laravel, pode ser o backend mais recomendavel em questão custo/benefico". Proposta da coordenação, ainda não aprovada: Node/TypeScript + PostgreSQL no mesmo repositório, porque a conferência roda a própria `src/sim` e assim as regras ficam num lugar só (seção 6b da análise do online).
- **Classes: lacaios depois (2026-12-11, usuário)**: "Pode deixar lacaios para depois, pensa em outra". O Necromante e as torretas do Caçador saem da primeira leva; a coordenação propôs o Flagelante (FOR/INT, Culpa: dano recebido vira fogo sagrado e cura), sem entidade nova, ainda a aprovar. `docs/analise-classes-2026-12-11.md`.
- **Flagelante aprovado; Caçador com arco e adagas (2026-12-11, usuário)**: "Apoio esse, adicione arqueiros/adagas também". As especializações do Caçador viram as armas: Atirador (arco) e Emboscador (adagas, veneno, armadilhas). Entram dois sistemas: o veneno, que acumula cargas, e as duas armas na mão, que se ficarem caras viram lâmina de arremesso. `docs/analise-classes-2026-12-11.md`.
- **Dica do Pátio cita a Bancada (2026-12-11, usuário)**: "A dica precisa ter algo indicando que na reforja voce pode melhorar seus itens". Quando falta DPS ou Vida, a dica mostra também a ferramenta da Bancada que mais ajuda (Reforja com Martelo, Têmpera com Cinza, Ascensão com Pedra), escolhida pelo worker; tocar abre a Bancada nela; sem material, diz de onde ele vem. Complemento do usuário: "ou comprando no npc": também cita a peça do Mercador (ou do Errante) que melhora o que falta e cabe no ouro; tocar abre o Mercador nela. Passado à F1 (parte 13).
- **Lore em 7 atos, só construção de mundo (2026-12-11, usuário: "7 atos que são os gigantes da terra da promessa... pode ser cômica e sarcástica")**: rascunho v2 em `docs/lore.md` (Terra da Promessa, profecia furada, Velho Sábio fantasma, um Gigante por ato como título e como paródia de um clichê épico). A v1, de contratos e burocracia, foi descartada: usuário escolheu "Mistura 2 e 3" (fantasia sombria sarcástica + paródia de fantasia épica). Nada entra no jogo ainda; texto futuro por chaves `lore.<ato>.<tema>.<n>` que nunca bloqueiam a arena. Pendente de decisão: 5 atos (design) ou 7 (lore), e onde abrem os Círculos.
- **Easter eggs de PoE e Hero Siege só disfarçados (2026-12-11, usuário: "adicionar referências/brincadeiras como se fossem easter eggs, principalmente Path of Exile e Hero Siege")**: lista em `docs/lore.md` ("Easter eggs e referências"). A regra do glossário (nenhum nome de PoE ou Hero Siege no jogo) continua: as referências são trocadilho ou descrição, sem texto, item ou arte copiados, sem efeito de jogo, em chaves `egg.<ato>.<n>` de `src/i18n`. As de Hero Siege saem de memória e precisam de conferência antes de entrar.
- **Opções pelo esqueleto (2026-12-11, F10c)**: a intensidade dos efeitos é preferência da tela (`prefs.fxIntensity`, localStorage, não vai ao save), de 0 a 100% em passos de 10; valor guardado fora de 0–1 volta a 100%. Apagar a Era pede para escrever APAGAR (maiúsculas ou minúsculas) no lugar de um clique em "confirmar". Os heróis ficam nas Opções até a tela de abertura (F8) recebê-los; os créditos saíram da tela (não estão no esqueleto).
- **Ícones dos números com caixa fixa (2026-12-11, F10, causa da falha rara do toque no emblema de Atributos)**: um
  ícone de tamanho automático muda a altura da fileira quando chega; no celular em pé isso descia a roda de Atributos
  4 px. O ícone ganhou caixa fixa (48 px; 32 px em pé) com `object-fit: scale-down`, que mostra o ícone no tamanho
  natural e só reduz o maior: a aparência não muda. O teste não passou a esperar as imagens: esperar esconderia o pulo,
  que também acontece com quem joga. Por que não era "segurar": o `tap` do Playwright manda o início e o fim do toque
  juntos, e o Chromium trata evento de toque antes do temporizador de 500 ms. O teste do emblema ficou com mensagens
  que separam as duas causas, se a falha voltar.
- **PixelLab: gastar a cota por análise (2026-12-11, usuário)**: "Temos q usar os créditos lá até terminarem" e "Faça a anaalise antes de gerar para nao gastar a toa". Plano com prioridade e orçamento (695 de 728, com 50 de reserva) em `docs/analise-pixellab-2026-12-11.md`: primeiro o que ainda é desenhado por código na versão de teste (Arauto da Ruptura, Elite Conjurador, golpes das skills, covil), depois a zona 3.
- **PixelLab: gastar a cota por análise (2026-12-11, usuário)**: "Temos q usar os créditos lá até terminarem" e "Faça a anaalise antes de gerar para nao gastar a toa". Aprovado pelo usuário ("analise pixellab, aprovado"). Plano com prioridade e orçamento (695 de 728, com 50 de reserva) em `docs/analise-pixellab-2026-12-11.md`: primeiro o que ainda é desenhado por código na versão de teste (Arauto da Ruptura, Elite Conjurador, golpes das skills, covil), depois a zona 3.
- **Crisol na tela (2026-12-11, F10b; esqueleto aprovado: "Aprovado")**: sexta ferramenta da Bancada, abaixo do Afinar,
  com a chama como ícone. As três vagas em arco sobre a bacia: a de cima é sempre a base (coroa); um clique numa doadora a
  faz base e o × tira a peça (a coroa passa para a primeira doadora). Um clique numa peça embaixo a põe na próxima vaga livre
  ou a tira; as que não entram ficam apagadas com o motivo do worker (`crucible.eligible`). A seleção mora no worker
  (`crucibleSet`); a tela só monta a lista de ids. À direita, a lista dos afixos rola sozinha e a prévia fica sempre inteira:
  chance de cada marcado e de todos, quantos são sorteados de novo (`rolledMin`–`rolledMax`), "O resto vem de" por família,
  quem some e o custo (15 Cinza por peça, F5). A confirmação de doadora Primorosa ou equipada usa a pergunta do kit (como a
  forja), não o segundo clique do esqueleto. Depois de fundir, a carta do item novo marca "veio", "novo" e, riscado, "não
  veio" (o texto dos que não vieram vem dos marcados guardados pela tela, porque `last.fate` só traz o id) e os três números
  contam com ▲/▼ quando a base está equipada.
- **Plural e concordância nos textos (2026-12-11, F10b, pedido da coordenação)**: nada de "(s)": `tn(chave, n)` em
  `src/i18n` escolhe `<chave>.zero` (se existir), `.one` ou `.many` (Crisol, a marca de ofertas do Errante e o estoque do
  Mercador já usam). O nome do Primoroso concorda com o gênero do primeiro nome: `exq1.gender` (m/f por nome) e `exq2.f`
  (forma feminina de cada segundo nome; "do/da X" não muda), resolvido em `itemTitle` (`src/ui/format.ts`). O save guarda só
  os dois índices, então nada muda nele.
- **Salas que não se repetem, partes 3.1 a 3.4 (2026-12-10, F6; decisões do usuário sobre `docs/proposta-salas.md`: entram 3.1, 3.3, 3.2 e o objetivo pequeno; emboscada sim, com portas que fecham e o recuo normal; recompensa do objetivo sorteada entre material, barra para uma Pedra de Ascensão e baú, com as chances à vista; formas novas depois de medir a 3.1; modificador de mapa na Fase 2)**:
  - **Peças que variam (3.1):** `rooms.json → variants`. `?` sorteia casa a casa (pilar, entulho ou chão); `1` a `4` sorteiam por grupo (velas, brasas, runas, tochas). Semente própria por sala, para não mexer nos outros sorteios. Um pilar sorteado nunca encosta em outro: dois pilares juntos faziam um canto onde a heroína, que anda em linha reta até a saída, ficava presa (achado na 1ª medição; teste de propriedade).
  - **Peça marcante e tom dos Círculos (3.3):** carimbo por bioma (`biomes[].landmark`) numa sala comum de cada mapa, perto do meio e fora das linhas das portas; a peça central `o` usa o piso de runa e uma luz própria até a F8 desenhar o poço e o trono. `circleAtmosphere`: tom de cinza, fumaça e brasas de cada Círculo, do cinza ao vermelho.
  - **Salas especiais (3.2):** o Cofre Selado vai para a sala `vault` (o portão do kit atrás do baú; dois guardiões elite são a "chave"), o Santuário para o nicho `niche`, a Emboscada fecha as portas (brilho vermelho até a grade da F8) e traz 2 ondas com um elite cada e um baú no fim, a partir do nível de área 4. O Tesouro do chefe é um baú no altar da sala do chefe, e não uma câmara depois: a sala do chefe termina o mapa e não tem saída. Números em `events.json → special`.
  - **Objetivo pequeno (3.4):** depois de 3 mapas vencidos sem passar no que a área seguinte pede (a mesma regra do avanço automático, `nextArea`), cada mapa traz um objetivo: elite marcado, Cofre Selado ou Emboscada, que a heroína cumpre sozinha. A recompensa é sorteada por peso (material 40%, barra 35%, baú 25%), com as chances na rota das salas; a barra dá 1 Pedra de Ascensão a cada 5. Save 15 (a F5 entrou antes com a 14). A linha na rota é a forma mínima até a F1 levar o objetivo para a linha do objetivo do HUD.
  - **Medido** (sementes 1–4 no simulador, 11–18 nas salas; master `ef57c74` como base):
    - salas sem nada especial em 6 h: 43–48% → 30–33% (meta ≤ 30%);
    - variações vistas por hora: 14–26 → 48–79;
    - mesma sala duas vezes seguidas: 0,5–3,3 a cada 10 min → 0;
    - nível 30: 4,08–5,74 h (master 3,68–5,18 h);
    - mapa médio: 157 s (master 157 s), com o pior caso na Muralha da semente 4 (+22%);
    - mortes no tier certo: 0–0,5/h;
    - 1ª hora igual (nível 13,1, campanha aos 23 min).
  - **Emboscada ajustada:** a emboscada com 3 ondas e chance 0,3 deixava os mapas da Muralha 16–24% mais longos. Com 2 ondas e 0,25, o mapa médio voltou ao do master. Mortes por sala (persona parada, 6 h, sementes 11–14): comum 0,37%, emboscada 0%, cofre 2,1% (os guardiões elite somam aos guardas do baú), nicho 0%. Mandado à F4.
  - **Golden de 10 min** atualizado de propósito a cada parte e de novo depois do rebase sobre a F5 (`3c86a1a`, implícito por base): as peças sorteadas e as salas especiais mudam as casas de nascer dos monstros.
  - **Achado de passagem:** numa corrida intermediária, o Martelo da semente 1 ficou 5 h no Círculo III, preso pelo check de resistência ao frio (precisava de 10 e tinha 0 a 6) com outro equipamento sorteado. É o modo de falha já registrado para o Martelo nos checks de resistência; foi para a F4.
  - **Depois do rebase sobre a F5 (`3c86a1a`, save 15 na época; 16 depois do rebase sobre a F4):** nível 30 em 3,96–4,95 h nas 3 builds, sementes 1–4 (a F5 sozinha: 3,98–5,16 h); mapa médio 143–190 s; mortes no tier certo 0–0,7/h; 1ª hora com nível 13,0–13,8 e campanha aos 20–21 min.
- **Salas, ajustes da revisão da vitrine (2026-12-11, coordenação; F6)**:
  - **Silhueta:** três peças de grupo novas em `rooms.json → variants`: `5` fileira de pilares espaçados, `6` monte de entulho 2×2, `7` trecho de piso 3×2, uma de cada em 8 dos 9 desenhos comuns (o `pillars` já é colunata). Parede interna encostada ficou de fora: dois obstáculos juntos prendem a heroína, que anda em linha reta. Testes: caminho da entrada à saída com qualquer sorteio (e um caso que fecha a sala, para o teste não passar à toa). O contorno da sala continua o mesmo retângulo; isso só muda com as formas novas (3.5).
  - **Emboscada:** barreira de runas vermelhas nas duas passagens, na camada de luz (por cima da escuridão da sala), e o aviso "Emboscada!" quando fecha.
  - **Cofre:** os guardiões elite substituem os guardas do baú na câmara (somados, matavam 2,1% por sala). Medido com `scripts/auditoria/salas-mortes.ts` (parado, 6 h, sementes 11–14): cofre 0 mortes em 107 salas e 1,9% de sustos; comum 0,52% e 3,7%; emboscada 0% e 2,4%.
  - **Ritmo:** nível 30 em 3,73–5,08 h (sementes 1–4), mapa médio 140–189 s, mortes no tier certo 0–0,6/h, 1ª hora igual. Salas sem nada especial em 6 h: 29–35% (meta ≤ 30%).
- **Sala de enxame com Elite Conjurador (2026-12-11, usuário: "pode ser um 'elite' que conjura esses monstros menores da explosão, quanto ele é um desafio mais forte"; frente F6)**:
  - **Regra:** sala especial a partir do nível de área 4 (2ª zona), no lugar dos grupos de uma sala comum. O Conjurador (elite, 2,2× a vida base, golpe `nova` e tiro à distância) entra cercado de 20 crias e conjura mais 8 a cada 3 s, com 0,8 s de aviso, até 28 vivas e 52 por mapa; atordoado ou congelado, perde a conjuração. Matá-lo encerra e paga 2 itens (raridade +1) e ouro. Crias: ~30% da vida do comum, dano baixo, XP 0,15 e drop 0,1; não estouram nem deixam poça pelas regras dos Círculos (20 estouros juntos matariam). Números em `events.json → special.swarm` e `monsters.json` (`conjurer`, `brood`); chance 0,25 por mapa.
  - **Para a F3b:** `FrameFx` ganhou `conjure` (início do aviso, com a duração) e `brood` (crias surgindo, com a quantidade); o evento `swarm` manda `active` e `done`; a morte de cria tem `kind: 'brood'`.
  - **Medido** (`enxame.ts`, 6 h, sementes 11–14): enxame em 0,22 dos mapas; salas especiais 25,9% das salas; todas as salas de enxame têm 10+ abates em 1 s (mediana 18); Conjurador cai em 7 s (p90 10,4 s, máx. 13 s); 0 mortes nele.
  - **A meta da F4 já estava batida antes** (a medida antiga contava errado, ver "Abates em massa"): 10+ por mapa aos 30–60 min, parado / ativo, 3,28 / 3,05 sem o enxame e 3,19 / 3,17 com ele (`diversao.ts`, sementes 11–14). O enxame não muda a média; dá o momento concentrado.
  - **Ritmo:** `balance` (sementes 1–4) com nível igual às 10 h (36–39) e mortes no tier certo 0–0,7/h; nível 30 fora de 4–6 h só em casos de 3,73–3,99 h, com e sem o enxame. No `diversao.ts` o nível às 6 h fica ~0,75 acima (30,25 contra 29,5). 1ª hora das personas igual (campanha aos 20–21 min, 0 mortes).
  - **Aberto:** para quem está no ritmo o Conjurador não ameaça (0 mortes); se o usuário quiser mais desafio, subir o dano dele. As crias amontoadas encobrem parte da heroína (a F3b/F8 tratam no desenho). Conjurador e crias usam os atlas do Espectro e da Cria da Ruptura em outro tamanho, e o ícone da rota é o de área, até a arte da F8.
- 2026-12-11 (coordenação): esqueleto das Insígnias refeito com os medalhões da F8 (revisão 1); textos das famílias e legenda do ▲ reescritos depois da crítica do usuário ("os textos não ficaram legais"); usuário: "Ficaram bons". A tela de verdade (F10, base em `claude/f10-insignias-base`) segue esse esqueleto quando os medalhões finais entrarem em `src/assets/insignias`.
- **Árvore nova e Votos na simulação (2026-12-10, F11 etapa 2; D1 e nomes decididos pelo usuário)**:
  - **Pontos separados (D1)**: `talentPoints` (1 por nível + 1 por Renome, `config.json → talentPointsPerLevel`) só
    compra nós; o ponto de skill só sobe rank. O ponto de skill que espera o teto de rank fica parado: não vai para os
    Talentos, e `pointSink` leva a tela aos Talentos só quando há ponto de Talento e nó aberto. Save 18 (o 17 fica para as salas da F6): a migração tira
    os nós antigos, devolve os pontos de skill que estavam neles e dá os de Talento do nível e do Renome.
  - **Anel por ramo**: o nó abre com `treeTiers[tier]` (0/3/8/14/22) pontos gastos no próprio ramo, **fora dele** (a
    compra do 1º ponto já exige isso). `reqAny` = basta um dos nós.
  - **Tirar 1 ponto de talento** (`refundTalent`, pedido do usuário): grátis, como o das skills. Recusa se algum nó comprado
    perde os pontos do anel fora dele (`err.refundBreaksTier`) ou um requisito (`err.refundBreaksReq`). Tirar o Voto tira
    a fraqueza. Os ranks de skill não contam mais nos anéis, então devolver rank de skill nunca fecha anel.
  - **Votos** (`nodeDef.vow`, "mais" e "menos" multiplicam): Pacto de Sangue (50% mais dano de acerto, vida por abate em
    dobro, cura de 3% por abate; poções 20% menos, sem regeneração), Ruína em Cadeia (ex-Estopim, que é Insígnia: cadeias
    até 8 elos sem perder chance, 15% mais por elo; 30% menos vida), Bastião (teto de bloqueio 75%, +15 de bloqueio, 30%
    mais armadura; 10% menos velocidade de ataque), Mão Firme (40% mais dano de acerto; nunca critica) e Pira Adormecida
    (todo abate guarda uma brasa, até 100, em vez de disparar o que dispara no abate; a suprema detona todas, cada uma com
    50% do golpe principal e 2% mais por brasa).
  - **Regra dos Votos** (medida com `scripts/escala.ts`, "e se" na mesma heroína, vida efetiva com o sustento de uma
    luta, `config.json → whatIf`): na build para a qual foi feito, o poder com ÷ sem fica entre 1,15 e 1,35 (Pacto
    1,16–1,17, Bastião 1,22–1,32, Mão Firme 1,16). Ruína e Pira mudam o estouro, não a ficha: medidas contra a mesma
    build sem Voto, 4 sementes, 10 h (Ruína: maior estouro de 1 s 1,34–1,57×, cadeias até 8 elos; Pira, com
    teto 100 e 50% por brasa: estouro 1,25–1,32× e abates por minuto quase iguais, porque as brasas não disparam o que
    dispara no abate; com teto 60 e 40% saía 1,10–1,23×).
  - **`triggerDamageInc` é um balde próprio** (multiplica o dano do gatilho, não soma no "aumentado" do golpe): o dano do
    gatilho parte do golpe já pronto, e somar no aumentado dele pediria recalcular o golpe para cada efeito.
  - **Nós pequenos ×0,6** (os notáveis e os Votos ficam): com os valores da proposta, a versão ficava rápida demais
    (`npm run balance`, sementes 1 e 3, contra o master na mesma semente: chefe 19–29 s, comum 0,22–0,43 s, nível 30 em
    3,55–3,8 h). Com ×0,6, a Muralha volta às metas (chefe 31–34 s, nível 30 em 4 h). O Redemoinho e o Martelo seguem
    rápidos (chefe 18–28 s): o excesso vem dos notáveis, do "mais" dos Votos e dos pontos que o D1 dá. Com ×0,4 quase
    nada muda. A compensação que falta ficou fora da árvore (ver o degrau tardio da vida, abaixo).
  - **Degrau tardio da vida dos monstros** (decisão da coordenação, alavanca (a); `monsters.json → scaling.hpLateFrom`
    15, `hpLateGrowth` 1,02): acima do nível 15 a vida ganha ×1,02 por nível sobre a curva de antes (×1,49 no nível 35),
    o dano não muda. O (b), só os chefes do Círculo, deixaria os comuns em 0,23–0,44 s. Alvo: borda de baixo das metas,
    para a escala se sentir. `npm run balance`, sementes 1, 3, 5 e 7, zonas da versão: Redemoinho chefe 24–32 s, comum
    0,36–0,47 s, nível 30 em 3,6–4,0 h; Muralha chefe 37–52 s, comum 0,53–0,67 s, nível 30 em 4,4–5,2 h; Martelo chefe
    27–30 s, comum 0,28–0,33 s, nível 30 em 3,7–3,8 h (semente 1: 6,8 h, gear fraco, DPS parado em 430–620 das 3 às 6 h).
    Com ×1,03 a Muralha ficava lenta (chefe 48–49 s, nível 30 em 4,7 h) e o Martelo da semente 1 em 7,9 h. A distância
    entre as builds (Muralha mais lenta, Martelo e Redemoinho mais rápidos nos comuns) é das builds, não da curva.
    Primeira hora igual (personas: nível 14,0 parado / 13,6 ativo, Pátio 8 min, campanha 21–22 min, 0 morte) e a curva
    de poder segue crescendo mais de 1 a 3 h (×1,59–2,30 por hora) do que de 3 a 10 h (×1,16–1,25).
  - **Gatilho cedo em cada ramo** (pedido do usuário pela coordenação: a primeira cadeia já na 1ª hora): cada ramo tem um
    notável "ao matar: explode" que sai no 4º ponto do ramo (perto do nível 9) e passa a cadeia adiante (`procCoef` 1):
    Sangue, Corpos que Estouram (já existia; 20%, 50% da vida de quem morreu; `procCoef` 0,6 → 1); Ferro, Concussão
    ganha o estalo do chão (20%, 30%, físico); Fúria, Veterano ganha o estouro em brasa (15%, 30%, fogo; com 20% o Martelo ia de 4.621 para 7.776 abates por hora em 2 h depois das salas da F6, e com 15% fica em 5.917). A árvore não
    muda (66 nós, mesmos ícones). O que faz crescer: Pavio Curto e Ossos em Brasa (dano de gatilho), Estilhaços de Osso,
    Reação em Cadeia e a Ruína em Cadeia (cadeia até 8 sem perder chance). Os 3 presets compram o nó logo depois do 1º
    notável. Medido (`scripts/auditoria/diversao.ts`, 60 min, sementes 11–14, parado/ativo): cadeias de 3+ elos por mapa
    aos 30–60 min 0,44/0,60 → 1,70/1,97, aos 15–30 min 0,07/0,17 → 0,40/0,67; abates de 10+ em 1 s quase iguais
    (3,5/3,1 → 3,5/3,7) e o segundo por abate igual (0,69/0,72). O ritmo não acelerou: `npm run balance`, 4 sementes,
    nível 30 em 3,5–4,7 h (a maioria 4,0–4,5 h), chefes 27–47 s; personas 13,6/13,4 na 1ª hora, Pátio 8 min.
  - **Meta do comum por tipo de build (2026-12-11, coordenação; provisória até o teste do usuário)**: no teto da versão
    (Círculo 8–9), o golpe principal do Martelo e do Redemoinho mata o comum em ~1 acerto, e o tempo do comum satura.
    Medido em 4 sementes: cortar a área (Onda Sísmica, fissura, raio do splash e do Redemoinho) levou o Martelo de
    0,32–0,35 para 0,37–0,44 s com o chefe já em 30–40 s; a vida do comum ×1,25 deixou o Martelo em 0,32–0,38 s. Tudo
    revertido. Decisão: o comum rápido é a identidade das builds de limpeza (o pilar "a build explodindo a tela"). Meta
    do comum: 0,5–1 s para alvo único e defesa, 0,35–1 s para limpeza (`scripts/balance.ts → CLEAR_BUILDS`, hoje
    Redemoinho e Martelo); chefe 30–60 s e nível 30 em 4–6 h seguem, com a borda baixa aceita. O balance passa a
    imprimir **abates por minuto no mapa** ao lado do tempo do comum (Martelo 250–290, Redemoinho 220–267, Muralha
    206–229). **A fraqueza visível dessas builds está na sobrevivência, não no chefe**: vida efetiva em 10 h de
    11–15 mil (Martelo) e 15–22 mil (Redemoinho) contra 37–45 mil (Muralha), e o Martelo é quem mais morre (0,1–0,3
    por hora, abaixo da meta de 1). No chefe elas também são mais rápidas (30–43 s contra 44–49 s da Muralha). O
    Martelo fica em 0,32–0,35 s no comum, na borda de baixo ou um pouco abaixo da meta nova. O Redemoinho quase não
    morre (0–0,1 por hora, o sustento do Pacto), então a fraqueza dele mal se sente: vale olhar no teste do usuário.
  - **Golden de 10 min de propósito**: 454 → 445 abates e 417 → 411 de ouro (medido sobre o master com as salas da F6) (no nível 4, os 3 pontos de skill esperam o
    teto de rank e os 3 de Talento vão para a árvore nova).
- **Raro mais duro no fim, dreno de ouro sem alavanca de dados (2026-12-11, F11, pedido da coordenação)**: `npm run balance
  -- 10 <semente> all versao`, sementes 1 e 3.
  - **Raro**: `monsters.json → tiers.rare.lateHp` 1,025 (novo campo: × 1,025 por nível acima de `scaling.hpLateFrom`,
    15; ×1,64 no nível 35). Só o raro, e a 1ª hora fica igual (o raro da 1ª hora já estava em 4,9–11,7 s; subir a vida
    do raro em todo nível levaria a Muralha a mais de 17 s). Antes → depois, raro em 10 h: Redemoinho 3,05–4,69 →
    4,59–6,07 s, Muralha 4,91–5,49 → 7,52–7,65 s, Martelo 2,34–3,09 → 3,33–4,78 s (o golpe único rápido dele, como no
    comum). Com 1,02: 4,2–6,0 / 6,8–7,2 / 3,1–3,7 s. Nível 30 em 3,7–4,1 h (antes 3,5–4,1 h), mortes 0–0,2 por hora,
    personas iguais (13,6/13,3, Pátio 8 min, 0 morte).
  - **Dreno de ouro** (antes, modo versão: Redemoinho 31–44%, Martelo 37%, Muralha 72–76%): não mudou. Quem decide o
    gasto é o caminho de forja do bot, não o preço. Sonda de 10 h, semente 1: Afinar 22–29% da renda, Têmpera 5–9%,
    Avivar 5–9%, loja ~5%; só a Muralha reforja (14% + 6%). Afinar 150 → 260 de ouro deu Redemoinho 31–36%, Muralha
    55–61%, Martelo 43–99% (na semente 1 o Martelo passou a reforjar). A renda também muda (Redemoinho s1: 620 → 838
    mil). Mesmo sem mudar a economia, a mesma semente oscila ±10 pontos. Revertido. Para 80–90% é preciso um sorvedouro
    que o jogador (e o bot) use sempre que sobra ouro, não um preço maior; em decisão com a coordenação.
- **Ouro sem destino vira Reforja na forja automática (2026-12-11, F11, decisão da coordenação, opção (a))**: ouro
  parado não é decisão de quem joga. A forja automática (só a automação conquistada e ligada; o jogador manual e quem
  desligou não mudam) reforja, no fim do mapa e depois da Têmpera, do Afinar e do Avivar, uma peça sobrando na bolsa
  (não travada, Encantada ou Primorosa, do nível de item do equipado ou acima). Ela vai até ter mais stats que o preset
  quer (`wants`) do que o equipado pior do espaço; a troca fica com o "Equipar melhorias". Nunca reforja o equipado:
  a Reforja sorteia de novo todos os afixos e poderia piorar o que a heroína usa sem ela decidir. Compra o Martelo no
  vendedor quando falta. Reserva em dados (`config.json → autoForge.surplus`): nunca gasta abaixo de `reserveTempers`
  (8) × a próxima Têmpera mais cara dos equipados, no máximo `maxPerMap` (2) Reforjas por mapa. O aviso das ordens de
  forja mostra as Reforjas e o ouro. O bot do balance (veterano com a automação) faz o mesmo. Dreno de ouro no modo
  versão, sementes 1/3, antes → depois: Redemoinho 44/31% → 87/91%, Muralha 72/76% → 93/80%, Martelo 37/37% → 89/91%
  (reserva de 3 Têmperas: 75–98%). Nível 30 em 3,7–4,1 h (igual), mortes 0–0,3 por hora, personas iguais (13,6/13,3,
  Pátio 8 min, 0 morte). Teste de propriedade: nunca gasta abaixo da reserva.
- **Cadeado do item travado em pixel art (2026-12-11, F10b, pedido da coordenação)**: o 🔒 de `ItemSlot` (`kit.tsx`) era dívida
  da skill game-ui, mas o `ItemSlot` não é usado em tela nenhuma; na bolsa a peça travada só tinha a borda dupla. Agora o glifo
  `src/assets/ui/cadeado.png` (16 × 16, desenhado pela F8, `LOCK_ICON` em `src/ui/icons.ts`) aparece no canto de baixo à direita da peça da bolsa (`.item
  .cadeado`; ▲, Têmpera e novo ocupam os outros cantos), no `ItemSlot` e no botão Travar/Destravar da carta (antes o escudo).
  A imagem é `alt=""`: o nome acessível "… · Travado" fica no rótulo do botão (o `ItemSlot` não dizia). O teste confere os
  16 × 16, a escala inteira e o `pixelated`.
- 2026-12-11 (usuário): marcar várias peças na bolsa para vender ou desmontar (pedido do usuário); esqueleto da F10 (`f8bca25`, `prototipo-marcar/`) "Aprovado". Decisões: Desfazer devolve o lote inteiro (uma linha na Lixeira); "Tudo pior que o equipado" inclui Primorosos, com confirmação; toque longo de 0,5 s parado entra no modo, mexer o dedo continua sendo arrastar.
- **Tela de Talentos (2026-12-11, frente F12; esqueleto aprovado em `docs/auditoria/2026-12-10-ui/prototipo-talentos-2/`
  e notas em `docs/auditoria/2026-12-10-f10/NOTAS-TALENTOS.md`)**:
  - **Redistribuir por parte**: `resetTree` ganhou `part` (`talents` | `skills`; sem `part`, tudo, como antes). A tela de
    Talentos tira só os nós (os Votos vão junto); a de Skills tira só os ranks (as Insígnias voltam para a bolsa). As
    duas pagam pelo mesmo `payReset` (1 grátis por Era, depois ouro): redistribuir uma parte gasta o grátis da Era.
  - **Motivo do "−" vem do worker com nomes e números**: `talentRefundWhy` dá `{ key, params }` (`tree.refund.ring`,
    `.req`, `.reqAny`) e o snapshot leva `refundLock` por nó. Os motivos de trava (`tree.lock.req`, `.reqAny`) passaram a
    dizer o nó e os pontos que faltam. A tela só troca ids por nomes.
  - **Prévia absoluta por nó**: `buyPreview` e `refundPreview` (DPS, vida, defesa) prontos no snapshot, só onde a ação
    cabe (o custo de calcular cai nos nós abertos e nos acesos). `statTotals[].off` marca o que um Voto feito apaga
    (crítico com a Mão Firme); `VowWarning.pts` diz quantos pontos deixam de valer.
  - **Posições de 3 nós da Fúria** (`classes.json`): `storm_edge` [13,55; 2], `ember_edge` [14,45; 2] e `conduit`
    [14; 2,5], como no esqueleto. Antes Fio da Brasa e Condutor se sobrepunham na mesa. Só desenho; regra igual.
  - **Pontos e Redistribuir numa faixa no topo do corpo**, não no cabeçalho da janela (a Tela do Herói é comum a todas as
    abas). "IA do herói" virou um botão da tela de Talentos (abre a IA no lugar da árvore), provisório até ter casa.
  - **Um ramo por vez** em `.retrato` e no toque (abas Sangue, Ferro e Fúria); no computador, os três lado a lado, com a
    mesa encolhida para caber (nunca maior que 1:1). Em 1024 × 768 a mesa fica em ~0,6: o "−" fica com ~16 px (o clique
    direito e o Delete no nó fazem o mesmo; no toque o "−1" está na carta presa e o "−" pequeno nem aparece).
  - **Marca do anel na borda esquerda da faixa** (fora dela 14 px), e não perto da 1ª coluna como no esqueleto: ali o
    "−" do nó logo abaixo cobria o número.
  - **Carta do "−"** apoiada no nó junto com o "−" (não cobre o nó) e com a altura medida depois de desenhar.
  - **Confirmação do Voto**: o Esc fecha só ela pela pilha de janelas do kit (F10); o foco vai a "Voltar" e volta ao
    Voto ao fechar (o Modal do kit não move o foco).
  - **Pontos de atenção por tipo**: o ponto em Skills só com ponto de skill e uma skill que sobe; em Talentos só com
    ponto de Talento e um nó aberto.
  - **Ícones**: o ícone próprio de cada nó, Votos incluídos (`talentIcon(id)`, os 66 da F8 em `src/assets/talents`); o
    glifo do 1º efeito ou do sub-ramo fica só para um nó novo ainda sem ícone. Nada de emoji.
- **Visual dos Votos (2026-12-11, frente F3b; usuário: "passa os visuais dos Votos")**: (1) As brasas da Pira Adormecida são
  **estado do quadro** (`FrameSnapshot.bank`), não evento: sobrevivem à aba escondida e à troca de sala, e a arena não
  precisa contar abates. (2) A detonação é **sempre o estouro completo**, fora da regra relativa do estouro em massa: uma
  carga longa que libera pouco é pior do que nenhuma (padrão "carregar e liberar", `docs/retencao.md`); as mortes dela entram
  no histórico do estouro, mas o desenho e o som são os da Pira. (3) A cadeia vai a **8 cores** e para no 8º elo: depois do
  vermelho, carmim → magenta → violeta → azul ("a chama mais quente"), com passo de cor ≥ 50 entre vizinhos e contraste ≥ 4,5
  contra o contorno; o "×N" do fim de cadeia passa a usar a cor do elo mais fundo (antes, `n − 2`). O teto do tom sobe de 12
  para 16 semitons. (4) As marcas dos Votos ficam **atrás do corpo ou em linha fina** e cada uma tem um ritmo próprio
  (coração, reflexo, parado, respiração, órbita), para não confundir com a Febre e a Marca; os veios da Ruína são um atlas
  feito uma vez (silhueta ∩ rachadura), sem máscara por quadro (máscara de sprite custa um passe de filtro). (5) A arena dá
  efeito próprio ao notável pelo id do gatilho (`src` no `trig`, pedido à F11); sem o campo, cai no efeito genérico do tipo.
  (6) A detonação desenha no máximo 32 colunas de fogo (16 com "Reduzir tremidas e flashes"): com 60 a sala inteira virava
  fogo e a heroína só se achava pela silhueta; as outras brasas explodem no chão. (7) Os veios ficam só nos pixels escuros
  dela (armadura): somado sobre o cabelo branco, o laranja virava mancha.
- **Gatilhos agrupados e escala (2026-12-11, F3b, 2ª rodada):** o teto de gatilhos por quadro corta pelo elo mais fundo,
  não pela ordem de chegada (o fim da cadeia é o que o jogador quer ver). Com o estouro em massa médio ou completo, as
  mortes comuns do quadro ficam sem o estouro pequeno ("um grande, não trinta"). Crias do enxame sobem o estouro a médio
  (6+) ou completo (12+), fora do histórico relativo: a sala é o pilar "a build explode a tela". O estouro de cadáver tem
  teto abaixo do menor fim de cadeia (comum < Insígnia < cadeia < Voto). Tipos novos da F6 sem arte carregada usam a do
  tipo de que derivam (`ART_OF`), para não virar esqueleto.
- **Selo do estouro preso à heroína (2026-12-11, queixa do usuário: "um ícone de espada meio perdido na tela")**: o estouro completo não põe mais o "×N" e o ícone da skill no centro das mortes. Eles viram um selo só, na moldura `ui/celula-bolsa.png` (nove fatias, metade do tamanho nas telas pequenas), acima da heroína, no lugar do contador de abates, que some enquanto o selo dura (1,2 s). O estouro médio mantém o "×N" solto no centro, como o fim de cadeia. Motivo: o crédito é da skill dela, e um ícone sem moldura num ponto vazio do mapa lia como erro.
- **Cinza e ouro parado (2026-12-11, F1 parte 14), medido antes de mexer (10 h, sementes 11–14, limite desta versão)**:
  - **Quem forja à mão não empilha Cinza**: termina com 16–116 (filtro padrão) e 36–229 no "equilibrado" (uma semente em
    quatro chegou a 3.382), gasta quase tudo e chega a Têmpera 40–50 de 50. A Cinza se divide entre Têmpera (6,7–8,4 mil),
    Afinar (2–3 mil) e Crisol (0,5–1,8 mil). **Nenhum número de Cinza muda.**
  - Descartado: Têmpera mais barata (6 → 4 de Cinza por nível) tira Cinza do Afinar, leva três de quatro sementes a 49–50
    de Têmpera (daí em diante a Cinza sobra) e não muda a primeira hora. "Dar mais Cinza" teria o mesmo efeito no teto.
  - Descartado: Cinza do Encantado desmanchado 6 → 3. Só atingiria o filtro que desmancha Encantado, e atrasa a Têmpera
    na primeira hora dele (11–16 → 7–11 níveis).
  - **Só o bot do balance mudou**: desmancha o que não é melhoria apenas enquanto tem menos Cinza que `ashWant` (200); o
    resto fica para o filtro e a mochila cheia vender. No `npm run balance` a sobra cai de 19–40 mil para 10–14 mil. O que
    resta vem do filtro "equilibrado" que o simulador usa e de o bot só temperar 4 espaços (temperar todos baixa para
    5–12 mil e muda o poder do bot; não feito).
  - **Em aberto**: quem manda o filtro desmanchar tudo termina com 17–22 mil (Têmpera no teto, 50). Aceito por ora: é uma
    troca escolhida (abre mão das vendas) e criar um escoadouro novo é decisão de desenho.
  - **Ouro**: o "ouro parado" vem de as personas não apostarem. Apostando a sobra no Mercador (reserva de 20 mil), o dreno
    vai de ~30% para 93–94% e o fim fica em 22–32 mil. **Nenhum número muda.** Fica em aberto o jogador parado, que não
    aposta sozinho e termina com 200–300 mil.
- **Prateleira de Insígnias (2026-12-11, F1; análise das Insígnias, parte E, aprovada pelo usuário)**:
  - 3 ofertas, **uma de cada família**, funções da semente e dos mapas jogados (mudam a cada mapa); a heroína leva uma por
    mapa (`buyShelf`; `shop.shelfAt`, save 19).
  - **Preço 800** (`economy.json → insigniaShelf`). A 2.500, quem forja à mão não comprava nenhuma antes de 61 min (o ouro
    da 1ª hora vai para a forja e termina entre 14 e 3,5 mil); a 800 compra 2 ou 3 na 1ª hora, a 1ª perto dos 20 min.
  - **A 1ª de cada família é garantida**: Elemento ao concluir o 2º mapa do Pátio (`zones.json → z1.mapInsignia`), Força
    no chefe do Pátio (`z1.firstClearFamily`), Estopim na 1ª vitória no Salão (como era). `npm run personas`: as três
    famílias em 16 de 16 corridas, a última no máximo aos 18 min.
  - Medido e não mexido: o drop sozinho já dá 8 a 12 dos 17 tipos na 1ª hora e os 17 em 10 h, então a prateleira vale para
    escolher cedo, não é um escoadouro de ouro. Se ela deve importar mais, a alavanca é o drop de Insígnia.
  - A "aleatória por 2.500" continua nos dados e na tela até a prateleira ter tela; sai junto com ela.
- **Caminhos da dica de quem está preso (2026-12-11, F1; pedido do usuário: "na reforja você pode melhorar seus itens, ou
  comprando no NPC")**: quando falta Vida ou DPS, além da dica, o HUD mostra a Bancada (Reforja se há Martelo, senão
  Têmpera se há Cinza, senão Ascensão se há Pedra; sem nada, de onde vêm os Martelos) e o Mercador (a peça à venda que cabe
  no ouro e mais soma no que falta). O worker escolhe tudo (`objective.paths`); o toque abre a tela na peça. Fechadas a
  Bancada e o Mercador, nada é citado. A Reforja e a Ascensão vão na peça vestida que menos soma; a Têmpera, na que mais
  sobe com um nível.
- **Golden de 10 min gerado de novo sobre as salas (F6) e a árvore (F11) (2026-12-11, F1)**: nível 4 → 6, mapas 7 → 6,
  abates 445 → 516, ouro 411 → 537, bolsa 13 → 10. Toda a diferença vem das duas alavancas do Pátio (experiência em dobro e
  peça para espaço vazio): desligadas, o golden do master passa sem mudança. A prateleira de Insígnias virou a migração
  18 → 19 (a 16 → 17 é da F6 e a 17 → 18 da F11).
- **Base das Insígnias: arte por arquivo, com reserva provisória (2026-12-11, F10)**: o kit procura o medalhão em
  `src/assets/insignias/<id>-64.png` e `-32.png`, os nomes que a F8 já usa em `art/insignias/`. Sem o arquivo, usa o
  glifo num medalhão liso no metal da família. Assim a arte revisada entra sem mexer em código, e nenhum arquivo da F8
  é copiado antes da revisão dela. A ordem das famílias fica numa constante da UI, conferida em teste contra
  `INSIGNIA_FAMILIES`: importar a constante de `schemas.ts` levaria o zod para o pacote da tela. O ▲ e a prévia
  tratam como zero o ganho abaixo de 0,05%, porque a tela arredonda para 0,1% e mostraria "+0%".
- **Tela de Insígnias: vista dentro da tela de Skills, e o worker escolhe o encaixe (2026-12-11, F10)**:
  - As Insígnias viram uma segunda vista da tela de Skills (seletor "Ranks · Insígnias" ao lado do título), e não uma
    aba nova. Assim a barra das 4 vagas e os três números continuam à vista, como no esqueleto aprovado, e o trilho não
    ganha mais um item. A fileira compacta dos ranks continua: arrastar até o encaixe e o passo do guia dependem dela.
  - Cada opção traz `index`, o encaixe em que entra (o mesmo `socketPlan` que o worker aplica), e a tela só manda esse
    número. Antes, a tela escolhia o encaixe sozinha (o primeiro vazio), uma regra que é do worker.
  - Cada regra traz `params`, porque a carta de uma Insígnia que não cabe também mostra a descrição com os números.
  - A prévia dos três números sai do snapshot atual pela Insígnia escolhida, e não de uma cópia guardada no clique.
    Assim ela não mostra o ganho da skill anterior ao trocar de skill.
  - A classe da fileira de botões da carta é `ins-acoes`. A classe `acoes` solta já é a fileira absoluta do
    Equipamento, e o botão "Encaixar" saía da carta.
- 2026-12-11 (usuário): paleta que muda conforme avança (`docs/analise-paletas-2026-12-11.md`); "Sim, faça agora" para os itens 1 e 2 (cor de ambiente por bioma; o Fervor esquenta a sala), entregues à F3. Variantes de cor dos comuns com regra (item 3) ficam para depois da versão de teste; paletas por Círculo e z3–z5 recoloridas, Fase 2.
- 2026-12-11 04:08 (usuário, ao sair): "ficarei afk, você pode ir decidindo até a versão divertida, caso os tokens acabem retome às 6:10. Caso dê para avançar, pode também." A coordenação decide sozinha até a versão divertida (sem tela nova sem esqueleto aprovado; sem gasto fora do plano do PixelLab; parar antes da Fase 2).
- **2026-12-11 — Arauto da Ruptura: luz de borda, brilho e escala 1,15.** O chefe do Covil (PixelLab semente 12, 168 px,
  estilo da Cria) é roxo sobre chão roxo e, na escala 1, tem o peso de corpo do Carcereiro (84×152 contra 106×130).
  `personagem.mjs` ganhou dois campos opcionais no mapa: `borda` (luz lavanda #c07af0, força 0,7, no pixel opaco com
  vazio acima ou à esquerda, a luz do jogo) e `brilho` (magenta forte das rachaduras ×1,2 com teto 248, sem tocar o
  miolo quase branco, e halo de 1 px de 40% no corpo escuro encostado). Os outros monstros não usam e não mudam.
  Escala 1,15 no `MONSTER_ART` (97×175), aprovada pelo coordenador sobre a captura no Covil; gerar maior estourava o
  teto de 130 gerações (o Arauto custou 97). Golpe sudeste refeito com a corrente descendo até o chão (a versão
  anterior virava um bastão rosa) e nordeste refeito em v3 (a coroa sumia).
- **2026-12-11 — Golpe dos monstros HD com o impacto no quadro do dano.** A arena toca o golpe desde o começo da
  preparação a `MON_FPS.ataque` (13/s); o dano cai no quadro preparação × 13 (Arauto: 0,45 s → quadro 5). O PixelLab
  põe o impacto onde quer (Arauto: sul no 5, sudeste no 2, leste no 8, norte no 7), então o mapa do `personagem.mjs`
  aceita `{ "pasta", "quadros" }` por direção para reordenar sem gerar de novo; o rastro magenta pintado do golpe sul
  (lia como flecha, e o brilho do golpe é do jogo) saiu. Teste em `tests/render/zoneArt.test.ts`: em todo atlas o golpe
  de cada direção tem mais quadros que o quadro do dano. O Covil entra no `ZONE_ART` (fora do `ZONE_ORDER`).
- **2026-12-11 — Contorno escuro de 1 px assado nos comuns da horda.** Legibilidade em multidão (referência How Many
  Dudes, ideia 3 de `docs/retencao.md`). Borda escura medida no atlas: Esqueleto 78%, Diabrete 87%, Cria 91%,
  Cavaleiro 2%, Espectro 44%. O Cavaleiro cru tinha contorno (81%); o `gama` 0,66 do empacotamento o clareou junto com
  as sombras. Campo `contorno` no `personagem.mjs`: a borda escura do quadro cru não passa pelo tom, e onde a borda é
  clara (osso, chama, cristal, aço) o pixel transparente encostado em cruz vira o escuro da família, um anel só por
  fora (não apaga detalhe fino claro). Matiz por família, tirado da borda escura que já existia: Esqueleto 24,21,19,
  Diabrete 7,6,9, Cria 20,8,27, Cavaleiro 21,20,26, Espectro 17,24,41. Depois: 100% nos cinco. Nunca filtro em tempo
  real. Sem o campo, o atlas sai idêntico byte a byte. Teste `tests/render/spriteOutline.test.ts` (≥ 99% da borda escura).
- **2026-12-11 — Contorno também no Carcereiro e no Guarda do Cofre** (opcional pedido pela coordenação): borda escura
  76% → 100% e 84% → 100% (capa cinza, chave e ouro na borda). Matizes 22,17,25 e 17,11,19, da borda que já existia.
  O Arauto fica fora de propósito: a luz de borda lavanda é o que o separa do chão roxo do Covil.
- **2026-12-11 — Elite Conjurador em HD.** Sacerdote da fenda que invoca as crias: mitra de ferro com chifres, máscara
  de osso, manto carmim e cinza com runas em brasa (dano de fogo), cajado com cristal violeta engaiolado (a Ruptura).
  PixelLab semente 41 (de 41 e 42), 128 px, estilo da heroína; 79 gerações (2 bases, 23 do lote, 6 do golpe refeito).
  O golpe saiu com bola de fogo pintada no sul, sudeste e leste (o jogo já desenha o projétil) e com o corpo estourado
  em laranja no leste e nordeste: refeito pedindo a chama só na palma, e reordenado com `quadros` para o impacto cair no
  quadro 6 (preparação 0,5 s × 13/s). Escala 0,9 no `MONSTER_ART`: o jogo aumenta todo monstro pelo tamanho (elite 1,25
  × 1,2, limitado a 1,35), então ele fica com 132 px, 16% acima do Cavaleiro comum (114 px, tamanho 1,25) e 1,47× a
  heroína; como Aparição ×1,2 ficava com 159 px. Contorno 30,16,27. Sai do `MONSTER_ALIAS`. Na sala de enxame a capa
  da heroína segue destacada ao lado dele (o carmim não precisou ir para o cinza).
- **Marcar várias peças na bolsa, tela de verdade (F10, 2026-12-11)**, pelo esqueleto aprovado (`prototipo-marcar/`, `f8bca25`)
  e pelas três decisões do usuário:
  - **Save 20** (o master está no 19 com a prateleira da F1): a linha da Lixeira guarda `items` (1 ou mais peças) no
    lugar de `item`. A migração 19 → 20 põe a peça antiga numa lista; ela tolera entrada que já está no formato novo
    (o save de fixture jogado já nasce assim). Desfazer devolve o lote inteiro, ou nada quando não cabe na bolsa (`err.invFull`).
  - **Os lotes do Mercador também viram uma linha**: "Vender todos os Comuns" (o ouro) e "Desmanchar Comuns e
    Encantados" (a fornalha) passaram de uma linha por peça para uma linha só, pelo mesmo `destroyBatch`. Antes, um lote
    de 30 empurrava para fora as 20 linhas da Lixeira.
  - **A marca mora no worker, só na sessão** (`Game.bagMarked`, como a escolha do Crisol): `bagMark` com `itemIds`
    (troca o conjunto), `toggle` (o clique; a UI não manda a lista, que pode estar velha quando dois cliques chegam antes
    do snapshot) ou `rule` (`common`, `worse`, somando ao que já está marcado). O worker tira travadas e ids que sumiram.
    A prévia (`bagMarked`: ids, ouro, Cinza, peças de risco com o motivo e o total das outras) vem pronta no snapshot.
  - **Atalhos pela regra do lote do Mercador** (`batchVictims`: nunca travada, Abrasado nem temperada). "Tudo pior que
    o equipado" vai até o Primoroso e tira o que é melhor (`isBetter`), como decidido. À mão dá para marcar Abrasado e
    temperada: aí o lote pede confirmação.
  - **Risco = Primoroso, Abrasado, melhor que a equipada ou temperada.** `bagBatch` sem `confirm` nem `only: 'safe'`
    devolve `needsConfirm`; a tela abre a confirmação dela (lista com o motivo; "Voltar", "Vender só as outras N" como
    principal e "Vender as N" em vermelho) e não a genérica. Depois de "só as outras", as de risco continuam marcadas. O
    aviso da barra ("12 vendidas: +114 ouro. A Lixeira devolve o lote.") usa a prévia que estava na tela; um teste
    garante que a carteira sobe exatamente isso.
  - **Toque longo: 500 ms parado numa peça da bolsa** entra no modo com ela marcada; o clique atrasado do toque é
    engolido. Mexer o dedo antes continua sendo o arrasto (que arma aos 350 ms). Segurar entre 350 e 500 ms e soltar
    ainda é o "toque lento" que abre a carta. Os testes de toque que esperavam a carta com o dedo parado 600 e 700 ms
    passaram a esperar o modo Marcar (decisão do usuário).
  - **Tecla X** (o M abre os Mapas), com as regras dos atalhos de tela (`isMarkKey`: Shift+X com os atalhos de uma tecla
    desligados; nunca em campo de texto). Esc sai do modo pela pilha de camadas do kit (`useEscLayer`, que o `Modal`
    também usa): com a confirmação aberta, o Esc fecha só ela. Sair, trocar de aba ou fechar a tela desmarca tudo.
  - **"Desmanchar", não "Desmontar"**: o esqueleto dizia "Desmontar", mas o jogo inteiro diz "Desmanchar" (a ação da
    carta, a fornalha, a Lixeira). Mesma ação, mesma palavra; trocar é uma chave de texto (`bag.disenchant`).
  - **Marcando, a fornalha e o ouro ficam apagados e desligados** no lugar (a grade não pula sob o dedo do toque longo).
    Em pé, a barra toma o lugar do trilho (`--trilho-h` maior para a carta e os avisos subirem junto) e a bolsa ganha
    espaço embaixo para a última fileira rolar acima da barra.
  - **Foco na confirmação**: entra em "Voltar" e volta, ao fechar, ao botão que a abriu (o `Modal` do kit não move o
    foco; dívida antiga de todas as janelas do kit).
- **Insígnias: só o ▲ verde na coluna (F10, 2026-12-11, pedido da coordenação)**: os ícones do que sobe saíram das
  plaquinhas da coluna e aparecem só na escolhida e no foco do teclado, numa extensão da plaquinha à direita do ▲,
  escondida com `visibility` (escolher não muda tamanho nem lugar de nada). Vale também para a fileira compacta da tela de
  Skills (o mesmo `Medalhao`). A legenda acima da coluna continua com os três ícones (são os da carta e do foco); o nome
  acessível continua dizendo o que sobe. Antes e depois em `docs/auditoria/2026-12-11-f10/insignias-setas/`.
- **Peças travadas nas listas (2026-12-11, F10b, pedido da coordenação)**: travar protege de ação que destrói a peça. Por isso,
  no Crisol, a travada não entra como doadora (o worker já recusava, `crucible.err.locked`; a tela apaga e diz o motivo), mas
  entra como base, que não some. Martelo, Óleo, Pedra, Têmpera e Afinar mudam a peça sem destruí-la: aceitam a travada, que só
  mostra o cadeado. O Mercador não lista peças da bolsa; o único destino destrutivo ali é o desmanche em lote, que já pulava as
  travadas: o worker agora manda quantas ficam (`batchLocked` em `game.ts`) e a linha mostra o cadeado com o número. O
  `ItemSlot` do kit, sem uso em tela nenhuma, saiu com as regras `.slot*` (fica só `.slot-shape`, usada na carta do item).
- **Prateleira de Insígnias na tela do Mercador (2026-12-11, F10b, pelo esqueleto prototipo-insignias)**: a seção fica na
  coluna da esquerda, depois do Estoque (o botão de comprar do estoque continua à vista no computador): três ofertas, uma de
  cada família, com o medalhão do kit da F10, o que faz, "Cabe em" e o preço; embaixo, a troca 3 iguais → 1 com os medalhões
  (`Medalhao` do kit), no lugar da janela provisória e do botão "Escolher" do balcão. "Cabe em" vem do worker:
  `shop.shelf.offers[].fits` (as skills da barra que aceitam, pela mesma `insigniaFits` dos encaixes) e `params` (os números
  da descrição); `trades.insignia.all` passou a trazer a família (o metal do medalhão). A snapshot não diz qual das três foi
  levada, só que a rodada foi (`sold`): as três ficam apagadas com "Levou a da rodada". A "Insígnia aleatória por 2.500"
  saiu dos dados (`economy.json → vendor`), do comando `buy` e do balcão, como a decisão da F1 previa.
- **Cor de ambiente por bioma e o Fervor esquentando a sala (2026-12-11, `docs/analise-paletas-2026-12-11.md`, itens 1 e
  2, aprovado pelo usuário)**: `rooms.json → biomes.*.ambient` virou `{ nivel, cor }` (o save não muda). A cor multiplica
  só a textura do chão (com paredes e adereços) e a borda de fora, por `tint`; heroína, monstros, números, feixes e avisos
  não recebem. Seguindo os nomes das zonas (revisão da coordenação), o Pátio em Cinzas é âmbar e o Salão da Geada azul
  frio. `fervorHeat`: a tinta anda para um âmbar claro (até 0,45 no Fervor máximo) e uma brasa somada cresce nas paredes e
  bordas (`edge`), com o centro quase na cor do bioma. A 1ª versão tingia 0,8 para um laranja médio e o Salão virava sépia
  escuro (multiplicar escurece). O worker manda o calor em `map.heat`; "Reduzir tremidas e flashes" não corta.
- **Monstros no escuro, barra de vida e sala de enxame (2026-12-11, achados da F8)**: arte em alta definição tem piso de
  brilho 0,76 (era 0,62); o elite leva um azul leve (aura e tamanho o distinguem) e o tom do Conjurador só vale quando o
  tipo usa o desenho de outro. A barra de vida fica acima da altura que o corpo tem na tela (escala de elite e raro). Os
  efeitos grandes da conjuração são degradê liso: o pontilhado de 64 px ampliado virava mosaico.
- **Morte do chefe com clipe (2026-12-11)**: anéis, disco e coluna vão para trás do corpo, o clarão da tela é curto
  (0,18 por 0,12 s) e a coluna de luz, o drop e o som dele esperam o clipe acabar (a pausa de impacto continua).
- **2026-12-11 — A lista de compras leva da prateleira só o que a prévia aprova (F10b).** Regra `shopList.shelf` (save 20
  → 21): no fim do mapa, a oferta que cabe numa skill da barra e rende ≥ `shopList.shelfMinGain` (0,1) no maior dos três
  ganhos da prévia (alvo, limpeza, defesa), no encaixe vazio ou no lugar da atual (o plano de elemento é o mesmo do
  `setInsignia`); sai encaixada, com aviso. Pula a que o jogador já tem guardada (encaixá-la é de graça) e a que a skill já
  tem. Uma por rodada pela trava `shelfAt` da compra à mão. Estoque e prateleira dividem uma só verba, `(1 − keepGold)` do
  ouro no começo da lista: com verbas separadas os dois juntos podiam descer abaixo da reserva. Corre antes das ordens de
  forja; medido nas personas, a forja perdeu 2–4% do ouro na 1ª hora (pior semente 20%) sem mudar nível nem mapas, então
  a ordem fica; se a forja precisar de prioridade, a alavanca é a prateleira respeitar também `surplusReserve`. Uma oferta
  que a regra levaria conta como tarefa pendente da lista (`taskPending`), como o resto da lista: quem nunca abre o Mercador
  e tem ouro e uma Insígnia boa na prateleira vê a lista ligar sozinha, com o aviso de sempre.

- **2026-12-11 — Golpe próprio das skills da heroína (F8, plano do PixelLab aprovado pela coordenação).** Antes, toda skill
  tocava o mesmo corte. Agora: Redemoinho gira (`giro`), Salto salta (`salto`), Fissura e Libertar batem no chão
  (`pancada`) e o Grito de Guerra ruge (`grito`); as outras seguem no `ataque`. A ligação skill → golpe fica no render
  (`SKILL_CLIP` em `src/render/heroAnim.ts`), porque é arte e não regra.
  - **Cada golpe tem seu relógio**: pancada e grito seguem o `castFrac` como o ataque; o giro conta o tempo desde o começo
    do golpe (`castFor`, a arena guarda quando a skill começou) e roda em laço enquanto o Redemoinho dura (no canal o
    `castFrac` fica em 1); o salto segue a fração do voo, que o snapshot passou a mandar (`leapFrac`), porque no ar o
    `cast` já é null e o `air` (seno) não diz se ela sobe ou desce. Prioridade: morte > salto > golpe > dano.
  - **Impacto no quadro 3, como o ataque**: o dano das skills da heroína sai no começo do golpe, então a lâmina da pancada
    bate no chão cedo e o resto é a pose segurando.
  - **Sem efeito pintado**: as ordens de quadros tiram as chamas, os arcos e os rastros que o gerador pôs (o brilho do golpe
    vem do jogo). Ficaram rastros brancos finos no giro, pequenos.
  - **De costas**: o v3 só varria a espada no giro, e na pancada, no salto e no grito do nordeste ela se virava de lado ou de
    frente. O giro de costas reaproveita o giro de frente, começando na pose de costas; os outros foram refeitos com uma
    semente nova pedindo que ela fique de costas. Custo: 52 gerações (40 do plano e 12 da reserva).
  - **Peso**: o atlas da heroína foi de 258 para 446 KB (280 quadros) e entra no download inicial (4797,8 KB até a z1;
    total 5537,9 de 6144 KB). Os quadros antigos mudaram 0,07 por pixel em média com a paleta nova.

- **2026-12-11 — Golpes da heroína: retoques da coordenação.** Atlas de 446 KB aceito (build em 5539 de 6144 KB), com
  a nota de carregar os golpes sob demanda se o orçamento apertar. Rastros do giro consertados à mão, sem gerar de novo
  (apagar pixels de rastro e redesenhar a ponta da lâmina; o arco na capa do leste é a marca do juramento e ficou).
  Febre de Sangue e Marca rugem com o grito, em vez do corte do ataque: são buffs (ela se fortalece, não golpeia), e o grito já existia.
- 2026-12-11 (F3): anel de choque e disco de efeito em faixas lisas de alfa (`src/render/bands.ts`), sem pontilhado: ampliados sobre a arte HD, viravam xadrez no anel de morte do chefe e na onda da sala de enxame.
- **Manchas no chão como registro da luta (2026-12-11, referência How Many Dudes? trazida pelo usuário)**: uma mancha por morte, na cor do monstro, até a sala acabar, com teto de 120 (60 em "Reduzir efeitos"); a mais velha é reaproveitada. Sem girar nem achatar e em 1/4 da arte (a densidade dos monstros HD), porque a primeira versão (respingo fino em escala fracionária com filtro suave) lia como borrão ou sumia no piso claro do Salão. A arte é o estouro de sangue existente, processado ao carregar (cinza, dilatação de raio 2, três degraus de alfa), não desenho por código.
- **Contagem de crias vem do quadro (2026-12-11)**: `n` = crias que surgiram menos as vivas (só saem do quadro morrendo), `of` = total da configuração enquanto o enxame corre e as que de fato surgiram quando o Conjurador cai (aí a contagem fecha cheia). A UI só mostra; nada de contar mortes no HUD a partir dos efeitos, que perdem quadros. Em pé, os avisos de sala sobem para a borda de baixo da arena, porque embaixo do nome da área fica o cartão das salas.
- **Manchas multiplicam depois da luz, e a poça cresce para fora (2026-12-11, revisão da coordenação)**: em tom médio, alfa 0,85 e embaixo da luz somada da sala, o acúmulo do enxame virava uma nuvem laranja e magenta (o chão escurecido ficava só com o laranja da luz). A mancha agora vem logo depois da luz e multiplica: escurece o chão já iluminado sem mudar o matiz, como uma mancha de verdade absorve luz. Cor como fator (tom médio, saturação ≤ 40), alfa 0,35, e só a marca queimada é mais forte (0,45). Em multiplicação as camadas somam escuridão, então uma grade de 8 px aceita 2 manchas por casa e manda a próxima para a vizinha livre (até 4 casas): 28 mortes no mesmo ponto viram uma poça larga, não um buraco preto. Descartado: grupo com filtro de alfa (não acumula, mas custa um passe de filtro por quadro, e o pico já está no limite).

- **2026-12-11 — Kit do Covil da Ruptura (F8).** O Covil saiu do chão violeta desenhado por código para um kit do PixelLab
  no padrão do Pátio e do Salão (`src/assets/rooms/covil`, 98 KB; mapa `art/prompts/sala-covil.json`). Decisões:
  - **Chão cinza, monstros violeta**: o Arauto e as crias são violeta; sobre o chão violeta de antes eles sumiam. O chão
    é laje cinza com fendas magenta finas; o tema do Covil fica nos cristais, nas fendas e na rocha de basalto em volta.
  - **Limpeza à mão, sem gerar** (pedido da coordenação): o kit herdou do estilo do Pátio o capim seco e uma cerca de
    ferro no alto das muralhas. O capim saiu por síntese de textura com pixels da própria peça; no lugar da cerca entrou
    uma borda de blocos de basalto; a corrente e a grade do portão ficaram. O magenta das peças foi apagado (valor ×0,55,
    saturação ×0,6) para as fendas não brilharem nem disputarem a atenção com as crias.
  - **Tom do bioma**: a luz ambiente do Covil multiplica o chão inteiro; o rosa `#ff94f0` (feito para o chão desenhado
    por código) deixava a laje cinza violeta de novo. Passou a `#e0d4f2`, um lilás quase neutro.
  - **Luz por caractere no kit** (`chars.<c>.light`, `charLight` em `room.ts`): a luz de cada caractere é fixa no
    código (runa laranja, lava laranja, vela âmbar) e servia ao Pátio. O kit pode trocar cor, força, raio e tipo. No
    Covil a fenda (`r`) é violeta fraca, a vela é lilás como a chama pintada, e a drusa de cristais que ocupa o `l` da
    sala do chefe (lava nas outras paletas) brilha pouco e não solta brasa.
  - **Rocha recuada**: a rocha do entorno tem cristais saturados em toda peça e puxava o olho para fora da sala; o
    empacotador ganhou `rock.mul`/`rock.desat` (os outros kits não usam e não mudam) e o Covil a escurece e dessatura.
  - **Luz no jogo (revisão da coordenação)**: na sala de verdade, a penumbra azul e as poças violeta tiravam o chão cinza
    que faz o Arauto se destacar. O Covil passou a ambiente 0,68 e `darkMax` 0,55 (atmosfera própria, o resto igual ao
    padrão), com o chão longe das tochas a cerca de 80% do cinza da folha. As luzes violeta ficaram fracas. O halo da
    arena tinha alpha fixo para toda luz (baixar a força não o apagava) e ganhou um fator por luz (`glow`, padrão 1).
  - **Zip sem tar**: o kit do PixelLab é extraído só com Node (`scripts/art/unzip.mjs`, zlib) em vez de uma lib nova; a
    `fflate` instalada é dependência do `@vitest/ui`, não nossa.
  - **Variedade sem gastar**: 2 blocos 2×2 gerados (abismo e drusa) e 2 recortados do chão do próprio kit, porque a sala
    sorteia 3 a 5 blocos. As lajes de fenda (`r`, `c` e uma variação) também vêm de casas do kit. As pedrinhas no pé da
    muralha do fundo, que repetiam a cada 64 px, foram trocadas pela laje vizinha.
  - **Custo**: 95 gerações (sala 25, rocha 25, 4 inpaints 40, 5 objetos 5). Saldo: 407,75.
- **Arena no celular em pé vai até a faixa das salas (2026-12-11, pedido da coordenação)**: a sala segue em escala inteira, e no retrato a escala 2× só vem com 384 px de altura (`fitViewport` modo 'pan'). Com 313 px (46% menos a fileira a mais do menu) ela ficava em 1×, 192 px de sala no meio de rocha, e a heroína sumia no enxame. Agora `--arena-h` é a altura que sobra depois da barra de navegação, da barra de skills, do nome da área e da faixa das salas (`--direita-h`, medida pela `RightColumn` com ResizeObserver; só medida de caixa, nenhuma regra de jogo), nunca menos que os 46% de antes. O cartão das salas e o objetivo viraram uma faixa só, sem as molduras grandes: "Sala 1 de 4", os losangos e "Faltam 13 de 14" numa linha, o objetivo embaixo em até 2 linhas (4 quando falta algo para passar, como pedia o teste 1b). Escala fracionária na câmera foi descartada: a decisão de 2026-12-09 mantém a sala em escala inteira, e no celular com devicePixelRatio 2 o 2× é o que deixa a arte nítida. Em pé saem da faixa o que vem nas próximas salas, o ritmo e a onda (ficam no computador e no tablet, onde a faixa é larga); na sala de enxame o contador é o das crias.
- 2026-12-11 (F3, drop por raridade): conferido contra a tabela da skill `game-feel`. Feito: o Comum tem som próprio
  (`drop0`; antes só o clique da interface), o Primoroso e o Abrasado têm estrela ★ (antes uma cruz ✚), o arpejo do
  Primoroso espera a revelação (0,32 s), o Abrasado sobe uma nota enquanto a luz junta e não toca mais o arpejo do
  Primoroso, e o "melhor que o equipado" vem depois de o item aparecer. Os tempos ficam em `src/render/dropLook.ts`.
- 2026-12-11 (F3): a seta de "melhor que o equipado" no drop é a peça à mão da F8 (`src/assets/ui/seta-melhor.png`), em camada normal acima da luz somada; sai o chevron por código.
- **Um "×N" à vista por vez (2026-12-11, revisão da coordenação)**: o selo do estouro completo esconde os "×N" soltos ainda vivos (estouro médio, fim de cadeia, fim de enxame), e enquanto ele está à vista nenhum novo nasce, como já valia para o contador de abates; o estouro médio novo tira o do anterior. Cadeias em pontos diferentes continuam podendo ter um "×N" cada fora do selo. O "×N" do fim do enxame some se cair durante o selo, porque a contagem já fica no trilho das salas ("Crias n/total").
- **Vitrines leem pelo relógio da arena, não por espera fixa (2026-12-11, teste intermitente do enxame)**: o relógio da arena anda com os quadros e no máximo 0,1 s por quadro; com a máquina carregada (integrações com várias sessões) ele fica atrás do relógio de parede. O enxame contava os corpos 0,7 s de parede depois do estouro, com 0,1 s de folga, e às vezes achava os 28 ainda lá. Agora espera por condição (`arenaClock`: o relógio da arena chegar ao instante pedido, com teto só para dar mensagem clara), e um teste com o ticker a 6 fps prova a independência. Regra para vitrines novas: o que depende de tempo da arena se lê depois de `arenaClock`, nunca depois de `wait(ms)`.
- **Câmera do celular em pé enquadra a heroína e o chefe (2026-12-11, revisão da coordenação)**: com a câmera só na heroína, o Arauto ficava cortado na borda direita em 360 px (a tela mostra 180 px lógicos de uma sala de 320). Na sala do chefe a câmera olha para o meio dos dois (`panFocus`, `render/viewport.ts`), sem deixar a heroína a menos de 28 px lógicos da borda e presa à sala; se os dois não cabem, ela fica à vista e o chefe entra quando ela se aproxima. Enquanto o chefe cai, a câmera fica com a morte dele até o fim (senão voltava para a heroína no meio da animação). Só a câmera horizontal: a sala já cabe inteira na altura. Recuar a câmera (escala menor) foi descartado: a sala segue em escala inteira.
- **2026-12-11 — Lote A da F8 (efeitos dos casts, atordoado, seta, ícone do app).**
  - **Efeitos com centro vazio onde a heroína fica** (Grito, Libertar): o miolo cheio a apagaria.
  - **Contas de tamanho preservadas:** a fração medida de cada desenho (`CAST_ART_SPAN`) corrige a escala, em vez de
    reescrever as contas de cada cast.
  - **Aura na luz somada do chão:** o fiapo fino, embaixo da escuridão, sumia.
  - **Atordoado em três estrelas que andam numa elipse, sem girar:** girar pixel art borra a grade.
  - **Ícone do app no desenho de 32 px ampliado em escala inteira:** a marca de 128 px tem traço de 1 px, que some no
    lançador.

- 2026-12-11 (F3): a seta "melhor que o equipado" segue a regra de escala dos sprites (nearest só em resolução múltipla de 4).

- 2026-12-11 (F3, forja): sons `forge` (martelada), `affix` (cada afixo revelado) e `forgeT1` em `src/audio/sfx.ts`.
  A ordem, o tempo e o tom subindo ficam na Bancada (F10b, `FORGE_SFX`).
- **2026-12-11 — A forja revela os afixos um a um, no lugar, sem a carta crescer (F10b).** A ordem, o tier, o T1 e o "antes"
  vêm do worker (`bench.last.reveal`/`gone`); mudou é o que a carta mostra (tier e valor), não o sorteio escondido. A
  primeira versão punha uma linha riscada por afixo que saiu e a Reforja de 5 afixos crescia a carta 170 px e esmagava a
  prévia em 1440; ficou a troca no lugar (a linha à espera mostra o que havia ali) e uma linha só para os que saíram. Passo
  de 150 ms (a skill pede 120–180), pular com qualquer tecla ou toque, nada disso com movimento reduzido.
- 2026-12-11 ~04:50 (usuário): "pode desfazer essas alterações, foram só análise" — monetização, CREDITOS.txt e art/third-party saíram da pasta principal para `C:\Users\Rafael\Projetos\idlerpg-descartado-2026-12-11` (nada apagado). Depois: "os tokens vão terminar em breve, volte às 6:10; caso precise gerar mais alguma coisa que julgar necessário também pode" — a coordenação pode gastar gerações do PixelLab da assinatura além do plano, quando julgar necessário, sempre com folha de revisão antes do lote (crédito em dólar continua pedindo aprovação).
- **2026-12-11 — Lote B da F8 (poço, trono e Mercador).**
  - **Peça marcante como objeto do kit, com luz mais fraca:** a força 1,1 servia para o piso de runa; sobre um objeto,
    lavava a pedra. Agora é 0,75, com raio maior (84) e halo pela metade, e continua visível de longe.
  - **Carimbo do Salão simétrico** (`k...k / .coc. / k...k`): com `.cco.` o trono ficava fora do meio, colado num par
    de candelabros.
  - **Mercador só ao sul, com dois clipes** (parado e aceno): ele não anda, então outras direções seriam gasto à toa.
    Fica na camada dos personagens, ordenado pela altura, para a heroína passar na frente ou atrás dele.
  - **Retoque à mão descrito em JSON** (`scripts/art/retoque.mjs`): a peça pode ser refeita a partir da bruta.
  - **O chão de sangue do Salão no repositório é a versão anterior.** O `m5.png` bruto da pasta principal foi refeito
    27 s antes do commit do kit, e o atlas commitado guarda o anterior. A remontagem do lote B usou a peça do atlas, para
    o chão não mudar. Quem remontar o Salão a partir da pasta principal vai trocar essa mancha.
  - **A paleta do Salão está no limite de 255 cores:** com o trono, 16 cores a mais se fundem. Nas velas e no
    estandarte, ~80 px mudam até 23/255; na muralha, poucos px, até 28.
- **2026-12-11 — Ajustes do lote B pedidos pela coordenação (poço, trono e a peça marcante na luta).**
  - **Poço compensado pela cor ambiente do Pátio:** a sala multiplica as peças pela cor ambiente. Esfriar a peça no
    atlas é o jeito de o poço ler cinza frio sem mudar a luz da sala.
  - **Trono 1,4× redesenhado, não ampliado:** uma escala fracionária borraria a grade de pixel. O `image_to_pixelart`
    fiel redesenha a peça no tamanho pedido.
  - **O trono usa só cores que o atlas do Salão já tem** (operação `paleta` do retoque). Isso substitui a nota acima
    sobre as 16 cores fundidas.
    - A troca #09080d → #09080b no fim evita uma mudança nas peças antigas. O `png8.mjs` desempata pela frequência:
      com os pixels do trono, o #09080d passava à frente, e o quase-preto #09080c das peças antigas (238 px) ia para
      ele.
    - Mudar o desempate do `png8.mjs` mexeria em todos os atlas.
  - **A peça marcante virou obstáculo na luta** (`landmarkBlock` em `rooms.json`):
    - poço: raio 0,85;
    - trono: raio 1,3, com o centro 0,95 casa acima;
    - antes, a simulação só desviava de pilares, e a heroína andava por cima do poço e atrás do trono. Em 8 sementes
      × 30 min ela passava 647 quadros atrás do trono; agora são 24, nas pontas.
  - **Trono só acima da passagem** (`landmarkAbove`, carimbo `k...k / ..... / k.o.k`):
    - a passagem entre as portas é a linha do meio da sala, então o trono não pode ficar no meio. Ele fica logo acima
      dela, de costas para a muralha do fundo;
    - antes, em 47% das salas ele ia para a muralha de baixo, de costas para a câmera;
    - distância média do meio da sala: 2,43 casas (era 2,91). 1 em 400 mapas fica sem trono.
  - **Pontos de evento fora dos obstáculos** (`clearSpot` no início do mapa: Mercador, santuário, cofre e Ruptura). O
    Mercador surgia em cima do trono. O ponto dentro do obstáculo prendia a heroína na sala limpa: 8 min numa sala.
  - **Desvio só quando ela empaca** (`steerAround`: depois de 3 passos sem andar, contorna por 2 s):
    - na quina entre o trono e o limite de cima da sala, a heroína ficava presa 11 min;
    - com o desvio ligado o tempo todo, ela ia e voltava entre dois pilares juntos; os monstros seguem sem desvio;
    - ritmo igual ao do 32e241d em 24 sementes × 30 min: 16,29 mapas nos dois, 1899 abates contra 1891;
    - nenhum trecho de 15 s sem sair de 1 casa em 64 sementes.
  - **Golden da semente 2024 atualizado** (7 mapas, 513 abates, 404 de ouro; eram 6, 516 e 537): o Salão monta as salas
    de outro jeito.
- **Vitrine com arte HD começa com a arte da zona carregada (2026-12-11, teste intermitente da morte do Arauto)**: a vitrine em pé roda a cena sem pausa até o chefe aparecer. A arte do Covil, pedida no primeiro quadro, então disputava corrida: quando o kit da sala chegava antes do atlas do Arauto, ele renascia sem arte HD, sem clipe de morte e sem corpo. No jogo isso não acontece, porque o Arauto só nasce na última sala, segundos depois. Regra para vitrines novas: `await arena.loadZone(zona)` antes de jogar a cena, e conferir `monstersHd` antes de checar morte ou corpo. Leituras logo depois de um golpe de chefe esperam o relógio da arena passar do instante (quadro a quadro), porque a pausa de impacto segura o relógio e uma leitura cedo vê o estado de antes.
- **2026-12-11 — A fusão do Crisol soa como forja (F10b, tabela "Forge" da F3).** `forge` na hora e `forgeT1` 150 ms
  depois quando a fusão deu T1 (o worker decide em `crucible.last.top`, reaproveitando `forgeReveal`); com movimento reduzido
  não há sequência, como na Bancada: um som só, o `forgeT1` se veio T1, senão o `forge`.
- **2026-12-11 — Vitrine do drop espera pelo relógio da arena (F3).** Falhou na integração do lote C da F8 com a máquina
  carregada: a espera era de parede (40 × 30 ms) e o Abrasado revela aos 0,9 s de arena, que anda no máximo 0,1 s por
  quadro. Agora a arte da zona entra antes (`loadZone`), as esperas são no relógio da arena e o ticker para durante as
  capturas. Caso novo a 4 quadros por segundo: sem a correção dá 3 feixes de 4.
- **2026-12-11 — HUD só em escala inteira de pixel art (F10; achado da F8: em 1440×900 o HUD saía a 0,84 e borrava).**
  - **Regra.** O `--k` do HUD é a maior escala com k × densidade inteiro que cabe (`crispScale` em `ui/layout.ts`):
    - 1 de 1280×720 até quase 4K, 2 em 4K;
    - no Windows a 125%, 0,8 (fica do tamanho do 1080p a 100%); a 150%, 2/3;
    - em pé com densidade 2, 0,5.
  - **Sobra resolvida no layout, não na escala.** Com menos de 1832 px de desenho na caixa, a classe
    `html.hud-estreito` (fora do `.retrato`) põe acima dos globos a Crônica, o cartão de morte e o menu (5 colunas). A
    seta do guia segue o menu em 4 ou 5 colunas, e a faixa dos avisos fica entre eles.
  - **Peças ajustadas para escala inteira:**
    - o ornamento do chefe passa a 1× (estava em 1,5×);
    - os ícones das skills ficam `pixelated`;
    - em pé, o cartão da heroína vai a 0,5 e o retrato a 2× (recorte de 39 px);
    - em pé, o menu tem botões de 56 px, como no computador. Em 44 px o ícone ficava em 0,78.
  - **Altura do menu em pé.** É medida (`--nav-h`, ResizeObserver no `MenuDock`) em vez de repetir no CSS quantas
    fileiras cada número de abas dá.
  - **Onde ainda sobra fração** (sem escala inteira possível, fica a que cabe):
    - densidade 1 com a janela menor que 1280×720. O notebook 1366×768 a 100% tem uns 1366×650 úteis, k = 0,9. Pede um
      arranjo baixo em 1×, que é decisão de layout;
    - celular em pé com densidade ≥ 2,5;
    - celular deitado;
    - ícones grandes reduzidos no CSS (moedas, aba do Mercador, conteúdo das salas na rota), à espera de arte em 1× da
      F8 (`AGUARDANDO_ARTE` no teste).
  - Evidência: `docs/auditoria/2026-12-11-f10/hud-inteiro/`.
- **2026-12-11 — Ícone que fica acima de algo que se toca ou se mede tem caixa reservada (F10b, falha do primeiro toque na bolsa).**
  A fornalha e o ouro ganharam 44 × 39 fixos com `object-fit: none` em vez de `auto`: um ícone atrasado não pode mexer no
  layout abaixo dele. O teste simula a arte atrasada (imagens que nunca respondem) em vez de esperar o carregamento, que
  esconderia o defeito.
- **2026-12-11 — Lote C da F8 (botões, avisos, modal e cartão de morte).**
  - **À mão, com 0 gerações:** peças de UI pequenas saem mais limpas de um mapa de caracteres que do gerador, e o mapa
    versionado deixa refazer.
  - **2 px de tela por pixel**, como a `janela.png`: 1× e 2× misturados na mesma tela dão cara de IA. Por isso o modal e
    o cartão de morte também ficam com 28 px no retrato.
  - **Uma borda por papel:** comum, principal (brasa), perigo (sangue), apagado e escolhido (aceso). O modal usa a
    moldura das janelas, e o cartão de morte é a mesma moldura em sangue seco.
  - **Moldura do botão num `::before` atrás do texto**, para o tamanho dos botões não mudar. A base usa `:where`: com
    `:is`, ela herdava a especificidade de `.modal .modal-fechar`, ganhava das classes de papel e tudo saía de ferro.
  - **Numa confirmação que destrói, "Manter" é o principal** (brasa), "Apagar" fica em sangue e "Fechar" é comum. Pedido
    da coordenação: o "Fechar" em brasa competia com o "Apagar".
  - **Covil:** botão violeta com texto lilás claro. Texto violeta sobre brasa não lia.
  - **Bancada em retrato até 520 px:** ferramentas em 3 colunas, com o ícone em cima do rótulo. "Polimento" encostava
    nos cantos, e com o ícone ao lado os ícones largos cobriam os números.
- **2026-12-11 — Lote C2 da F8 (abas da Tela do Herói e menu do HUD).**
  - **A mesma peça do botão, a 2×:** o menu do HUD sai da `celula-bolsa` para a peça dos botões e das abas. É uma peça
    só para "botão que abre ou escolhe", e a janela aberta fica acesa.
  - **No menu em pé (44 px), os ícones ficam na caixa de 28 px:** no tamanho nativo o aro sumia. Ícones de 28 px ficam
    para depois.
  - **Escolhas de dentro das telas ficam fora do lote:** `.escolha`, `.passo`, as vistas da bolsa e os ramos dos
    Talentos. Cada painel tem a sua variante, e alguns já usam o `::before` para outra coisa (a brasa do Auto-mapa).
- **2026-12-11 — Toda `<img>` de interface leva o tamanho nativo nos atributos (F10b, caixas de imagem).** Os tamanhos
  ficam em `src/assets/tamanhos.json`, gerado dos PNGs por `scripts/art/tamanhos.mjs` e conferido por teste (não um número
  à mão que envelhece com a arte), e `dims()` espalha nas tags. O CSS das vagas deixa a altura vir do atributo
  (`width: auto` sem `height: auto`); onde há `max-width` e `max-height`, `object-fit: contain` impede o desenho
  esticado. Preferido a caixas fixas por vaga, que mudariam o desenho dos ícones de tamanhos diferentes (Cinza 42 × 21 ao
  lado da moeda 44 × 39).
- **Chefe com mais vida e curva de XP mais íngreme (2026-12-11, F1, medição da versão divertida sobre o 7520809)**:
  `npm run balance -- 10 <semente> all versao` (sementes 1 e 3), `npm run personas` e `diversao.ts` (180 min).
  - **Alavanca 1** `monsters.json → tiers.boss.hp` 0,78 → 0,94 (×1,2). Chefe: 24,9–45,9 s → 37–45 s (meta 30–60).
    1ª hora igual (Pátio 7 min, 0 morte). Golden de 10 min de propósito: 7 → 6 mapas, 513 → 485 abates, 404 → 532 de ouro.
  - **Alavanca 2** `progression.json → xpCurve.growth` 1,17 → 1,175. Nível 30: 3,41–4,33 h → 4,15–5,01 h (meta 4–6).
    Chefe depois das duas: 33–54 s. Personas e indicadores de diversão iguais; o golden não muda por ela.
  - **Fora da meta e sem alavanca de dados:** raro (Muralha até 9,0 s, Martelo e Redemoinho 3,3–4,5 s na semente 3: a
    distância entre builds é maior que a faixa); comum 0,32–0,34 s nas builds de limpeza na semente 3 (borda baixa aceita);
    dreno de ouro 77–96% (decisão da F11: precisa de sorvedouro, não de preço; varia com a semente).
  - **Cinza que sobra é do simulador, não do jogo:** o bot do `balance` fica com 10–25 mil porque o filtro `beginner`
    desmancha as peças comuns e ele não usa o Crisol. Ligando o Crisol (`botOptions.crucible`), sobram 311–771. Nenhum
    número mudou; falta o `balance` jogar com o Crisol.
- **2026-12-11 — A subida de nível diz "+1" sobre a cabeça (F3, tabela da game-feel).** Sai o "NV n": o nível já está no HUD
  e na crônica. Dois níveis de uma vez vêm num evento só da simulação, então o quadro leva `hero.level` e a arena mostra
  "+2" pela diferença para o quadro anterior.
- **2026-12-11 — Acessibilidade dos botões e do Modal (F10c, branch `claude/f10c-a11y-botoes`).** Foco do menu do HUD em
  ciano por fora da peça: o bronze em cima do aro de bronze do lote C2 ficava a 1,55:1. Texto de botão desligado em
  `#7d6e90` (3,6:1 sobre a peça apagada; era 2,96:1): o WCAG isenta controle desligado, mas o nome precisa ser legível. O
  `Modal` do kit guarda o foco ao abrir, foca o campo que já se focou ou o ×, nunca a ação perigosa, prende Tab e Shift+Tab
  e devolve o foco a quem abriu ao fechar (não havia helper de foco no projeto; os outros pontos repetem o padrão inline).
- **2026-12-11 — Ícones 1× do HUD (F8).**
  - **À mão em vez de gerar:** são peças de 16 e 20 px. Num tamanho tão pequeno, cada pixel é escolhido; reduzir uma
    arte grande borrava ou perdia o desenho. 0 gerações, como no lote C.
  - **A aba do Mercador é a lanterna dele,** não o ouro: a pilha de moedas já é a moeda da barra, e duas coisas com o
    mesmo desenho confundiam. A lanterna da aba tem 28 × 35 px, o porte dos outros ícones do menu (até 36 px); com
    24 × 29, ficava pequena ao lado deles.
  - **O tesouro continua com o baú do cofre,** como já era na rota.
  - **Sai a exceção `AGUARDANDO_ARTE`** do teste "HUD em escala inteira": as moedas e a rota passam a contar como
    qualquer outra peça.
- **O simulador joga com o Crisol (2026-12-11, F1)**: `botOptions.crucible` ligado. A Cinza no fim de 10 h cai de 10–25 mil
  para 223–1.629 (o que quem joga vê); dreno de ouro 72–99%. Nenhum número do jogo mudou.
- **Novidade às 2–3 h (2026-12-11, F1, pedido da coordenação)**: o `diversao.ts` passa a contar também a 1ª Insígnia de
  cada tipo, o 1º Abrasado de cada, a vaga de skill e o Voto ("novidade ampla"; a antiga continua ao lado) e o maior
  buraco sem nada novo. Com a medida ampla, 2–3 h já tinham 1,4–1,5 por 10 min; o problema eram os buracos (até 34 min).
  - **Alavanca** `economy.json → drops.materials.insignia` 0,0015 → 0,001: as 17 Insígnias se espalham até as 3 h. 2–3 h:
    ampla 1,5/1,4 → 1,9/1,5 (parado/ativo), antiga 0,8 → 0,9/0,8; maior buraco 34 → 27 min; corridas com buraco acima de
    20 min 7 → 4 de 8. Chefe 33–59 s, nível 30 em 3,9–5,0 h, 1ª hora igual (Pátio 7 min, 0 morte).
  - **Medidos e descartados** (sem efeito ou pior): Insígnia 0,0007 (buraco 30 min, menos Abrasados); Abrasado
    `globalChance` 0,0004 (idêntico) e chefes 0,025 (+0,3 por corrida, buracos iguais); Círculo V no nível 23 e VI no 27.
  - **Sobra** (23–27 min em 4 de 8 corridas, entre o Círculo IV e o V): depois das 2 h só restam Insígnias, Abrasados e o
    Círculo V; fechar pede conteúdo novo (evento ou regra por Círculo), não número.
- **2026-12-11 — Modal: clique fora de controle não muda o foco (F10c).** `mousedown` em texto solto ou na moldura da
  janela chama `preventDefault`; botões, campos, rótulos e o que tem `tabindex` continuam recebendo o clique normalmente.
  Preferido a um ouvinte de Tab no documento, que brigaria com duas janelas empilhadas. Custo: não se seleciona texto
  dentro da janela com o mouse.
- **2026-12-11 — Entre 901 e 1279 px de largura, a Bancada e o Mercador têm arranjo próprio (F10b, passada do tablet).**
  O tablet deitado (1024 × 768) não é celular nem computador: com os números em 300 px a carta ficava com 196 px. Uma
  faixa de largura própria (números em 176 px, ferramentas numa fileira em cima) em vez de reaproveitar o arranjo em pé, que
  gastaria 70 px de altura numa tela de 768. Toda arte de peça e ferramenta nessas telas fica no tamanho dos atributos ou em
  dobro inteiro (`zoom: 2`), nunca numa largura fixa: a arte dos itens vai de 22 a 44 px de largura.
- **2026-12-11 — No toque, o Mercador abre a carta presa com o botão de comprar (F10b).** O mesmo padrão do Equipamento (a
  ação dentro da carta) e não só a escolha no botão de baixo; dois cliques compram só com mouse, para dois toques rápidos
  nunca comprarem.
- **2026-12-11 — Abertura e escolha do herói no jogo (F8).** O usuário aprovou o esqueleto `34137b7` com "Aprovar" e
  escolheu as três recomendações do README do protótipo. Detalhes em `docs/PROGRESSO.md`.
  - **As três recomendações:**
    1. Caçador, Mago e Necromante aparecem trancados, com cadeado e "em breve". Só o Guerreiro se escolhe.
    2. Ao entrar (Jogar ou Criar herói), a marca acende em pé, atrás da heroína, desenhada entre o braseiro e ela.
    3. A lista mostra a zona e o Círculo de cada herói. É dado novo do worker no snapshot (`CharSummary.zone` e
       `circle`, da escolha de mapa do herói). A UI só traduz: Círculo 0 vira "Campanha".
  - **Dois retoques da coordenação:**
    - "Pular a campanha" usa a `Toggle` do kit, não um botão de pílula;
    - no celular em pé, o letreiro fica a pelo menos 16 px da cabeça da heroína. O enquadramento desce a cena, e o teste
      de propriedades cobre todas as larguras em pé.
  - **A abertura abre sempre que o jogo carrega**, menos no `?test=1`, onde os testes caem direto na arena. Dentro do
    jogo, volta-se a ela por Opções → "Ir para a abertura". A lista de heróis saiu de Opções: escolher, criar e excluir
    ficam num lugar só, como na tela de personagens do PoE e do Last Epoch.
  - **Na abertura o mundo segue rodando no worker** (o jogo é idle), mas os sons de combate, os sons dos avisos e os
    atalhos de janela ficam desligados. O de Opções continua.
  - **Avisos que chegam com a abertura na tela vão para a Crônica, e as dicas esperam o jogo entrar.** Uma dica de uma vez
    só vence em 15 s: mostrada atrás da abertura, ninguém a leria.
  - **Jogar só manda `selectChar` quando o escolhido não é o herói ativo:** o comando reinicia a corrida mesmo para o
    mesmo herói.
  - **Do `072bf29` ficaram:**
    - a arte, 33 gerações;
    - o canvas 2D em vez do PixiJS: a primeira tela não espera a arena;
    - o letreiro sem IA;
    - o pedaço sob demanda, com plano B.

    O botão de bronze próprio saiu: os botões são os do kit (lote C). O nome é o `Campo` do kit, dentro da placa gravada.
  - **Plano B:** se o pedaço da abertura não chega ou quebra, uma barreira de erro mostra a criação simples de antes,
    agora com Jogar.
- **2026-12-11 — Criação em pé compacta, e o letreiro encolhe quando a coluna não basta (F8, achado da coordenação em
  `abertura-primeira-360`: a carta cortada pelo "Criar herói").**
  - **Em pé, a carta inteira à vista sem rolar, em 360×760 e 390×844:**
    - a descrição curta (`opening.descShort`, 2 linhas);
    - as 4 skills numa linha, só o ícone, com o nome no `alt` e no `title`;
    - a carta sem moldura e sem o título: o botão aceso já diz a classe;
    - "em breve" embaixo de cada cadeado, com o nome da classe no `title` e no leitor de tela.

    Só compactar não bastava: com "Pular a campanha", a criação pede 409 px de coluna, e 360×760 tem 382.
  - **O letreiro encolhe até 1× quando a coluna não basta para criar** (`CREATE_COLUMN` em `openingLayout.ts`: 352 px,
    e 64 a mais com a chave), como a paisagem baixa já fazia. Cobrir as pernas da heroína com a placa foi descartado: a
    metade de baixo dela sumiria. Sem a chave, 360×760 mantém o letreiro a 2×.
  - **Tela mais baixa que isso (360×640):** a criação rola com "Criar herói" fixo embaixo. O esmaecido e "Mais abaixo"
    só aparecem quando há o que rolar, e somem no fim. Antes o esmaecido ficava sempre, mesmo sem nada embaixo.

- **2026-12-11 — Arranjo baixo do HUD e avisos fora da arena e das janelas (F10, pedido da coordenação).**
  - **Arranjo baixo (`html.hud-baixo`).** Vale na caixa estreita com menos de 740 px de desenho na altura (`HUD_LOW_H`);
    o notebook 1366×768 a 100% deixa uns 641 px úteis. A menor janela em 1× é 1280×620 (`HUD_MIN_W`, `HUD_MIN_H`), e a
    caixa alarga além de 16:9 até 1280·k se precisar.
    - O menu desce para baixo do cartão da heroína, pela altura medida (`--heroi-h`).
    - O cartão de morte e o balão do guia vão para o canto de cima à direita, por cima da rota. O balão fica sem a
      seta, porque o botão alvo já pulsa.
    - A Crônica fica com as 2 últimas linhas. Com a barra do chefe ou do raro, o nome da zona some, porque o nome do
      chefe já está na barra.
  - **Aviso no alto, no centro.** Fica logo abaixo do nome da zona (`--zona-h` medida), entre o cartão da heroína e a
    rota. Acima do altar, ele encostava nos pés da heroína.
    - Regra: nenhum aviso cruza o retângulo central da arena (a metade do meio na largura e na altura). O teste "HUD
      em escala inteira" confere isso em todas as telas.
  - **Com uma janela aberta, o aviso vai para uma faixa própria embaixo da Tela do Herói** (`Toasts inWindow`). Fica
    fora do título, do subtítulo, do corpo e do trilho, e o aviso de cima some.
    - Embaixo, e não no alto, para nada mudar de lugar quando ele aparece: o corpo só perde a ponta de baixo, que rola,
      e o clique não erra o alvo.
    - Dentro do diálogo ele fica na região viva que o leitor de tela anuncia, e o "Entendi" entra no Tab.
  - **Celular deitado (até 520 px de altura).** As regras da caixa estreita e do arranjo baixo ficam dentro de
    `@media (min-height: 521px)`. O seletor delas era mais forte e punha o menu em 5 colunas por cima dos globos
    (regressão do bec5e2f).
    - O aviso vira uma faixa da largura da caixa do HUD e cobre o cartão da heroína e a rota por uns segundos. No meio,
      entre os dois, o mais longo dava 4 linhas e chegava ao meio da arena.
    - O cartão de morte vai para o canto de cima à direita, como no arranjo baixo. Embaixo, ele cobria o globo de Vida
      e o menu.
    - O balão do guia também vai para cima da rota, sem a seta. O menu fica no canto de baixo à esquerda, e a seta
      não apontava para nada.
  - **Cartão das salas.** Na penúltima sala aparece só o rótulo da última ("Saída" ou "Chefe"), porque "Você está
    aqui" encostava nele. A sala atual segue acesa, no título e no nome lido pelo leitor de tela.
  - **Resumo do mapa (5 s) por cima da caixa da rota**, na mesma célula da grade e na mesma altura. Antes ele alongava
    a coluna até o menu.
  - **Balão do guia acima do menu medido (`--nav-h`).** Em 1920 com 9 telas, ele cobria a fileira das moedas (defeito
    anterior).
  - **A dica inicial não diz onde fica o balão** ("siga o balão do guia"). Ele fica embaixo no computador, mas em cima
    em pé e no arranjo baixo, e "no canto de baixo" ficava errado nesses dois.
- **2026-12-11 — Em pé, o balão do guia e o aviso dividem um lugar fora da arena, um de cada vez (F10, pedido da
  coordenação).** Os dois ficavam juntos sobre a arena e deixavam uns 250 px de luta na primeira hora.
  - **Lugar.** Logo acima do menu, por cima da barra de skills e da rota, onde a barra de skills começa. A heroína anda
    na sala inteira e a câmera só corre na horizontal: qualquer lugar dentro da arena acaba sobre ela em algum momento.
  - **Prioridade.** O aviso esconde o balão: ele passa em 4,5 a 15 s, e o balão espera a ação. O contrário perderia as
    dicas da primeira hora. Com o cartão de morte, os dois somem.
  - **Aviso compacto.** Duas linhas e "OK". O texto cortado vira um botão que abre o resto (a Crônica, onde o aviso fica
    guardado, não aparece em pé). O corte é medido no navegador (`scrollHeight` contra a caixa, com meia linha de folga
    para as letras de Alegreya), não estimado pelo número de letras.
  - **"OK" escolhido no desenho** (a classe `.retrato` lida a cada segundo), e não por CSS com os dois rótulos: o nome
    acessível fica igual ao texto visível, e os testes de componente sem CSS seguem lendo "Entendi".
- **2026-12-11 — A medida da pixel art espera as imagens carregarem (teste intermitente do HUD em escala inteira, pedido
  da coordenação).** A F10c viu "morte em 1840×1035" falhar 1 vez em 397, na checagem de escala inteira, sem a lista
  guardada. A causa demonstrada: a medida (`pecasPixelArt`) corria depois das fontes e de 1 quadro, mas não esperava as
  `<img>` do HUD, e pulava sem aviso toda imagem que ainda carregava.
  - Na repetição com a máquina ocupada, "morte em 768×1024" e mais 2 casos ficaram com 3 a 6 peças. Todas as `<img>`
    estavam sem carregar.
  - **Correção.** A medida espera toda `<img>` da raiz carregar (até 5 s; a que não carrega vira erro com o endereço).
  - **Teste novo, "máquina carregada".** Cada imagem recebe o endereço 400 ms depois de montar. Falhava sem a correção
    (12 imagens fora da conta).
  - **Na falha,** a mensagem leva a origem de cada escala (tamanho natural, caixa, atributos, transforms) e a janela.
  - **Espera por condição.** O caso só monta quando a janela já tem o tamanho dele (as regras `@media` seguem a janela).
  - A escala fracionária de 1840 não se repetiu em 197 rodadas; não se provou que era a mesma janela de tempo.
- **2026-12-11 — A dica do botão "Equipar melhorias" é um `div` com `role=tooltip` e a lista dentro (axe, achado da
  F10c).** `role=tooltip` num `<ul>` não vale: o axe marcava "incompleto" com a lista escondida e violação com ela à
  vista. O `aria-describedby` do botão aponta para o `div`.
- **2026-12-11 — Vitrine das manchas espera a arte da zona (F3).** O teste do pico falhava de vez em quando com a suíte
  inteira rodando: a vitrine esperava 1,8 s de parede pelo kit da sala, e o kit chegando no meio da cena remonta a sala
  (`setRoom`), que zera manchas e monstros (resultado 80 de 120). Agora `stage()` espera `loadZone` e o relógio da arena;
  caso novo com o kit atrasado em 4,2 s falha sem a correção.
- **2026-12-11 — Kit da sala atrasado troca só a arte (F3).** Antes, o kit chegando depois da sala remontava tudo
  (`setRoom`) e apagava monstros, corpos e manchas no meio da luta. Agora `setRoom(view, true)` refaz só chão, luz e
  muralha (e a escala, se a densidade mudou) e deixa a sala viva como está. Teste novo com a simulação de verdade e o kit
  atrasado (tests/browser/kitAtrasado.test.ts); capturas em art/raw/kit-atrasado.
- **2026-12-11 — Alvo de toque de 44 px pelo ponteiro, também no tablet deitado e dentro do HUD em escala (F10, passada
  do tablet, achados da F10b).**
  - **Pelo ponteiro, não por `.retrato`.** O 1024×768 deitado é toque com o HUD em 0,5. As regras ficam em
    `(pointer: coarse)`, e dentro de um grupo do HUD em escala o alvo é `calc(44px / var(--escala, 1))` no desenho.
    `--escala` é a escala do grupo (1 nos grupos que não escalam em pé); a célula do menu é `--cela`, no mínimo 56.
  - **Celular deitado: menu em 5 colunas logo acima do globo.** Com as células maiores, 2 colunas subiam no cartão da
    heroína e 3 encostavam 1 px no cartão ou no globo da Vida.
  - **"Equipar melhorias" cresce só no alvo.** Um `::after` de 44 de altura estende o toque sem mudar o desenho; crescer a
    caixa cobria as vagas das skills.
  - **Largura sem `min-width` em item flex ou de grade.** Ele troca o mínimo automático (a largura do texto) e o botão
    encolhia abaixo do nome: o "Entendi" do aviso passava 9 px da moldura em 1024×768. Fica só no "Fechar" do cartão de
    morte (que está num bloco) e nos chips de raridade do Filtro (um símbolo só).
  - **Linha da ficha de Atributos com 40 px só com mouse** (o computador baixo); no toque ela fica com 46.
  - **Números das janelas em pé na caixa de 48, no tamanho natural.** A de 32 encolhia o dano e a defesa para 0,67 e
    0,73. A regra da F10b só para a Bancada e o Mercador ficou sem uso e saiu.
  - **O que há em cada sala do mapa tem `role=img`.** Um `span` sem papel não aceita `aria-label` (axe
    aria-prohibited-attr, já no master desde c235180a).
  - **play.spec: o passo que falha fecha o que deixou aberto.** As 3 falhas com `TABLET=1` não eram do tablet. O rótulo
    "Desmanchar (" virou "Desmanchar por … de Cinza Arcana", e a Tela do Herói aberta cobria o menu dos passos seguintes.
- **2026-12-11 — Abertura com `<main>` e contraste medido (axe da F10, pedido da coordenação).** O axe 4.13 achou
  `region` (o letreiro e a placa fora de ponto de referência, em 360 e 1440) e `color-contrast` (o nome das 4 skills da
  carta, #9a8aa6 sobre #292e32 = 4,28:1).
  - **A raiz da abertura é o `<main>`**, como na escolha simples (`create-screen`) e no jogo. A coluna deixa de ser
    `<aside>` e vira um `div` sem nome. Um complementar dentro do main fere a boa prática do axe
    (`landmark-complementary-is-top-level`). Com nome, ele repetiria o do section de dentro, que já leva o título.
  - **Nome das skills em `--pedra-clara`** (6,45:1). "em breve" herda a cor do botão desligado (#7d6e90, 3,69:1). Com
    #6e5f80 dava 2,96, abaixo do 3:1 que o jogo pede para botão desligado.
  - **O nome da Era ganha uma faixa de penumbra** (#07050a a 85%, borda esfumada com box-shadow). Ele fica sobre a cena, e
    a cinza que cai passa atrás dele (#9a8aa6, 1,88:1 no pior pixel). No modo de teste e com movimento reduzido o quadro
    é parado, e o grão pode ficar ali de vez. Com a faixa, o pior pixel da cena dá 11,5:1.
  - **Teste sem o axe.** O axe não é dependência do projeto (a 1ª auditoria pediu aprovação para dependência nova). O
    teste de navegador mede os pontos de referência e o contraste de cada texto contra o que está atrás dele: a cor de
    fundo, o miolo da peça nine-slice ou a cena do canvas, com as camadas translúcidas compostas por cima. Segue o
    `contraste-botoes` da F10c. O axe rodou à parte, de uma cópia local em `art/raw/axe/` (fora do git).
- **Segunda regra no meio do Círculo (2026-12-11, F1, aprovada pela coordenação)**: `circleRules.json → late` (`afterMaps` 10 e
  `byCircle`, uma regra a mais para cada Círculo de III a X, só de um efeito, sem repetir o da regra do Círculo: `data.ts` confere).
  Conta de mapas concluídos por Círculo em `progress.circleMaps` (save 22; a migração zera). `circleRule(content)` junta as
  duas (o `combat.ts` não mudou); aviso `toast.rule.<id>` quando entra; a janela de Mapas ganha a linha ("Depois de mais N mapas
  aqui, soma…" e "Segunda regra: …"). Regras novas: Marcha, Cinzeiro, Fio em brasa, Vigília, Alarido, Faíscas, Estouro, Rescaldo.
  - **Medida** (`diversao.ts`, 180 min, 12 sementes × parado/ativo = 24 corridas, maior buraco sem nada novo entre 2 e 3 h):
    sem a regra mediana 23 min, p90 30, máximo 36, 16 de 24 acima de 20; com N = 4 / 6 / 8 / 10: mediana 20 / 20 / 21 / 20,
    p90 28 / 26 / 28 / 25, máximo 35 / 31 / 31 / 28, acima de 20: 12 / 13 / 12 / 13. N = 10 tem a menor cauda.
  - **Meta não batida** (todas as corridas abaixo de 20 min): os buracos são estadias de 30–55 min num Círculo, e um evento
    por Círculo não cobre. Só III–X tem a regra; um 2º degrau (ex.: N e 2N) ou conteúdo novo fecharia o resto.
  - **Sem custo no ritmo** (N = 10): personas iguais (0 morte, Pátio 7 min, campanha aos 17 min); `balance` 10 h nível 30 em
    4,2–5,0 h, mortes 0–0,3/h (0–0,2 no tier certo).
- **35 min no master: quatro defeitos de interface (2026-12-11, F10, achados da coordenação)**:
  - **Crônica registra o fim de todo evento de mapa**: `open` (Cofre, Ruptura, baú da Emboscada, Tesouro) e `done` (Enxame,
    Conjurador vencido). A chave é montada em tempo de execução, então um teste percorre `DATA.flags.events` e exige a chave
    em PT-BR para cada id e estado de fim; faltavam `ambush`, `treasure` e `swarm` (o jogador via `chron.event.ambush`).
  - **Objetivo do mapa dentro do cartão das salas, em formato curto**: "Objetivo: …" e "Prêmio: material 40% · barra 35%
    (2/5) · baú 25%". As chances seguem à vista (contrato ético); para que é a barra, quantos itens no baú e os materiais
    ficam na dica e no texto para leitor de tela. Solto embaixo do cartão, ele ficava em letra miúda sobre o chão da sala.
  - **Balão do guia parado encolhe depois de 60 s** para uma marca com o título no mesmo canto (o botão alvo segue
    pulsando no menu). Passar o mouse mostra o balão; tocar ou clicar reabre por mais 60 s e leva o foco para ele. Só
    apresentação: o worker não muda, o passo é o mesmo e segue um por vez. Os 60 s (`GUIDE_IDLE_MS`, `frame.tsx`) são tempo
    de interface, não número de balanceamento. Motivo: "Bancada aberta" ficou de 10 a 35 min sobre a borda da arena.
  - **Lista do "Equipar melhorias" abre para baixo, sobre a barra de ferro**, na moldura das peças do HUD (`celula.png`).
    Não há lugar acima da barra que não seja a arena onde a heroína luta. Colunas de 3 trocas (4 em pé, onde ela cobre o
    menu) lado a lado e centradas na barra quando passam de uma coluna: 10 trocas cabem em 1024×768 e em 360×780. Sem vão
    entre botão e lista, o mouse chega nela sem ela sumir (WCAG 1.4.13). No miolo da moldura o nome Encantado usa o tom
    da Crônica (`--encantado`, 5,69:1); o `--blue` da raridade dava 4,33:1.
- **Gesto de toque perto de um limiar da página corre no relógio da página (2026-12-11, F10)**: o teste instável do toque
  lento do Equipamento ("um toque lento (dedo parado 450 ms…)", F10b: 2 em 9 com a máquina carregada) esperava os 450 ms
  no Node, entre dois comandos do CDP. Medido com tudo parado, a página via de 460 a 476 ms entre o aperto e a soltura,
  a 24–40 ms dos 500 que entram no modo Marcar. Com o Node ocupado (os dois projetos de navegador rodam nele), a soltura
  passava dos 500, a página entrava no modo Marcar e a carta não abria. A CPU da página 6× mais lenta não mudava nada.
  Agora o gesto vem em partes (`touchDown`, `touchMoveTo`, `touchUp`, `vitest.config.ts`). O teste passa o tempo entre
  elas com o setTimeout falso da página (`segurar`, `tests/browser-toque/equipamento.test.tsx`). Os testes de 600 e
  700 ms seguem no relógio do Node: o atraso dele só alonga o toque e eles provam os temporizadores de verdade. O jogo
  não mudou: um dedo que a página vê por mais de 500 ms é "segurar", como decidido.
- **2026-12-12 — Sobras da partida de 35 min (F10c).**
  - `window.__TEST__.advance()` devolve uma promessa: resolve quando o worker andou e mandou o quadro e o estado. Antes só
    postava, e os laços dos scripts deixavam o worker andando na "pausa" (o resumo do mapa parecia preso).
  - `useHeightVar` escreve a variável no quadro seguinte ao `ResizeObserver`, não dentro da entrega: em pé, `--direita-h`
    muda a arena, que tem o próprio observador (some o aviso "ResizeObserver loop"; a arena acompanha um quadro depois).
  - A lista do "Equipar melhorias" fecha com Esc pela pilha de Esc do kit e deixa o foco no botão (WCAG 1.4.13).

## 2026-12-12: test:browser recarregava no meio da rodada (F3)

  - Causa: o Vite descobria `idb` (só o worker usa; `avanco-teste` é o primeiro teste que sobe o worker) e `pixi.js` (no
    projeto de toque, por `import()`) com a rodada em andamento, pré-empacotava de novo e recarregava a página ("Failed to
    fetch dynamically imported module", "iframe did not become ready"). Os dois projetos de navegador agora declaram
    `optimizeDeps.include`; `tests/deps-navegador.test.ts` falha se um pacote importado ficar de fora. O cache
    `node_modules/.vite` já é um por worktree (pastas reais), então `cacheDir` não mudou.
  - `melhorias-esc` esperava nada entre o foco e o Esc: a camada do Esc entra num `useEffect`, um quadro depois.
- **2026-12-12 — Escolhas, passos e abas internas na peça do botão sem mudar de tamanho (F10b).** A moldura é uma camada
  atrás que cobre a caixa inteira (`inset: -var(--b)`), e a borda antiga fica transparente em vez de sair: tirar a borda
  estreitaria cada botão em 4 px e mudaria as quebras de linha das telas. O estado "atual" dos Círculos em pé (aro de
  brasa) fica só na cor do número, como o "passado"; o aceso é só do escolhido, a mesma regra do trilho e do menu.
- **2026-12-12 — Moldura da carta do item desenhada à mão, uma peça por raridade (F8, pendência da versão de teste).**
  - **Mapa de caracteres, não PixelLab** (0 gerações). Uma moldura gerada teria de ser recortada e repintada para casar
    com a paleta e a grade de 2× da janela, e nenhuma ferramenta desenha em 7 px a pedra de cada raridade na forma certa.
  - **A regra é a das bordas de slot:** a linha de dentro tem a cor da borda `.espaco.rN` e é dupla onde a do slot é
    `double` (Abrasado). A pedra do canto tem a forma da raridade (■ ◆ ★ ⬟). Um teste unitário amarra a cor da peça ao
    CSS do slot, então trocar uma sem a outra falha.
  - **A carta continua com 320 px de largura** (`box-sizing: border-box`). As funções que posicionam a carta na bolsa,
    na Bancada e no Mercador contam com essa largura. A borda passa de 2 para 16 px, e por isso a área do texto fica
    28 px mais estreita.
  - **Fundo opaco em toda carta** (#0e0c12; era 97%). Sobre o degradê da Tela do Herói, o translúcido mudava a cor atrás
    do texto conforme a posição da carta.
  - **A linha de base da carta em pedra clara.** Com a pedra, ela dava 3,4:1 no começo da faixa do Primoroso. A faixa da
    carta da bigorna desce de 28% para 24% da raridade, para a mesma linha passar de 4,5:1.
  - **As dicas tingidas ficam de fora** (talento, atributo, skill, filtro, mapas, ferramenta e o item do Crisol). A cor
    delas vem do jogo em tempo real e não cabe numa imagem.
- **2026-12-12 — O clarão do golpe apagado fica fora do desenho (F3, desempenho do pico).** Cada monstro leva um sprite
  aditivo sobre o corpo; só com alfa 0 o Pixi o mantinha no lote, e o modo `add` quebrava o lote duas vezes por monstro:
  422 chamadas de desenho por quadro no pico, contra 36 com `flash.visible = false` quando apagado. Teste em
  tests/browser/lotes.test.ts; diagnóstico em docs/auditoria/2026-12-12-f3-quadros.
- **O resumo do mapa na caixa estreita toma o lugar das salas, em vez de ficar por cima da caixa (2026-12-12, F10)**: na
  caixa estreita (acima de 520 px de altura) o resumo "Último mapa" (5 s) ficava esticado por cima da caixa da rota, na
  mesma célula da grade, para a coluna não crescer até o menu. Com o objetivo do mapa dentro da caixa (`dd269032`), o
  objetivo novo sumia nos 5 s depois de cada mapa (F10c, 1440×900). Agora o resumo sobe para o alto da coluna, e o
  título e as salas somem enquanto ele está à vista: no começo do mapa novo são o que menos diz (sala 1, tudo por vir).
  O contador, o objetivo e o tempo seguem à vista embaixo dele. Ele cobre a faixa de cima da moldura da caixa (28 px,
  onde mora o título) e o vão de 6 px. Assim a coluna fica 10 px mais curta com ele em 1440, em vez de crescer 30, e o
  contador sobe 4 px junto com a troca do mapa. Em pé ele segue escondido (2026-12-09); na tela larga, embaixo do
  objetivo, como antes.
- 2026-12-12 — **Bolsa cheia não trava mais**: a lista de compras abre a própria vaga (vende a pior peça livre) e a venda para
  abrir espaço nunca leva uma melhoria esperando para ser equipada; sem peça não temperada, uma melhoria expulsa a pior
  temperada (vai para a Lixeira). Peça melhor só que um Abrasado vestido não é protegida (o jogo nunca troca sozinho). — Medido (3 h, 4 sementes): a bolsa fica em 60/60 a partir do minuto 39–53; depois disso
  a compra automática parava (até 17 mapas com oferta boa recusada) e, com 10 h, 29–55 das 60 peças eram temperadas trocadas.
- 2026-12-12 (coordenação, aprovado pelo usuário): `axe-core` como devDependency fica para depois da versão de teste. Até lá vale o teste próprio de landmarks e contraste (`tests/browser/opening.test.tsx`, "abertura acessível"), e o axe roda só nas auditorias.
- **2026-12-12 — Decimais com vírgula em todo texto montado com dados (F10c).** A dica dos talentos com gatilho passava os
  números crus ao `t()`, que os escrevia com `String()` ("atordoa por 0.8 s, num raio de 1.4 m"; 12 nós). Os talentos usam
  agora `numParams` (`src/ui/format.ts`), e o próprio `t()` escreve número cru com a vírgula do idioma (`decimal` em
  `src/i18n`, até 2 casas). Assim um texto novo não traz o defeito de volta. `tests/ui/decimais.test.tsx` passa o mouse em
  todo nó dos Talentos e em tudo da tela de Skills, e lê toda Insígnia, Voto, gatilho de talento e afixo. Ele falha em
  dígito, ponto e dígito que não seja milhar.
- 2026-12-12 (F10b, defeito da coordenação): o cartão da Prateleira de Insígnias encolhe o texto fora do retrato (descrição em 3 linhas, "Cabe em" em 1, com reticências), com o texto inteiro no título e um clique ou toque no texto para abrir o resto. Assim cabe inteiro em 1440 × 900. Nas telas baixas a coluna continua rolando: caber na abertura pediria abas ou prateleira recolhível, uma mudança de tela que fica para o usuário aprovar.
- 2026-12-12 (coordenação, usuário: "Depois do teste"): na versão de teste (`zoneLimit` 2, mapas até nível 4) todo afixo sai T5, porque o T4 só libera em item de nível 8 (`affixes.json → tierIlvl` [1, 8, 18, 30, 44]) e o nível do item é o do mapa. Fica para depois da versão de teste; opções a medir pela F1: baixar a escala de tiers, nível do item subir com o progresso na zona, ou mais zonas na versão.

## 2026-12-12: download inicial de 4,6 para 3,4 MB (F3, reauditoria N2)

  - A primeira tela espera só o kit do Pátio, o Esqueleto e o Diabrete (`BOOT_MONSTERS`). O Carcereiro, os monstros de
    evento e o Mercador baixam logo depois, em segundo plano (no modo de teste a arena espera tudo). As texturas da
    abertura são pedidas juntas, não uma por vez.
  - O JSON do atlas de quem não é chefe nem abre o jogo (Guarda, Conjurador, Cria, Cavaleiro, Aparição) vem junto com a
    imagem. O dos chefes fica no pacote, porque o retrato da janela de mapas lê os quadros na hora.
  - `assetsInlineLimit: 0`: imagem pequena sai como arquivo com hash, não como base64 no JS.
  - `bundle-budget` falha acima de 3,5 MB iniciais e separa o que não segura a abertura (segundo plano, zonas seguintes,
    renderizadores do PixiJS que só vêm sem WebGL). O projeto não tem service worker; não há cache offline a manter.
  - Medido (`play.spec … tempo`, abertura até a arena): 4G rápido 7,7 → 5,0 s; 4G lento 20,5 → 11,9 s.

## 2026-12-12: 1% pior do pico de volta abaixo de 16,7 ms (F3)

  - Causa (trace dos quadros lentos, `scripts/auditoria/bench/trace.ts`): `makeMonster` (12–15% do quadro lento) criava
    barra de vida e três estrelas de atordoado que a maioria dos monstros nunca mostra, e `glyph7` (8–10%) criava um
    canvas e uma textura por letra e cor no meio da luta.
  - A barra e as estrelas nascem quando aparecem. As letras de uma cor saem de uma folha só, desenhada de uma vez.
  - A/B de pico, CPU 4×, base `1503936`, mediana de 3 (1% pior): 1440 de 18,7 para 15,2 ms (base 12,6); 360 de 19,6
    para 16,3 ms (base 11,7). Média 3,1 e 3,3 ms (base 4,4). A distância que sobra para a base é do que a arena passou a
    desenhar. O quadro mais longo segue em ~40 ms (base ~22): não investigado.
- 2026-12-12 — **1º item no 4º abate do Pátio** (`zones.json → z1.firstItem`: peça Comum de armadura para um espaço vazio,
  uma vez por herói; a peça garantida do fim do mapa continua). — Reauditoria N3. Causa do atraso: a "Horda maior"
  (`c7b099b3`) baixou o loot do comum para 60%. Os 34 s de antes eram a semente 12345 (a mediana de 60 sementes era
  93 s); o sorteio sozinho não garante o prazo, e não havia campo de dado para isso.
- **Equipamento em tela baixa: o palco tem altura mínima e a bolsa rola por dentro (2026-12-12, F10, reauditoria N1)**:
  a bolsa era `auto` na grade da janela e levava a altura toda. Em 1024×768 o boneco ficava com 92 px e Dano por segundo
  e Defesa atrás da bolsa. Agora o palco nunca fica abaixo de um boneco de 325 px, onde cada espaço de peça tem 44 px
  (o alvo do arrasto). A bolsa fica com o que sobra e a grade rola por dentro. Abaixo de uns 635 px de altura, a bolsa
  guarda 226 px (duas fileiras, a fornalha e o ouro inteiros) e o boneco cede. A dica da bolsa quebra em duas linhas no
  vão entre as abas e os filtros, em vez de empurrar os filtros para outra fileira: assim, em 1366×768, as 60 vagas
  seguem à vista sem rolar (teste do usuário P0 1c). Em 1440×900 nada muda.
  - Com um aviso na faixa embaixo da janela (uns 60 px, até 15 s), o corpo encolhe pelo mesmo caminho: em 1366×657 o
    boneco cai para 277 px enquanto o aviso está na tela. Fica assim: o aviso é passageiro, e a bolsa e a fornalha
    continuam inteiras.
- **Em pé, o aviso e o balão do guia ficam na linha da sala, entre a arena e a caixa do mapa (2026-12-12, F10,
  reauditoria N4)**: substitui o lugar de 2026-12-11, logo acima do menu. Lá, eles cobriam os espaços de skill e a poção
  na primeira tela de quem testa no celular. Continuam fora da arena (a decisão de 2026-12-11). É o lugar que a
  reauditoria sugeriu.
  - A borda de baixo do aviso fica na borda de baixo da linha da sala (`--arena-h` + 50 px). Enquanto um deles está à
    vista, o nome da área e a linha da sala somem (`visibility`: o lugar fica, e nem a arena nem a caixa mudam). O
    objetivo, o prêmio e a meta do mapa seguem à vista logo abaixo: o aviso é comum no fim do mapa, justo quando o
    objetivo novo aparece.
  - A linha da sala tem 32 px no mínimo. Com 26 px, o aviso de duas linhas passava dela e cortava o objetivo.
  - Tentativas descartadas: logo acima da barra, a borda cortava a linha da sala ao meio e o texto aparecia atrás do
    balão; esconder a faixa inteira tirava o objetivo de vista no fim do mapa.
  - O balão aberto leva "Já conheço ARPG" na linha do título, para ficar mais baixo.
  - A marca do guia recolhido vai para o canto de cima à direita: no canto da barra, com 44 px de dedo, ela cobria a
    poção.

## 2026-12-13: publicação no GitHub Pages (F3)

  - `pages.yml` separado do `ci.yml`: publica o `dist` a cada push no `master`, sem esperar os testes (o `build` já checa
    tipos e orçamento). O usuário faz o push e liga a fonte "GitHub Actions"; passo a passo em `docs/PUBLICAR.md`.
  - `scripts/playtest/subcaminho.ts` confere o build em `/idlerpg/`. O jogo já usava caminhos relativos (`base: './'`).
- 2026-12-13 — **Tensão: golpes avisados ×2** (`mult` de `kinds[].moves`, `bosses[]` e `circleRules.json`; 35 valores), com
  o salto do cavaleiro em ×3,1 e não 3,4. — Achado D8: 0,01 susto por mapa. Agora 0,11 parado e 0,10 ativo (vida abaixo de
  35%; 6 h), mortes em conteúdo vencido até 0,4/h no `balance` (sementes 1 e 3), no máximo 1 morte por herói na 1ª hora e
  nunca no Pátio. ×2,25 passava o Martelo de 1 morte/h; somar elite, raro e chefe mais fortes matava repetido na 1ª hora; o
  salto do cavaleiro é a maior fonte de susto e de morte. Margem pequena: o susto do ativo está no piso (0,10) e, nas
  sementes 5 e 7, o Martelo chega a 1,4 morte/h. Trava em `tests/sim/tension.test.ts`; medida em `scripts/auditoria/tensao.ts`.

- **2026-12-13 — README com o ápice do jogo: gravado em tempo real, WebP montado à mão (F8).**
  - **Modo de desenvolvimento, não `?test=1`.** O modo de teste congela a animação dos sprites e desliga a
    interpolação, o tremor, a pausa de impacto, a câmera lenta e as faíscas, então a captura sairia parada. O
    laboratório de Opções e os comandos do worker (os mesmos da interface) levam ao fim do jogo, e nada é desenhado por
    fora. O README avisa que a heroína subiu de nível pelo laboratório.
  - **Sem dependência nova nem ffmpeg.** Cada quadro sai do codificador WebP do canvas do Chromium (o do Playwright, que
    o projeto já usa), e `scripts/readme/webp.ts` monta o contêiner animado: VP8X, ANIM e um ANMF por quadro, só com o
    retângulo que mudou.
  - **Com perda nas cenas da arena.** Sem perda, o tremor e o fogo mudam quase todos os pixels, e 5 s de horda passam
    de 17 MB. A qualidade é por cena: 0,8 onde há piso escuro e 0,7 a 0,75 onde o fogo e a luz dominam. A abertura,
    quase parada, vai sem perda.
  - **800×450 em escala 1:1**, a largura da coluna do README no GitHub. O close da subida de nível é 400×225 ampliado 2×
    por vizinho mais próximo, e o README diz isso.
  - **A tela de Talentos sai sem a faixa "A árvore dá".** Em 1440×900, com um ramo cheio, a primeira linha da faixa
    aparece cortada e não dá para rolar até ela: `.tal-soma` tem `align-items: center` com `overflow-y: auto`.
    O defeito foi relatado à coordenação; a correção não cabe nesta tarefa.
- **2026-12-13 — "A árvore dá" rola até a primeira linha (F10c).** `.tal-soma` com `align-items: safe center`: com um ramo
  cheio a lista passa dos 120 px, e centrada a 1ª linha saía por cima, fora da rolagem. Mantida a altura (o centro da tela
  é a árvore); a faixa rola. Teste `tests/browser/tal-soma.test.tsx` (1440, 1366, 360).

## 2026-12-13: "BLQ" sob o dano recebido (F3)

  - O quadro da cadeia no README parecia ter letra sem glifo ("?32"): era "BLQ" com o "32" de outro golpe por cima, na
    mesma altura. A folha de letras tem todos os caracteres.
  - "BLQ"/"ESQ" ficam uma linha acima do dano recebido (com folga para a subida dele), a cura ao lado direito da
    heroína, e os números dos monstros desviam da cura (`render/numbers.ts`; `tests/browser/numeros-heroina.test.ts`).

## 2026-12-13: cura e palavras ao lado da heroína sem borrão (F3, achados da F8)

  - Curas com até 0,4 s entre si somam no mesmo número (`HEAL_MERGE`).
  - Cura (à direita) e "BLQ"/"ESQ" (à esquerda, na altura do dano; troca a linha de cima do registro anterior, que subia
    até o contador) procuram lugar livre: fora dos números vivos, da coluna do dano dela, do contador de abates e do selo
    "×N". Os números dos monstros que chegam depois também desviam delas.

## 2026-12-13: README regravado a 16 quadros por segundo (F8)

  - O screencast do Chromium entrega os quadros em rajadas de uns seis, com horários a 1–3 ms um do outro, e depois um
    vão de ~120 ms; os quadros de uma rajada são momentos diferentes do jogo. O filtro antigo (um quadro a cada
    1000/fps − 4 ms) guardava um por rajada, e as tomadas saíam a 8–12 por segundo. `scripts/readme/tempo.ts` espalha cada
    rajada até o começo da seguinte e escolhe o quadro mais perto de cada ponto de uma grade regular; as cenas guardam
    16 por segundo (`tests/scripts/readmeTempo.test.ts`, 14 testes).
  - Clipes da arena a q 0,7 (horda) e 0,65 (chefe, drop, cadeia): com o dobro de quadros, q 0,8 passava dos 15 MB.
    Ampliados, os números e o piso ficam iguais ao original (diferença média de 3 a 4 por canal); a 0,6 as faíscas miúdas
    do Redemoinho somem.
  - Cada laço de 3 s foi escolhido quadro a quadro para fugir dos números de dano que o jogo ainda empilha (decisão da
    coordenação: entregar já e regravar quando a correção da F3 entrar). Ficam dentro dos laços: na cadeia, o crítico
    "2937!" cobre metade do "7412" ao surgir (2 quadros, 0,12 s); no chefe, um "1567" sumindo encosta no "1791" (1 quadro).
  - A cena do drop esvazia a bolsa a cada 20 s enquanto espera: com a bolsa cheia, um Primoroso que não é melhoria é
    vendido na hora, sem efeito de drop (`receiveItem`), e a bolsa enche em uns 80 s (7 Primorosos no primeiro minuto e
    meio, nenhum nos 160 s seguintes); por isso a cena não veio em duas gravações seguidas. A venda é peça a peça: a venda
    em lote mostra um aviso no alto da sala (y 133 a 177 em 1920×1080), dentro da área gravada.
## 2026-12-13: número novo nasce fora do caminho dos outros (F3, achado da F8)

  - O lugar livre considera a vida toda de cada número (subida, crítico a 1,8× ao surgir) e uma folga de 2 px; vale
    também para o dano recebido, a cura e as palavras (`numbersCollide`, `placeNumber`). Quase apagado (últimos 10% da
    vida) não conta.
  - O número vai no máximo uma largura de lado e duas alturas acima: mais longe não lia como do alvo. Sem lugar, soma num
    número novo do mesmo grupo por perto (`roomMerge`); sem ninguém, o golpe comum fica sem número e o crítico e o dano
    nela aparecem três alturas acima.
## 2026-12-13: roadmap público em /idlerpg/roadmap/ (F8)

  - Página estática em `public/roadmap/index.html`, HTML e CSS à mão e sem script: o Vite copia `public/` para `dist/` e
    o Pages publica junto com o jogo. As fontes (Jacquard 12, Alegreya, Alegreya SC) e a arte (cena da abertura, janela,
    célula, botão de brasa) são cópias de `src/assets` dentro da pasta, porque os arquivos do build do jogo têm hash no
    nome. `tests/scripts/roadmap.test.ts` falha se uma cópia ficar diferente da original.
  - Desenho, uma trilha de braseiros: em telas de 1100 px ou mais o trilho de ferro desce do braseiro da cena da abertura
    (em 2×). "Agora" é o braseiro aceso com o trilho em brasa; as etapas seguintes mostram só a bacia, mais cinza quanto
    mais longe, e o trilho fica tracejado da Fase 2 para a 3. A moldura diz o quanto aquilo é certo: janela de ferro no
    que já se joga, célula no que está decidido, só um traço tracejado na Fase 3. Abaixo de 1100 px a cena fica em 1× e
    o braseiro vai ao lado do título de cada etapa.
  - Texto sem datas, no glossário do jogo e sem nada interno; o teste procura nomes de outros jogos, anos e meses,
    frentes, hashes e ferramentas. Conferido no código: as doenças na heroína e o Antídoto já estão no jogo, então entram
    em "Agora" e não na Fase 1.
  - Orçamento: a pasta `roadmap/` é uma parte própria do relatório (124 KB). Fica fora do download inicial, porque o
    jogo nunca a baixa, e dentro do total de 6 MB, que mede tudo o que vai publicado.
  - `scripts/playtest/subcaminho.ts` serve como o Pages: pasta sem barra vai com 301 para a mesma com barra, e pasta
    com barra serve o index.html. O roadmap é aberto em 1440, 1024, 768 e 360 px, e `--roadmap` roda só essa parte.
  - **"Agora" só com o que o testador vê (2026-12-13, pedido da coordenação)**: medido com
    `docs/auditoria/2026-12-13-roadmap/alcance.ts` (limite de 2 zonas, personas parado e ativo, 8 sementes, 3 h; saídas
    `alcance-*.txt` ao lado). Os Círculos abrem aos 15–19 min, mas a heroína está no I–II com 1 h, no III–IV com 2 h e no
    V com 3 h. Doença na heroína (7 de 8 sementes na 1ª hora), Abrasado (6 de 8; todas até 67 min), Mercador Errante
    (7 de 8; todas até 63 min), Crisol (quem joga ativo, 6 de 8; todas até 70 min) e o Covil (52–108 min) aparecem nas
    primeiras horas. O teto do rank de skill a 3 h é 6–7 (nível 23–26; sem os itens, o rank 10 pede o nível 36). Mudou: "Círculos
    Infernais I a X" virou "em umas três horas se chega ao Círculo V", "até o rank 10" virou "o rank sobe com os níveis",
    e os dez Círculos nas cinco zonas ficam na Fase 1. O teste da página falha se o "Agora" citar uma zona além de
    `flags.json → content.zoneLimit`.
- 2026-12-14 (coordenação, respostas do usuário): **ouro** sem destino fica para depois da versão de teste ("Deixar para depois"; a Oferenda à Brasa precisa de esqueleto); **medir os testadores** não precisa agora ("Não precisa agora"); **abertura** entra direto na arena quando há um herói só ("Entrar direto"; F8); **baú** fica como está (o Baú da Era já existe: "deixa assim"); **Mapas**: direção A, Degraus do poço, e ir para um Círculo que a build não passa continua possível, com aviso de risco (pergunta do usuário: "se a build não passar tem a opção de tentar?"); **aviso de modo de jogo** aprovado como no esqueleto, com as recomendações da F10b.
- **Poço dos Círculos em degraus (2026-12-14, F10c, pedido do usuário):** "ao selecionar o piso fica bugado a seleção" e
  "tenta melhorar a UI/UX desse poço, nao ficou legal!". O usuário escolheu a direção A do esqueleto
  (`docs/auditoria/2026-12-14-mapas/prototipo-poco/`): dez degraus que estreitam para baixo, um `button role="radio"`
  por Círculo, com o número, o nível, o ícone e o nome da regra e o estado da build. A direção B (anéis afastados) ainda
  deixava a frente de um anel passar por cima dos de baixo, e no celular virava botões. Os anéis de antes se cobriam e o
  clique escolhia outro Círculo. Cada estado tem sua cor (brasa onde a heroína está, dourado no escolhido, bronze com o
  mouse, ciano no foco), e nenhuma apaga a outra. O ícone de cada regra (`RULE_GLYPH` em `maps.tsx`) é apresentação, não
  número de jogo. Grupos de abas e rádios feitos à mão usam `src/ui/roving.ts` (setas que dão a volta, Home, End, uma
  parada de Tab).
- 2026-12-14 (F8, abertura; decisão do usuário: "Entrar direto"): abrir o jogo com um herói só leva direto à arena; sem
    herói, a abertura da primeira vez (criação); com dois ou mais, a abertura com a lista, para escolher quem joga. A
    decisão sai uma vez, do primeiro estado do worker, que já chega com o save carregado (`openTitleOnFirstState` em
    `src/ui/title.ts`): o jogo não pisca antes da abertura, e restaurar um save da quarentena depois não abre a abertura
    de novo. Caminho de volta com um herói: Opções → "Heróis da Era" → "Ir para a abertura" (é dali que se cria o segundo
    herói). O modo de teste (`?test=1`) continua indo direto ao jogo; a trava de aba vem antes de tudo, como antes; sem
    herói ativo (save apagado, herói excluído) o App mostra a abertura, como antes.

## 2026-12-14: "Como você quer jogar?" no jogo (F10b; esqueleto aprovado pelo usuário como está)

Pedido do usuário: "ao início colocar um aviso se quer que o jogo jogue sozinho ou o player mexe, aparecer algumas vezes o
aviso falando que pode ser alterado nas opções e a opção de não exibir novamente a msg". Proposta em
`docs/propostas/aviso-modo-de-jogo.md`, esqueleto em `docs/esqueletos/aviso-modo-de-jogo.html`. As quatro perguntas em
aberto foram respondidas com as recomendações da proposta:
1. A pergunta não diz quantas vezes é preciso fazer cada tarefa para liberar a automação; isso fica só no guia.
2. Com "Eu cuido", as automações continuam ligando sozinhas depois de 2 mapas parado (`idleAuto`, como antes).
3. Herói novo herda o modo da conta e mostra o lembrete (sem gastar uma das sessões contadas).
4. "Sozinha" liga tudo: equipar, pontos, forja, Coração e compras.

- O modo é da conta (`onboarding.playStyle`: `auto`, `manual`, `undecided` ou nulo; `onboarding.playNotice`: `shown`,
  `never`), porque `settings` e `onboarding` já são da conta inteira. Save 23; a migração põe `manual` em quem já tem
  herói (já joga do jeito de hoje; nada liga sozinho) e nulo na conta vazia (ganha a pergunta). Os saves de dev são
  descartáveis, mas a migração é de uma linha e evita a pergunta para quem já está no meio do jogo.
- Comandos `playStyle { mode }` e `playStyleNotice { never, dismiss }` (zod no protocolo). Números em
  `onboarding.json → playStyle`: `reminders` (3 sessões com o lembrete) e `autoSkipSteps` (`equip`, `attrs`: os passos do
  guia que a heroína faz sozinha ficam dados por feitos ao escolher "Sozinha" na pergunta).
- "Decidir depois" (e Esc) só vale enquanto nada foi escolhido; joga como "eu cuido". Quem não responde e deixa 2 mapas
  correrem sem comando cai na regra de sempre (`noteIdleMap`), que agora também marca o modo como `auto`.
- A pergunta substitui a dica de boas-vindas (`tip.start`) e segura o balão do guia até a resposta; quem toca em "Já
  conheço ARPG" não é perguntado e continua vendo a boas-vindas no herói novo.
- O lembrete conta no início da sessão (`Game.startSession`, chamado pelo worker no `init`), até 3; "Não mostrar de novo"
  vale para a conta, e Opções → Automações tem a chave "Lembrete do modo de jogo" para religar.
- Em Opções, "Modo de jogo" é um `Choice` de duas opções: "Sozinha" liga e libera as cinco; "Eu cuido" desliga as cinco e
  as deixa liberadas. Chaves misturadas aparecem como "Do seu jeito: N de 5 ligadas", sem opção marcada. O `Choice` do
  kit dá o Tab à primeira opção quando nenhuma está marcada (antes o grupo ficava fora do teclado).
- "Sozinha" veste as melhorias e põe os pontos na hora (`equipUpgrades` + `suggestAllocation` no comando), sem esperar o
  fim do mapa: nas capturas o aviso dizia "Pronto: a heroína veste as melhorias" com o botão "Equipar melhorias 1"
  ainda aceso. A espera de um mapa da distribuição automática existe para dar tempo ao jogador; aqui ele já decidiu.
- Lugar na tela: na pilha de avisos (`Toasts`, como primeiro filho), no alto e no meio deitado. Em tela deitada baixa ou
  estreita (até 820 px de altura ou 1180 de largura: 1366×768, 1280×720, 1024×768) a pergunta usa o arranjo de em pé
  (uma coluna, ícone de 48 px, sem a linha de abertura): com duas colunas ela descia além do centro da arena (376 px com
  o centro em 360 a 1280×720; 425 com 384 a 1024×768). Em pé, a pergunta desce sobre a barra de skills até a linha do
  ouro, como no esqueleto aprovado (acima da barra o topo caía no centro da arena, onde a câmera põe a heroína); o
  lembrete, baixo, desce só até o topo da barra de skills, cobrindo a faixa do objetivo inteira (sobrava uma linha dela).
  O teste de navegador mede o centro da arena em 1440, 1366, 1280, 1024 e 360.
- `onboarding.json → playStyle.autoSkipSteps` só aceita ids que existem em `steps` (refine no schema).
- `scripts/playtest/jornada.ts`: o jogador guiado responde "Eu cuido"; o passivo não responde (cai no `idleAuto`).
- **Botão de ir dos Mapas fora da rolagem (2026-12-14, F10c, pedido da coordenação: "nada pode ficar coberto, mesmo com
  rolagem"):** o destino rola por dentro (`.mp-destino-corpo`) e o botão fica embaixo dele, não mais preso no pé por cima
  do conteúdo. Quando sobra conteúdo, aparecem a barra fina e uma sombra de brasa no pé. Textos não se cortam com
  reticências nos Mapas. A nota do Covil quebra a linha e ficou mais curta, para caber numa linha no computador sem
  apertar o destino.

## 2026-12-14: "Sozinha" e o botão "Equipar melhorias" no meio do mapa (F10b, achado da coordenação)

Na captura do lembrete, "a heroína joga sozinha" aparecia com o botão verde "Equipar melhorias 1" aceso no meio do mapa,
porque a automação veste no fim do mapa. Para quem escolheu "Sozinha", isso dizia o contrário do aviso.
- Ajuste na UI, não na regra: com a automação de equipar ligada, o botão vira uma plaqueta discreta (pedra, sem o verde e
  sem o brilho) com "Veste no fim do mapa" e o número; o clique continua vestindo na hora ("clique para vestir agora"
  vai no nome do botão para o leitor de tela). É o mesmo texto da automação em Opções ("No fim de cada mapa, veste o que
  for melhor"). Uma frase a mais dentro da lista das peças foi tentada e saiu: a linha extra tirava a lista da tela no
  arranjo baixo (1366×641, 844×390; `tests/browser/layout.test.tsx` pegou).
- Descartado: vestir ao cair o item. Mudaria a força da heroína no meio do mapa, os números do simulador (que joga com
  as automações ligadas) e o texto da automação; o pedido era o menor ajuste.
- Quem diz se a automação está agindo é o worker: `StateSnapshot.upgradesAuto` (`Game.autoOn('autoEquip')`: liberada e
  ligada). Testes: `tests/ui/frame.test.tsx` (UpgradeButton com "Sozinha" e com "Eu cuido"), `tests/browser/modo-jogo.test.tsx`
  (1440 e 360: texto, sem brilho, recebe o clique, lista dentro da tela).


## 2026-12-14: comparação lado a lado e o "melhor" que olha a build (F10, proposta, nada mudou no jogo)

  - Pedido do usuário: "nem sempre é melhor pra build específica". Diagnóstico em `docs/propostas/comparar-itens.md`:
    o "melhor" (seta verde, "▲ Melhor" e a troca automática) usa só o DPS da vaga principal contra alvo sem resistência e
    a vida efetiva com 50% físico e 50% elemental. Fora da conta: resistência dos monstros, penetração, o dano que a zona
    bate, as outras skills da barra, o sustento e o cadeado. Cinco casos medidos com o simulador
    (`docs/propostas/comparar-itens/casos.ts`): o jogo diz "melhor" e troca sozinho, e a build piora.
  - Proposta, à espera do usuário: o worker conta o DPS de cada skill da barra e a vida efetiva contra a zona, com o
    sustento; a troca automática ganha vetos (cadeado, resistência abaixo do check, skill perdendo mais de 3%, Defesa
    contra a zona perdendo mais de 2%, recuperação perdendo mais de 15%; limites em `config.json → compare`); a
    comparação detalhada sai por um comando `compareItem`, sob pedido, para a bolsa não pagar a conta a cada snapshot.
  - Esqueleto clicável em `docs/esqueletos/comparar-itens.html` (montado por `montar.cjs` a partir de `modelo.html` e de
    `dados.json`, que `dados.ts` mede numa heroína só). No mouse a comparação ocupa a área da heroína, sem cobrir a bolsa
    nem os três números; no toque e em 360 px é uma folha embaixo, com as ações presas no fim. O cadeado fica na peça
    vestida, porque é ela que a troca automática tiraria.

## 2026-12-14: comparação de itens no jogo (F10, aprovada)

- Usuário: "Aprovar" e, para o cadeado, "Na peça vestida". Feito como no esqueleto (`docs/esqueletos/comparar-itens.html`).
- A conta é do worker (`src/sim/compare.ts`): o DPS de cada skill da barra contra as famílias de monstros da zona (a
  resistência deles menos a sua penetração, e a redução de dano) e contra o chefe (`bossDamageMult × (1 + bossMore)`);
  a vida efetiva contra a mistura de dano que a zona bate, somando as poções e a recuperação de uma luta de
  `fightSeconds` (30 s): regeneração, roubo de vida × DPS na zona e vida por abate × abates por segundo.
- "Melhor": a mudança de DPS, média pela posição na barra (`skillWeights` 1; 0,5; 0,5; 0,5) com o chefe pesando
  `bossWeight` (0,25), passa de `betterMin` (0,5%) e não há veto. Vetos (`config.json → compare`, zod em `schemas.ts`):
  a peça vestida travada; uma skill perdendo mais de 3% (na zona ou no chefe); a Defesa contra a zona perdendo mais de
  2%; a recuperação perdendo mais de 15% quando o que se perde numa luta passa de 3% da vida; uma resistência caindo
  abaixo do que a zona (ou a próxima) pede. A seta verde e a troca automática só com "melhor" sem veto; com ganho e veto,
  a gema de alerta ("Parece melhor, mas piora a sua build aqui").
- O cadeado vale na troca automática: a peça vestida travada (e a Abrasada) não sai, e a lista de trocas pula a vaga.
- `compareItem` só existe em tempo de execução (não vai para o save, que continua 23): a tela pede a comparação de uma
  peça e o snapshot traz `compare` pronto (veredito, vetos, linhas, skills, o que a troca automática faz e onde). A peça
  que já saiu da bolsa fecha a comparação sem aviso (a tela pode pedir um quadro atrasado).
- Medido (`npm run personas`, primeira hora, 8 sementes): parado nível 13,5 → 12,9, mapas 29,8 → 31,0, 0 mortes; ativo
  nível 13,9 → 13,4, mapas 30,1 → 31,8. `npm run balance -- 10 1 all versao` e a semente 3: horas até o nível 30 iguais
  dentro do ruído (±0,2 h). Sonda: 129 trocas antigas recusadas (defesa 63, skill 50, ganho abaixo do mínimo 47,
  recuperação 13). Os limites ficam.
- Golden atualizado de propósito (`tests/sim/__snapshots__/game.test.ts.snap`, semente 2024, 10 min): a troca
  automática recusa peças que pioram a build, e a bolsa guarda 10 peças em vez de 12, com 457 abates em vez de 469.
- `tests/sim/bagFull.test.ts`: a heroína do teste veste tudo antes (`wearAll`); nua, cada peça comum era melhoria, o
  filtro guardava a bolsa inteira e o teste media outra coisa.
- Tela (`src/ui/panels/compare.tsx`; CSS com prefixo `cmp-`, porque `.comparar` já é das cartas): no mouse, passar abre
  a prévia na área reservada acima da bolsa (sem mexer nela, inerte, sem ações); clicar fixa (cresce por cima do alto da
  bolsa até caber, com as ações); Esc, × ou clicar fora fecha, e o foco volta para a peça. Sem mouse (`canHover()` falso,
  o que inclui `.retrato`) é uma folha embaixo, modal, com fundo e as ações no fim. Marcando para vender, a peça da bolsa
  mostra a carta pequena (o painel grande piscaria a cada clique).
- Em 360 px, com dano de três algarismos, a coluna do chefe saía da folha e o nome ao lado do ícone partia
  ("Saqueado/r"): no contêiner de até 420 px a diferença desce para baixo do valor e o nome usa a largura toda da
  coluna. O teste de navegador joga 20 minutos antes, usa os nomes mais longos e confere que nenhuma palavra parte.
- A compactação do computador baixo vale até 800 px de altura (era 760): 1024 × 768 e 1366 × 768, as telas baixas mais
  comuns, ficavam de fora e a fixa rolava 26 px. No teste de navegador os anéis têm semente fixa: sem ela a semente vinha
  do contador do arquivo, e o anel (e a altura do painel) mudava com os testes que rodaram antes.
- Em aberto: em 1024 × 768, com um anel de muitos afixos, quatro skills e três motivos no veredito, a comparação fixa
  ainda rola um pouco por dentro (as ações ficam à vista).

## 2026-12-14: comparação, ajustes depois das capturas (F10)

- Um fechar por nível. A comparação fixa no computador fecha com "Fechar" no pé, junto das ações e dentro da moldura,
  com a tecla escrita (Esc, `aria-keyshortcuts`), como o "Sair" do modo de marcar. O × no canto dela ficava logo abaixo do
  × da janela e, em 1440, por cima da moldura. A folha (em pé) mantém o × no alto: o × da janela fica atrás do fundo.
- Os dois cadeados dizem de que peça são. O da vestida: "Travar o vestido" com o espaço embaixo ("no Anel I") e a figura
  da peça (metade exata) com o cadeado no canto. O da fileira de ícones: "Travar a da bolsa" (o leitor de tela lê "Travar
  a peça da bolsa"). Só na comparação; a carta pequena continua com "Travar".
- Fixa, os ícones das ações mostram o nome embaixo também no computador: só ao passar o mouse, a captura mostrava ícones
  e números soltos. "Desmanchar" ganhou hífen opcional (`Desman\u00adchar`): na folha de 360 a palavra não cabia na
  coluna de 63 px e vazava pela borda; agora quebra em "Desman-/char" quando falta lugar e fica inteira quando cabe.
- Em 360 a peça do cabeçalho fica no tamanho dela (44 px): reduzida a 32, ficava em 0,73× e borrava. O teste de navegador
  confere a escala de toda arte do painel (metade exata ou inteira), menos os ícones de ação, que são do kit.
- Não feito (não é barato): em 1024 × 768 o caso real "parece melhor, mas piora" tem 591 px de conteúdo para 452 de corpo
  (139 rolam por dentro; em 1440 cabe). A altura vem das quebras de linha em duas colunas de ~400 px (a linha da zona em
  3 linhas, os nomes das skills em 2, os afixos); caber pede outro arranjo nessa largura (abas, ou colunas que
  recolhem), uma decisão de desenho. As ações ficam sempre à vista.
- Achado de passagem, fora desta frente: os ícones de ação do kit (`.acao-ic img { max-height: 36px }`, os mesmos da
  carta em todas as janelas) desenham o ouro (44 × 39) a 0,92× e a bigorna (44 × 42) a 0,86×.

## 2026-12-14: comparação no computador baixo em abas; ícones das ações no tamanho nativo (F10)

- Pedido da coordenação, aprovado pelo usuário ("Sim, corrigir"). No computador baixo (até 800 px de altura, mais de 900
  de largura: 1024 × 768, 1366 × 768, 1280 × 720) a comparação fixa mantém o veredito e as ações, e o meio vira duas abas:
  "Peças" (as duas peças lado a lado) e "Na sua build" (as skills e o "Para aguentar", lado a lado). As abas são o `Choice`
  do kit (setas e Tab, foco à vista). A aba de partida é a de que o veredito fala: "Na sua build" quando a build veta
  (skill, defesa, recuperação, resistência); "Peças" quando nada veta ou só o cadeado da vestida. A aba escolhida vale
  para a peça (trocar de anel a mantém); outra peça volta à aba do veredito. Em 1440 e em pé o arranjo não muda; a folha
  não tem abas.
- As duas abas ficam na mesma casa da grade, e a fechada fica escondida sem sair do arranjo (`visibility`). A fixa tem a
  altura da maior e trocar de aba não mexe nas ações: com `display: none` a fileira das ações subia 99 px no anel das
  capturas em 1024 × 768.
- No computador (largo e baixo) a caixa da troca automática fecha a parte da build, e a nota do cadeado fica embaixo de
  Equipar e Travar, ao lado dos ícones. A troca automática é decidida pela build. Na tela larga a coluna da build tinha
  lugar sobrando e a das peças rolava 29 px no caso difícil; a nota numa linha só dela gastava 24 px. Na folha as duas
  ficam como eram.
- O caso difícil do teste de navegador (`hardRingsGame`) é o pior que o jogo faz com um anel: dois Primorosos vestidos com
  5 afixos de defesa e um Primoroso com 5 de ataque na bolsa, sem atributo em comum (11 linhas com o implícito), no tier
  que o ilvl 30 dá (T2), com dois vetos e as quatro skills. Ele cabe sem rolar em 1024 × 768, 1280 × 720, 1366 × 768 e
  1440 × 900. Para caber em 1280 × 720, no computador baixo a escolha do anel tem 44 px de altura e as linhas dos afixos
  entrelinha de 1,15.
- Medido no jogo (o anel "parece melhor, mas piora" das capturas): rolava 139 px em 1024 × 768. Agora rola 0 nas duas abas
  em 1024 × 768 e 1366 × 768, e 0 em 1440 × 900. Com o texto maior (tamanho do texto nas Opções) pode faltar lugar: aí só
  a aba aberta rola, com o veredito e as ações à vista.
- Ícones das ações da peça (kit, `.acao-ic`) no tamanho nativo. O teto de 36 px desenhava o ouro (44 × 39) a 0,92× e a
  bigorna (44 × 42) a 0,86× em toda janela que os usa. A fileira do ícone tem 42 px (a bigorna, o mais alto) e o botão
  cresce com ela. O cadeado fica em 16 px (1×), porque a 2× misturaria densidades de pixel; o baú segue pela metade exata
  (64 → 32).
- O teste de escala inteira do navegador agora inclui esses ícones:
  - na comparação fixa, em 1440, 1366, 1280 e 1024;
  - na folha, em 360, 412 e 768;
  - na carta da peça vestida e na do baú, em 1440, 1024, 360 e 768.
- Instável, fora desta frente: `tests/browser/manchas.test.ts` ("pico: a horda caindo em levas…", máquina carregada)
  falhou uma vez no test:all e passa sozinho (7 de 7). Não toca na interface.
