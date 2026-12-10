# Esqueleto do Filtro de loot

Pedido do usuário (2026-12-10): "Sim, Filtro".

- Abrir: `http://localhost:5190/prototipo-filtro/filtro.html` (servidor `prototipos-ui`).
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-filtro filtro.html`.
- Os filtros prontos (Iniciante, Equilibrado, Estrito), as condições (raridade, tier e quantos afixos, melhor que o equipado),
  as três ações, a regra de fora (se nenhuma casar) e a regra fixa (melhor que o equipado vai sempre para a bolsa) vêm do jogo
  (`filters.json`, `FilterRule` em `schemas.ts`, `pt-BR.json`). Os 30 itens e os números por hora são de mentira.

## O que a tela faz

- **Filtros prontos** no alto, ao lado do título. Mexer em qualquer regra cria o **Personalizado**, sem botão "editar uma cópia";
  os prontos continuam lá.
- **Regras** como portões, de cima para baixo: o número, as condições em fichas de ícone (■ ◆ ★ para a raridade, "afixo T2+"
  e "×1" para o tier, "▲ melhor"), e a ação em três ícones (bolsa, ouro, Cinza). ▲ ▼ mudam a ordem, ✕ tira a regra, "+ regra"
  acrescenta. Embaixo, o que fazer se nenhuma casar.
- **Os últimos 30 itens**, à direita: cada um cai em Guardar, Vender ou Desmanchar conforme as regras atuais. Mudar uma regra
  move os itens na hora. Passar o mouse num item acende a regra que decidiu.
- **Os três números** viram o que o filtro rende: itens guardados, ouro e Cinza por hora.

## O que o worker precisa mandar

- Os últimos N itens que caíram (raridade, melhor tier, quantos afixos nele, se era melhor que o equipado), e a regra que
  decidiu cada um, calculada pelo worker com o filtro atual e com o filtro em edição (a tela não aplica regra).
- As estimativas por hora de itens guardados, ouro e Cinza com o filtro em edição.

## Fora deste esqueleto

- Condições por tipo de peça (`slots`) e por stat (`stats`) existem no schema e não aparecem aqui; entram como mais uma ficha
  ("tipo: Anel") se o usuário quiser.
