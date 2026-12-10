# Reauditoria de 2026-12-10

Feita sobre o `master` em `1503936` (o mesmo commit de `git log -1 master` no início). O jogo não foi alterado: esta
sessão só mede e propõe. A 1ª auditoria, para comparação, está em `docs/auditoria/2026-12-10/` (base `2b022c9`).

| Item | Conteúdo |
| --- | --- |
| `AUDITORIA.md` | O relatório: notas antes e agora, top 10, passos 0 a 8 e 4B, conformidade, juice, galeria, redesign, plano em 3 ondas, roteiro de to-dos, perguntas e a seção 10, que compara item a item com a 1ª auditoria |
| `logs/` | Saída de cada comando (`.txt` e `.json` entram no git; `.log` fica fora pela regra geral) |
| `logs/08-sim-comparado.txt` | As 12 rodadas do `ttk.ts`, antes e agora, lado a lado |
| `logs/diversao-comparado.txt`, `logs/diversao-metas.txt` | O `diversao.ts` (10 h, 4 sementes, parado e ativo) comparado com o parecer de diversão e conferido contra as 7 metas de diversão do projeto |
| `logs/diag-desmanche-retrato.json` | Diagnóstico do defeito novo do inventário em retrato (toque e clique não selecionam o item) |
| `sim-out/` | JSON das 12 rodadas do `scripts/auditoria/ttk.ts` |
| `diversao/` | JSON do `scripts/auditoria/diversao.ts` (resumo e uma partida por persona e semente) |
| `a11y/`, `ui/` | Saída do `a11y.ts` (axe-core 4.13.0 em 16 telas por largura) e do `ui-metricas.ts` |
| `diagnosticos/` | `desmanche-retrato.ts`: script de uma vez só que reproduz o defeito do inventário em 360, 768, 820 e 1024 px |
| `coverage/` | Cobertura dos testes unitários (fora do git pela regra geral `coverage/`) |
| `screens/` | Capturas (fora do git): telas em 4 larguras, 60 s de combate, FPS, a vitrine de efeitos (`screens/fx-vitrine/`, cópia de `art/raw/fx-vitrine`) e o diagnóstico |

Para medir de novo, as ferramentas estão em `scripts/auditoria/` (ver o `README.md` de lá) e gravam aqui com
`AUDIT_OUT=docs/auditoria/2026-12-10-reauditoria`.

Limite desta medição: durante a reauditoria, outras frentes usavam a mesma máquina, e o gerador de imagens local
(ComfyUI) deixou a GPU a 100% durante a 1ª rodada do banco de FPS. Essa rodada ficou em `logs/11-fps-gpu-ocupada.json`
e foi descartada; o banco foi refeito com a GPU livre (`logs/11-fps.json`, `logs/12-fps-run.txt`). A memória de GPU
não se compara com a da 1ª auditoria.

A F1 (economia, objetivo, Mercador, aposta) entrou no `master` em `28ad4bf` durante a medição; ela fica para a próxima
reauditoria.
