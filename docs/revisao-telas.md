# Revisão das telas (análise de 2026-12-09)

Feita em segundo plano, enquanto a heroína nova gerava, a pedido do usuário ("revisar inventário, equipar item, os
modificadores de cada um, melhorar passivas, escolhas de skill e todas essas telas de informação"; "tela inicial,
seleção de personagem"). Capturas em tamanho real com `scripts/art/shot.mjs` (herói no nível 7, zona 2 vencida).
Referências: Path of Exile, Path of Exile 2, Hero Siege, Ashensfall (`docs/arte.md`, memória de referências).

Critério de cada item: o que o jogador precisa decidir naquela tela, e o que hoje atrapalha essa decisão.

## Prioridade 1: o jogador perde coisa sem perceber

- **Insígnias guardadas e não usadas.** O herói tinha seis Insígnias no estoque (Brutalidade, Inverno, Carrasco,
  Vastidão, Sangramento, Trovão) e as quatro vagas das skills em "vazio". Nada avisa.
  → Selo de "Insígnia disponível" na faixa do topo (como o de pontos), botão "Equipar Insígnias" na tela de Skills
  e, opcional, a mesma lógica do "Equipar melhorias" para escolher as que mais aumentam o DPS (o worker calcula).
- **Vagas de Buff/Aura e Suprema vazias** no nível 7, com pontos gastos só em passivas pela alocação automática.
  → Revisar o preset de alocação (aprender uma skill de buff cedo) e mostrar a vaga vazia como chamada ("aprenda
  Grito de Guerra na faixa 2 para usar esta vaga").

## Por tela

### Tela inicial e seleção de personagem (hoje: dois quadros do layout antigo, borda roxa genérica)
- Abertura com identidade: o logo, a heroína nova em destaque sobre o Pátio em Cinzas (cena da arena borrada ao
  fundo), o subtítulo da Era.
- Heróis da Era como cartões: retrato do atlas, nome, classe, nível, onde parou (zona e sala), tempo jogado;
  "Continuar" como ação principal; criar herói com escolha de classe (hoje só Guerreiro, mas o cartão já prevê as
  outras como "em breve").
- Mesma moldura de ferro e tipografia do HUD.

### Inventário e itens (base boa; falta a leitura do item)
- **Dica do item no estilo das referências**: faixa de título na cor da raridade, ícone do item ao lado do nome,
  linha separando base, implícito e afixos, tier com cor (T1 dourado, T2 azul, T3+ cinza) em vez da etiqueta
  pequena, faixa do valor ([3–6]) menor e apagada.
- **Comparação com o equipado** numa linha só e com sinal: "DPS +4,2 ▲ · Vida efetiva −12 ▼" (o worker já manda
  `cmp`). Hoje aparece um segundo cartão inteiro.
- Bolsa: destacar com seta verde os itens melhores que o equipado (já existe `better`), filtro rápido por espaço.
- Anéis: deixar claro em qual dos dois o item entra (sugestão do worker) e permitir escolher.

### Personagem (hoje: lista longa de números)
- Dividir em três blocos com título e ícone: Ataque, Defesa, Utilidade; os números principais grandes (DPS, vida
  efetiva, resistências com o teto) e o resto recolhido.
- Explicar no passar do mouse de onde vem cada número (base, itens, árvore, Insígnias).
- Atributos com o efeito do próximo ponto ("+1 Força: +2 vida, +0,5% físico") já existe; ganhar destaque e o
  botão "+1" maior.

### Skills (hoje: selects nativos e grade de botões)
- Vagas (Principal, Área, Buff, Suprema) como cartões com o ícone da skill, rank e dois encaixes de Insígnia em
  losango; trocar clicando, não em select.
- A árvore da classe desenhada como árvore: nós com ícone, ligações por faixa, nó aprendido aceso, próximo rank
  com a mudança descrita ("rank 5: o golpe ganha uma segunda onda"). Hoje é uma grade de "Golpe Pesado 0/10".
- Dica de cada skill: o que faz, tags, custo, recarga, o que muda nos ranks 5 e 10, quais Insígnias combinam.

### Árvore passiva / Árvore da Brasa
- Hoje a árvore do Guerreiro está misturada com as skills na mesma grade. Separar passivas (nós de atributo e
  Juramentos) das skills; desenhar como constelação/árvore (referência PoE: tela escura, nós como estrelas,
  notáveis maiores, caminho dourado ao alocar, busca).

### Filtro de loot (hoje: formulário denso de selects)
- Presets como cartões com ícone e uma frase do que fazem.
- Regras escritas como frase com etiquetas ("Guardar **Primorosos** com **2+ afixos T2**"), editáveis por clique.
- Prévia: "dos últimos 50 drops, esta regra guardaria 12 e venderia 38", com os ícones.

### Bancada (fluxo pouco claro)
- Um espaço central com o item escolhido (cartão grande) e as ações da Fase 1 ao lado, cada uma com custo em
  ícones de material e a prévia do resultado (o worker já calcula).
- Materiais como chips com ícone e quantidade, não tabela.
- Mercador separado da bancada (é outra decisão).

### Era / Ruptura (texto e barra roxa padrão)
- Ícone/arte do evento, barra de Lascas no estilo do HUD (moldura de ferro), o Covil com o chefe e os checks
  como na janela de Mapas.

### Opções
- Sliders e caixas no tema (hoje azul padrão do navegador); agrupar em Jogo, Áudio, Vídeo, Save.

## Itens transversais
- Todas as janelas: largura e rolagem revistas (várias rolam muito em 1080p); tipografia de número igual ao HUD.
- Uma linguagem só de "botão de ação principal" (brasa) e "secundária" (ferro), já usada no inventário.
- Acessibilidade: foco visível em todos os controles novos, textos por `t()`.

## Ordem sugerida
1. Insígnias e vagas vazias (prioridade 1, pequeno e muda o jogo).
2. Dica do item com comparação em uma linha (o que o jogador mais olha).
3. Skills e árvore (o pedido mais forte do usuário depois do inventário).
4. Tela inicial e seleção de personagem.
5. Personagem, bancada, filtro, Era, opções.
