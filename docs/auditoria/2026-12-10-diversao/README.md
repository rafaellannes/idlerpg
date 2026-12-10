# Diversão: medição e progressão comparada (2026-12-10)

Análise pedida pelo usuário depois da 1ª auditoria: medir a diversão, comparar a progressão com outros jogos e avaliar o
lado survivor (hordas, limpar a tela, sinergia). Feita sobre o `master` em `d4eb532`; o jogo não foi alterado.

| Item | Conteúdo |
| --- | --- |
| `DIVERSAO.md` | O parecer: o que as outras sessões estão fazendo, método, resultados, notas, achados, survivor, progressão comparada, plano em ondas, perguntas |
| `ADENDO-unicos-loja-pocoes.md` | Itens únicos, lojinha por área e poções: pesquisa, o que o jogo tem, medição das poções e a ordem de prioridades revisada |
| `diversao/` | Saída do `scripts/auditoria/diversao.ts`: linha do tempo de cada partida (`<persona>-<semente>.json`) e `resumo.json` |
| `logs/diversao-versao-10h.txt` | Saída do console da medição de 10 h (parado e ativo, sementes 11–14, versão do jogador) |

Para medir de novo (determinístico, ~4 min):

```powershell
$env:AUDIT_OUT = "docs/auditoria/<nova-pasta>"; npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao
```
