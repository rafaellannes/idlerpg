# Mapas: escolha do Círculo (2026-12-14, F10c)

O usuário relatou: "A tela dos mapas tá quebrada, ao selecionar o piso fica bugado a seleção, analise e ajuste, precisa
testar melhor o frontend e acessibilidade". Depois pediu: "tenta melhorar a UI/UX desse poço, nao ficou legal!". O
esqueleto que ele aprovou é a direção A, "Degraus" (`prototipo-poco/`).

O trabalho fica no branch `claude/f10c-mapas-piso`, a partir do master `24862f11`.

## Causa (master 24862f11, reproduzido com o mouse, o teclado e o toque, de 1440 a 360 px)

1. **Anéis um em cima do outro.**
   - Na frente, dois anéis vizinhos ficam a 2,5 unidades de distância, mas o traço de cada um tem 15. O anel de dentro é
     pintado depois e pega o clique.
   - A 1440 px, 63 de 240 pontos medidos no traço caíam num Círculo errado: clicar no I embaixo escolhia o III, e clicar
     no II escolhia o X. As outras larguras tinham o mesmo defeito.
   - O teste de layout não via isso, porque deixava as elipses fora da checagem de "coberto".
2. **O dourado da escolha sumia.** As regras `:hover` e `:focus-visible` do anel trocavam a cor do traço e passavam por
   cima da classe `.on`. A metade de baixo do anel escolhido também ficava escondida atrás dos anéis de dentro.
3. **Em 1024×768 o poço cobria o destino.**
   - A coluna `.mp-poco` (342 px) não tinha `grid-template-columns`. A faixa implícita `auto` crescia até a largura que a
     arte calculava pela proporção (537 px), e o `max-width: 100%` era medido sobre essa faixa larga.
   - O poço ficava por cima das zonas do Círculo, dos checks e das brasas: o clique ia para o anel, ou o anel ficava por
     baixo.
4. **No celular em pé havia dois controles por Círculo.** O anel (`radio`) seguia na tela junto com a fileira de botões
   (`aria-pressed`). Um leitor de tela ouvia cada Círculo duas vezes.

Capturas de antes: `antes-1440.webp` e `antes-1024.webp` (com o poço por cima do destino).

## O que mudou

- **O poço virou dez degraus** (`src/ui/panels/maps.tsx`, `Pit`).
  - Cada Círculo é um `button role="radio"` num `radiogroup`. O degrau mostra:
    - o número;
    - o nível;
    - o ícone e o nome da regra (`RULE_GLYPH`);
    - o estado da build, com a gema verde ou vermelha, ou o cadeado.
  - O nome acessível junta tudo isso, por exemplo: "Círculo III, nível 16, Toque gelado, a heroína está aqui".
  - Cores separadas:
    - brasa onde a heroína está, com o elmo ao lado;
    - dourado no escolhido, que continua dourado com o mouse em cima e com o foco;
    - bronze com o mouse;
    - contorno ciano no foco.
- **Teclado:** setas (dão a volta), Home e End, uma parada de Tab só. O ajudante `src/ui/roving.ts` é o mesmo nas abas
  da Bolsa e dos Talentos.
- **Poço estreito** (consulta de contêiner, até 440 px): o funil afina menos e o nome da regra some. O ícone fica, e o
  nome continua na carta e no destino. Sem isso, "falha em 5" passava da borda em 1024 e em 360.
- **Toque:** degraus de 44 px. A fileira `.mp-poco-dedo` saiu.
- **Celular deitado** (844×390, até 900 px de largura sem ser em pé):
  - a grade mantinha as colunas fixas do computador (números com 300 px e destino com 370), e o poço ficava com uns 40 px
    (degraus de 16 px). O teste de alvos de toque achou isso;
  - agora a janela rola, o poço e o destino ficam lado a lado embaixo da rota, e os números e a base vêm depois.
- **Tentar com a build falhando** (pergunta do usuário: "se a build não passar tem a opção de tentar?"):
  - o botão nunca fica desabilitado por causa dos checks;
  - ele diz "Tentar mesmo assim", com a linha "A build falha em N checks: risco de morrer";
  - a confirmação conta o que o automático faz depois das mortes:
    - em "Avançar sozinho", ela recua depois de 2 mortes seguidas, primeiro o Fervor e depois o Círculo;
    - em "Repetir", ela fica no destino;
  - o número de mortes vem do worker (`maps.fallbackAfter`, de `config.json → autoProgress.fallbackAfter`). Antes o "2"
    estava escrito no texto.

Capturas de depois:

- `depois-1440.webp`, `depois-1024.webp`, `depois-360.webp` e `depois-844x390.webp`: o X foi escolhido com o mouse depois de
  passar pelos dez;
- `depois-1366-risco.webp`: o VIII escolhido, com o botão de tentar e o risco.

## Testes

- `tests/browser/mapas-poco.test.tsx`, em 1440×900, 1366×768, 1024×768, 768×1024, 360×780 e 844×390:
  - com o mouse, cada Círculo recebe o clique no meio, nas duas pontas e embaixo;
  - um só fica com `aria-checked`, o mesmo fica com a borda dourada (lida depois da transição), o destino mostra o mesmo
    Círculo e o foco vai para ele;
  - há um controle por Círculo, dentro da coluna do poço e fora do destino, e o texto não passa da borda do degrau;
  - teclado: ↓ ↓ ↑ End ↓ (dá a volta) Home ↑ (dá a volta) Enter, e depois "Ir para cá" manda
    `selectMap { circle: 10 }`;
  - com a build falhando, o botão está ativo e recebe o clique, diz "Tentar mesmo assim" e o risco sem cortar o texto, a
    confirmação diz "recua depois de 2 mortes seguidas" (o número vem dos dados) e o `selectMap` sai;
  - a rota e o poço são uma escolha só;
  - só o Círculo da heroína diz "a heroína está aqui".

  No master, o teste falhou (4 falhas, e o navegador caiu no clique dos anéis). A checagem de "texto dentro do degrau"
  também falhou sem a consulta de contêiner (1024 e 360).
- `tests/browser/selecao.test.tsx` faz a varredura, abaixo.
- `tests/ui/roving.test.ts`: as teclas, mais uma propriedade com fast-check (o índice fica no grupo; ida e volta dá o
  mesmo item).
- `tests/ui/panels/maps.test.tsx`: toda regra dos dados tem um ícone que existe; os nomes acessíveis dos degraus; as
  chaves `maps.step.*`.
- Testes ajustados:
  - `mapas.test.tsx` agora usa os degraus e checa "coberto" em todos os controles;
  - as peças de `browser-toque/escolhas.test.tsx` incluem `.mp-degrau`, que precisa ter 44 px no toque.

## Varredura dos seletores (`tests/browser/selecao.test.tsx`)

O teste passa pelas 9 telas do herói, em 1440 e em 360 px. Em cada `radiogroup` e `tablist` à vista, confere quatro
coisas:

- no máximo um item marcado;
- o que aparece marcado (classe `on` ou `ativo`) é o mesmo de `aria-checked` ou `aria-selected`;
- uma parada de Tab só, no item marcado;
- a seta leva o foco a outro item do grupo, e a escolha vai junto, ou o comando sai para o worker.

Achados:

- **Bolsa › vistas** (bolsa, baú, lixeira, materiais): cada aba era uma parada de Tab, e a seta não fazia nada.
  Corrigido: roving tabindex, setas, Home e End. Trocar de vista com o teclado também sai do modo Marcar, como no clique.
- **Talentos › ramos** (só aparecem na tela estreita): o mesmo defeito, corrigido do mesmo jeito.
- **Mapas › poço:** os quatro defeitos de cima, corrigidos.
- **Sem defeito:**
  - o trilho das telas, que é um `tablist` vertical;
  - todos os `Choice` do kit: Opções, Filtro, Mapas (zonas, automático, Rupturas), Skills (poções), Bolsa (raridade, abas
    do baú), Mercador (área);
  - a prateleira da Bancada;
  - os espaços da aposta do Mercador.

  O `Choice` do kit não tem Home nem End, que no padrão ARIA de rádio são opcionais. Não mexi no kit.
- **Seletores com `aria-pressed`** (rota dos Mapas, Insígnias, vistas das Skills, estoque do Mercador): conferidos à mão.
  A rota e o poço ganharam o teste "uma escolha só". Os outros já mostram um só ligado.

## axe

- `npx @axe-core/cli@4.13.0` não roda nesta máquina: o ChromeDriver dele não casa com o Chrome 158 instalado. A mensagem
  pede `browser-driver-manager install chrome`, e nada foi instalado. Ele também só veria a página inicial, porque os
  Mapas abrem por clique.
- No lugar dele, usei o mesmo axe-core 4.13.0 (o do cache do npx, fora do projeto). O Playwright injetou o axe no jogo
  de verdade, no servidor de desenvolvimento (`?test=1`), com os Mapas abertos:
  - em 1440, 1366, 1024, 768 e 360 px;
  - com as regras `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` e `best-practice`.

  Script: `axe-mapas.cjs`. Resultado: `axe-mapas.json`. Capturas: `axe-mapas-1440.webp` e `axe-mapas-360.webp`, com os
  Círculos ainda fechados e o cadeado em cada degrau.
- **Nenhuma violação** nas cinco larguras.
- **"A conferir" (`color-contrast`, de 43 a 68 nós):** são fundos com degradê ou imagem, que o axe não calcula. Os textos
  do degrau foram medidos à mão sobre o fundo dele:

  | texto | contraste |
  | --- | --- |
  | cinza do nível | 5,6:1 |
  | "passa" | 12,6:1 |
  | "falha em N" | 7,9:1 |
  | "aqui" | 10,0:1 |
  | número em brasa | 7,0:1 |
  | dourado sobre o fundo do escolhido | 9,0:1 |
  | foco ciano sobre o escolhido | 9,0:1 |

## Fora desta tarefa

- **Destino dos Mapas em 1440×900 com o Círculo X:** a linha do bônus empurra a chave "Fervor automático" para baixo do
  "Ir para cá" fixo no pé. O destino rola, então nada se perde. O teste de layout só confere o Círculo III. Isso não
  depende do poço: o destino ocupa as duas linhas da grade com altura própria. Fica para quem cuida do destino.
