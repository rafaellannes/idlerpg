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
