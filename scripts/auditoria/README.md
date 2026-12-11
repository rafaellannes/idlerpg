# Ferramentas de auditoria

Usadas pela skill `auditoria` (`.claude/skills/auditoria/SKILL.md`). Não alteram o jogo: só importam `src/` e jogam pelo
navegador. Tudo sai em `AUDIT_OUT` (padrão `docs/auditoria/<hoje>`); para escrever numa auditoria já existente:
`AUDIT_OUT=docs/auditoria/2026-12-10 npx tsx …`. As capturas (`screens/`) ficam fora do git.

| Arquivo | O que faz | Como rodar |
| --- | --- | --- |
| `play.spec.ts` | Joga pelo Playwright (Chromium já instalado) em 360/768/1024/1440: criar, 1º drop, equipar, Bancada, atributos, Skills, filtro, lixeira, morte, estado cheio, erro, nome longo; check-in; tempo até jogável (local e 4G emulado); modo normal com 60 s de combate, recarregar, segunda aba; save corrompido | `npm run build && npx tsx scripts/auditoria/play.spec.ts 360,768,1024,1440 teste,checkin,tempo,normal,corrupcao` |
| `bench/` | FPS da arena com a simulação num worker: sala comum, 200 monstros e pico de efeitos, com CPU normal e 4× mais lenta | `npx tsx scripts/auditoria/bench/run.ts` |
| `bench/ab.ts` | Pico com CPU 4× em 1440 e 360 alternando um commit base e este checkout, e depois o `perf-mem` | `npx tsx scripts/auditoria/bench/ab.ts` (máquina livre, ~20 min) |
| `perf-mem.ts` | Memória (heap JS e processos do Chromium) e FPS por minuto em N minutos de jogo real | `npm run build && npx tsx scripts/auditoria/perf-mem.ts 10` |
| `save-downgrade.ts` | Save que nenhuma cópia abre (versão futura): confere se o original sobrevive | `npm run build && npx tsx scripts/auditoria/save-downgrade.ts` |
| `ttk.ts` | Simulador: tempo para matar por tipo, duração dos mapas, níveis, marcos da 1ª sessão, drenos, jogador ocioso | `npx tsx scripts/auditoria/ttk.ts <bot\|ativo\|ocioso> <horas> <seed> <zoneLimit\|inf> [preset]` |
| `diversao.ts` | Indicadores de diversão sem tela: recompensas e novidades por 10 min, maior deserto, primeira vez de cada coisa, objetivo parado, recursos parados, tensão (vida < 35%), loot, horda (pico de vivos e em combate, abates por minuto, abates em massa em 1 s) e uso de cada skill; personas parado e ativo | `npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao` |
| `a11y.ts` | Acessibilidade: axe-core 4.13.0 em cada tela e aba interna (16 por largura), percurso do Tab, Esc, zoom de 200%, cores forçadas e movimento reduzido | `npm run build && AXE_PATH=<pasta>/axe.min.js npx tsx scripts/auditoria/a11y.ts 1440,360` (o axe vem de `npm pack axe-core@4.13.0` numa pasta à parte) |
| `ui-metricas.ts` | Interface: por tela, famílias e tamanhos de fonte, cores de texto, fundos, bordas, palavras, controles, textos < 12 px, cobertura da tela; capturas de cada janela | `npm run build && npx tsx scripts/auditoria/ui-metricas.ts 1440,360` |
| `mock-css.ts` | Protótipo de direção sobre o jogo de verdade: injeta um CSS e captura antes e depois, mais o mapa das peças do HUD | `npm run build && npx tsx scripts/auditoria/mock-css.ts <nome> <arquivo.css> 1440,360 [janela]` |
| `run-sims.sh` | As 12 rodadas do `ttk.ts` da 1ª auditoria | `bash scripts/auditoria/run-sims.sh` |
| `invariants.test.ts` | Invariantes do crafting e da economia, determinismo de 10 min, nomes de afixo | `CI=true npx vitest run --config scripts/auditoria/vitest.config.ts` |
| `i18n-keys.mjs` | Chaves de texto literais ausentes no pt-BR e cobertura do en | `node scripts/auditoria/i18n-keys.mjs` |
| `mock-shot.ts` | Captura dos mocks HTML de uma pasta | `npx tsx scripts/auditoria/mock-shot.ts docs/auditoria/<data>/mocks` |
| `out.ts` | Pasta de saída (`AUDIT_OUT`) | — |

Cuidados (também na skill): o `tsx` embrulha funções em `__name()`, então cada contexto do Playwright recebe um
`addInitScript` com o auxiliar; o Vite recarrega a página do banco na primeira visita (o `run.ts` aquece antes); o
Chromium sem janela mantém a aba em segundo plano "visible"; rode o Vitest com `CI=true`.
