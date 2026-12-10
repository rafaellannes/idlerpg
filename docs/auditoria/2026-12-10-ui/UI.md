# Interface (UI/UX): por que está feia, confusa e genérica, e o que fazer (2026-12-10)

Pedido do usuário: "ainda estou achando toda a interface muito feia, até com algumas fotos de mudanças que vi, ainda está
confuso demais ou com cara de genérica. A UI/UX não está legal". Combinado com a sessão de telas, a pedido dele.

- **Base:** `master` em `40bc227` (telas partes 1 e 2, identidade partes 1 e 2 com a atmosfera, skills novas).
- **Nada do jogo foi alterado.**
- **Skills:** `game-ui`, `frontend-design`, `accessibility-engineering`, `preact-ui` e `pixel-art-pipeline`.

## Resumo

O que deixa a interface com cara de site e confusa não é uma tela: é a soma de cinco coisas, todas medidas.

1. **Tudo tem o mesmo peso.** Retrato, rota, objetivo, Crônica, avisos, moedas e menu são caixas com a mesma moldura de
   bronze, o mesmo fundo e texto miúdo. Não existe âncora: o olho não sabe onde pousar. O HUD no meio da partida tem
   10 tamanhos de letra, 17 cores de texto e 16 fundos diferentes.
2. **Fonte de sistema em todo lugar.** O corpo do texto usa `system-ui, 'Segoe UI', Roboto` e os números usam
   `Consolas` (`src/ui/styles.css:33–34`). Só o que tem classe própria usa as fontes do jogo. Por isso, avisos,
   Crônica, objetivo e dicas leem como site: são 15–22 blocos de texto em fonte de sistema só no HUD.
3. **Texto demais e pequeno.** O HUD mostra 177 palavras no meio da partida; Personagem, 408; Filtro, 344 com 103
   controles; Skills, 289 com 45 controles. Há de 13 a 41 textos menores que 12 px por tela. Os ARPGs mostram ícone e
   número e deixam a explicação para a dica.
4. **Avisos empilhados sobre a arena.** Até 4 caixas de aviso uma em cima da outra na coluna esquerda. No celular, um
   aviso cobre o objetivo e corta o texto, e o balão do tutorial cobre o meio da arena. A `game-ui` manda no máximo 2,
   nunca sobre a arena.
5. **Janela é página, não cenário.** Fundo liso `#0e0c12`, abas de texto, listas e estados vazios cinzas com o nome
   escrito ("Elmo", "vaga vazia"). O "kit comum" planejado em `docs/revisao-telas.md` (seção 0) nunca foi feito: textura
   de couro e pedra, faixa de título com a marca, abas grandes, rodapé de atalhos, dica rica.

A sessão de telas chegou ao mesmo diagnóstico, por conta própria (seção 2).

## 1. Medições por tela

Ferramenta: `scripts/auditoria/ui-metricas.ts`. Saída em `ui/metricas-1440.json` e `ui/metricas-360.json`; capturas em
`screens/ui-*.png` (fora do git).

| Tela (1440 px) | Famílias de fonte | Tamanhos de letra | Cores de texto | Fundos | Estilos de borda | Palavras | Controles | Textos < 12 px |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Criação | 3 | 4 | 5 | 2 | 3 | 42 | 2 | 1 |
| HUD no meio da partida | 5 | 10 | 17 | 16 | 10 | 177 | 9 | 15 |
| Inventário | 6 | 16 | 13 | 23 | 10 | 229 | 36 | 37 |
| Personagem | 6 | 15 | 19 | 15 | 9 | **408** | 22 | 23 |
| Skills | 5 | 14 | 18 | 23 | 18 | 289 | 45 | **41** |
| Filtro | 5 | 14 | 15 | 20 | 11 | 344 | **103** | 14 |
| Bancada | 6 | 12 | 14 | 16 | 10 | 102 | 18 | 24 |
| Mapas | 5 | 12 | 17 | 17 | 11 | 176 | 11 | 13 |
| Opções | 5 | 12 | 15 | 20 | 12 | 242 | 34 | 13 |

- **Fontes no HUD:** Bahnschrift (34 blocos), system-ui (22), Alegreya SC (6), Jacquard 12 e Alegreya. A `game-ui`
  pede três papéis: Jacquard nos títulos, Alegreya SC nos rótulos, Alegreya no texto.
- **No celular** (360 px), qualquer janela cobre de 84% a 90% da tela.
- **O que está bom:** nenhum controle nativo do navegador (a frente de telas trocou os 20); nenhum rótulo em
  maiúsculas espaçadas; cantos retos e consistentes.

## 2. O que a sessão de telas acha (resposta à coordenação)

A sessão que fez as telas listou o que ela mesma acha confuso ou genérico. Bate com as medições:
- abertura em formulário de site;
- HUD com caixas iguais demais ("kit de cartões"), nenhuma peça se destaca e muito texto miúdo;
- janelas sem cenário: fundo liso, sem textura, sem faixa de título, abas só de texto;
- Personagem é uma lista longa de números; Filtro e Mapas ainda leem como formulário; faltam os emblemas de atributo e
  as gemas de resistência planejados;
- números na fonte do sistema;
- ícones de estilos misturados (glifos novos detalhados, menu e moedas chapados);
- Skills densa demais (catálogo, detalhe, medalhões e Insígnias numa janela só) e árvore de Talentos pequena e sem fundo;
- boneco do inventário com casas cinzas e rótulo de texto, sem silhueta; dica do item é um cartão de texto;
- celular em pé: o retrato ocupa o topo e a coluna da direita empilha texto.

## 3. Por tela (o que se vê nas capturas)

- **HUD** (`screens/ui-hud-meio-1440.png`):
  - a peça mais "de jogo" é o altar de baixo (globos de vida e Fúria, barra de skills), e ele divide a atenção com 9
    caixas;
  - à esquerda, 4 avisos empilhados (dica de início, vaga nova, pontos novos, "Nível 11!") e uma Crônica de 6 linhas
    iguais ("Chegou ao nível N");
  - à direita, rota e objetivo em duas caixas, com o objetivo em letra cinza miúda;
  - o botão "Equipar melhorias" é uma pílula verde de site;
  - o menu é de 8 ícones pequenos com uma letra por cima de cada.
- **Skills** (`ui-skills-1440.png`):
  - duas fileiras repetem a mesma coisa: em cima, a skill escolhida em cada vaga; embaixo, as 3 opções de cada vaga
    com "+" de 15 px;
  - depois vêm o detalhe com os marcos e as Insígnias, com uma frase longa explicando o que fazer;
  - a janela cobre dois terços da tela e mostra 45 controles.
- **Personagem** (`ui-personagem-1440.png`):
  - é uma planilha: 4 atributos com uma frase de 2 linhas cada em letra de 11 px, e dois botões empilhados
    ("+1" e "+ tudo");
  - embaixo, uma tabela de números em Consolas;
  - nenhum emblema, nenhum número grande, nenhuma separação em Ataque, Defesa e Outros, como o PoE faz.
- **Inventário** (`art/raw/telas2/inventario-computador.png` na pasta principal):
  - casas vazias cinzas com o nome escrito;
  - em cada item da bolsa, um "30" grande e uma seta verde por cima do ícone, o que vira ruído;
  - abas e botões retangulares lisos, rodapé de texto;
  - o quadro do herói ao lado está bom.
- **Celular** (`ui-hud-meio-360.png`):
  - o retrato ocupa o topo;
  - a arena fica com um terço da altura;
  - a metade de baixo é uma pilha de rota, aviso (que corta o texto do objetivo), altar e menu;
  - o balão do tutorial abre no meio da arena.
- **Arena:** o golpe com feixe branco e anel de fogo ainda esconde a heroína (P3.1 da 1ª auditoria; é da frente de
  efeitos, F3).

Referências lado a lado, montadas pela sessão de telas: `art/raw/ref/quadros/1-inicio-selecao.png`,
`2-inventario-item.png`, `3-personagem-skills.png`, `4-arvores.png` e `5-hud-ashensfall.png` (pasta principal, fora do
git). Nelas, Hero Siege e PoE têm material na janela (tecido vinho, couro), a raridade pinta o fundo do item, a dica do
item é a peça mais trabalhada e o HUD é quase só globos, barra e mini-mapa.

## 4. A direção: "uma âncora, o resto em silêncio"

### Princípios
1. **Uma peça memorável por tela, o resto sóbrio** (`frontend-design`). No HUD é o altar (globos e barra), com a marca
   em brasa no centro. Nas janelas é a faixa de título com a marca.
2. **O mundo é o fundo.** O que não precisa de caixa fica direto sobre a arena, com sombra: nome do herói, Crônica,
   objetivo. Caixa só para o que se clica ou o que agrupa decisão.
3. **Ícone e número na frente, frase na dica.** Nenhuma explicação de mais de uma linha fora da dica ou da primeira vez.
4. **Um aviso por vez.** Faixa centrada acima do altar, que some sozinha; o histórico vai para a Crônica.
5. **Fontes do jogo em tudo, numa escala curta.**

### Tokens (o que muda no `styles.css`)

| Item | Hoje | Proposta |
| --- | --- | --- |
| Texto | `system-ui, 'Segoe UI', Roboto` | `Alegreya` |
| Números | `Consolas` e Bahnschrift | `Alegreya SC` com algarismos tabulares (`font-variant-numeric: lining-nums tabular-nums`); confirmar que o subconjunto `woff2` guarda o recurso `tnum`, senão gerar de novo com ele |
| Tamanhos | 10–16 por tela | 6 no total: 12, 14, 16 e 20 (Alegreya e Alegreya SC); 24 e 48 (Jacquard 12, só títulos) |
| Cores de texto | 13–19 por tela | 4 papéis (osso `#e8d8bc` texto, bronze `#c4894a` rótulo, pedra `#9a8aa6` secundário, brasa `#f07a24` ação), mais raridade e elemento |
| Molduras | `celula.png` em toda caixa do HUD | uma moldura por papel: janela (`janela.png`), espaço de item (`celula-bolsa.png`), altar; o resto sem caixa |

### HUD (computador)

```
┌──────────────────────────────────────────────────────────────────────┐
│ [retrato] Isolde · Nv 11          Pátio em Cinzas        ◇◇◇◇◆ sala 5/5│
│                                                     objetivo, 1 linha  │
│                                                                      │
│                         (arena, sem caixas)                          │
│                                                                      │
│ Crônica: 3 linhas                  ── aviso, 1 linha ──                │
│ que apagam para cima        (VIDA)  [ 1 ][ 2 ][ 3 ][ 4 ][Q]  (FÚRIA)  ⚒ ☰│
└──────────────────────────────────────────────────────────────────────┘
```
- Protótipo sobre o jogo de verdade, com CSS injetado, sem mexer no código: `mocks/direcao-hud.css`, capturas
  `mocks/hud-antes-1440.png` (antes) e `mocks/hud-direcao-1440.png` (depois).
- O que muda no protótipo:
  - o herói sem cartão;
  - a Crônica como legenda de 3 linhas;
  - só o aviso mais novo, numa faixa acima do altar;
  - o objetivo numa linha sob a rota;
  - todo texto em Alegreya e os números em Alegreya SC;
  - o menu sem a letra por cima.
- O protótipo mostra a hierarquia e as fontes; os pontos abaixo pedem mudança de estrutura e arte.
- "Equipar melhorias" deixa de ser pílula verde e vira um brilho na bolsa do menu, com o número.

### Celular (em pé)

```
┌────────────────────┐
│ ◉ Nv11   ◇◇◇◇◆ 5/5 │  ← retrato pequeno no canto e rota numa linha
│                    │
│      ARENA         │  ← 60% da altura
│                    │
│ ─ aviso, 1 linha ─ │
│ (VIDA)[1][2][3](F) │  ← altar compacto
│ [bolsa][char][sk][☰]│ ← 4 atalhos e "mais" (as janelas abrem como folha de baixo)
└────────────────────┘
```
- As janelas abrem como folha que sobe de baixo, com a arena visível atrás.
- O balão do tutorial vai para o topo, como a `game-ui` já pede.

### Kit de janela (vale para todas)

```
╔═══════════ faixa de título com a marca em brasa ═══════════╗
║ [ABA GRANDE] [ABA GRANDE] [ABA GRANDE]                     ║  ← abas como estandartes (Hero Siege)
║  fundo com textura de couro e pedra (arte nova, FLUX)     ║
║  ... conteúdo: ícone + número; frase só na dica ...        ║
║ ───────────────────────────────────────────────────────── ║
║ clique: ver · botão direito: equipar · Shift: comparar     ║  ← rodapé de atalhos, uma linha
╚════════════════════════════════════════════════════════════╝
```

### Telas
- **Personagem:**
  - 4 emblemas de atributo com número grande e um "+" cada; o que o atributo dá vai para a dica;
  - abaixo, 3 blocos (Ataque, Defesa, Outros) com 5–6 números cada e a origem de cada número na dica, como o PoE;
  - meta: menos de 120 palavras visíveis.
- **Skills:**
  - uma fileira de 4 vagas com a skill escolhida e as outras 2 opções aparecendo só ao clicar na vaga;
  - o detalhe com os marcos ocupa o resto;
  - as Insígnias entram como 2 encaixes no próprio detalhe, sem frase fixa;
  - meta: até 25 controles visíveis.
- **Inventário:**
  - silhueta de pixel art no lugar do nome em cada espaço vazio;
  - o nível do item só na dica; a seta de melhoria como canto aceso, sem número;
  - a raridade pinta o fundo da casa.
- **Filtro:** as regras viram linhas de ícones (raridade, tipo, nível), com 3 presets grandes em cima e o modo avançado
  fechado. Meta: até 30 controles na vista inicial.
- **Dica de item:** a peça mais trabalhada: nome na cor da raridade, base, separadores finos, afixos com tier, "agora ⟶
  com esta peça" e o rodapé de atalhos.
- **Estados vazios:** silhueta ou selo com a regra de liberação ("abre ao vencer o Salão"), nunca uma caixa cinza com
  texto.

### Metas para a próxima medição (pelo `ui-metricas.ts`)
- **Fontes:** zero blocos em fonte de sistema (system-ui, Bahnschrift, Consolas); no máximo 3 famílias por tela.
- **Escala:** no máximo 6 tamanhos de letra e 6 cores de texto por tela, sem contar raridade e elemento.
- **HUD:** no máximo 60 palavras no meio da partida; no máximo 1 aviso visível.
- **Janelas:** no máximo 150 palavras e 30 controles na vista inicial, e 55% da tela coberta em 1440 px.
- **Acessibilidade:** zero violação séria no `a11y.ts` (a F9 entra nesta frente).

## 5. Plano (frente nova F10, "Interface", que absorve a F9 de acessibilidade)

1. **Base:**
   - fontes e escala;
   - cores de texto em 4 papéis;
   - política de avisos (1 por vez);
   - HUD sem caixas onde não precisa;
   - as correções da F9 (contraste, "+" de 24 px, atalhos de uma tecla, movimento reduzido, regiões).

   Só CSS e um pouco de JSX. É o que o protótipo mostra.
2. **Kit de janela:** faixa de título com a marca, abas-estandarte, rodapé de atalhos, dica rica. Arte nova pela frente
   de arte: textura de couro e pedra que se repete, silhuetas dos espaços do boneco, selo de "trancado". Usa FLUX
   local, de graça; o PixelLab só para o que o FLUX não resolver.
3. **Telas, uma por vez, cada uma com captura antes e depois e as metas acima:** Personagem, Skills, Inventário (com a
   dica), Filtro, Bancada, Mapas, Opções.
4. **Celular:** arena em 60% da altura, altar compacto, janelas em folha de baixo.

**Coordenação:**
- a abertura (F8) espera a base para nascer no mesmo padrão;
- os ícones de talento (sessão de telas, worktree `f0a-icones`) seguem em paralelo;
- a frente de efeitos (F3) cuida da arena, incluindo a heroína escondida no golpe.

## Fontes

- [Unity: noções de UI e UX em jogos](https://unity.com/blog/video-game-ui-ux-basics)
- [Game Developer: equilíbrio entre informação e expressão na UI](https://www.gamedeveloper.com/design/-ux-design-balancing-information-and-its-expressiveness---analysis-of-ui-information-presentation-of-games)
- [UX Collective: como não sobrecarregar o jogador](https://uxdesign.cc/how-to-not-overwhelm-players-c0e1d14c6b4c)
- [Outlook Respawn: menus, HUD e retorno](https://respawn.outlookindia.com/gaming/gaming-guides/ui-and-ux-in-games-building-menus-huds-and-feedback-systems)
- [Roblox: hierarquia da informação](https://create.roblox.com/docs/en-us/production/game-design/ui-ux-design)
- [PocketGamer.biz: evolução dos sistemas dos RPGs idle](https://www.pocketgamer.biz/game-analysis-the-evolution-of-idle-rpg-systems)
- [PocketGamer.biz: o que faz a UI de celular parecer boa](https://www.pocketgamer.biz/the-magic-that-makes-mobile-ui-look-good-and-feel-great)
- [The Star: densidade de informação nos jogos](https://www.thestar.com.my/tech/tech-news/2026/01/12/designing-for-video-game-complexity)
- [Fórum do Last Epoch: grandes melhorias de UI](https://forum.lastepoch.com/t/huge-ui-improvements-are-coming)
- [Fórum do Last Epoch: reforma das dicas](https://forum.lastepoch.com/t/overhauling-tooltips-to-better-present-information/16076)
- [PC Gamer: prévia do PoE 2 (inventário de gemas mais claro)](https://pcgamer.com/path-of-exile-2-preview)
