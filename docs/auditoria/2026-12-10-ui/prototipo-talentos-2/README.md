# Esqueleto da Árvore de Talentos nova (66 nós, 5 Votos)

Substitui o esqueleto de Talentos de 20 nós (`prototipo-talentos/`, aprovado antes da escala).

- **Origem:** a proposta da F11, `docs/proposta-arvore.md` e `.json`.
- **Decisões do usuário (2026-12-10):**
  - pontos de Talento separados dos ranks de skill;
  - os Votos novos chamam-se Ruína em Cadeia e Pira Adormecida.
- Abrir: `http://localhost:5190/prototipo-talentos-2/talentos.html` (servidor `prototipos-ui`).
- Montar de novo:
  1. `base.html` + `nos.json` → `modelo.html` (o script Python no histórico troca `/*NOS*/[]` pelo JSON);
  2. depois, `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-talentos-2 talentos.html`.

## O que a tela mostra

- **Três ramos lado a lado** (Sangue, Ferro, Fúria), cada um numa faixa com a cor dele.
  - Cada ramo tem 2 raízes embaixo e 3 colunas de sub-ramo, de baixo para cima:
    - Sangue: Sangramento, Sustento, Carniça;
    - Ferro: Muralha, Revide, Abalo;
    - Fúria: Crítico, Ritmo, Ira.
  - O Voto fica no topo, em losango.
  - O sub-ramo aparece na carta de cada nó.
- **Anéis por ramo**: linhas tracejadas com o número de pontos **no próprio ramo** que as abrem (3, 8, 14, 22; o 22 é o
  dos Votos).
  - A linha acende na cor do ramo quando abre.
  - Embaixo do nome do ramo: "19 pontos · Voto em 3".
- **Nós:**
  - comum: círculo pequeno com "pontos/máximo";
  - notável: círculo maior;
  - Voto: losango dourado.
  - O nó que pode receber o ponto pulsa. Os travados ficam apagados e dizem o motivo na carta (anel, requisito, "um de"
    em `reqAny`, com linha tracejada).
- **Tirar 1 ponto de um talento** (pedido do usuário: "só tem como distribuir todos? sem escolher um para trocar?"):
  - O "−" aparece ao lado do talento comprado ao passar o mouse; o clique direito no talento também tira.
  - É **grátis**, como os ranks de skill.
  - Só sai se nada depender dele. Fica apagado, com o motivo, quando outro talento comprado precisa dele ("Recuperação precisa de 1 aqui: tire de lá primeiro") ou quando um anel do ramo fecharia para quem já está comprado.
  - Tirar o Voto tira a fraqueza junto.
  - No toque: tocar no talento abre a carta com "+1" e "−1".
- **Pontos de Talento** no alto, ao lado do título: brasas, "N pontos de Talento · M gastos" e o **Redistribuir**, botão com nome e preço que devolve tudo de uma vez (1 grátis por Era). Os ranks
  de skill não aparecem aqui: eles têm pontos próprios.
- **Ao passar o mouse:** a carta do nó e, se dá para comprar, a prévia ▲/▼ nos três números da direita.
- **Votos:**
  - A carta separa o **Ganho** (verde) da **Fraqueza** (vermelho).
  - A prévia mostra o "e se" com a perda, por exemplo Pacto de Sangue: ▲ dano, ▼ vida.
  - Fazer o Voto pede confirmação, com ganho e fraqueza.
  - Votos que se anulam ficam com a borda vermelha e o aviso na carta (Ruína em Cadeia × Pira Adormecida).
  - A Mão Firme apaga a soma dos nós de Crítico e avisa quantos pontos deixam de valer.
- **À direita**, embaixo dos números: a lista dos Votos feitos, com a fraqueza de cada um sempre à vista.
- **"A árvore dá"**, embaixo: a soma por estatística e os notáveis comprados (◆).
- **Estado de exemplo:** nível 34, 36 pontos, 4 livres, o Sangue a 3 pontos do Voto. Dá para gastar 3 em Cortes Fundos e
  fazer o Pacto de Sangue.

## O que o worker precisa mandar (a F11 já recebeu)

- Pontos de Talento livres e gastos, pontos por ramo e quanto falta para o próximo anel.
- Por nó: estado (aceso, comprável, travado) e o motivo pronto; rank e máximo.
- O "e se" de cada nó e de cada Voto nos três números.
- O aviso de Votos que se anulam.
- A soma por estatística e a lista dos notáveis e Votos feitos.

## Pontos em aberto para a implementação

- **Em 1366 × 768 a árvore encolhe para ~75%** e os nós ficam pequenos (~35 px).
  - No computador dá para ler, com a carta.
  - No toque e no celular, a implementação deve mostrar um ramo por vez (abas Sangue, Ferro e Fúria) com os nós no
    tamanho cheio.
- **Ícones:** só os 20 nós de hoje têm ícone próprio; o resto usa o glifo do sub-ramo. Os 46 ícones novos e os 5 dos
  Votos vão para a arte (F8, com o FLUX local).
- A heroína saiu desta tela para dar largura à árvore. O brilho dela ao passar o mouse pode voltar como um retrato
  pequeno ao lado dos números.
