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

Para atualizar: clonar de novo a origem numa pasta temporária, ler o diff e copiar a pasta da skill.

## Locais (escritas para este projeto)

| Skill | Base |
| --- | --- |
| `preact-ui` | Guia oficial de upgrade do Preact 11 (preactjs.com/guide/v11/upgrade-guide) e docs de Signals; consultado também jovidecroock/skills (sem licença: só consulta, nada copiado) |
| `browser-platform` | MDN (Web Workers, IndexedDB, Web Locks, Service Worker, StorageManager) + decisões do projeto |
| `zod-v4` | zod.dev/llms.txt + o que já usamos em `src/data/schemas.ts` |
| `arpg-balance` | `docs/design.md` + lições do simulador registradas em `docs/DECISOES.md` |

## Avaliadas e não instaladas

| Candidata | Motivo |
| --- | --- |
| microsoft/playwright-cli `playwright-cli` | Automação de navegador via CLI novo; o app já tem navegador embutido. Rever quando os testes E2E com `@playwright/test` entrarem |
| addyosmani/web-quality-skills `performance` | Foco em Core Web Vitals de páginas de conteúdo, não em FPS/GC de jogo |
| anthropics/skills `webapp-testing` | Scripts Playwright em Python; a stack é TypeScript |
| jovidecroock/skills (Preact) | Sem arquivo de licença: usado só como consulta |
| Skills de Zod, TypeScript, PWA e game design de autores desconhecidos | Origem não verificável; substituídas por skills locais |
