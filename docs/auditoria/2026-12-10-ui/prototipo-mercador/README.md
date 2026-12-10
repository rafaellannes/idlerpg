# Esqueleto do Mercador

Pedido do usuário (2026-12-10): "Sim, Mercador", depois de aprovar a Bancada só com a forja e o Mercador como tela própria.

- Abrir: `http://localhost:5190/prototipo-mercador/mercador.html` (servidor `prototipos-ui`).
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-mercador mercador.html`.
- Preços dos materiais, trocas, aposta (300 de ouro, 5 por área, 55/35/10, sem Primoroso no Pátio da campanha), garantia de
  Primoroso na 20ª aposta (parte 11 da F1), estoque que renova por mapas e o Mercador Errante vêm do jogo (`economy.json`,
  `events.json`, `pt-BR.json`). As peças, os ganhos e os sorteios são de mentira.

## O que a tela faz

- **Carteira** no alto, ao lado do título: ouro e materiais. O que mexe pisca.
- **Mercador Errante**: aparece só quando passou no mapa, com as 3 ofertas e o preço. Um clique compra.
- **Estoque**: as abas das áreas abertas, a prateleira com etiqueta de preço e "renova em N mapas". Passar o mouse mostra a
  carta e a prévia nos três números. Um clique escolhe a peça e mostra "Comprar <peça> por N"; dois cliques compram.
- **Aposta**: os 9 espaços com silhueta, as chances de cada raridade em barras, a garantia de Primoroso em 20 gomos,
  quantas apostas restam na área e "Apostar 300 num Elmo". A peça gira entre as cores e para na raridade sorteada.
- **Balcão**, embaixo:
  - **Comprar**: os materiais com o preço no botão.
  - **Trocar**: a taxa fixa como conta de ícones ("10 Lascas → 1 Cinza"), com "Trocar" e "Tudo ×N".
  - **Desmanchar**: os Comuns da bolsa e, separado, os Encantados também, com a Cinza que rendem.
- A troca de 3 Insígnias iguais por 1 à escolha fica para a tela de Skills, junto da sacola de Insígnias.

## O que o worker precisa mandar

- O que já existe (`shop`, `merchant`, `vendor`, `trades`, `shop.gamble` com `chances`, `left`, `max` e o contador da garantia
  da parte 11) cobre a tela.
- Falta: a prévia nos três números de cada peça do estoque e do Errante (hoje a carta compara com o equipado em texto) e a
  Cinza que cada desmanche em lote rende antes de confirmar.
