# Proposta: um destino para o ouro no fim de jogo

2026-12-12 · F1 · **nada implementado**. Meta (skill `arpg-balance`): o dreno consome 80–90% do ouro ganho.

## O que foi medido (10 h, zonas desta versão, já com a correção da bolsa cheia)

| Quem | Dreno nas 10 h | Dreno das horas 8 a 10 | Ouro parado no fim |
| --- | --- | --- | --- |
| Parado (sementes 11–14) | 83–98% | 56–102% | 13k–112k |
| Ativo, forja à mão (11–14) | 32–37% | 25–32% | 339k–470k |
| Robô veterano do `balance` (3 builds, sementes 1 e 3) | 87–99% | 67–102% | 6k–82k |

A sobra é de quem forja à mão: ao desligar as ordens de forja, perde a Reforja do excedente e o Avivar automáticos.
A persona "ativo" também não usa o Mercador nem Reforja à mão, então 339k–470k é o teto da sobra, não a média.

## Opções

Simuladas gastando, ao fim de cada mapa, o ouro acima da reserva de 8 Têmperas (`surplusReserve`).

| | A. Oferenda à Brasa | B. Apostar o excedente | C. Reforja do excedente sem teto |
| --- | --- | --- | --- |
| O que muda para o jogador | Sumidouro sem fim: oferece ouro e sobe um nível de Oferenda; cada nível custa 12% mais | Uma regra a mais na lista de compras: aposta no Mercador, fica só o que é melhoria, o resto é vendido | A forja automática reforja mais peças da bolsa por mapa |
| Preço no jogo | 5.000 × 1,12ⁿ | O da Aposta de hoje; limite de 5 por área a cada 10 mapas | Martelo de Reforja + ouro da receita |
| Tela nova | **Sim** (bloco novo; precisa de esqueleto aprovado) | Não (mais uma ficha em Opções → lista de compras) | Não |
| Custo de fazer | Campo no save, comando, snapshot, bloco de tela, testes | Regra na lista, campo nas opções, testes | Só `config.json` (`maxPerMap` 2→20, `reserveTempers` 8→3) |
| Dreno parado | 97–99% | 93–97% (86–102 apostas) | 85–99% |
| Dreno ativo | **90–95%** (18–21 níveis, 279k–408k oferecidos) | 58–63% (80–106 apostas) | 32–37% (não muda) |
| Ouro parado no fim (ativo) | 26k–61k | 194k–279k | 339k–445k |

## Leitura

- **Só a A leva quem joga ativo à meta**, porque o preço cresce junto com a renda. Falta decidir o prêmio do nível (não
  pode gerar ouro): as opções são Renome, um enfeite (moldura, cor da brasa) ou +0,5% de vida por nível. O prêmio **não foi
  simulado**; os números acima são só o gasto.
- **B é a mais barata com efeito**, mas o limite de 5 apostas por área deixa o ativo em ~60%.
- **C não resolve**: só atinge quem deixa a forja automática ligada, que já está perto da meta.

**Recomendação:** B agora (sem tela nova) e A depois, com esqueleto aprovado. Com A ou B, o parado passa de 90% (acima da
meta): a reserva é o ajuste para isso, e ela ainda não foi varrida.

## Perguntas para o usuário

1. Fazer a B já?
2. Para a A, qual prêmio: Renome, enfeite ou vida?
