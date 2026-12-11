# F3: desempenho do pico (2026-12-11)

Pico (200 monstros, efeitos do lote A, auras, anéis, manchas e Mercador), CPU 4× mais lenta, GPU GTX 1080 Ti livre (sem
ComfyUI). `npx tsx scripts/auditoria/bench/ab.ts`: base `7014bd01` (a minha última medida, antes dos anéis) contra o master
`480cbe95` + scripts, três rodadas alternadas por tamanho. Logs em `logs/ab-*.json` e `logs/13-memoria.json`.

A carga da CPU antes de cada rodada ficou entre 16% e 71%: a máquina não estava totalmente quieta.

| Janela | Lado | Média por quadro (ms), 3 rodadas | 1% pior (ms), 3 rodadas | p95 (ms), 3 rodadas |
| --- | --- | --- | --- | --- |
| 1440x900 | base | 4.6 / 6.4 / 5.9 | 21.8 / 36.4 / 31.3 | 7.5 / 12.7 / 10.6 |
| 1440x900 | atual | 5.0 / 6.5 / 7.7 | 26.0 / 36.0 / 48.5 | 8.4 / 11.9 / 15.9 |
| 360x780 | base | 7.0 / 6.8 / 4.9 | 35.8 / 31.5 / 23.9 | 13.7 / 13.8 / 8.1 |
| 360x780 | atual | 5.8 / 7.4 / 5.4 | 31.3 / 39.8 / 30.8 | 11.2 / 13.8 / 9.5 |

Medianas: 1440 base 5,9 / 31,3 / 10,6 e atual 6,5 / 36,0 / 11,9; 360 base 6,8 / 31,5 / 13,7 e atual 5,8 / 31,3 / 11,2
(média, 1% pior, p95, em ms).

- **O 1% pior não fica abaixo de 16,7 ms nesta máquina, nem na base.** Base e atual dão o mesmo resultado dentro da
  variação entre rodadas, então não há regressão do código desde a base. O 3,9 ms e 16,8 ms antigos não se repetem com a
  base de novo, o que aponta para as condições da máquina (outros programas, estado da GPU) e não para o jogo. Para a meta
  valer, medir de novo com a máquina de fato parada (CPU abaixo de 10% antes de cada rodada).
- **Memória, 12 min de jogo real, com coleta forçada antes de cada leitura:** heap JS 9,4 MB (min 1) a 11,1 MB (min 12),
  subida de ~0,13 MB/min e constante; nós do DOM entre 450 e 506; renderizador 268 → 293 MB (plano a partir do min 2);
  processo da GPU 147 → 182 MB, subindo até o min 8 e plano depois. Sem erros no console. A subida do heap é pequena, mas
  é uma reta: uma sessão de 8 h chegaria a ~70 MB. Vale uma medida de 60 min com instantâneos de heap (skill
  `memory-leak-debugging`) antes de chamar de vazamento.
- Segundo plano: a simulação seguiu (638 ticks de 630 esperados em 60 s).
