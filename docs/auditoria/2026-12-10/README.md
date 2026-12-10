# Auditoria de 2026-12-10 (a primeira)

Feita sobre o commit `2b022c9`; o jogo não foi alterado. As correções vieram depois, em outra sessão (commits `8275a63` e
`56b155c`). Esta pasta é a referência para a próxima auditoria comparar (seção 10).

| Item | Conteúdo |
| --- | --- |
| `AUDITORIA.md` | O relatório: notas, top 10, passos 0 a 8 e 4B, conformidade, juice, galeria, redesign, plano em 3 ondas, roteiro de to-dos, perguntas |
| `skills.md` | Análise das skills do projeto e das candidatas de fora (pedido do usuário no mesmo dia) |
| `mcps.md` | MCPs que ajudariam o projeto: o instalado (Chrome DevTools, com o comando para recriar), os já conectados e pouco usados, os recomendados e os descartados |
| `logs/` | Saída de cada comando: instalação, tipos, lint, cobertura, build, simuladores, navegador, FPS, memória, save (os `.log` ficam fora do git pela regra geral `*.log`; no git vão os `.json` e `.txt`) |
| `sim-out/` | JSON das 12 rodadas do simulador da auditoria (`scripts/auditoria/ttk.ts`) |
| `coverage/` | Resumo da cobertura dos testes unitários (fora do git pela regra geral `coverage/`) |
| `mocks/` | Mock da tela de abertura (`abertura.html`, usa os assets de `src/assets` por caminho relativo) |
| `diagnosticos/` | Scripts de uma vez só: o painel do item fora da tela em 768×1024 e a hipótese descartada da Ruptura (caminhos de import da época em que estavam em `audit/`) |
| `screens/` | 199 capturas e 40 quadros de combate (fora do git: só existem na máquina onde a auditoria rodou) |

As ferramentas reutilizáveis estão em `scripts/auditoria/` (ver o `README.md` de lá). Para gravar de novo aqui:
`AUDIT_OUT=docs/auditoria/2026-12-10 npx tsx scripts/auditoria/…`.
