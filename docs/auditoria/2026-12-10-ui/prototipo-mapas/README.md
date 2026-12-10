# Esqueleto dos Mapas

Pedido do usuário (2026-12-10): "pode começar o esqueleto de Mapas".

- Abrir: `http://localhost:5190/prototipo-mapas/mapas.html` (servidor `prototipos-ui`).
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-mapas mapas.html` (o montador ganhou
  `{{sprite:nome}}`, o primeiro quadro de um monstro, para o retrato do chefe).
- Zonas, níveis, chefes, Círculos (nível, penalidade de resistência, monstros e raridade), zona com bônus, Covil (100 Lascas
  por Coração, Arauto nível 44), os modos automáticos e a escolha das Rupturas vêm do jogo (`zones.json`, `events.json`,
  `pt-BR.json`). Os checks e o estado da heroína (nível 34, Círculo VII) são de mentira. O **Fervor** é provisório: a F6 está
  fazendo a regra, e os números aqui são só ilustração.

## O que a tela faz

- **Rota do Ato I**, no alto: as 5 zonas da campanha numa estrada, com o nível de cada uma. Clicar mostra a zona.
- **Poço dos Círculos**, no centro: 10 anéis que descem (I na borda, X no fundo). Os vencidos ficam em brasa escura, o atual
  brilha, os que a build ainda não aguenta ficam apagados, e o escolhido fica dourado. O elmo marca onde a heroína está.
- **Destino**, à direita:
  - o retrato do chefe (sprite onde existe; glifo nos outros), o nível e o que o lugar dá (monstros, raridade, penalidade);
  - as 4 zonas do Círculo, com a do bônus marcada;
  - os **checks em três ícones** (vida, dano e a pior resistência depois da penalidade), verdes ou vermelhos, com "precisa N";
  - o **Fervor** em 10 brasas (o recorde fica marcado) e o que ele dá;
  - "Ir para cá". Com checks falhando, o botão diz quantos, e a confirmação avisa do risco.
- **Embaixo**: o modo automático (avançar sozinho ou repetir), o Covil (Lascas enchendo até 100, "Forjar Coração",
  "Enfrentar o Arauto") e a escolha das Rupturas no mapa (entrar ou ignorar).

## O que o worker precisa mandar

- O `MapsView` atual cobre a rota, os Círculos, os checks, o bônus e o Covil. Faltam o Fervor (F6) e o recorde de Fervor por
  Círculo, e qual é a pior resistência de cada destino (hoje vem a lista de checks, e a tela não escolhe nada).

## Provisório

- Só a Castelã e o Carcereiro têm sprite; os outros chefes usam o glifo de chefe.
- O marcador da heroína é o ícone do trilho (elmo).
