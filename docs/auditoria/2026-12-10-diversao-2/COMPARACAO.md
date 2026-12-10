# Diversão, nova medição (master `3b21e81`, 2026-12-10)

Mesma ferramenta e mesma janela do parecer original (`docs/auditoria/2026-12-10-diversao/DIVERSAO.md`):
`AUDIT_OUT=docs/auditoria/2026-12-10-diversao-2 npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao`.
Desde então entraram: horda 1,6× e gatilhos (F4 B), Estopim (F4), economia e lojinha (F1), Fervor (F6), Abrasados (F5),
efeitos de cadeia (F3). O contador de "10+ abates em 1 s" foi corrigido pela F4 (`f651ade`); o número antigo era 0 por causa
dele, então essa linha não compara de verdade.

| | Antes (parado · ativo) | Agora (parado · ativo) |
| --- | --- | --- |
| Abates por minuto, 30–60 min | 34 · 34 | 73 · 74 |
| Abates por minuto, 6–10 h | 75 · 81 | 214 · 248 |
| Pico de vivos, 30–60 min | 16 · 16 | 27 · 29 |
| Pico de vivos, 6–10 h | 36 · 37 | 87 · 92 |
| Maior abate em 1 s, 6–10 h | 35 · 35 | 74 · 75 |
| 10+ abates em 1 s por mapa, 30–60 min | 0 · 0 (contador quebrado) | 3,0 · 3,0 |
| Cadeias de 3+ elos por mapa, 1–2 h | 0 | 0,95 · 0,92 |
| Cadeias de 3+ elos por mapa, 6–10 h | 0 | 9,8 · 9,4 |
| Recompensas a cada 10 min, 30–60 min | 6,3 · 6,3 | 8,4 · 10,7 |
| Recompensas a cada 10 min, 6–10 h | 2,6 · 2,0 | 3,9 · 6,8 |
| Novidades a cada 10 min, 1–2 h | 0,4 · 0,6 | 0,9 · 0,7 |
| Maior deserto (min), 6–10 h | 21,5 · 28,4 | 32,7 · 8,4 |
| Mortes em 10 h (por corrida) | 10–21 · 5–21 | 0–2 · 1–3 |
| Sustos por mapa, 1–3 h | 0,04–0,06 · 0,05–0,1 | 0,05–0,21 · 0,03–0,08 |
| Objetivo parado mais longo | até 333 min | 15 min |
| Nível em 10 h | 35–39 · 32–41 | 34–38 · 36–38 |
| Cinza no fim | 6–40 · 22–84 | 1.777–5.986 · 3.873–8.872 |
| Ouro no fim | 61–94 mil · 69–122 mil | 82–299 mil · 175–444 mil |

## Leitura

- **Horda e limpeza** (o "survivor"): 2–3× mais abates por minuto e pico de vivos, abates em massa e cadeias desde a 1ª hora.
  Era o maior buraco do parecer, e está resolvido nos números. Falta a leitura na tela (F3, parte 7).
- **Recompensa e objetivo**: mais recompensas por 10 min em todas as janelas; o objetivo não trava mais (15 min contra 333).
- **Desafio caiu demais**: 0–3 mortes em 10 h e poucos sustos (meta do parecer: 0,1–0,3 susto por mapa em 1–3 h). A heroína
  quase não corre risco. Vai para a F4, parte C (golpes de chefe e regra por Círculo).
- **Cinza empilha aos milhares** (regra da `arpg-balance`: material não pode empilhar aos milhares). O ouro também sobra; a
  parte do ouro depois do Círculo X já estava anotada como conteúdo da Fase 2. Vai para a F1.
- **Novidade depois de 1 h** continua baixa (0,2–0,9 a cada 10 min): os Abrasados ajudam, mas o grosso vem com conteúdo novo
  (Fase 2).
- **Parado × ativo**: quase igual em nível; o ativo tem mais recompensas e desertos menores no fim. A decisão do Fervor (F6)
  ajuda pouco até agora.
- **Skills**: o estouro da Febre (`fever_burst`) vira 52–67% dos lançamentos depois de 3 h. Não é defeito sozinho, mas é
  um gatilho só dominando; anotar para a próxima auditoria.
