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

## Decisão pendente

Caminho grátis: (a) conta gratuita no Hugging Face + token para mais cota, sem instalar nada; ou (b) instalar ComfyUI
e o modelo na GTX 1080 Ti (downloads grandes, ~15–20 GB). Pagos (Time Elements, artista) ficam para quando o jogo
se provar. Arquivos pagos, se houver, em `art/licensed/` (no `.gitignore`).
