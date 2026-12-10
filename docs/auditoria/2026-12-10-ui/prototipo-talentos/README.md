# Esqueleto da tela de Talentos

Pedido do usuário (2026-12-10): "5 pode" (próximo esqueleto da fila, depois de Equipamento, Atributos e Skills aprovados).

- Abrir: pelo servidor `prototipos-ui` (porta 5190, `.claude/launch.json`) em
  `http://localhost:5190/prototipo-talentos/talentos.html`. O app mostra HTML de fora do projeto sem script; dentro do
  projeto, dois cliques também abrem.
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-talentos talentos.html`.
- Os 20 talentos, nomes, efeitos, pré-requisitos e andares (5, 12 e 22 pontos) são os do jogo (`classes.json → nodes`,
  `treeTiers`, `pt-BR.json`); os ícones são os da F0a (`src/assets/talents/`). Números de dano e o estado (nível 34) são
  de mentira.
- Referências: árvore que cresce de baixo para cima com nós e ligações (passivas do PoE e do Last Epoch, árvore do
  Diablo); andares que abrem pelo total gasto, como os ramos do Diablo IV e do Hero Siege.

## O que a tela faz

- A heroína à esquerda, com o poço de pontos aos pés (os mesmos pontos das skills), como nas outras telas.
- Os três ramos (Sangue, Ferro e Fúria) crescem do chão, com o nome na raiz. Os nós são medalhões; os notáveis são
  maiores. Cada um mostra `rank/máximo`, e as ligações acendem na cor do ramo.
- As linhas tracejadas são os andares: o selo diz quantos pontos gastos na árvore abrem o andar (skills e talentos
  contam juntos), e a carta do selo diz quanto falta.
- Um talento que pode receber ponto pulsa. Clique: a brasa voa até ele e os números contam. Passar o mouse mostra o
  efeito por ponto, o que falta (andar ou pré-requisito) e a prévia nos três números.
- A ampulheta redistribui a árvore toda (talentos e ranks de skill), com confirmação e o mesmo preço da tela de Skills;
  as skills da barra ficam no rank 1, como em `Game.resetTree`.
- Embaixo, "A árvore dá": a soma do que os talentos postos dão, em ícone com número, na cor do ramo.

## O que o worker precisa mandar

- O que já existe em `TreeEntryView` (rank, máximo, ramo, andar, notável, `req`, `mods`, `available`, `preview`) cobre a
  árvore. Falta a soma pronta dos efeitos por stat ("A árvore dá"), para a tela não somar nada.

## Provisório

- Ícone do trilho para Talentos: o ícone do Coração Selvagem (não há ícone de menu próprio).
- O efeito no herói (a aura na cor do ramo) e a brasa voando são só para mostrar o retorno da ação.
