# Acessibilidade (2026-12-10)

Pedido do usuário: "pode rodar a auditoria de acessibilidade". Feita sobre o `master` em `bdefd73`, que já tem as telas
partes 1 e 2 e as skills novas. A atmosfera, ainda sem commit na pasta principal, ficou de fora. Nada do jogo foi
alterado. Skill: `accessibility-engineering` (WCAG 2.2 AA), mais `game-ui` e `preact-ui`.

## Como foi feito

- **axe-core 4.13.0**: a mesma versão que o `@axe-core/cli@4.13.0` fixado pela skill usa. Foi injetado pelo Playwright
  em **16 telas por largura**, em 1440 e 360 px. As telas:
  - criação do herói e HUD;
  - as 7 janelas abertas (a Ruptura estava trancada);
  - as abas internas de cada janela: Bancada › Mercador e Receitas; Inventário › Materiais, Lixeira e Baú; Skills ›
    Árvore; e as demais.

  A linha de comando do axe só enxergaria a página inicial, porque as janelas abrem por clique. Regras: `wcag2a`,
  `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` e `best-practice`.
- **Teclado**, automatizado:
  - percurso do Tab na criação, no HUD e na Bancada;
  - foco visível;
  - foco preso;
  - Esc fechando cada janela.
- **Zoom de 200%** (janela de 720×450 CSS px), **cores forçadas** (alto contraste do Windows) e **movimento reduzido**.
- **Não feito:**
  - **pa11y**, que baixaria outro Chromium, de ~150 MB, só para repetir as regras na página inicial;
  - **leitor de tela** (NVDA ou VoiceOver): é teste manual e fica **não testado**;
  - a **arena**, que é um canvas: o que ela mostra precisa estar no HUD e na Crônica.
- **Ferramenta:** `scripts/auditoria/a11y.ts` (reutilizável). Saída em `a11y/axe-1440.json`, `a11y/axe-360.json`,
  `a11y/zoom200.json` e `logs/a11y.txt`. As capturas ficam em `screens/`, fora do git.

## Resultado

| | 1440 px | 360 px |
| --- | --- | --- |
| Telas auditadas | 16 | 16 |
| Crítico | 0 | 0 |
| Sério | contraste (4 tipos de elemento, 73 ocorrências em 14 telas); alvo menor que 24 px (6) | contraste (3 telas, 14); alvo menor que 24 px (1) |
| Moderado | sem `main` na criação; conteúdo fora de regiões (todas as telas); salto de nível de título (Bancada) | o mesmo |
| A revisar à mão (axe "incompleto") | contraste sobre imagem (404 elementos), papel ARIA permitido (14) | — |

**O que está bom:**
- o Tab passa por todos os controles, na ordem da tela, sem prender o foco;
- quase todos os controles mostram foco (contorno ciano ou bronze);
- Esc fecha todas as janelas;
- com zoom de 200%, nada transborda nem corta janela;
- a página declara `lang="pt-BR"`;
- existe escala de texto (`--text-scale` em Opções);
- avisos, objetivo, Crônica, onda e anúncio de zona usam `aria-live` ou `role="status"`;
- com cores forçadas, as janelas ficam em preto no branco e legíveis.

## Achados

**[ALTO] A1 Contraste de texto abaixo de 4,5:1 (WCAG 1.4.3, AA)**
- Onde: `src/ui/styles.css`, em quatro lugares:

  | Elemento | Cor do texto / fundo | Tamanho | Contraste | Telas |
  | --- | --- | --- | --- | --- |
  | Hora de cada linha da Crônica (`.tom-plain > time`) | `#6f6676` / `#22262a` | 12 px | 2,78:1 | todas as 14 telas com HUD |
  | Nome do espaço vazio no boneco (`.slot-label`: Elmo, Anel, Peito...) | `#6f6676` / `#292e32` | 10 px | 2,5:1 | Inventário |
  | Tipo da vaga de skill vazia (`.sk-vaga-tipo`) | `#7d5836` / `#120f17` | 11 px | 3:1 | Skills |
  | Nome da zona trancada na rota (`.zona-locked .rota-nome`) | `#7b7267` / `#0e0c12` | 16 px | 4,11:1 | Mapas |

- Evidência: `a11y/axe-1440.json` e `a11y/axe-360.json`, regra `color-contrast`.
- Por que importa: texto cinza escuro em fundo escuro some para quem enxerga pouco e em tela de celular no sol.
- Correção:
  - use a pedra clara da paleta (`#9a8aa6`) na hora da Crônica (4,76:1), na vaga de skill vazia (5,93:1) e na zona
    trancada (6,07:1);
  - no rótulo do espaço vazio (10 px sobre `#292e32`), `#9a8aa6` dá 4,28:1 e ainda falha. Use um tom mais claro
    (`#b8aec2`, 6,45:1, como token novo de pedra clara) ou aumente o texto para 12 px;
  - o "apagado" de trancado e vazio pode vir de itálico, ícone ou borda tracejada, não de cor escura.
- Como verificar: `npx tsx scripts/auditoria/a11y.ts` sem a regra `color-contrast` nas 16 telas.

**[MÉDIO] A2 Botões "+" de rank menores que 24 px (WCAG 2.5.8, AA)**
- Onde: `.sk-mais` em `src/ui/panels/skills.tsx`.
- Evidência: 6 botões em 1440 px e 1 em 360 px abaixo de 24×24 sem espaço em volta (`target-size`).
- Por que importa: é o botão mais usado da janela de Skills. No toque, erra-se o alvo. A `game-ui` pede 44 px em
  ponteiro grosso.
- Correção: área de clique de pelo menos 24×24 (44×44 com `pointer: coarse`), mesmo com o desenho menor (padding ou
  `::before` invisível).
- Como verificar: sem `target-size` no axe; `tests/browser/layout.test.tsx` cobrindo a janela de Skills.

**[MÉDIO] A3 Atalhos de uma letra sem como desligar (WCAG 2.1.4, nível A)**
- Onde: `src/ui/App.tsx`, atalhos I, C, T, M, F, B e R sem modificador (texto em `settings.shortcuts`).
- Evidência: o `onKey` abre a janela com a tecla sozinha, e Opções não tem como desligar nem trocar a tecla.
- Por que importa: quem usa entrada por voz dispara janelas sem querer, ao ditar palavras.
- Correção: chave "Atalhos de uma tecla" em Opções, com o `Toggle` do kit, ligada por padrão e salva nas
  configurações; desligada, os atalhos pedem Shift ou não funcionam.
- Como verificar: teste de componente com a chave desligada; apertar "i" não abre o Inventário.

**[BAIXO] A4 O jogo ignora o "reduzir movimento" do sistema**
- Onde: `src/` não lê `prefers-reduced-motion` em lugar nenhum. A opção própria "Reduzir tremidas e flashes" existe,
  mas começa desligada.
- Por que importa: quem tem sensibilidade a movimento (vestibular) já avisa o sistema. O jogo treme e pisca até a
  pessoa achar a opção. É boa prática; a WCAG 2.3.3 é AAA.
- Correção: no primeiro uso, "Reduzir tremidas e flashes" começa ligada quando `matchMedia('(prefers-reduced-motion: reduce)')`
  for verdadeiro. A escolha do jogador continua valendo depois.
- Como verificar: teste com o `matchMedia` simulado.

**[BAIXO] A5 Regiões e títulos**
- Onde: a tela de criação não tem `<main>`. O conteúdo do HUD (nome, moedas, zona) fica fora de regiões nomeadas. A
  Bancada pula de nível de título (`h4` sem `h3`) em "Equipados" e no "Vendedor" do Mercador.
- Por que importa: o leitor de tela navega por regiões e títulos.
- Correção:
  - `<main>` na criação;
  - `<header>` ou `role="region"` com `aria-label` nas faixas do HUD;
  - níveis de título em sequência na Bancada.
- Como verificar: sem `landmark-one-main`, `region` e `heading-order` no axe.

**[BAIXO] A6 Foco fraco no botão Fechar**
- Onde: `.fechar:focus-visible` (`src/ui/styles.css:466`) tira o contorno e só muda a borda de 1 px para bronze.
- Correção: manter o contorno padrão (`2px solid var(--cyan)` da linha 44) ou uma borda de 2 px.
- Como verificar: o percurso do Tab na Bancada sem o Fechar na lista `noVisibleFocus`.

**Não testado** (precisa de pessoa ou de ferramenta não instalada):
- leitor de tela (NVDA no Windows): a ordem de leitura do HUD, os avisos e as dicas de item;
- as formas de raridade (■ ◆ ★) com cores forçadas no tamanho real;
- o pa11y.

## Quem corrige

Tudo é interface (`src/ui`, `styles.css`) e cabe numa frente pequena. Vai para o quadro como **F9 (acessibilidade)**,
depois que a sessão de telas fizer o commit, para não disputar `styles.css` e `frame.tsx` com ela.
