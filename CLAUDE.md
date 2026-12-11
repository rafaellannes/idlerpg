# Oathbrand — Idle ARPG de Eras

Idle ARPG de temporadas ("Eras") no navegador: combate automático, loot e crafting com receitas fixas,
pixel art top-down. Inspirado em PoE (profundidade de build) + Hero Siege (estrutura, crafting) + Torchlight (QoL).

## Leia antes de trabalhar

1. `docs/PROGRESSO.md` — estado atual, o que está pronto, o que falta, próximos passos. **Atualize ao fim de cada sistema.**
2. `docs/DECISOES.md` — decisões tomadas durante a implementação (e por quê). Adicione uma linha a cada decisão nova.
3. `docs/ARQUITETURA.md` — pastas, fluxo simulação → render, formato do save, comandos.
4. `docs/design.md` — documento de design original (fonte da verdade do jogo). A seção "O prompt" define a Fase 1.
5. `docs/retencao.md` — técnicas de recompensa/retenção com contrato ético. **A cada etapa do projeto**, pesquisar
   novas referências adequadas àquela etapa e atualizar este arquivo (pedido do usuário).
6. `docs/arte.md` — referências visuais, packs de arte candidatos e licenças. Ler antes de mexer em arte ou UI.

## Regras do projeto

- **Glossário obrigatório**: nunca usar nomes de PoE/Hero Siege no jogo, nem copiar nomes ou peças de interface do
  Ashensfall (referência visual, não fonte de nomes; ver `docs/DECISOES.md`, 2026-12-09). Era, Crônica, Círculo Infernal I–X,
  Carta das Cinzas, Selo de Mapa, Espiral, Nível de Lenda, Árvore da Brasa, Voto, Renome, Insígnia,
  Ruptura (Lascas/Coração), Comum/Encantado/Primoroso, Pedra de Ascensão, Martelo de Reforja,
  Óleo de Polimento, Cinza Arcana, Têmpera 0–5, Abrasado (raridade dos únicos; EN Emberwrought). Tabela completa em `docs/design.md` → "Nomes do jogo".
- **A UI nunca altera estado nem calcula regra de jogo.** Clique → comando tipado (zod) → worker valida →
  snapshot → UI. DPS, vida efetiva, comparação "e se" vêm prontos do worker.
- **Simulação determinística**: todo aleatório vem de `sim/rng.ts` com seed. Nada de `Math.random()` ou
  `Date.now()` dentro de `src/sim/` (o tempo da simulação é o contador de ticks; o tempo real só entra pelo driver).
- **Dados separados da lógica**: números de balanceamento ficam em `src/data/*.json`, validados por zod em
  `src/data/schemas.ts`. Nunca hardcode número de balanceamento em código.
- **Afixos guardam percentil (0–1)**, o valor é calculado pela tabela atual (permite rebalancear itens antigos).
- TypeScript estrito, **sem `any`**. Textos de UI via `src/i18n` (PT-BR primeiro).
- **Nenhuma tarefa está pronta sem teste.** Bug corrigido começa com teste que falha.
- **Revisão adversarial ao fim de cada parte** (pedido do usuário): carregar as skills do projeto que cobrem o que mudou
  (lista abaixo) e revisar o diff contra cada uma, com ceticismo, procurando defeito real; corrigir antes de dar como
  pronto. Rodar também `npm run test:browser` e olhar as capturas da vitrine quando mexer em arena ou efeitos.
- **Sessões em paralelo** (pedido do usuário): cada tarefa num branch `claude/<tarefa>` com worktree própria; a pasta
  principal fica no `master` só para integrar e jogar. Integrar com `node scripts/git/integrar.mjs <branch>` depois de
  `git rebase master`. Fluxo, portas e conflitos comuns: `docs/FLUXO-GIT.md`.
- Fase atual: **Fase 1 (MVP)**. Fora do escopo agora: ver "FORA DO INÍCIO" em `docs/design.md`.
  Ao terminar a Fase 1 + simulador: **parar e pedir revisão antes da Fase 2**.

## Skills do projeto (`.claude/skills/`)

Carregue a skill antes de mexer na área: `pixijs` (arena, `src/render`), `preact-ui` (`src/ui`, Preact 11 + signals),
`game-ui` (qualquer tela, janela, HUD, aviso ou mockup: kit, molduras, fontes, toque, celular),
`frontend-design` (direção visual), `game-feel` (efeitos, números, som, pausa de impacto, gatilhos e cadeias),
`pixel-art-pipeline` (gerar, revisar ou importar sprite, sala, ícone, efeito ou moldura), `browser-platform` (worker,
save, trava de aba, PWA, empacotamento), `zod-v4` (schemas), `vite`, `vitest`, `javascript-testing-expert` (testes e
fast-check), `arpg-balance` (qualquer número em `src/data`), `accessibility-engineering` (auditar acessibilidade das
telas), `systematic-debugging` (qualquer bug ou teste falhando: causa raiz antes de corrigir),
`verification-before-completion` (antes de dizer que algo está pronto), `memory-leak-debugging` (memória que cresce em
sessão longa: instantâneos de heap pelo MCP `chrome-devtools`, configurado por máquina, comando em
`docs/auditoria/2026-12-10/mcps.md`) e `auditoria` (auditorias e reauditorias: só mede e propõe, não corrige; tudo em
`docs/auditoria/<data>/`).
Origem e licença de cada uma: `.claude/skills/SOURCES.md`. Skills só no projeto, nunca globais; skill de terceiros só
depois de ler o conteúdo e conferir a licença.

## Plataformas

Agora: navegador (desktop e mobile) + PWA, 100% local, sem backend. Futuro: versão Windows/Steam (empacotar o bundle
estático) e online na Fase 3 (instâncias por jogador, mercado, grupos). Por isso: nada de CDN, caminhos relativos,
recursos de plataforma atrás de interfaces, simulação determinística. Backend só com aprovação explícita.

## Comandos

```powershell
npm install
npm run dev          # servidor Vite (http://localhost:5173); Opções mostra o laboratório de teste (níveis, materiais)
npm test             # Vitest (unitários, propriedades, golden)
npm run test:browser # Vitest no Chromium (tests/browser): layout real e vitrine de efeitos (capturas em art/raw/fx-vitrine)
npm run test:all     # os dois
npm run typecheck    # tsc --noEmit
npm run build        # build de produção + checagem do orçamento de bundle
npm run balance      # simulador de balanceamento sem tela (scripts/balance.ts); `-- 10 1 all versao` com o limite desta versão
node scripts/git/integrar.mjs claude/<tarefa>  # integra o branch de uma sessão no master (docs/FLUXO-GIT.md)
npm run personas     # primeira hora de quem joga (parado e ativo, 8 sementes, limite desta versão): mortes, Pátio, campanha
```

Modo de teste no navegador: `?test=1` (seed fixa, tempo congelado, `window.__TEST__`).

## Mapa rápido do código

- `src/sim/` regras puras (sem DOM): rng, itens, stats, combate, crafting, economia, filtro, eventos de mapa, game.
- `src/bridge/` protocolo de comandos (zod) e tipos de snapshot.
- `src/worker/` Web Worker que roda a simulação, autosave e snapshots.
- `src/render/` arena PixiJS + gerador de sprites pixel art.
- `src/ui/` Preact + signals: `kit/` (componentes), `panels/` (abas), `hooks/`.
- `src/persist/` IndexedDB, migrações de save, trava de aba (Web Locks).
- `src/data/` JSON de balanceamento + schemas zod. `src/i18n/` traduções.
- `scripts/balance.ts` simulador sem tela.

## Economia de tokens (pedido do usuário, 2026-12-11)

- Saídas longas de Bash/PowerShell são encurtadas por um hook (`.claude/hooks/encurtar-saida.mjs`): o texto inteiro fica em
  `.claude/saidas/`, e o caminho aparece na saída. Leia o arquivo só se precisar do meio.
- Tarefa nova começa em sessão nova, com o estado lido de `docs/QUADRO.md`, `docs/DECISOES.md` e `docs/PROGRESSO.md`; nada
  importante pode existir só na conversa. Ao terminar uma parte, registre ali antes de parar.
- Testes e simulações com saída filtrada; leitura de arquivos por trecho; relatório final curto.

# Compact instructions

Ao compactar, preserve: o branch e o último commit; a tarefa atual e o que falta; as decisões do usuário desta sessão (com
as palavras dele); os números medidos que ainda vão ser comparados; os caminhos de capturas e relatórios citados. Pode
descartar saídas de comando, conteúdo de arquivos já lidos e tentativas que deram errado.
