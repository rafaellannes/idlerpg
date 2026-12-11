# Análise: som e música (2026-12-11)

Pedido do usuário: "Faça também uma analise de skills, mcps e práticas para melhorarmos o som do jogo e fazermos as
musicas, é só para o final, mas já pode deixar documentando".

Documento para o polimento final. Nada aqui entra agora.

## 1. Como está hoje (medido no master)

- `src/audio/sfx.ts` (218 linhas), `voices.ts`, `layers.ts`: **26 sons, todos sintetizados** com osciladores do
  WebAudio (quadrada, dente de serra, triângulo, seno). Zero arquivos de áudio, para caber no orçamento de 2 MB.
- Já segue a skill `game-feel`: teto de 12 vozes com prioridade (chefe > drop > abate > golpe), intervalo mínimo por
  som, tom variado nos repetidos, abates seguidos subindo de tom, som próprio para elite, raro, "melhor que o equipado",
  Estouro, cadeia, Mercador.
- Volumes em Opções: geral, efeitos, loot, mudo.
- **Não existe**: música, ambiente (vento, fogo, gotas), ruído (todo impacto é "bip", sem corpo), som de golpe por
  material (aço, osso, pedra), voz ou grunhido de monstro, som por skill (o giro e o salto não têm som próprio).

Leitura: o retorno funciona (o drop Primoroso é reconhecível), mas o mundo soa como um jogo de 8 bits num castelo que
devia soar 16 bits e sombrio. É a maior lacuna de "sensação" que sobra depois da arte.

## 2. Direção sonora

- **Alvo**: 16 bits de SNES num castelo medieval tomado pelo inferno, como a arte (`docs/design.md`, "Direção de arte").
  Instrumentos com timbre de cartucho: cordas e coro curtos, órgão, sinos, percussão grave, sintetizador com eco. Nada
  de orquestra moderna "limpa" nem de EDM.
- **Assinatura**: um tema curto (4–8 compassos) que volta em variações: abertura, Pátio, chefe, Ruptura. O jogador
  reconhece o jogo pelo tema.
- **Idle primeiro**: quem deixa o jogo rodando por horas não pode cansar. Música calma por padrão, intensidade só quando
  algo acontece (chefe, Ruptura, Fervor alto), silêncio de 30–90 s entre repetições, ambiente contínuo baixo.

## 3. O que precisa existir

| Peça | Quantidade | Notas |
|---|---|---|
| Tema da abertura | 1 | Loop de 60–90 s com o tema completo |
| Música por zona | 5 (Pátio, Salão, Cripta, Forja, Trono) | Loop de 90–150 s, em camadas (seção 4) |
| Chefe | 1–2 | Mais rápida, com o tema; uma variação para o Arauto da Ruptura |
| Ruptura e covil | 1 | Instável, violeta, distorcida |
| Mercador Errante | 1 vinheta | 5–8 s, quando ele aparece |
| Vinhetas curtas | 6–8 | Subir de nível, vitória sobre chefe, morte, Primoroso, Abrasado, Voto comprado |
| Ambiente por zona | 5 | Vento no Pátio, gelo rachando no Salão, gotas na Cripta, forja e brasa, trono e fogo |
| Efeitos com corpo | ~40 | Golpes por material (aço, osso, pedra, carne), passos, grunhidos por família, skills (giro, salto, pancada, grito), feitiços elementais para as classes novas |
| Interface | ~10 | Abrir e fechar janela, equipar, forjar por ferramenta, moedas |

Os sons de drop e de interface **continuam sintetizados**. São ícones sonoros, curtos e baratos, e já funcionam bem. O
que ganha arquivo é o que precisa de corpo: impacto, ambiente, música.

## 4. Música adaptativa (prática recomendada)

- **Camadas verticais**: cada música de zona sai em 3 trilhas sincronizadas (base, ritmo, tensão) que tocam juntas e
  entram ou saem com o volume. Calmo: só a base. Luta: entra o ritmo. Fervor alto, Ruptura ou elite: entra a tensão.
  Chefe: troca de música no fim do compasso. É o método mais comum em jogos e o mais simples no WebAudio, porque o
  relógio do WebAudio agenda as entradas com precisão
  ([bugnet.io](https://bugnet.io/blog/adaptive-music-a-beginners-guide),
  [abratabia](https://www.abratabia.com/web-game-audio/dynamic-game-music.php),
  [GDC 2021, Sackboy](https://www.gamedeveloper.com/game-platforms/pure-vertical-layering-for-game-music-composers-from-spyder-to-sackboy-gdc-2021-)).
- **Quem decide é a simulação**: o worker já manda a fase da luta (`RunPhase`) e os eventos (`FrameFx`). O áudio só
  lê isso, como a arena. Nada de regra de jogo no áudio.
- **Barramentos**: geral → música, ambiente, efeitos, loot, interface. Cada um com volume em Opções. Quando o chefe
  ruge ou o Primoroso cai, a música abaixa sozinha por meio segundo (ducking).
- **Aba escondida**: a música para e o ambiente também; os efeitos já são cortados. Ao voltar, o som entra aos poucos.
- **Mesmo volume percebido**: medir em LUFS, não pelo pico. Jogos lançados ficam entre −23 e −12 LUFS
  ([fórum do Defold](https://forum.defold.com/t/optimization-of-sounds-in-web-games/81860)). Proposta: música
  −18 LUFS, efeitos medidos contra ela, tudo normalizado por script (`ffmpeg loudnorm`) antes de entrar no jogo.

## 5. Formato e orçamento

- **Música fora do pacote inicial**: o limite de 2 MB vale para a primeira carga. Música e ambiente são carregados sob
  demanda por zona, como a arte da zona 2 já é, e a próxima zona é pré-carregada enquanto o herói está na atual.
- **Formato**: Opus (melhor qualidade por byte) com conferência de suporte no Safari e AAC como reserva. Cerca de 96
  kbps: uma faixa de 2 min em 3 camadas ≈ 4 MB por zona, fora da carga inicial.
- **Loop sem emenda**: pontos de loop no início e no fim do compasso; teste automático que confere que o fim da faixa
  volta para o começo sem estalo.
- **PWA e desktop**: o service worker guarda as músicas já tocadas; tudo local, sem CDN (regra do projeto).

## 6. Ferramentas

| Ferramenta | Para quê | Custo | Licença | Avaliação |
|---|---|---|---|---|
| **ACE-Step 1.5** (local, na mesma GPU do FLUX) | Esboços e faixas de música, com variações | Grátis | MIT, uso comercial permitido; o projeto diz que treinou só com material livre ([Hugging Face](https://huggingface.co/ACE-Step/acestep-v15-base/blob/main/README.md), [AMD](https://www.amd.com/en/blogs/2026/commercial-grade-ai-music-generation-on-amd-ryzen-ai-and-radeon-ace-step-1-5.html)) | **Primeira escolha para música.** O modelo pequeno roda com ~4 GB de VRAM ([NYU](https://rits.shanghai.nyu.edu/ai/ace-step-1-5-open-source-music-generation-that-rivals-commercial-ai/)), e o ComfyUI que a F8 já usa tem suporte. Não gera em camadas: as camadas saem de várias gerações com o mesmo tema, ou da edição no tracker |
| **Furnace** (tracker multi-chip, com SNES) | Acabamento à mão no estilo 16 bits; tema e vinhetas; separar camadas | Grátis | Programa GPLv2; a música feita nele é de quem fez ([Furnace](https://tildearrow.org/furnace/)) | Para quem for compor ou ajustar à mão |
| **ElevenLabs** (Music e Sound Effects, por API) | Efeitos com corpo (impacto, grunhido, ambiente) e música | Plano pago | Uso comercial nos planos pagos; jogo indie (< US$ 500 mil de receita) tem regra própria, e acima disso pede plano de estúdio ([termos](https://elevenlabs.io/eleven-music-model-specific-terms), [API](https://elevenlabs.io/music-api)) | **Melhor opção para efeitos com corpo**, se o usuário aceitar o custo |
| PixelLab `create_music` e `create_sound_effect` | Música e efeitos | Pede o Tier 2 (hoje recusam) | Termos do PixelLab | Só se o Tier 2 valer pelo resto (arte) |
| sfxr / jsfxr / ZzFX | Sons sintetizados de interface e loot | Grátis | Conferir a licença de cada repositório antes de usar | Complementa o que já existe em `sfx.ts` |
| Bibliotecas livres: Kenney (CC0), pacotes do GDC da Sonniss (livres de royalties), Freesound **só CC0** | Passos, ambiente, impactos de base | Grátis | Varia: guardar a licença de cada arquivo | Boa base para camadas de impacto |

**MCPs**: a busca no registro só achou o MCP da ElevenLabs para agentes de voz, que não serve aqui. Não precisa de MCP:
o caminho é um script como o `comfy-gen.mjs` da arte (ACE-Step pelo ComfyUI) e outro para a API de efeitos, se ela
for aprovada.

**Skills**: não há skill pronta de áudio de jogo no catálogo do usuário. Proposta: criar a skill de projeto
`game-audio`, no molde da `pixel-art-pipeline`:
- a direção sonora (seção 2);
- o pipeline: gerar, escolher, cortar o loop, normalizar em LUFS, codificar, registrar a licença no manifesto;
- os barramentos e as camadas (seção 4);
- o orçamento (seção 5);
- o checklist de revisão: ouvir no jogo, com 200 monstros, por 30 min, no celular.

A `game-feel` continua dona das regras de quando cada som toca.

## 7. Cuidados legais

- **Manifesto de licença por arquivo** (como os créditos da arte): origem, ferramenta, licença, data.
- **Steam**: a loja pede que se declare o conteúdo gerado por IA no formulário do jogo. Música e efeitos gerados entram
  nessa declaração.
- **Direito autoral**: saída de IA pura pode não ter proteção autoral em alguns países. Isso não impede usar a música,
  mas outros podem copiá-la. O acabamento à mão (Furnace) ajuda.

## 8. Ordem sugerida (no polimento final)

1. Barramentos, ducking e aba escondida no código, com os sons atuais (sem arquivo novo).
2. Skill `game-audio` e o pipeline (ACE-Step no ComfyUI, `loudnorm`, codificação, manifesto).
3. Tema e música do Pátio em 3 camadas, para validar a direção com o usuário antes de fazer o resto.
4. Ambiente das zonas e golpes por material (bibliotecas livres ou ElevenLabs).
5. As outras músicas e vinhetas.
6. Teste de 30 min parado: cansa? Mede o volume (LUFS) e a memória.

## 9. Perguntas para o usuário (quando chegar a hora)

1. Música só com ferramentas grátis e locais (ACE-Step e Furnace), ou vale pagar a ElevenLabs pelos efeitos com corpo?
2. A direção (16 bits de SNES, sombria, com tema que volta) está boa?
