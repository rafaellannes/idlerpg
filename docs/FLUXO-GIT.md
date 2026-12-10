# Fluxo de branches para sessões em paralelo

Pedido do usuário em 2026-12-10, depois de duas sessões escreverem ao mesmo tempo na mesma pasta e no mesmo branch:
"faz tipo um git flow para poderem trabalhar simultâneo".

**Regra:** uma tarefa = uma sessão = um branch `claude/<tarefa>` numa worktree própria. A pasta principal
(`C:\Users\Rafael\Projetos\idlerpg`) fica no `master` e serve só para integrar e jogar; ninguém edita nela.

## Branches

| Branch | Para quê | Quem escreve |
| --- | --- | --- |
| `master` | Versão integrada, sempre verde (tipos, lint, testes, build) | Só o `integrar.mjs`, por avanço direto (fast-forward) |
| `claude/<tarefa>` | O trabalho de uma sessão, numa worktree em `.claude/worktrees/<tarefa>` | Só aquela sessão |
| `release/<versão>` e tag `v<versão>` (futuro) | Quando houver build publicada (PWA hospedada, Steam) | Quem publica |

Por que não há `develop`: há um usuário e ainda nenhuma versão publicada, então um `develop` seria uma cópia do `master`.
Ele entra junto com `release/` quando houver o que publicar.

## Começar uma tarefa

- **No app:** nova sessão com worktree. Ela cria `.claude/worktrees/<nome>` e o branch `claude/<nome>`.
- **Sessão que inicia outra:** use `start_session` com `use_worktree: true`. Nunca abra uma segunda sessão na pasta
  principal.
- **Uma vez, na worktree:** `npm ci`. O `node_modules` não é compartilhado (~290 MB); o Chromium do Playwright é.
- **Arte com PixelLab:** a chave `pixellabtoken.json` existe só na pasta principal e fica fora do git. Na worktree,
  defina `$env:PIXELLAB_TOKEN` ou copie o arquivo para a raiz da worktree; o `.gitignore` já o ignora. Nunca o commite.
- **ComfyUI / FLUX:** uma geração por vez, porque todas as sessões usam a mesma GPU.
- **Servidor de desenvolvimento:** cada porta é de uma frente só, pela tabela de portas do `docs/QUADRO.md`. A pasta
  principal usa `oathbrand-dev` (5173); as worktrees usam `oathbrand-dev-2` a `oathbrand-dev-7` (5174 a 5179) no
  `.claude/launch.json`. Cada porta tem seu próprio save (IndexedDB por origem): duas versões do código na mesma porta
  mandam o save para a quarentena ("versão antiga guardou sem conseguir abrir"). Isso é esperado no desenvolvimento,
  não é defeito; os saves de desenvolvimento são descartáveis.
- **Capturas:** `npm run test:browser` grava em `art/raw/fx-vitrine` dentro da própria worktree.

## Durante

- Commits pequenos no próprio branch, sem linha de co-autor.
- Nos arquivos que todos tocam (lista abaixo), só acrescente, e de preferência no fim da tarefa.
- Antes de mexer num arquivo que outra sessão está mexendo, combine por mensagem com ela (como as sessões de telas e de
  skills fizeram com `src/ui/panels/skills.tsx`).
- Quando outra tarefa entrar no `master`, rode `git rebase master` no começo do seu próximo passo.

## Integrar no master (uma integração por vez)

1. Na worktree: `git rebase master`, resolvendo os conflitos (abaixo).
2. Rode:

   ```powershell
   node scripts/git/integrar.mjs claude/<tarefa>
   ```

   Acrescente `--navegador` se mexeu em arena, efeitos ou telas, e `--simular` para só conferir o estado. O script:
   - confere que o `master` está limpo e que o branch não tem nada sem commit e já está em cima do `master`;
   - roda tipos, lint, testes unitários e build na worktree;
   - avança o `master`;
   - trava contra duas integrações ao mesmo tempo.
3. Limpe: arquive a sessão no app (isso remove a worktree) ou rode
   `git worktree remove .claude/worktrees/<tarefa>` e `git branch -d claude/<tarefa>`.
4. Envie ao GitHub (`git push`) só quando o usuário pedir.

## Conflitos comuns e como resolver

| Arquivo | Resolução |
| --- | --- |
| `docs/DECISOES.md`, `docs/PROGRESSO.md`, `docs/retencao.md`, `CLAUDE.md`, `.claude/skills/*` | Só acréscimos: mantenha os dois lados |
| `src/i18n/pt-BR.json` (e `en.json`) | Mantenha as chaves dos dois lados; o JSON precisa continuar válido; rode os testes de i18n |
| Versão do save (`src/persist/migrations.ts`, `SAVE_VERSION`, `MIGRATIONS` e fixture em `tests/persist`) | Se os dois subiram a versão, quem integra depois renumera a sua migração para a seguinte e atualiza o fixture |
| Snapshots golden (`tests/sim/__snapshots__`) | Não resolva à mão: depois do rebase, `npx vitest run -u` de propósito e o motivo em `docs/DECISOES.md` |
| `src/data/*.json` (balanceamento) | Junte os dois e rode de novo `npm run balance -- 10 1 all versao` e `npm run personas`: o número de uma sessão muda o resultado da outra |
| Arte (`src/assets/*`) | Binário: escolha um dos lados e regere o outro a partir do prompt em `art/prompts` |

## GitHub

O CI (`.github/workflows`) roda em todo push, de qualquer branch. Opcional, e decisão do usuário: proteger o `master` no
GitHub exigindo o CI verde.
