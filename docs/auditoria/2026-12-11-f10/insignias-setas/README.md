# Insígnias: só o ▲ verde na coluna (F10, 2026-12-11)

Pedido da coordenação: as plaquinhas com ▲ e dois ícones em cima de quase todo medalhão pesavam a coluna. Agora a
coluna mostra só o ▲ verde; os ícones do que sobe aparecem na escolhida (a carta ao lado diz os três números) e no foco
do teclado, numa extensão da plaquinha escondida com `visibility` (nada muda de tamanho nem de lugar ao escolher). O
nome acessível continua dizendo o que sobe ("Sobe: Alvo único, Limpeza").

- `insignias-setas-1440-antes.png`, `insignias-setas-360-antes.png`: como estava (master 1d8c860).
- `insignias-setas-1440-depois.png`, `insignias-setas-360-depois.png`: a coluna parada.
- `insignias-setas-1440-foco.png`, `insignias-setas-360-foco.png`: uma escolhida (moldura de ouro) e a seguinte com o foco
  do teclado (contorno ciano), as duas com os ícones.

Teste: `tests/browser/insignias.test.tsx` ("na coluna, só o ▲ verde…", 1440 e 360).
