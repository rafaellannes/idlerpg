# Esqueleto das Opções

Pedido do usuário (2026-12-10): "Sim, Opções" (o último da fila de esqueletos).

- Abrir: `http://localhost:5190/prototipo-opcoes/opcoes.html` (servidor `prototipos-ui`).
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-opcoes opcoes.html`.
- As automações conquistadas (equipar, pôr pontos, ordens de forja, forja do Coração, lista de compras e as regras dela), o
  critério de "melhor", som, tamanho do texto, números de dano, reduzir tremidas, atalhos de uma tecla, idioma, salvar, relatório
  de erros, laboratório e apagar a Era vêm do jogo (`settings.tsx`, `prefs`, `onboarding.json`, `pt-BR.json`).

## O que a tela faz

- **Automações** como selos: o ícone acende quando ligada. As que ainda não foram conquistadas ficam apagadas, com os gomos do
  que falta e o que fazer à mão ("forje um Coração à mão em Mapas, 0 de 1"). Em "Equipar sozinho", o critério de melhor
  (Equilibrado, Mais dano, Mais vida efetiva); na Lista de compras, as regras como fichas que ligam e desligam.
- **Som e tela**, com os controles de jogo da skill `game-ui`: interruptor de ferro com brasa no lugar da caixa de marcar,
  volume numa corrente com losango de bronze (setas do teclado também mexem), escolhas como fileira de botões de ferro e o
  tamanho do texto mostrado como "Aa" em três tamanhos.
- **A Era**: quando salvou (luz verde), salvar agora, copiar o relatório de erros, o laboratório (só em dev), os atalhos e,
  separado embaixo, apagar a Era, que pede para escrever APAGAR.
- Sem os três números: nesta tela eles não mudam nada.

## Fora desta tela

- A **IA do herói** (poções e regras de uso das skills) foi proposta para o cinto, no Equipamento, e para os ícones de uso na
  tela de Skills (README de Skills).
- A lista de heróis e "Novo herói" vão para a tela de abertura (F8).
