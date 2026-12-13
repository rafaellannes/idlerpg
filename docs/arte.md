# Arte e UI: referências e candidatos

Pesquisa de 2026-12-09, depois de o usuário reprovar o mockup 1 ("feio e genérico") e o pack de ícones 7Soul1.
A decisão de qual pack usar ainda está **pendente** (ver fim do arquivo).

## Referências de consulta (definidas pelo usuário em 2026-12-09)

**Ashensfall** (capturas e vídeo do usuário em `art/raw/ref/`), **Path of Exile**, **Path of Exile 2** e
**Hero Siege**. Toda revisão de arte ou interface compara com as quatro lado a lado, não com uma só.

O que cada uma faz no HUD:
- **Ashensfall:** barra de habilidades compacta e ornamentada no centro de baixo; herói, mapa e Caçada nos cantos
  de cima; conversa no canto inferior esquerdo.
- **Path of Exile e Path of Exile 2:** globos de vida e mana nos cantos de baixo, frascos junto do globo da vida e
  habilidades junto do globo de mana (no PoE 2, em grade 2×4 com as teclas). Linha fina de XP, barra dourada do
  chefe no topo e o centro de baixo vazio.
- **Hero Siege:** interface mínima, com barras pequenas no canto superior esquerdo, barra de habilidades pequena
  embaixo, minimapa em cima à direita e barra do chefe no topo. Janelas grandes presas à direita.

## O que as referências fazem (e o mockup 1 não fazia)

Fontes: tela de jogo e janela "Herói" enviadas pelo usuário (idle ARPG de navegador em PT-BR), screenshots de loja do
Hero Siege, Path of Exile e Torchlight: Infinite.

- **O mundo ocupa a tela inteira.** A UI flutua por cima, nos cantos. Nada de painel fixo cortando a arena.
- Posições estáveis: retrato + vida no canto superior esquerdo; trilha das salas no superior direito (o painel de
  sessão "Caçada" do Ashensfall não se copia: tempo e abates ficam na trilha, XP/h na barra, ouro/h junto do ouro); barra de skills + poções embaixo no centro, com moldura ornamentada; barra do chefe no topo.
- **Escuridão com poças de luz saturada** (laranja de tocha/lava, azul de magia). Contraste vem da luz, não da UI.
- Números de dano grandes, com contorno escuro, "CRÍTICO!" em dourado; barra de vida curta sobre cada monstro;
  nome + vida sobre o herói.
- Loot no chão com feixe e rótulo na cor da raridade (Torchlight).
- Janelas (Herói, Inventário) abrem por cima do mundo: fundo quase preto neutro, borda fina, título dourado espaçado,
  abas em controle segmentado. Boneco do herói grande no centro com os espaços de equipamento dos dois lados.
- Célula de item grande, arte preenchendo a célula, borda na cor da raridade, nível do item num canto, têmpera
  ("+5") no outro, cadeado. Atributo principal destacado. Botões "Melhor equipado", "Vender/Desmanchar em lote",
  filtros por tipo com contagem, linha "Auto: vende Comum, desmancha Encantado".
- Arte: pixel art detalhada (tiles de 32 px ou mais), proporção realista, muito adereço e vegetação por tela.

## Skill de interface

`frontend-design` (Anthropic, Apache-2.0) instalada em `.claude/skills/`. Usar antes de qualquer mudança visual.
Pontos que pegaram o mockup 1: escolhas padrão em vez de escolhas do tema, rótulos em maiúsculas espaçadas,
tudo em cartões iguais, uma única cor de destaque sobre preto.

## Candidatos

| Pack | O que cobre | Licença (resumo, conferir antes de baixar) | Preço |
| --- | --- | --- | --- |
| Szadi art "RPG Fantasy Worlds" SET1–3 e "RPG Worlds" (Ancient Forest, MarshLand, Deep Cave, Firecamps and Graves…) — szadiart.itch.io | Cenário top-down 32×32 muito detalhado: lava, cinza, penhascos, árvores mortas, pântano. Combina com "A Era da Cinza" | Uso comercial e edição liberados; proibido revender o pack ou usar em logo; crédito opcional | US$ 2,40–8 por set (−60% na data) |
| Szadi art "Rogue Fantasy Catacombs", "Rogue Fantasy Castle", "Pixel Fantasy Caves", "RPG Worlds Caves" | Masmorras escuras 16×16 / 32×32, tochas animadas | Mesma licença | Grátis |
| LPC — Universal LPC Spritesheet Generator (liberatedpixelcup.github.io) | Herói e humanoides (esqueleto, orc, zumbi) em 64×64, proporção realista, corte/estocada/magia/dano/morte, camadas de armadura: o equipamento aparece no boneco | CC-BY-SA 3.0 / GPL 3.0 (por peça). Exige créditos (o gerador exporta); arte derivada fica CC-BY-SA | Grátis |
| CraftPix séries top-down (Swordsman 1–6, Golem, Ghost, Graveyard Bosses, Orc, Goblin) — craftpix.net | Herói e monstros 4 direções com corrida, ataque, dano, morte | Comercial liberado; proibido distribuir os arquivos-fonte | Alguns grátis; resto por assinatura |
| CraftPix "RPG Equipment Icon Pack" (115 ícones pintados 256 px) e "RPG Berserker/Swordsman Skill Icons" | Ícones pintados como os da referência | Igual à CraftPix acima | Assinatura / US$ 5,50 por pack de skills |
| Clockwork Raven "Raven Fantasy Icons" — clockworkraven.itch.io | 8000+ ícones pixel 16/32/64 com contorno escuro, inclui armas, armaduras, joias e skills de guerreiro | Comercial liberado, sem redistribuir separado; "uso pessoal" = jogo grátis sem microtransação, então pagar para Steam | Pague quanto quiser |

Descartados: 0x72 DungeonTileset II (16 px simples demais para a tela cheia; fica como placeholder), 7Soul1 496 icons
(usuário não gostou), Ohana ARPG pack (traço infantil e claro).

## Cuidados de licença

- Pack pago não pode ir para repositório público (seria redistribuir os arquivos-fonte). Se o GitHub for público,
  guardar em `art/licensed/` no `.gitignore` e só o bundle final no jogo.
- Num jogo de navegador os PNGs sempre ficam acessíveis pelo DevTools; as licenças acima aceitam isso ("o app usa a
  arte como parte do jogo"), mas não podemos oferecer exportar a arte.
- Toda peça usada entra no `CREDITOS.txt` com autor, link e licença.

## Rodada 2 (2026-12-09): arte desenhada por código reprovada

Tentei pintar a zona 1 ("Pátio em Cinzas") e os ícones só com código (formas com volume, contorno, luz). A composição
ficou próxima das referências (mundo em tela cheia, poças de luz, barras de vida, feixe de loot), mas o usuário achou
"genérico demais" e pouco detalhado. Formas geométricas não chegam ao detalhe de pixel art feita à mão. **Não usar arte
gerada por código como arte final.**

Alvo declarado pelo usuário: personagens "algo Chrono Trigger", isto é, **estilo de JRPG 16-bit de SNES** (sprites
16×32 ricos em detalhe, paleta viva, animação expressiva). Só o estilo: personagens, cenários e nomes continuam originais.

| Pack (finalbossblues.itch.io) | O que cobre | Preço (2026-12-09) |
| --- | --- | --- |
| Time Elements: Character Core Set | Herói modular (roupa, armadura, arma, cabelo), 4 direções, andar e atacar para combate de ação, gerador de personagem, grade 16×16 | US$ 20 |
| Time Elements: Character Expansion 1–3 | Mais peças de armadura, armas, magos, esqueleto etc. | US$ 15 cada |
| Action RPG Monsters | 20+ monstros com animações próprias de ARPG, variantes de cor, efeitos; paleta "full color" compatível com Elements | US$ 50 |
| Time Elements: Castle and Catacombs / Caves and Mines | Tilesets no mesmo estilo (castelo, catacumbas, minas) | US$ 15 cada |
| Time Elements: Church | Tileset | Grátis |
| 1000+ Fantasy RPG Icons | Ícones (conferir se o estilo combina) | US$ 6 |

Licença (FAQ do autor): pode vender jogo feito com os assets; não pode redistribuir os arquivos. Szadi usa tiles 32×32
e não casa com a grade 16×16 do Time Elements; se for Time Elements, usar os tilesets da própria série.

Alternativa sem pack: contratar pixel artist para herói, 6–8 monstros e 2 chefes com andar/atacar/dano/morte.

## Rodada 3 (2026-12-09): geração gratuita com IA

O usuário não quer gastar antes de validar o jogo. Testei geração gratuita:

- **FLUX.1 [schnell]** (Black Forest Labs, licença **Apache-2.0**: saída pode ser usada comercialmente), pelo Space
  público `black-forest-labs/FLUX.1-schnell` no Hugging Face, via API Gradio, sem conta. Herói, monstros e cenário
  saíram com o nível de detalhe pedido (estilo JRPG 16-bit / pintado). Limites: cota anônima acabou depois de 3
  imagens; pedidos em paralelo são recusados; é arte "em estilo pixel", precisa ser reduzida para a grade e a paleta.
  Script de teste: `scratchpad/mockup-tools/gen.sh` (fora do repo).
- Pollinations.ai: grátis sem conta, mas qualidade baixa e marca d'água. Descartado.
- PC do usuário: GTX 1080 Ti 11 GB, roda FLUX schnell (quantizado) ou SDXL localmente, sem custo e sem limite
  (~1 min/imagem), com img2img e referência de personagem para manter o mesmo herói entre poses.

Cuidados: Steam exige declarar conteúdo gerado por IA; arte só de IA tem proteção autoral fraca; evitar designs que
lembrem personagens existentes (o 1º teste, cabelo espetado + cachecol, ficou parecido demais com um herói famoso).
Animação: gerar uma pose detalhada por personagem e animar no código (respiração, avanço, clarão de dano,
dissolver na morte) no início; quadros extras depois com img2img local.

## Geração local (GTX 1080 Ti)

Instalado em `D:\IA` (fora do repositório):

- `D:\IA\ComfyUI`: ComfyUI (GPL-3.0, github.com/comfyanonymous/ComfyUI) com venv própria (Python 3.10) e
  **PyTorch 2.14.1+cu126**. É a última versão com suporte à arquitetura Pascal (sm_61): os builds cu128+ não rodam na
  1080 Ti e o PyTorch 2.15 deixa de publicar cu126. **Não atualizar o torch.** Sem torchaudio (não há versão para 2.14).
- Nó `custom_nodes/ComfyUI-GGUF` (city96, Apache-2.0) para carregar o modelo quantizado.
- `D:\IA\models` (apontado por `extra_model_paths.yaml`), com hash conferido contra o Hugging Face:
  `unet/flux1-schnell-Q5_K_S.gguf` (city96/FLUX.1-schnell-gguf), `text_encoders/t5xxl_fp8_e4m3fn.safetensors` e
  `clip_l.safetensors` (comfyanonymous/flux_text_encoders), `vae/ae.safetensors` (Comfy-Org/Lumina-Image-2, mesmo
  sha256 do VAE da Black Forest Labs). Todos Apache-2.0.
- Scripts de instalação: `D:\IA\install-comfy.sh` e `D:\IA\download-models.sh`.

Subir o servidor: `D:\IA\ComfyUIenv\Scripts\python.exe D:\IA\ComfyUI\main.py --listen 127.0.0.1 --port 8188`
(interface em http://127.0.0.1:8188).

**A GPU precisa estar livre.** Em 2026-12-09 uma aba de jogo aberta no Brave ocupava ~90% do motor 3D da placa e a
geração caiu de ~30 s para ~185 s por passo (uma imagem levou 7 h de madrugada). Antes de um lote longo, fechar ou
minimizar abas/jogos que usam a GPU. Para ver quem está usando:
`Get-Counter '\GPU Engine(*engtype_3D)\Utilization Percentage'` (o `pid_N` no nome é o processo).

Pipeline no repositório:
1. `node scripts/art/comfy-gen.mjs --prompt "..." --out art/raw/x.png` gera (ou `--init img --denoise 0.6` para
   variar uma imagem existente mantendo o personagem).
2. `node scripts/art/pixelate.mjs --in art/raw/x.png --out art/sprites/x.png --height 48 --colors 24 --preview 6`
   tira o fundo, reduz para a grade, limita a paleta e contorna.
`art/raw/` fica fora do git; só a arte processada entra.

## Lote 1 local (2026-12-09)

`art/prompts/lote1.json` na 1080 Ti: sprite 768×1024 ~100–120 s, ícone 512² ~55–75 s, cenário 1344×768 ~145 s
(a primeira imagem leva ~190 s porque carrega o modelo).

- Ícones e cenário: bons como saem; o modelo gera bem objeto único grande e fundo pintado em 3/4 de cima.
- Personagens: a imagem gerada é boa, mas **reduzida para 48–64 px fica ruim** (usuário confirmou). Proporção
  realista perde o rosto; **proporção chibi** (2,5 cabeças) lê melhor.
- Teste em jogo (`art/raw/lote1/teste-em-jogo.png`): sprites "HD" de ~110 px mostrados em tamanho real combinam com
  o cenário pintado e mantêm o detalhe; pixel art reduzida e ampliada 2× perde detalhe. Escolha com o usuário.
- O modelo desenha sombra nos pés mesmo pedindo para não desenhar; `pixelate.mjs` remove.
- Animação: uma pose por personagem por enquanto, animada no código; poses extras depois com `--init` (img2img).

## Revisão de imagem (obrigatória antes de mostrar)

Pedido do usuário: depois de cada resultado em imagem, conferir, comparar lado a lado (com a referência e com a
versão anterior) e corrigir antes de apresentar. Checklist:

1. **Luz:** a direção e a cor da luz do personagem batem com o cenário (fogo quente, ambiente frio)?
2. **Cor:** a saturação e a paleta do sprite cabem na paleta do cenário, ou algo "salta" como adesivo?
3. **Escala:** o personagem tem tamanho coerente com portas, degraus e braseiros?
4. **Câmera:** o personagem está no mesmo ângulo de visão do cenário?
5. **Borda:** há halo do fundo, contorno duro que o cenário não tem, ou serrilhado?
6. **Estilo:** todos os personagens têm a mesma proporção, o mesmo traço e o mesmo nível de detalhe?
7. **Leitura:** no tamanho do jogo dá para reconhecer o rosto, a arma e a silhueta? (ver recorte ampliado)
8. **Comparação:** imagem lado a lado (antes × depois, ou × referência) montada e olhada.
9. **Defeitos do gerador** (olhar cada personagem ampliado): arma partida entre as mãos (lâmina numa, cabo na
   outra) ou duplicada, dedos/membros a mais ou faltando, objetos fundidos, partes que somem atrás do corpo sem
   sentido, letras/símbolos sem sentido. Personagem com defeito é descartado: gerar 3–4 sementes por personagem,
   montar folha de contato e escolher a limpa; no prompt, dizer o que fica em cada mão ("um único X na mão direita").
   **Pegada da arma** sempre ampliada 6–8× (nunca no tamanho do jogo): guarda visível acima das mãos, mãos no
   cabo, pomo abaixo. Defeito no sprite de base se espalha para todas as direções e animações, então corrigir a
   base antes de gerar qualquer coisa a partir dela. Defeito conhecido não se aceita "porque é pequeno".
10. **Comparação com os jogos de referência** (Hero Siege, Path of Exile, Torchlight e a tela do usuário): câmera,
   densidade de ação, luz, textura do chão, escala dos personagens.

## Variações dos personagens (2026-12-09)

Gerei 3–4 sementes por personagem, examinei cada uma ampliada e escolhi só as limpas
(`art/raw/lote6/c3fx.png` é a cena com elas).

| Personagem | Escolhido | Reprovados e motivo |
|---|---|---|
| Juramentada (heroína) | nº 1 (semente 140) com capa recolorida | nº 2: duas espadas; nº 3: cabo da largura da lâmina, parece lâmina dupla, só uma mão |
| Preso de Cinza | nº 1 (semente 240) | nº 2: "3" desenhado na lanterna, pulso saindo do lado errado da mão, fêmures cruzados |
| Carcereiro | nº 1 (semente 440) | nº 2: gaiola fundida no ombro e cabeça de corvo; nº 3: chama solta no ombro, argola fundida no punho, quase todo preto |

O que aprendi:
- **Herói precisa de uma cor própria.** A heroína toda escura some no chão escuro; com capa e cachecol carmesim
  ela passa a ser a primeira coisa que se vê (os jogos de referência fazem isso). A troca de cor no img2img com
  denoise 0,55 não pegou; a **recoloração por máscara** (tecido cinza → carmesim, protegendo a espada) manteve o
  desenho aprovado. Recolorir revela bordas: conferir a lâmina e a guarda ampliadas.
- **Prompt com objeto composto se divide:** "cabeça de gaiola de pássaro" virou gaiola no ombro + cabeça de corvo.
  Descrever cada parte separada e onde ela fica.
- **O gerador é ruim em chão liso:** pedido de "só textura de chão" saiu com arbustos grandes (não servem de base
  para repetir) ou com manchas em grade regular (cara de IA). Ladrilhar com emenda por deslocamento deixa objetos
  "fantasmas". Caminho: mapa montado por peças (chão de base + objetos isolados espalhados), como a arena em Pixi
  vai desenhar; o chão de base ainda precisa de solução.
- O Ashensfall impressiona pela **densidade**: chão variado, árvores em grupo formando caminhos e muitos objetos
  pequenos. Nossa cena ainda é uma "sala" com o centro vazio.

## Animação: PixelLab (2026-12-09)

O gerador local (FLUX) não anima: cada imagem sai independente, então os quadros de um mesmo golpe não batem
entre si, e cada tentativa custa minutos. O usuário sugeriu o **PixelLab** (pixellab.ai), feito para sprites de
jogo, com animação, direções e mapas.

- **Plano grátis:** 40 gerações rápidas, depois 5 por dia (acumula até 20). Imagens até 200×200. Inclui
  rotação, edição, animação por texto, API e MCP. Não inclui ferramentas de mapa. Tier 1: US$ 12/mês, 2.000
  gerações, 320×320, animação por esqueleto e mapas.
- **Licença** (termos de 2026-10-30, também no plano grátis): a arte gerada é do usuário, com uso comercial livre.
  Proibido só usar as imagens para treinar outros modelos. Eles não treinam com o que enviamos sem avisar na
  interface. Uso programático só pela API oficial (o MCP é oficial). Vale também a licença Open RAIL-M (restrições
  de uso nocivo).
- **Custos que importam** (em gerações): "Animate with text (New)" é grátis para todos, mantém nosso sprite como
  quadro 1 e custa 1 geração (64 px, até 16 quadros) ou 2 (128 px, 8 quadros). Pelo MCP:
  - `create_character` v3 com o nosso sprite de referência: 2 gerações a 128 px, cria 4 ou 8 direções. Exige
    sprite olhando reto para a câmera; o modo pro aceita 3/4, mas custa 10–25.
  - `animate_character` modo pixminimax: 1 geração por direção, clipe de 4 ou 8 quadros.
  - Modelos prontos: andar, correr, parado, golpes.
- **Plano de teste com as 40 gerações:** heroína a partir do sprite aprovado (~2), com andar, ataque e parado em 4
  direções (~12). Avaliar antes de gastar nos monstros. Lados espelhados economizam direções.
- **Divisão:** cenário, objetos e ícones continuam no FLUX local (grátis, sem limite). Personagens e animação no
  PixelLab.
- **Chave da API:** instalar o MCP com escopo local (padrão do `claude mcp add`), nunca `-s project`, que gravaria
  o token em `.mcp.json` dentro do repositório. O arquivo `pixellabtoken.json` (raiz, no `.gitignore`) guarda a
  chave para os scripts.

### Teste (2026-12-09): aprovado

`scripts/art/pixellab.mjs animate` (endpoint `animate-pixminimax`) anima direto os sprites aprovados. Custou
**1 geração por clipe de 8 quadros**, e cada clipe levou de 40 a 90 s. Foram 7 clipes com 7 das 40 gerações.

- `--loop 1` usa o quadro inicial também como final, e o golpe volta à guarda e repete sem emenda. Sem isso a
  personagem termina parada na pose final.
- Resultado: heroína (ataque, parado, andando), Preso de Cinza, Diabrete e Carcereiro (ataques). Todos mantêm
  rosto, roupa e arma em todos os quadros, sem arma partida nem membro sumindo. O golpe tem antecipação, rastro
  e recuperação, como em pixel art à mão.
- Cena animada: `art/raw/cena-anim.py` compõe cada quadro com a luz da cena (`compose-v2.cjs` com `expo` fixo
  para não piscar) e gera `art/raw/anim/cena/combate.gif`.
- Ajustes de cena: espelhar quem golpeia para o lado errado e subir nome e barra acima da arma erguida.
- Limites: a caminhada é "no lugar" e sempre de frente; andar para os lados e de costas exige as direções
  (`create-character-v3` com referência olhando para a câmera, ~2 gerações). A boca vermelha do esqueleto veio do
  sprite original.

### Tier 1 (2026-12-09): personagem com 8 direções

O usuário assinou o Tier 1 (2.000 gerações/mês). Fluxo em `scripts/art/pixellab.mjs`:

1. `character`: cria a personagem a partir do sprite aprovado, com 8 direções (~2 gerações). `--keep pasta
   --keepdirs ...` reaproveita direções já aprovadas e só gera as que faltam (0,25 cada).
2. `state`: aplica uma edição igual em todas as direções (~25 gerações). Corrigiu a pegada nos perfis, mas na
   frente sumiu a guarda e as mãos continuaram parecendo na lâmina.
3. `inpaint` (10 gerações): redesenha só a área branca de uma máscara. Usar sem remoção de fundo (`--nobg 0`, o
   padrão), porque com ela o corpo atrás da arma vira um buraco transparente. Depois devolver a transparência fora
   da máscara.
4. `anim-char`: anima por direção. Animar S, SE, L, NE e N; os outros três lados são espelhos.
   - Modelo com esqueleto (`--template walking`): passada boa, mas **muda a roupa** (calça vermelha, capa menor).
   - Pixminimax (`--taction walking` ou `--action "..."`): preserva o primeiro quadro.
   - `--loop 1`: cada direção termina na própria pose, uma chamada por direção.

Revisão do pacote da heroína (5 animações × 5 direções, uma grade por animação com `art/raw/anim-grade.py`):
22 de 25 aprovados de primeira.
- **Golpe de costas:** o pixminimax vira a personagem de frente para a câmera no meio do golpe (NE e N), mesmo
  com "de costas" no texto. No N, 4 sementes com "back view only" resolveram. No NE, todas as sementes viraram, e
  o motor **v3** manteve as costas (uma semente com lâmina duplicada, outra com bloco de símbolo no último quadro:
  revisar sempre).
- **Morte:** o pixminimax arrepiou o cabelo como chifres; o v3 saiu limpo.
- Regra: gerar 3–4 sementes nas direções difíceis (de costas) e escolher. Para o jogo valem os arquivos, não os
  grupos do PixelLab.
- Modelos prontos do esqueleto "mannequin" não têm golpe de espada (só socos e chutes), mas têm
  `falling-back-death`.
- `art/raw/montar-personagem.py` junta os clipes aprovados numa tela de 192 px, alinhados pelos pés do quadro 0,
  espelha O, SO e NO, e gera `previa.gif`. O mapa da heroína é `art/raw/pl/heroi-final.json`.
- Na arena, o ataque NE do v3 golpeava para a esquerda com o inimigo à direita. Provisoriamente o setor NE usa o
  ataque de perfil (leste), definido no mapa de montagem; refazer um NE que corte para cima e para a direita.
- Atlas para o jogo: `node scripts/art/atlas.mjs --in art/raw/pl/heroi-final --out src/assets/sprites/heroi`.

Heroína atual: `b7e04b09-615e-4498-9868-cebc1800798f` (`art/raw/pl/heroi-v2`). A frente foi corrigida por
inpaint e as outras 7 vistas vieram do estado anterior. Perdas a retocar: a rachadura em brasa na frente, a
trança e a cicatriz.

## Mockup 2 de layout (2026-12-09), aguardando aprovação

`art/raw/mockup2/index.html`, servido pelo Vite em `http://localhost:5174/art/raw/mockup2/index.html`
(`#inventario` abre a janela; `?x=&y=&w=` amplia uma região para revisão). Fora do git, como toda a pasta `art/raw`.

- **Mundo em tela cheia**, cena composta com os sprites do PixelLab em tamanho nativo (1920×1080).
- **Cantos:**
  - superior esquerdo: retrato, nível, vida, fúria e efeitos;
  - topo central: zona, sala e barra do chefe;
  - superior direito: trilha das salas em moldura, com tempo e abates, e o objetivo;
  - inferior esquerdo: Crônica (drops, chefe, santuário, nível);
  - inferior direito: menu das janelas em 2 colunas, com atalho de teclado.
- **Peça marcante:** a barra de habilidades de ferro, com correntes e o selo de brasa (PixelLab `generate-ui-v2`,
  ~25 gerações), entre dois globos (vida e fúria). O selo veio com letras e foi redesenhado por inpaint, com uma
  chama no lugar.
- **Janelas** com moldura de pixel art em nove partes (cantos com brasa, plaqueta de título esticada), presas à
  direita para o combate continuar visível.
- **Tokens:** osso `#e8d8bc` (texto), bronze `#c4894a` (títulos e bordas, o mesmo dos espaços da barra), brasa
  `#f0862a`, sangue `#b3312c`, raridades Comum `#cfc6b8`, Encantado `#79a6ff`, Primoroso `#e9b64c`. Tipos:
  Palatino (nomes e títulos), Segoe (texto), Bahnschrift (números, sem fonte monoespaçada).
- **Corrigido antes de mostrar:**
  - teclas de atalho escondidas na borda;
  - objetivo atrás do selo;
  - líquido dos globos escondido pelo vidro opaco da moldura;
  - "Ouro por hora" quebrando a linha;
  - menu encostando no globo;
  - bolsa vazando a moldura;
  - janela cobrindo o combate.
- **Variantes** (`?layout=b`):
  - A: globos junto da barra (Diablo, Ashensfall);
  - B: globos nos cantos de baixo, com a Crônica e o menu acima deles (Path of Exile 1 e 2).
  - Prancha com as quatro referências: `art/raw/mockup2/escolha-a-b.png`.
- **Para implementar:** a arena passa a ocupar a janela inteira. Em 1080p a escala inteira da arena de 320×192 é
  5 (heroína a 1,25 com suavização); a escala 4 deixa a heroína pixel a pixel com margens de 160 px. Decidir
  junto com o tamanho do mapa (câmera que segue o herói).

## Decisão pendente

Geração local escolhida e instalada (sem custo). Falta o usuário escolher o acabamento dos sprites: "HD" (~110 px,
tamanho real) ou pixel art ampliada 2×. Pagos (Time Elements, artista) só se o jogo se provar.

## Molduras e ícones do HUD (2026-12-09)

- **Molduras (PixelLab, `ui`)**: escolhidas a célula 3 (ferro com rebites e linha de bronze, 64 px), o retrato 2
  (latão, miolo de 78 px deixado transparente) e a barra do chefe (crânio de cobre recortado em
  `chefe-ornamento.png`, pontas com correntes em `chefe-ponta-e/d.png`). Brutos em `art/raw/ui/`.
  `celula-bolsa.png` é a célula recortada por dentro (só bronze e chanfro) para as células de item.
- **Ícones de item**: FLUX local (`art/prompts/lote9-icones.json`, refeitos em `lote10`), depois
  `node scripts/art/icons.mjs --src art/raw/lote9-icones` → `src/assets/items/<base>.png` (até 44 px, 20 cores).
  Reprovados na revisão do lote 9: machadinha (cabo torto), maça (cabeça virou disco furado), machado do carrasco
  (saiu picareta).
- **Tamanho de cada ícone de interface**: depois de importar ou trocar um PNG em `src/assets/{attrs,events,glyphs,
  insignias,items,materials,menu,skills,talents,ui}`, rode `node scripts/art/tamanhos.mjs`. Ele grava a largura e a altura
  em `src/assets/tamanhos.json`, que vira os atributos `width`/`height` das `<img>` (`dims()` em `src/ui/icons.ts`): a
  caixa existe antes de a imagem chegar e um ícone atrasado não empurra os vizinhos. `tests/ui/tamanhos.test.ts` falha
  se o arquivo não bater com os PNGs.
- **Revisão em tamanho real**: `node scripts/art/shot.mjs --w 1920 --h 1080 --out art/raw/shots/x.png --js roteiro.js`
  (roteiros de exemplo em `art/raw/shots/`, que é ignorado pelo git).

## Salas por kit (2026-12-09): Pátio em Cinzas

Fluxo, todo pelo `scripts/art/pixellab.mjs` (Tier 1 aceita 8 trabalhos ao mesmo tempo; `objects` faz fila):

1. `room --theme "..." --tile 64` → sala de referência e o kit de construção (25 peças de canto com piso, topo e
   face da muralha; 25 gerações). O miolo da muralha vem preto puro: o empacotador o torna transparente.
2. `tileset --lower ... --upper ... --style <recorte do kit>` → rocha (entulho e blocos) para o entorno e o miolo.
3. Lajes: mosaico 3×3 (ou 4×4) da laje base + `inpaint` só no miolo → variações e blocos 2×2 que emendam sem costura
   (10 gerações cada). Fuligem clara demais foi reprovada.
4. `objects --list ... --colors <pintura do kit>` → pilar, entulho, mato, runa, tocheiro, estandarte, velas.
   Reprovados: tudo que devia ser rente ao chão (viraram bolhas), lava em forma de chama, estandarte que parecia
   espada, velas e corrente com cor de desenho animado, pilar claro em forma de cantoneira.
5. `node scripts/art/roomkit.mjs art/prompts/sala-patio.json` → atlas com paleta em `src/assets/rooms/`.

Gasto da zona: ~175 gerações (saldo de 1726 para 1551). Peças brutas em `art/raw/pl/salas/patio/`.

## Monstros do Pátio (2026-12-09)

1. `char-pro --desc ... --size 128 --style <heroína>` (25 gerações): Esqueleto 128, Diabrete 112, Carcereiro 168.
2. `anim-char`: andar com `--taction walking` (sem `--loop`: o modelo já fecha o ciclo; às vezes devolve menos
   direções, então pedir uma por chamada), golpe com `--action` em 8 quadros (pixminimax de frente/diagonal/lado,
   v3 de costas), morte no v3 em 8 quadros só de frente, lado e costas. v3 aceita quadros pares de 4 a 16;
   pixminimax, múltiplos de 4.
3. Revisão quadro a quadro (grade por direção). Reprovados e refeitos: golpe de frente do Esqueleto (virava de
   lado no meio, refeito no v3) e golpe de costas do Diabrete (o corpo mudava de cor por três quadros).
4. `node scripts/art/personagem.mjs art/prompts/monstro-<nome>.json` → atlas com paleta (Esqueleto 158 KB,
   Diabrete 158 KB, Carcereiro 318 KB). O mapa ajusta cor (osso dessaturado) e apaga a sombra chapada que o
   gerador pôs nos pés da vista de costas.

## Fontes e menu de janelas (2026-12-09)

- **Fontes** (OFL, baixadas do repositório do Google Fonts e do Fontsource, só o subconjunto latino em woff2,
  ~124 KB no total; licenças em `public/licencas/`):
  - **Jacquard 12** (pixel gótica) só nos títulos de janela, em 24 px (múltiplo de 12, fica nítida). Testada
    contra a Jacquarda Bastarda 9, cujo "r" parece "x". Em nome longo (barra do chefe) lê mal: lá fica a
    Alegreya SC.
  - **Alegreya SC** em rótulos, abas, menu e nomes; **Alegreya** (normal e itálico) no texto corrido das janelas.
    Venceu o IM Fell English SC (números antigos: "1,15" parecia "i,i5") e o Cormorant SC (fino demais em 15 px).
  - Amostra comparativa: `art/raw/fontes/amostra.html`.
- **Menu de janelas**: grade 4×2 no canto inferior direito, célula de ferro da bolsa com ícone e tecla, moedas em
  cima. Ícones do FLUX local (`art/prompts/lote14-menu.json`, dois por janela) convertidos com
  `node scripts/art/icons.mjs --src art/raw/lote14-menu --dest src/assets/menu --rotate 0 --max 36 --rename ...`
  (o nome final é o id da aba). No celular o menu vira uma fileira no topo.

## Efeitos e números de dano (2026-12-09)

- **Referências** (quadro `art/raw/ref/quadros/6-efeitos.png`):
  - Hero Siege usa efeitos de skill em sprite de pixel art fortes (crescentes de corte, faísca em X no impacto) e
    brilho/etiqueta na cor da raridade no loot;
  - PoE e PoE 2 não mostram número de dano: o retorno vem da luz e do elemento;
  - o Ashensfall mostra o crítico em número.
- **Números** (`src/render/numbers.ts`, fonte 5×7 em `src/render/font.ts`):
  - cada pixel da fonte cai em pixel inteiro da tela (~21 px de altura em 1080p, antes ~35);
  - contorno escuro fixo e cor por elemento;
  - crítico dourado, maior e com "!"; dano recebido em vermelho;
  - golpes no mesmo alvo dentro de 0,3 s somam; no máximo 12 na tela (fora críticos e dano recebido);
  - opção em Opções: todos, só críticos ou nenhum;
  - contador de abates só a partir de 10, no tamanho dos números.
- **Sprites de efeito:**
  - geração no FLUX local (`art/prompts/lote15-efeitos.json`), sempre sobre fundo preto puro, porque somam luz
    (`blendMode: 'add'`) e o preto não aparece;
  - conversão com `node scripts/art/fx.mjs --in <bruto> --out src/assets/fx/<nome>.png --height N`, que recorta
    pela luz e reduz para pixel art com paleta curta, na mesma densidade da arte das salas (4 pixels por pixel
    lógico);
  - usos: crescente de corte (Golpe Cortante e Pesado, e dois girando no Redemoinho), estrela de impacto na cor do
    elemento, coluna de luz do drop na cor da raridade e anel de poeira do Redemoinho.

## Salão da Geada e monstros da zona 2 (2026-12-09)

- **Sala** (`art/prompts/sala-salao.json`, peças brutas em `art/raw/pl/salas/salao/`), no mesmo fluxo do Pátio:
  - `room` com o estilo do Pátio: lajes azul-acinzentadas com geada na borda, muralha escura com grade de ferro,
    portão de grade;
  - rocha do entorno por `tileset` com recorte do kit como estilo (blocos escuros com neve nas frestas);
  - lajes por `inpaint` no miolo de um mosaico da laje base: rachada, neve, quebrada, gelo liso (caminho `c`) e
    geada em pena (`r`, um pouco escurecida). Reprovada: a runa circular, que as juntas das lajes cruzavam e
    deixavam com cara de mira (a mesma crítica que a arte antiga recebeu);
  - blocos 2×2 no miolo de um mosaico 4×4: poça congelada, ossos na geada, escudo e espada congelados, sangue
    congelado. Reprovado: o monte de neve, que saiu um quadrado branco de borda dura;
  - objetos com a pintura da sala como paleta: pilar quebrado com pingentes, entulho na neve, candelabro de ferro
    com velas, tocheiro de parede (luz quente contra o azul) e estandarte rasgado e duro de gelo.
- **Monstros** (`art/prompts/monstro-{cavaleiro,espectro,castela}.json`), no fluxo dos monstros do Pátio:
  - Cavaleiro Amaldiçoado: o empacotador apaga a sombra chapada dos pés (dois tons de cinza, só na faixa de baixo)
    e clareia as sombras com gama 0,66 (`cor.gama`, novo no `personagem.mjs`): na penumbra azul do Salão a armadura
    escura virava silhueta preta e um grupo de cavaleiros ficava ilegível;
  - Aparição Gélida: os flocos que soltam ao flutuar de lado ficam (combinam com o frio);
  - Castelã Gélida: a morte de lado e de costas foi refeita no v3 (ela se ajoelha e quebra em cacos de gelo); a
    primeira versão de lado e de costas veio vazia. Na arena ela é 1,2× a arte, porque no tamanho da heroína não
    parecia chefe.
- **Carregamento:** a arte da zona 2 só é buscada quando a zona 1 está em jogo (pré-carga) ou quando a sala dela
  aparece (`src/render/zoneArt.ts`). Pacote da zona 2: Castelã 236 KB, Cavaleiro 201, Aparição 188, sala 110.
- **Lição:** o kit precisa ter laje simples **e** bloco 2×2 sorteáveis. Sem bloco, a montagem da sala lançava erro
  e a zona inteira ficava sem arena; agora um teste confere cada kit registrado e a montagem pula os blocos se
  faltarem.

## Covil da Ruptura (2026-12-11)

- **Sala** (`art/prompts/sala-covil.json`, peças brutas em `art/raw/pl/salas/covil/`), no fluxo do Pátio e do Salão:
  - `room` com o estilo do Pátio: laje cinza com fendas magenta finas, muralha de basalto, portão de grade. O estilo
    trouxe capim seco e uma cerca de ferro no alto das muralhas; os dois saíram à mão (síntese com pixels da própria
    peça e borda de blocos de basalto no lugar da cerca), e o magenta foi apagado para as fendas não brilharem;
  - rocha do entorno por `tileset`: basalto com cristais de ametista, recuada no empacotador (`rock.mul`, `rock.desat`);
  - lajes por `inpaint` (quebrada, cristal) e recortadas do kit com o magenta apagado (fendas para `r` e `c`);
  - blocos 2×2: abismo e drusa por `inpaint` (as pontas do abismo voltam à laje antes da borda do bloco) e duas redes
    de fendas recortadas do chão do kit;
  - objetos: pilar com cristal, entulho, candelabro de chama lilás, tocheiro (luz quente) e estandarte com sigilo; a
    drusa recortada do bloco 2×2 vira objeto para o `l` da sala do chefe.
- **Cor**: o chão fica cinza porque o Arauto e as crias são violeta. O tom do bioma passou a lilás quase neutro
  (`#e0d4f2`), e as luzes de `r`, `k` e `l` vêm do kit (`chars.<c>.light`).

## Efeitos dos Votos e dos notáveis, lote24 (2026-12-11, frente F3b)

FLUX local, estilo `vfx` em fundo preto (`art/prompts/lote24-votos.json`, com o processamento de cada um no campo
`processo`); sem PixelLab. Cinco texturas novas em `src/assets/fx/`:

- `brasa.png` (32×32, cinza): a brasa guardada da Pira Adormecida no chão e as que orbitam a heroína; a arena tinge de
  apagada (vermelho escuro) a viva (laranja) conforme a pira enche.
- `pira.png` (63×96): a coluna de fogo de cada brasa quando a suprema detona a pira; âncora no pé, altura variando ±15%.
  No máximo 32 colunas por detonação (16 com "Reduzir tremidas e flashes"): com 60 a sala virava uma parede de fogo.
- `bloqueio.png` (21×48, cinza): as duas sementes vieram como **anel inteiro**; fica só o terço direito, com o traço
  engrossado (`scripts/art/votos.mjs arco`), girado na arena para o lado de quem bateu. Fica a 13 px do centro da
  heroína: mais perto, a cópia dela que a mantém legível por cima dos efeitos cobria o arco.
- `racha.png` (64×64, cinza): o FLUX desenhou um estouro de pedra com miolo de lava; a luz simples do `fx.mjs` deixava
  um miolo branco e as linhas sumiam. `scripts/art/votos.mjs racha` guarda só as linhas quentes (vermelho bem acima do
  azul), apaga o miolo e reduz pelo máximo de cada bloco (a linha de 1 px sobrevive). Usada no chão rachado (Passo
  Sísmico, Réplica) e nos veios da Ruína em Cadeia na heroína.
- `sangue.png` (67×64): estouro de sangue da Hemorragia e do Gume Afiado (camada do chão, mistura normal).

**Veios na heroína:** atlas feito uma vez, na primeira vez que a Ruína em Cadeia aparece: a rachadura repetida pelo
atlas inteiro numa tela própria e recortada pelos pixels **escuros** da heroína (`veinPixels`): somado em cima do cabelo
branco e da lâmina clara, o laranja virava mancha. Lição: `source-in` no canvas apaga a tela inteira a cada
`drawImage`, então o recorte tem de ser um desenho só (a primeira versão só guardava o último ladrilho).

Antes e depois de cada item: `art/raw/fx-vitrine/f3b-comparacao/` (capturas da vitrine `tests/browser/votos.test.ts`,
nas mesmas condições: ticker parado na captura, IA da heroína sem skills).

## Lote A da F8: efeitos dos casts, seta, atordoado e ícone do app (2026-12-11)

Pedido da coordenação, a partir do levantamento do que ainda era desenhado por código na primeira hora.

- **Efeitos dos casts** (FLUX local, `art/prompts/lote26-casts.json`, 15 imagens, 0 gerações; cada item diz a semente
  escolhida e o processamento). Substituem os anéis e discos por código de `castFx`:
  - `onda.png`: aro crepitante (Golpe Pesado, pouso do Salto, Febre, Despertar, Réplica, Grito, Libertar);
  - `clarao.png`: clarão no chão com degradê (Sísmico, Salto, Febre, Libertar, fim do Despertar);
  - `grito.png`: estouro de linhas de força douradas em volta da heroína. O Grito de Guerra só tinha anéis;
  - `libertar.png`: anel de chamas com o centro vazio, na cor própria. O Libertar só tinha anel e disco;
  - `aura.png`: fiapos de energia sob elite (azul), raro (dourado), chefe (vermelho) e Conjurador.
- **Por que o centro vazio:** o Grito sai da heroína e o Libertar cai perto dela. As sementes com miolo cheio a
  apagariam, então ficaram as de centro vazio. O Grito tinha raios batendo na borda da imagem e passou por uma máscara
  redonda; o clarão, com o miolo saturado, virava um disco chapado e ganhou um degradê radial
  (`scripts/art/casts.mjs redondo|degrade`, antes do `fx.mjs`).
- **Tamanho igual ao de antes:** as contas da arena supõem a textura de 64 px com o efeito até a borda. A fração do lado
  que cada desenho ocupa fica em `CAST_ART_SPAN` (`src/render/castArt.ts`), e `castArtScale` corrige a escala.
  O teste mede as frações nos PNGs.
- **Aura na luz somada do chão** (`groundAdd`, alfa 0,48 ± 0,1): em camada normal, embaixo da escuridão, o fiapo fino
  sumia longe das tochas.
- **Estrela do atordoado à mão** (`src/assets/ui/estrela-atordoado.png`, 17 px em densidade HD, `art/prompts/estrela-atordoado.json`):
  três estrelas andam numa elipse acima da cabeça, sem girar o sprite, e passam mais fracas por trás. As versões de
  9 e 13 px viravam pontinhos. O filtro segue o dos sprites: nítido na escala múltipla de 4, suavizado fora dela.
- **Seta "melhor que o equipado" à mão** (`src/assets/ui/seta-melhor.png`, 21×22, `art/prompts/seta-melhor.json`):
  verde do `--good` com contorno escuro e aro claro, em camada normal e sem tint. A F3 liga no drop.
- **Favicon e ícones do PWA à mão** a partir da marca da Era (`art/prompts/icone-16.json`, `icone-32.json`): anel de
  brasa com entalhes de runa, rachaduras tortas e a gota. O de 16 px foi redesenhado no tamanho; o de 32 px também sai
  em 192 (6×) e 512 (16×). O quadro de 128 px da marca, com runas de 1 px, sumia no lançador do celular. Sai o elmo de
  olhos ciano (`public/icon.svg`).
- **Peças à mão:** `scripts/art/mapa-px.mjs` desenha a partir de um mapa de caracteres, com aro automático e várias
  escalas. O teste confere que cada PNG em `src/assets` e `public` sai exatamente do seu mapa.
- **Antes e depois:** `art/raw/fx-vitrine/f8-loteA-antes/` contra a vitrine atual, mais a cena nova `aura-atordoado`.

## Lote B da F8: poço do Pátio, trono do Salão e Mercador Errante (2026-12-11)

- **Bases** (folha `bases-loteB.png` nas notas da coordenação): 4 poços e 4 tronos como objeto de mapa do PixelLab,
  com as cores do kit (`art/raw/pl/pecas/poco.json` e `trono.json`, ~1 geração cada), e 3 Mercadores em Pro Flash
  144 px com a heroína como referência de estilo (6 gerações cada). Escolhidos pela coordenação: poço 4, trono 3 e
  Mercador 1. O Mercador 3 tinha o rosto sem olhos e sem boca.
- **Retoque à mão** (`scripts/art/retoque.mjs`, operações em `art/prompts/retoque-poco.json` e `retoque-trono.json`):
  - no poço, some a corrente que descia do nada;
  - no trono, geada nos degraus e no espaldar, com as cores do gelo do kit: a linha logo abaixo do contorno de cima e
    a aresta de cada degrau ficam claras, e o contorno continua escuro. Na 1ª tentativa o contorno clareava e virava um
    aro de luz. O pano, o ouro e o sangue ficam sem geada.
- **Nos kits:** `chars.o` do Pátio é o poço (âncora no centro) e o do Salão é o trono (âncora nos pés). A luz da peça
  marcante no kit é r 84, força 0,75, halo 0,5: com a força 1,1 de antes, a cor somada lavava a pedra de laranja e o
  poço perdia o preto.
- **Mercador:** recorte 73×112, `animate-pixminimax` em 8 quadros, parado (semente 1, lanterna balançando) e aceno
  (semente 2, ergue a lanterna; a semente 1 pintava dois olhos amarelos no rolo da mochila). Atlas de 20 KB em
  `src/assets/sprites/mercador` (`art/prompts/npc-mercador.json`). Fica entre os personagens, com sombra e a luz da
  sala.
- **Gasto do lote:** 30 gerações (bases 26, animações 4). Saldo 377,75.
- **Antes e depois:** `art/raw/f8-loteB-antes/` contra `art/raw/salas-vitrine` (`depois-marcante-*`) e
  `art/raw/fx-vitrine` (`mercador-errante-*`).
- **Ajustes da coordenação** (mesmo dia):
  - **Pátio:**
    - o carimbo ficou `k...k / ..o.. / k...k`, sem as runas em volta do poço;
    - a sala multiplica o chão e as peças pela cor ambiente (#ffc680). Por isso um cinza no atlas sai bege na tela;
    - o poço é cinza puro vezes 0,6 / 0,8 / 1,35 por canal (`desat` 1 e `mul` em `art/prompts/sala-patio.json`). Na
      tela isso dá ~0,60 / 0,62 / 0,68: cinza frio contra o chão bege;
    - a luz do poço é fria e fraca (#b8cce8, força 0,5, halo 0,1). A luz neutra somava bege na boca preta.
  - **Trono 1,4×:**
    - origem: `image_to_pixelart` do PixelLab, em modo fiel (força 200, semente 4301, 180 px), a partir do trono 3
      ampliado 4× pelo vizinho mais próximo;
    - 3 sementes, 1 geração cada, guardadas em `art/raw/pl/pecas/trono14/`;
    - o desenho se mantém, com a grade de pixel limpa e 19 cores;
    - o fundo cinza liso que veio junto sai com a operação `fundo` do retoque, e a geada foi refeita nas posições
      ampliadas;
    - no atlas tem 156×170 px (2,4 × 2,7 casas).
  - **Paleta do Salão:** a última operação do retoque do trono é `paleta`: cada cor vai para a mais próxima das que o
    atlas já usa. Depois vem a troca #09080d → #09080b, que resolve um empate do `png8.mjs`. As peças antigas do Salão
    ficam iguais às do master, pixel a pixel. No 32e241d eram 5454 px trocados em 35 peças.
  - **Gasto:** 3 gerações; 33 no lote. Saldo 374,75.

## Lote C da F8: botões, avisos, modal e cartão de morte (2026-12-11)

- **Feito à mão, 0 gerações.** `scripts/art/mapa-px.mjs` desenha cada peça a partir de um mapa de caracteres e uma
  paleta, em `art/prompts/ui-*.json`. A opção `variantes` gera o mesmo mapa com cores trocadas.
- **Densidade:** 2 px de tela por pixel em todas as peças novas, a mesma da `janela.png`. Nenhuma cai para 1× no
  retrato.
- **Peças** (`src/assets/ui/`):
  - `botao.png`, 16×16, fatia 7: ferro com placa e cravo em cada canto, o motivo da janela em ponto pequeno.
    Variantes: `-claro` (passar o mouse), `-baixo` (apertado), `-off` (apagado), `-brasa`, `-brasa-claro`,
    `-brasa-baixo`, `-sangue`, `-sangue-claro`, `-aceso` (escolhido), `-violeta`, `-violeta-claro` e
    `-violeta-baixo`;
  - `aviso.png`, 16×12, fatias 4/6: placa presa por duas braçadeiras de bronze, com um pixel de luz em cada cravo;
  - `gema-info`, `gema-bom`, `gema-alerta` e `gema-dica`, 8×8: a gema do tipo de aviso, no lugar da faixa colorida;
  - `fechar.png` e `fechar-claro.png`: X de osso com contorno de 1 px;
  - `caveira.png`, 9×9, no título do cartão de morte;
  - `morte.png`: a `janela.png` com 11 cores trocadas de bronze e brasa para sangue seco
    (`art/prompts/retoque-moldura-morte.json`).
- **Uma borda por papel:**

  | Papel | Peça |
  | --- | --- |
  | Comum | `botao` |
  | Principal | `botao-brasa` |
  | Perigo | `botao-sangue` |
  | Apagado | `botao-off` |
  | Escolhido | `botao-aceso` |
  | Principal no Covil | `botao-violeta` |
  | Aviso | `aviso` + gema |
  | Modal | `janela`, 28 px |
  | Cartão de morte | `morte`, 28 px, + caveira |

  Numa confirmação que destrói, manter é o principal; apagar fica em sangue.
- **CSS:**
  - a moldura do botão é um `::before` atrás do texto (`isolation: isolate`, `z-index: -1`), então os botões mantêm o
    tamanho;
  - a regra base usa `:where`, com especificidade 0, para cada papel ganhar só pela classe;
  - na Bancada em retrato até 520 px, as ferramentas ficam em 3 colunas, com o ícone em cima do rótulo.
- **Vitrine:** `tests/browser/molduras.test.tsx`, capturas em `art/raw/molduras/` (o antes em
  `art/raw/molduras-antes/`).
- **Para depois:**
  - abas e menu do HUD com a mesma peça (lote C2);
  - borda da carta do item, depois da versão de teste;
  - HUD escalado por `transform` em 1440×900, que borra a pixel art (passado à F10).

## Lote C2 da F8: abas da Tela do Herói e menu do HUD (2026-12-11)

- **A peça do botão do lote C**, a 2× e com 0 gerações, no trilho de abas da Tela do Herói e no menu de janelas do HUD:
  - comum: `botao`;
  - passar o mouse: `botao-claro`;
  - apertado: `botao-baixo`;
  - aba ou janela aberta: `botao-aceso`.

  O menu deixa a `celula-bolsa`, que no celular em pé caía para 7 px (0,7×).
- **Moldura atrás do ícone,** numa camada própria, como no lote C. O tamanho dos botões não muda.
- **Ícones no tamanho nativo** no trilho, em todas as larguras, e no menu do computador.
  - O menu em pé tem 44 px e o ícone continua na caixa de 28 px de antes. No tamanho nativo (até 44 px de largura, no
    ouro do Mercador), o ícone cobria o aro.
  - Ícones nativos de 28 px ficam para depois.
- **Tecla, ponto e selo do menu** voltam para dentro do canto. Antes, a borda de 10 px puxava o posicionamento para
  dentro.
- **Vitrine:** `tests/browser/molduras.test.tsx`, com o menu e o trilho em 1440 e 360. Capturas em `art/raw/molduras/`
  (antes em `art/raw/abas-antes/`).
- **Para depois:**
  - escolhas (`.escolha`), números (`.passo`) e as abas de dentro das telas (vistas da bolsa, ramos dos Talentos) com a
    mesma peça;
  - ícones de menu de 28 px;
  - a janela em pé usa a moldura a 14 px (1×), mas os botões dentro dela estão a 2×.
- **Depois do HUD em escala inteira da F10:** o menu em pé tem 56 px, e os ícones ficam no tamanho nativo também ali.
  A caixa de 28 px saiu.


## Ícones 1× do HUD (F8, 2026-12-11)

- **À mão, 0 gerações**, com `mapa-px.mjs` (mapas em `art/prompts/hud-*.json`, PNGs em `src/assets/hud/`). Eram as
  peças que a F10 marcou como "esperando arte": imagens de 41 a 96 px reduzidas no CSS, que borravam no HUD em escala
  inteira.
- **Peças:**

  | Peça | Tamanho | Desenho |
  | --- | --- | --- |
  | `moeda-gold` | 16 × 16 | pilha de moedas com a chama |
  | `moeda-ash` | 16 × 16 | monte de Cinza com uma faísca violeta |
  | `moeda-shard` | 16 × 16 | lasca de cristal violeta na diagonal |
  | `menu-merchant` | 28 × 35 | a lanterna do Mercador (ferro, bronze e vidro aceso com a vela) |
  | `sala-coffer` | 20 × 20 | baú com fecho de ouro (também o tesouro, como antes) |
  | `sala-shrine` | 20 × 20 | cristal sobre o altar |
  | `sala-rupture` | 20 × 20 | fenda violeta |
  | `sala-merchant` | 20 × 20 | a lanterna, pequena |
  | `sala-ambush` | 20 × 20 | adagas cruzadas |
  | `sala-marked` | 20 × 20 | caveira num alvo vermelho |
  | `sala-swarm` | 20 × 20 | três caveiras (também no contador de crias) |

- **No código:** `coinIcon` (moedas da barra), `routeIcon` (conteúdo das salas e crias) e `menuIcon('merchant')`, em
  `src/ui/icons.ts`. Sem a peça, cada um volta ao ícone de antes.
- **Tamanho reservado no CSS** (16 px nas moedas, 20 px na rota e nas crias), para a rota não pular quando a imagem
  chega tarde.
- **Vitrine:** cena "ícones 1× do HUD" em `tests/browser/molduras.test.tsx` (rota com todos os eventos, crias, moedas e
  a aba do Mercador aberta, em 1440 e 360). Capturas em `art/raw/molduras/hud-icones-*.png`, o antes em
  `art/raw/hud-icones-antes/`.
- **Para depois:** o ouro dentro das janelas (Bancada, bolsa, Filtro, Atributos) ainda usa a arte do material, a 2×.

## Abertura e escolha do herói (2026-12-11, F8)

A arte é a de `072bf29`, que nunca tinha entrado no jogo: 33 gerações do PixelLab mais retoques à mão. Os mapas e
retoques estão em `art/prompts/abertura.json` e `scripts/art/abertura.mjs`.

- **`src/assets/abertura/`:**
  - `abertura-fundo.png`: pátio em ruínas, 344×192;
  - `abertura-braseiro.png`: fogo animado em quadros de 64×64;
  - `abertura-heroina.png`: a heroína A1 em pose de juramento, quadros de 96×96 com a capa animada;
  - `abertura-placa.png`: placa de bronze, nine-slice de 11 px;
  - `abertura-logo.png`: o letreiro, 163×36.
- **Letreiro sem IA** (`scripts/art/logo.mjs`, `art/prompts/logo-oathbrand.json`): as letras vêm do desenho da Jacquard
  12 (OFL, a fonte de título do jogo). No lugar do "O" fica o anel da marca.
- **O botão de bronze de `072bf29` não entrou.** Os botões da tela são os do kit (lote C), para ficarem iguais aos do
  resto do jogo, e `abertura.mjs` agora corta só a placa.
- **Marca ao entrar:** `src/assets/marca/marca-acende-128.png`, 9 quadros, a que já estava no jogo.
- **Escala inteira em pixels do aparelho:**
  - a cena e o letreiro são desenhados num canvas 2D, e o enquadramento é calculado em `src/ui/openingLayout.ts`;
  - o retrato da lista é o rosto da heroína recortado do quadro 0 (30×30 a 2×, ou 22×22 no celular em pé).
- **Download:** um pedaço próprio, `abertura` em `scripts/bundleParts.ts`, baixado só quando a tela abre.

## Lote D da F8: moldura da carta do item (2026-12-12)

A carta do item (dica e prévia) usa uma moldura de ferro e bronze por raridade. Ela aparece na bolsa, no baú, na
Bancada (a carta da bigorna e a dica da bolsa), no Mercador e na comparação ao equipar. As peças são desenhadas à mão
num mapa de caracteres, como as do lote C. Foram **0 gerações do PixelLab**.

- **`src/assets/ui/carta-{comum,encantado,primoroso,abrasado}.png`:** 18×18, fatia 8, na tela a 2× (borda de 16 px).
  Os mapas ficam em `art/prompts/ui-carta-*.json`; para refazer, `node scripts/art/mapa-px.mjs <json>`.
- **Corte de fora para dentro:** contorno preto, ferro, linha de bronze (#927b54, a do botão), ferro, linha da
  raridade, ferro e 1 pixel do fundo da carta antes do texto.
- **Raridade em cor e forma, com a regra das bordas de slot:**
  - a linha de dentro tem a cor da borda `.espaco.rN`;
  - ela é dupla quando a do slot é `double` (Abrasado);
  - a pedra do canto: quadrado (Comum), losango (Encantado), estrela (Primoroso) e pentágono em brasa (Abrasado).
- **Fundo opaco** (#0e0c12). A faixa do cabeçalho continua com o degradê da raridade.
- **Fora do lote:** as dicas tingidas (`.carta.tingida`: talento, atributo, skill, filtro, mapas, ferramenta e o item
  do Crisol). A cor delas vem do jogo e não cabe numa imagem.
- **Revisão:** folha, contatos e capturas de antes e depois em `docs/auditoria/2026-12-12-f8-carta/`. A v1 (fatia 7,
  pedras de 5×5) foi recusada: a estrela virava um ponto na tela.
- **Testes:**
  - `tests/ui/cartaMoldura.test.ts`: a cor da linha é a do slot, a linha é dupla onde o slot é duplo e as pedras têm
    formas diferentes;
  - `tests/browser/carta-item.test.tsx`: a vitrine, com capturas em `art/raw/carta-item/`.

## Capturas do README (2026-12-13, F8)

O README abre com animações do jogo rodando, gravadas da tela: a horda com o Redemoinho, a morte de um chefe, um
drop Primoroso, uma cadeia de gatilhos, a subida de nível, a Reforja e a abertura, mais as janelas de Equipamento e
Talentos. Tudo fica em `docs/readme/`, e os scripts em `scripts/readme/`.

- **Jogo de verdade, em tempo real.** O servidor de desenvolvimento do Vite e o Chromium do Playwright, fora do modo
  `?test=1`. O modo de teste congela a animação dos sprites e desliga a interpolação, o tremor, a pausa de impacto, a
  câmera lenta e as faíscas. Para chegar ao fim do jogo depressa, o roteiro usa o laboratório de Opções (níveis, itens
  Primorosos, materiais) e o `advance` do worker. Nada é desenhado por fora.
- **O save** fica num perfil do navegador em `art/raw/readme/perfil` (o git ignora `art/raw`):
  - `npx tsx scripts/readme/cenas.ts preparar` cria a heroína Ysolde: nível 51, itens do laboratório, Redemoinho e
    Golpe Cortante no rank 10, o ramo Sangue com a Reação em Cadeia, os Corpos que Estouram e o Voto Ruína em Cadeia,
    as Insígnias da Brasa, do Estopim e do Estilhaço, e a campanha passada. Depois, Círculo IX com Fervor 10.
  - `npx tsx scripts/readme/cenas.ts horda drop chefe cadeia nivel reforja equipamento talentos abertura` grava as
    cenas. As da arena esperam o evento do worker (drop de raridade 2, morte de tier 3, cadeia de 4 elos ou mais,
    subida de nível) e guardam a sala inteira, 1280×744. Uma tomada em que a sala troca logo depois do evento é
    descartada.
- **Tela a 1920×1080:** a sala fica a 4× e o HUD nas margens, fora dela. As janelas paradas saem a 1440×900, como as
  outras do README (Mapas, Mercador).
- **Gravação:** o screencast do Chromium (CDP `Page.startScreencast`), em JPEG a 100. Ampliado a 3×, ele fica igual ao
  PNG, texto miúdo das janelas inclusive, e dá bem mais quadros: numa sala com 71 monstros, 37 por segundo contra 20; na
  Bancada, 28 contra 11.
- **Horários do screencast (2026-12-13):** ele entrega os quadros em rajadas de uns seis, com horários a 1–3 ms um do
  outro, e depois um vão de ~120 ms; os quadros de uma rajada são momentos diferentes do jogo. Um filtro por espaço mínimo
  guardava um por rajada, e as tomadas saíam a 8–12 quadros por segundo. `tempo.ts` espalha cada rajada até o começo da
  seguinte (`retime`) e escolhe o quadro mais perto de cada ponto de uma grade regular (`pick`); as cenas guardam 16 por
  segundo (`FPS` em `cenas.ts`). No pico da horda o jogo roda a 61 quadros por segundo e o gravador recebe de 44 a 51.
- **Recorte à mão:** `recortar.ts <cena> <nova> x,y,l,a` corta 800×450, que aparece 1:1 na coluna do README do GitHub
  (cerca de 840 px). O recorte fica longe das peças do HUD na borda da sala (o chefe perdeu 24 px em cima por isso). A
  subida de nível é um close de 400×225 ampliado 2× (vizinho mais próximo, pixel nítido), dito no README.
- **Tomadas que não serviram:** o Círculo X escurece a sala com névoa e cobre os bandos de escudos, então as cenas da
  arena ficam no IX; um drop colado na heroína some no fogo do Redemoinho, então o roteiro espera um drop a 2,5
  tiles dela ou mais, e com a bolsa cheia um Primoroso que não é melhoria é vendido sem efeito de drop (a bolsa enche
  em uns 80 s), então a cena esvazia a bolsa a cada 20 s enquanto espera, peça a peça (a venda em lote mostra um aviso no
  alto da sala, que entraria na gravação); na Reforja da arma equipada (Têmpera 5) o jogo pede confirmação, e o modal
  cobriria a
  revelação, então a peça é a Primorosa de maior nível da bolsa.
- **WebP animado sem dependência nova** (nem ffmpeg):
  - cada quadro sai do codificador do canvas do Chromium (`toBlob('image/webp', q)`: sem perda em q = 1, com perda
    abaixo);
  - `webp.ts` monta o contêiner: VP8X, ANIM em laço e um ANMF por quadro, só com o retângulo que mudou.
- **Tamanho:** sem perda, 5 s de horda davam de 17 a 27 MB, porque o tremor e o fogo mudam de 66% a 96% dos pixels por
  quadro. Por isso:
  - as cenas da arena vão com perda, em laços de 3 s a 16 quadros por segundo: q 0,7 na horda e 0,65 no chefe, no drop
    e na cadeia (a 0,6 as faíscas miúdas do Redemoinho e as rachaduras do piso amolecem, ampliadas); q 0,75 na subida de
    nível, que não foi regravada;
  - a Reforja vai a q 0,85 com metade dos quadros (14 por segundo, de sobra para a revelação dos afixos);
  - a abertura muda só 5% dos pixels por quadro e vai sem perda (651 KB). Com perda, o rosto da heroína e o pontilhado
    das pedras borravam;
  - tolerância (`fuzz`) com perda não serve: o pixel guardado de um quadro tremido vira um chuvisco no piso.
- **Revisão:** `revisar.ts <cena> quadro=N de=N passo=N escala=N trecho=x,y,l,a zoom=N arquivo=nome` decodifica o
  WebP pelo ImageDecoder, confere o número de quadros e o tempo do laço e monta o original ao lado do decodificado, com
  um trecho ampliado.
- **Codificação:** `codificar.ts <cena> q=0.8 de=N ate=N [passo=2] [escala=2] [saida=nome]`.
- **Telas paradas:** `parado.ts <tela> q=0.9 [recorte=x,y,l,a]`. A de Talentos sai em 1440×780, sem a faixa "A árvore
  dá", que nessa altura mostra a primeira linha cortada (defeito de layout relatado à parte).
- **Orçamento:** cerca de 3 MB por animação e 15 MB no README todo. Ficou em 15,9 MB (15,2 MiB) com as cinco telas
  antigas que continuam (Ruptura, Mapas, Mercador e as duas do celular); depois da regravação a 16 quadros por segundo
  (2026-12-13), 14,9 MB. Os números de cada arquivo estão em `docs/PROGRESSO.md`.
- **Janelas que fogem dos números empilhados:** o jogo ainda empilha alguns números de dano (golpes seguidos no mesmo
  alvo, críticos colados, o crítico ao surgir, dano recebido sobre o contador); cada laço de 3 s foi escolhido quadro a
  quadro para fugir dos piores; os que sobraram (2 quadros na cadeia, 1 no chefe) estão em `docs/DECISOES.md`,
  2026-12-13. Regravar quando a correção entrar.
