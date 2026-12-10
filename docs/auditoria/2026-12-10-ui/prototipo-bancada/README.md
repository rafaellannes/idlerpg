# Esqueleto da Bancada (forja)

Pedido do usuário (2026-12-10): "pode seguir com o próximo esqueleto, a Bancada".

- Abrir: `http://localhost:5190/prototipo-bancada/bancada.html` (servidor `prototipos-ui`).
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-bancada bancada.html`.
- As ferramentas, os textos de cada uma, os custos, o Calor, o Grampo, o Avivar e as faixas de tier dos afixos de arma vêm do
  jogo (`economy.json`, `affixes.json`, `pt-BR.json`, `bench.tsx`). Os sorteios aqui são de mentira; no jogo, o worker sorteia e
  manda a prévia pronta.
- Referências: a moeda aplicada direto no item do PoE (pegar a ferramenta e bater na peça); o Forging Potential do Last Epoch,
  que aqui é o Calor em 20 gomos, com o que o próximo uso vai gastar aparecendo listrado.

## Proposta: a Bancada vira só a forja

A Bancada de hoje junta a forja e o Mercador (estoque por área, Mercador Errante, aposta, trocas, venda e desmanche em massa).
Para cada tela fazer uma coisa só, como pediu a crítica "parece um site", proponho o **Mercador como tela própria no trilho**
(ícone de ouro, já marcado como próximo esqueleto). As Receitas (lista de consulta) viram a carta de cada ferramenta.

## O que a tela faz

- **Peças**, embaixo: o que está na heroína e o que está na bolsa. Um clique põe a peça na bigorna.
- **Bigorna**, no centro: a peça grande em cima e o **Calor** embaixo. Afinar e o Grampo gastam Calor, e o pedaço que o
  próximo uso vai gastar aparece listrado. "Avivar por N" devolve o Calor cheio por ouro (o preço dobra na mesma peça).
- **Prateleira**, à esquerda: Polimento, Têmpera, Ascensão, Reforja e Afinar, com o material e quanto você tem. Quem não
  tem material ou não pode ser usado fica apagado.
- **Carta da peça**, à direita: os afixos com o tier (T1 a T5) e a faixa de valores. Na Reforja, cada afixo ganha o botão
  do **Grampo** (prender). No Afinar, os afixos que ainda podem subir pulsam, e um clique neles afina.
- **Prévia**, embaixo da carta: o que a ferramenta vai fazer (chance de cada valor subir no Polimento, dano antes e depois
  na Têmpera, raridade nova na Ascensão, quantos afixos a Reforja troca), o custo em ícones e o botão "Usar o Martelo de
  Reforja" (ou a ferramenta escolhida). Clicar na peça também usa.
- Ao usar: faíscas, a peça brilha, os afixos novos piscam em dourado, e, se a peça estiver na heroína, os três números
  contam e mostram ▲/▼.
- Materiais e ouro ficam no alto, ao lado do título.

## O que o worker precisa mandar

- O que já existe em `BenchView` cobre quase tudo (`recipes` com `ok`, `reason` e `costs`; `refine` por afixo; `polish` com a
  chance de subir; `temper` antes e depois; `reforge` com a contagem; `preview.pool`; `heatCost`; `last` com antes e depois).
- Falta: a prévia nos três números da peça equipada para cada ferramenta (como `last.dps`/`last.ehp`, mas antes de usar,
  onde der para prever; nas que sorteiam, só o resultado depois).

## Provisório

- O ícone do Grampo é o glifo de escudo; falta um ícone próprio.
- Têmpera e Afinar usam o ícone da Cinza Arcana (as duas gastam Cinza).
