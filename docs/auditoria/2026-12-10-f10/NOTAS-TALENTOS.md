# Notas para quem pegar a tela de Talentos (deixadas pela F10, 2026-12-11)

Esqueleto aprovado: `docs/auditoria/2026-12-10-ui/prototipo-talentos-2/` (66 nós, 5 Votos, "−" para devolver).
Snapshot e comandos: os da F11 (`TreeView`, `TreeEntryView`; `allocNode`, `refundTalent`, `resetTree`).

## O que muda fora da tela quando a F11 entrar (pontos de Talento separados)

- **Skills ainda usa `tree.points`** (skill + Talento). Troque por `tree.skillPoints` em `src/ui/panels/skillScreen.tsx`.
- **"Ponto sem destino" fica errado:** o ponto de skill não vai mais para os Talentos. Ajuste:
  - `pointSink` no `src/sim/snapshot.ts`;
  - o aviso e o botão "Ir para Talentos" da Skills;
  - o passo `skillsTalents` do guia (`guideView` e os textos `onb.skillsTalents*`);
  - os testes que dependem disso: `tests/sim/skillScreen.test.ts` (pointSink e guia), `tests/ui/panels/skillScreen.test.tsx`
    ("ponto sem destino"), `tests/browser/layout.test.tsx` ("Ponto sem destino") e `tests/browser-toque/guia.test.tsx`.
  - Os Talentos provavelmente pedem um passo de guia próprio, com `talentPoints`.

## A tela provisória que sai

- Hoje o item Talentos do trilho abre `SkillsPanel` (`src/ui/panels/skills.tsx`), com as abas Talentos e IA do herói.
- A **IA do herói** precisa de outro lugar antes de você apagar essa tela. O README de Skills propõe:
  - poções no cinto do Equipamento;
  - regras de uso nos ícones de uso da Skills.
- `skills.tsx` também exporta `paramText` e `glyphOf`, que a tela de Skills usa: mantenha ou mova.

## Tela do Herói, trilho e App (arquivos compartilhados)

- Ponha `'talents'` no `FULL` de `src/ui/heroScreen.tsx`.
- Tire a regra `html:not(.retrato) .janela.janela-talents { width: min(980px, 100%) }` do `styles.css`.
- Acrescente `.tela-corpo.tela-cheia.janela-talents > .janela-corpo`, como nas outras telas.
- `subtitleOf` em `App.tsx`: o caso `talents` hoje mostra o nível; o esqueleto quer os pontos de Talento ao lado do título.
  Um componente pode ir ali, como o `BenchPocket` da Bancada.
- No celular estreito, o trilho com 9 ou 10 telas fica em duas fileiras (`data-abas`). A carta e os avisos sobem com
  `--trilho-h`; uma carta presa nova deve usar `.carta`, que já respeita isso.

## Kit

- **`ActionButton`** (`.acao-btn`, 44 px, borda de brasa) para a ação principal: Redistribuir, "Fazer o Voto", "+1".
  Aceita os atributos de botão (eventos, `aria-describedby`). `Button small` só para ações secundárias.
- **Confirmação do Voto:** use `askConfirm` ou o `Modal` do kit.
  - O `Modal` entra numa pilha (`closeTopLayer`): o Esc fecha só ele, e ele já tem o × de 44 px para o toque.
  - Não registre outro Esc no `window`: o teclado do jogo é o `onGameKey`, em `src/ui/keys.ts`.
- **Os três números:** use `Numero` com `delta` absoluto, como Skills e Atributos. O `whatIf` da F11 traz frações
  (dps, ehp) e um `sheet` com antes e depois. A tela não calcula: peça à F11 os deltas absolutos `{ dps, life, ehp }` ou
  mostre o que vier pronto.

## Padrões que já resolveram problemas

- **Cartas:** abra ao passar o mouse e também no foco do teclado (o `tip` de `skillScreen.tsx`).
  - Só abra no hover com `canHover()`. No toque, o primeiro toque seleciona e prende a carta com as ações ("+1", "−1").
  - A carta abre embaixo do alvo e nunca cobre os três números (`place()` de `skillScreen.tsx`).
- **Nomes de classe genéricos já em uso:** `.trilha` (HUD), `.palco`, `.poco`, `.numeros`, `.marca`, `.medalhao` (dentro
  de `.skl`). A árvore antiga usa `.tal-*`, e os seletores do guia apontam para `.tal-no.livre` (`styles.css`, bloco
  `.guia-*`). Se trocar a classe dos nós, atualize o guia.
- **`.poco` agora quebra linha em todas as telas** (o Redistribuir com nome).
- **Ícones dos 46 nós novos:** ainda não existem; use o glifo do sub-ramo (`glyphIcon`), como os medalhões da Skills.

## Testes

- **No navegador**, meça só depois de `allFonts()` (`tests/browser/layout.test.tsx`): uma face que ainda não começou a
  carregar não entra no `document.fonts.ready`.
- **No toque:**
  - dois toques no mesmo ponto em menos de ~600 ms viram duplo toque, mesmo entre testes (achado da F8; o `setup.ts`
    espera 650 ms);
  - use `commands.tap`, `tapAt`, `touchHold` e `touchDrag`, nunca `element.click()`.
- **Toque lento:** um toque que dura mais que o "segurar" pode mandar um clique atrasado sobre a carta que acabou de
  abrir. A Equipamento engole esse clique até o próximo toque (`swallowNextClick`). Se a árvore tiver "segurar para pôr
  vários", repita o padrão.
- **Capturas:** `art/raw/telas2/` fica fora do git. Copie as que for mostrar para `docs/auditoria/<data>/`.
