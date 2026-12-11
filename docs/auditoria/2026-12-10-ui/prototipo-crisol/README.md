# Esqueleto do Crisol (recombinador da forja)

Pedido do usuário (2026-12-10): "ideia para forja é tipo a recombinator, você escolher dois itens/3 itens e selecionar os
atributos e ter chance de vir e rolar os outros"; e escala antes de fechar a Fase 1 ("Sim, antes").

- Abrir: `http://localhost:5190/prototipo-crisol/crisol.html` (servidor `prototipos-ui`).
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-crisol crisol.html`.
- Nome **Crisol** provisório (o glossário não pode usar o nome do Path of Exile). Outras opções: Fundição, Fusão de Brasa.
- Referência: o Recombinador do Path of Exile (liga Sentinel), em que a base sai de um dos dois itens por sorteio, cada
  modificador tem chance escondida de passar e a falha destrói os dois. O nosso muda três coisas: **o jogador escolhe a base,
  escolhe o que manter e vê a chance**, e nunca perde tudo.

## Como funciona

- O Crisol é a **sexta ferramenta da Bancada**, abaixo do Afinar, e não uma tela nova.
- **Três vagas** em arco sobre a bigorna; a terceira é opcional. Um clique numa peça de baixo a põe na próxima vaga livre.
  Ao entrar a primeira peça, só as do **mesmo tipo** continuam acesas. Ficam apagadas, com o motivo ao passar o mouse:
  - o Abrasado ("já é inteiro");
  - a peça Comum ("não tem afixos").
- A peça com a **coroa** é a base. Dela vêm o tipo, o nível do item, a raridade, a Têmpera e o número de afixos. Um clique
  noutra vaga troca a base.
- **Afixos para manter**, à direita: todos os afixos das peças no Crisol, agrupados por peça, cada um com uma chave de ferro e
  brasa.
  - Marcar acende a chave e mostra a chance.
  - O mesmo afixo vindo de duas peças só pode ser marcado uma vez.
  - O limite de marcados é o máximo de afixos da raridade da base: Encantado 3, Primoroso 5.
- **Chance por afixo marcado**, pelo número de marcados: 1 → 85%, 2 → 65%, 3 → 45%, 4 → 30%, 5 → 20%. A prévia mostra a
  chance de vir com todos (por exemplo, 2 marcados: 42%).
- **Resultado:** a base com os marcados que vieram. Os que não vieram e as vagas que sobram são sorteados de novo no pool da
  peça. Nunca sai pior que um item novo da mesma raridade. As doadoras **somem**. Se uma delas é Primorosa ou está equipada, o
  botão pede um segundo clique (o `needsConfirm` do worker).
- **Custo:** Cinza Arcana por peça que entra (30 aqui; no jogo, pelo nível do item, como a Têmpera da F1).
- **Depois de fundir:** a carta mostra cada afixo com "veio" (verde), "novo" (dourado) ou "não veio" (riscado). A bacia
  brilha, e os três números da direita contam com ▲/▼ se a base está equipada.

## O que o worker precisa mandar

- Comando `recombine { baseId, donorIds[1..2], keep: [{ itemId, affixIndex }] }`, validado:
  - mesma peça;
  - sem Abrasado nem Comum;
  - keep sem estatística repetida;
  - keep ≤ máximo de afixos da raridade da base;
  - Cinza suficiente;
  - `needsConfirm` quando uma doadora é Primorosa ou está equipada.
- Na prévia, por seleção: a chance de cada marcado, a chance de todos, o número de afixos sorteados e o custo. A tela não
  calcula nada disso.
- Depois de usar: o item novo e, para cada afixo, se veio, é novo ou caiu; e `last.dps`/`last.ehp`, como nas outras
  ferramentas.
- Sorteio com o rng da simulação. A tabela de chances e o custo ficam em `economy.json` (zod).

## Dependências

- **F5 primeiro:** os implícitos por base e a diluição dos pools (o amuleto tem 41 afixos possíveis). Sem isso, o "rolar os
  outros" é loteria pura.
- Medir com o simulador quantos itens e quanta Cinza o Crisol consome por hora, e se o bot com Crisol chega aos afixos que a
  build quer mais rápido que só com a Reforja.
