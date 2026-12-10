# Skills do projeto: origem e licença

Skills ficam só neste repositório (`.claude/skills/`), nunca globais. Antes de instalar uma skill de terceiros:
ler `SKILL.md` e anexos, conferir licença, scripts, hooks e permissões. Nenhum script de terceiros foi executado.

## De terceiros (copiadas sem alteração)

| Skill | Origem | Commit / data | Licença | Para quê |
| --- | --- | --- | --- | --- |
| `pixijs` | https://github.com/pixijs/pixijs-skills (oficial do PixiJS), pasta `skills/pixijs` | `9378438` / 2026-11-12 | MIT © PixiJS | API do PixiJS v8 e armadilhas silenciosas (arena) |
| `vite` | https://github.com/antfu/skills (Anthony Fu, time do Vite/Vitest), gerada de vitejs/vite | `cc6da2c` / 2026-12-09 | MIT © Anthony Fu | Vite 8 (Rolldown/Oxc), config, worker, build |
| `vitest` | https://github.com/antfu/skills, gerada de vitest-dev/vitest | `cc6da2c` / 2026-12-09 | MIT © Anthony Fu | Vitest 5: API, mocks, snapshots, cobertura |
| `javascript-testing-expert` | https://github.com/dubzzz/fast-check (autor do fast-check), `skills/javascript-testing-expert` | `bd681d0` / 2026-12-09 | MIT © Nicolas Dubien | Testes por propriedade com fast-check |
| `frontend-design` | https://github.com/anthropics/skills (oficial da Anthropic), `skills/frontend-design` | `c82f95b` / 2026-12-09 | Apache-2.0 © Anthropic (LICENSE.txt na pasta) | Direção visual da UI: tipografia, paleta, evitar cara de template |
| `verification-before-completion` | https://github.com/obra/superpowers (Jesse Vincent), `skills/verification-before-completion` | `22f0b46` / 2026-11-03 | MIT © 2025 Jesse Vincent (LICENSE na pasta) | Nada de "pronto" sem rodar o comando que prova e ler a saída |
| `systematic-debugging` | https://github.com/obra/superpowers, `skills/systematic-debugging` (pasta inteira: 3 anexos, exemplo em TS e `find-polluter.sh`) | `22f0b46` / 2026-11-03 | MIT © 2025 Jesse Vincent (LICENSE na pasta) | Causa raiz antes de corrigir, uma hipótese por vez, teste que falha antes |
| `accessibility-engineering` | https://github.com/addyosmani/agent-skills (Addy Osmani), `skills/accessibility-engineering` (com `references/shared/accessibility-checklist.md` e `scripts/audit-a11y.sh`) | `57d90c8` / 2026-12-02 | MIT © 2025 Addy Osmani (LICENSE na pasta) | Auditoria WCAG 2.2 AA com axe-core e pa11y fixados, teclado, leitor de tela, contraste |

Notas das três acima (instaladas em 2026-12-10, pedido do usuário depois da auditoria; ver `docs/auditoria/2026-12-10/skills.md`):
- copiados só os arquivos da skill, sem o plugin do superpowers (o plugin acrescenta hook de início de sessão e um logo
  baixado da internet); nenhum script foi executado na instalação;
- `systematic-debugging` cita `superpowers:test-driven-development` (não instalada): aqui valem a regra do `CLAUDE.md`
  ("bug corrigido começa com teste que falha") e a `javascript-testing-expert`;
- `accessibility-engineering` cita `frontend-ui-engineering` e um agente `accessibility-auditor` (não instalados): aqui
  valem `game-ui` e `frontend-design`. Os comandos `npx --yes @axe-core/cli@4.13.0` e `pa11y@9.1.1` baixam as
  ferramentas na hora: confirmar com o usuário antes do primeiro uso. O `localhost:3000` dos exemplos aqui é o
  `npm run dev` (5173) ou o `vite preview`.

Para atualizar: clonar de novo a origem numa pasta temporária, ler o diff e copiar a pasta da skill.

## Locais (escritas para este projeto)

| Skill | Base |
| --- | --- |
| `preact-ui` | Guia oficial de upgrade do Preact 11 (preactjs.com/guide/v11/upgrade-guide) e docs de Signals; consultado também jovidecroock/skills (sem licença: só consulta, nada copiado) |
| `browser-platform` | MDN (Web Workers, IndexedDB, Web Locks, Service Worker, StorageManager) + decisões do projeto |
| `zod-v4` | zod.dev/llms.txt + o que já usamos em `src/data/schemas.ts` |
| `arpg-balance` | `docs/design.md` + lições do simulador registradas em `docs/DECISOES.md` |
| `auditoria` | O prompt de auditoria do usuário (`references/prompt.md`, guardado como ele escreveu) + o que a 1ª auditoria aprendeu (`docs/auditoria/2026-12-10/`) |
| `game-feel` | Pesquisa da 1ª auditoria (seção 5b: Juice It or Lose It, Art of Screenshake, Risk of Rain 2, Balatro, Diablo, Last Epoch…) + o código de `src/render` e `src/audio` |
| `pixel-art-pipeline` | `docs/arte.md`, `docs/DECISOES.md`, `scripts/art/*.mjs` e as regras de revisão de imagem do usuário |
| `game-ui` | `docs/revisao-telas.md`, `docs/ux-hud.md`, os achados de "cara de IA" da 1ª auditoria e as regras do usuário sobre referências |

## Avaliadas e não instaladas

| Candidata | Motivo |
| --- | --- |
| microsoft/playwright-cli `playwright-cli` | Automação de navegador via CLI novo; o app já tem navegador embutido. Rever quando os testes E2E com `@playwright/test` entrarem |
| addyosmani/web-quality-skills `performance` | Foco em Core Web Vitals de páginas de conteúdo, não em FPS/GC de jogo |
| anthropics/skills `webapp-testing` | Scripts Playwright em Python; a stack é TypeScript |
| jovidecroock/skills (Preact) | Sem arquivo de licença: usado só como consulta |
| Skills de Zod, TypeScript, PWA e game design de autores desconhecidos | Origem não verificável; substituídas por skills locais |
| ChromeDevTools/chrome-devtools-mcp `memory-leak-debugging` e `chrome-devtools` (Apache-2.0) | Boas (memória em sessão longa, trace de desempenho), mas dependem do servidor MCP `chrome-devtools-mcp` com `--memoryDebugging`: instalar junto com o MCP quando a medição de desempenho entrar (fixar a versão, desligar estatísticas com `--no-usage-statistics`) |
| Agentes de teste do Playwright (`npx playwright init-agents --loop=claude`) | Oficiais, mas pedem `@playwright/test` e MCP; esperar a decisão de trazer o E2E para `tests/` |
| obra/superpowers `test-driven-development` | Repete o `CLAUDE.md` e a `javascript-testing-expert` |
| CookSaw/claude-skills `pixel-art-game-builder` | Outra stack (React, Zustand, Tailwind) e regras de gosto pessoal; MIT declarado sem arquivo LICENSE |
| omer-metin/skills-for-antigravity (pixel art) | Conversão em massa feita com IA (462 skills, 1 commit); a skill nem foi achada |
| anthropics/skills `skill-creator` | Ferramenta para escrever skills; disponível no ambiente do Claude, não precisa estar no projeto |
