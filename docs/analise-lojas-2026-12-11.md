# Análise: Windows, lojas (Steam, itch.io, Play Store, App Store) e o mercado da Steam

Data: 2026-12-11. Pedido do usuário: "analise para o futuro sobre port para windows e colocar nas lojas, steam itchi.io e se
daria para usar o mercado da steam", "assim como play store e etc". Só análise; nada disto entra na Fase 1.
Complementa `docs/analise-online-2026-12-11.md` (Era Online, Feira, Balcão, servidor em Node/TS).

## 1. Ponto de partida: o jogo já está quase pronto para empacotar

O que o projeto já faz a favor (regras do `CLAUDE.md` e da skill `browser-platform`):

- Bundle estático com caminhos relativos (`base: './'`), sem CDN, fontes e arte dentro do pacote.
- Simulação num Web Worker, determinística, sem servidor.
- Save em IndexedDB, que funciona igual dentro de Electron, Tauri, WebView2 e das WebViews do celular.
- PWA com cache do app inteiro: o jogo abre sem internet depois da primeira carga.

O que falta, para qualquer loja:

| Falta | Por quê | Tamanho |
| --- | --- | --- |
| Interface de plataforma (`src/platform/`): conquistas, nuvem, presença, compra, abrir link | Steam, celular e navegador fazem cada coisa de um jeito; a simulação não pode saber em qual roda | pequeno |
| Exportar e importar o save como arquivo | Steam Cloud sincroniza arquivos, não IndexedDB; também protege o jogador que troca de PC | pequeno |
| Navegação por controle (gamepad) em todas as telas | Steam Deck e "joga no sofá"; hoje tudo é mouse e toque | médio a grande |
| Texto legível em 1280×800 a 7" | Steam Deck | pequeno (o layout já cobre 360–1440) |
| Divulgar o uso de IA na arte e no som | Steam exige o formulário de conteúdo gerado por IA (arte do PixelLab e do FLUX; música, se vier do ACE-Step) | formulário |
| Conferir se o nome "Oathbrand" está livre (marca registrada) | antes de abrir qualquer página de loja | pesquisa |

## 2. Windows (e Linux/Mac de brinde)

Duas opções sérias para embrulhar o bundle:

| | Electron | Tauri 2 |
| --- | --- | --- |
| Tamanho do instalador | ~85–120 MB (leva o Chromium) | ~3–10 MB (usa o WebView2 do Windows) |
| Mesmo motor em todos os PCs | sim (Chromium fixo, a vitrine e os testes de navegador já rodam em Chromium) | não (WebView2 no Windows, WebKit no Mac e Linux) |
| Steamworks | `steamworks.js` pronto (conquistas, nuvem, presença, overlay) | precisa escrever a ponte em Rust; há relatos de que o overlay da Steam não aparece sobre o WebView2 |
| Linux e Steam Deck | AppImage, roda bem no Proton ou nativo | depende do WebKitGTK, que é mais lento com WebGL |

**Recomendação: Electron para a versão Steam.** O jogo é pequeno, o tamanho a mais não pesa numa loja de jogos, e o motor
fixo é o mesmo que os testes de navegador já checam. Tauri só se um dia o tamanho do download importar mais que o overlay.

Cuidados no Electron: `contextIsolation` ligado, sem `nodeIntegration` na página, a ponte da Steam só pelo `preload` com
poucas funções (a interface de plataforma), e o save também copiado para um arquivo na pasta do usuário (Steam Cloud).

## 3. As lojas

| Loja | Como entra | Custo para publicar | Parte da loja | Observação |
| --- | --- | --- | --- | --- |
| **itch.io** | o próprio bundle HTML5 (jogar no navegador) + o instalador Electron para baixar | grátis | quem publica escolhe (o padrão é 10%, pode ser 0%) | ótimo para teste público cedo, devlogs e feedback; o jogo não usa SharedArrayBuffer, então roda no iframe sem ajuste; limite de ~1.000 arquivos no HTML5 (o build tem bem menos) |
| **Steam** | Electron + Steamworks | US$ 100 por jogo (recuperável depois de US$ 1.000 de receita) | 30% (25% acima de US$ 10 mi, 20% acima de US$ 50 mi) | página "Em breve" semanas antes para juntar listas de desejo; demo no Steam Next Fest; Acesso Antecipado combina com Eras; formulário de IA obrigatório |
| **Google Play** | Capacitor (o bundle vai dentro do app) ou TWA com Bubblewrap (o app abre o site) | US$ 25, uma vez | 15% no primeiro US$ 1 mi por ano | TWA exige o jogo hospedado num domínio próprio; Capacitor mantém tudo local e offline; venda de itens digitais obriga a cobrança do Google Play |
| **App Store (iPhone, iPad)** | Capacitor | US$ 99 por ano | 15% no programa de pequenas empresas | precisa de um Mac (ou máquina Mac na nuvem) para compilar; a regra 4.2 recusa "site embrulhado", mas um jogo completo e offline costuma passar; compras dentro do jogo só pela Apple |
| Microsoft Store | PWA pelo PWABuilder ou o Electron | grátis para pessoa física | 0% fora de compras da loja em apps (jogos: 12%) | entrada barata para Windows sem Steam |
| Epic, GOG | Electron | curadoria (precisa ser aceito) | Epic 12%, GOG 30% | depois de a Steam provar que o jogo vende |
| Portais de jogo no navegador (CrazyGames, Poki) | bundle HTML5 | grátis | receita de anúncios dividida | jogos idle vão bem nesses portais; exige o SDK deles e anúncio, o que pede decisão do usuário |

**Recomendação para o celular: Capacitor, um projeto só para Android e iOS.** O bundle vai dentro do app, então o jogo
continua 100% local, sem hospedagem e sem servidor, como manda a regra de plataforma do projeto. A TWA é mais simples,
mas depende de manter o jogo num domínio, o que é publicar na internet (decisão do usuário).

Atenção no celular: o jogo é idle, então o progresso offline (Fase 2) é o que o jogador de celular mais vê; o tempo real
só entra pelo driver, e no celular o app é suspenso em segundo plano, então o cálculo pelo `lastSeen` do save precisa
estar pronto antes da loja.

## 4. Dá para usar o mercado da Steam?

**Dá, mas só para coisas iguais entre si (materiais e cosméticos), não para itens craftados.**

### Como funciona

- O jogo declara os itens no **Steam Inventory Service** (as definições de item, "itemdefs"). Cada definição tem a
  marca `marketable`: se ligada, o item pode ser vendido no Mercado da Comunidade.
- Os itens nascem pela Web API (`AddItem`), chamada por um servidor nosso com a chave de publicador, ou por regras que a
  própria Steam roda (drop por tempo de jogo, receitas de troca definidas nas itemdefs). Nunca pelo cliente direto, que
  pode ser adulterado.
- Taxas na venda: 5% da Steam mais a taxa do jogo, que o publicador define (o costume é 10%). **A taxa do jogo é receita
  nossa em cada venda entre jogadores.**
- O jogador precisa de Steam Guard há 15 dias e de uma compra na Steam entre 7 dias e 1 ano atrás; itens novos têm uma
  carência antes de poderem ser vendidos. Uma parte dos jogadores nunca vai poder usar o mercado.
- Não achei um processo de aprovação da Valve para ligar o mercado num jogo novo; a documentação de parceiro (que pede
  conta Steamworks) precisa ser lida antes de prometer isso.

### Por que não serve para os itens craftados

O valor de um item nosso está nos afixos, nos percentis, na Têmpera e no histórico da forja. Na Steam:

- **Propriedades dinâmicas** (as que mudam, como afixos depois de uma reforja) **são apagadas quando o item é trocado**.
  Um machado perfeito vendido no mercado chegaria ao comprador sem os afixos.
- As marcas fixas ("tags") sobrevivem à troca, mas são sorteadas pela Steam na criação e não mudam depois; não guardam o
  resultado da forja.
- Contornar isso exige o item da Steam virar um "certificado" apontando para o registro no nosso servidor, e o servidor
  acompanhar o histórico de inventário (o id do item muda a cada troca). Funciona, mas é frágil e caro de manter.

Para itens craftados, o caminho continua sendo a **Feira própria** da análise online (o servidor reconfere o drop e cada
ação de forja pela simulação determinística, assinatura "Forjado por").

### O que caberia no mercado da Steam

- Materiais iguais entre si: Pedra de Ascensão, Martelo de Reforja, Óleo de Polimento, Cinza Arcana, Selos de Mapa.
- Cosméticos: aparência da arma, aura, moldura de retrato, Insígnia só visual.
- Cartas colecionáveis da Steam (as Steam Trading Cards, que a Valve libera para jogos com vendas suficientes) — custo
  quase zero para nós, receita da taxa de mercado.

### Riscos

- **Dinheiro de verdade**: o saldo da Steam não vira dinheiro, mas tem valor; isso atrai bots e venda fora do jogo. A
  economia do jogo passa a depender da defesa contra multicontas (já pensada para a Era Online).
- **Eras**: o que vai para o mercado não pode sumir no fim da Era. Só itens eternos (cosméticos, ou materiais da Crônica).
- **Caixas sorteadas**: nunca vender baús ou chaves que dão item comercializável ao acaso; é o que leis de alguns
  países (Bélgica, Países Baixos) tratam como aposta.
- **Só online**: o mercado da Steam exige o servidor da Era Online; o jogo solo e offline não pode criar itens
  vendáveis.
- **Lojas do celular**: Apple e Google exigem que compras digitais passem pelas cobranças delas. Itens da Steam ficam só
  na conta Steam; no celular, o mercado seria o nosso (Feira), com contas separadas por plataforma ou compras feitas
  sempre na loja de cada uma.

## 5. Ordem sugerida

1. **Agora, sem custo (Fase 1/2):** criar a interface de plataforma e exportar e importar o save em arquivo; ninguém
   escreve código de Steam dentro de `src/sim` ou `src/ui`.
2. **Teste público no itch.io** (grátis, poucos dias): o bundle HTML5 como está, quando a versão divertida estiver
   aprovada pelo usuário.
3. **Página "Em breve" na Steam** cedo (listas de desejo levam meses), depois a versão Electron com conquistas, nuvem e
   presença; controle e Steam Deck antes do lançamento; demo no Next Fest.
4. **Android pelo Capacitor**, depois iOS (precisa de Mac e da conta de US$ 99 por ano).
5. **Mercado da Steam** só na Fase 3, depois da Era Online e da Feira própria, e só para materiais e cosméticos.

## 6. Decisões que esperam o usuário

- Modelo de preço: jogo pago barato, grátis com cosméticos, ou demo + jogo pago (muda Steam, celular e o mercado).
- Qual loja primeiro (sugestão: itch.io para teste, Steam para lançamento).
- Celular com Capacitor (tudo local, sugerido) ou TWA (exige domínio e hospedagem).
- Conferir a marca "Oathbrand" antes de abrir página em loja.
- Se o mercado da Steam entra no plano da Fase 3, só com materiais e cosméticos.

## Fontes

- Steam, Community Market FAQ: https://help.steampowered.com/en/faqs/view/61F0-72B7-9A18-C70B
- Steamworks, ItemDef Schema (`marketable`): https://partner.steamgames.com/doc/features/inventory/schema
- Steamworks, Dynamic Properties (apagadas na troca): https://partner.steamgames.com/doc/features/inventory/dynamicproperties
- Steamworks, IInventoryService (`AddItem`): https://partner.steamgames.com/doc/webapi/IInventoryService
- Steamworks, Steam Direct (US$ 100): https://partner.steamgames.com/doc/gettingstarted/appfee
- Divisão de receita da Steam (fonte de terceiros): https://fungies.io/steam-revenue-share-explained/
- Overlay da Steam e WebView2: https://github.com/MicrosoftEdge/WebView2Feedback/discussions/4019
- steamworks.js e Tauri: https://www.github.com/ceifa/steamworks.js/issues/71
- Tauri e Electron em 2026: https://tech-insider.org/tauri-vs-electron-2026/
- itch.io, SharedArrayBuffer no HTML5: https://itch.io/t/2025776/sharedarraybuffer-enabled
- PWA no Google Play (Bubblewrap, TWA, cobrança): https://developers.google.com/codelabs/pwa-in-play

Números de Google Play, App Store, Microsoft Store, Epic e GOG vêm do conhecimento geral e devem ser conferidos nas
páginas oficiais antes de qualquer decisão de preço.
