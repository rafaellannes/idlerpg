# Arte e UI: referências e candidatos

Pesquisa de 2026-12-09, depois de o usuário reprovar o mockup 1 ("feio e genérico") e o pack de ícones 7Soul1.
A decisão de qual pack usar ainda está **pendente** (ver fim do arquivo).

## O que as referências fazem (e o mockup 1 não fazia)

Fontes: tela de jogo e janela "Herói" enviadas pelo usuário (idle ARPG de navegador em PT-BR), screenshots de loja do
Hero Siege, Path of Exile e Torchlight: Infinite.

- **O mundo ocupa a tela inteira.** A UI flutua por cima, nos cantos. Nada de painel fixo cortando a arena.
- Posições estáveis: retrato + vida no canto superior esquerdo; minimapa e "Caçada" (sessão, abates, XP/h, ouro/h)
  no superior direito; barra de skills + poções embaixo no centro, com moldura ornamentada; barra do chefe no topo.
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

## Decisão pendente

Geração local escolhida e instalada (sem custo). Falta o usuário escolher o acabamento dos sprites: "HD" (~110 px,
tamanho real) ou pixel art ampliada 2×. Pagos (Time Elements, artista) só se o jogo se provar.
