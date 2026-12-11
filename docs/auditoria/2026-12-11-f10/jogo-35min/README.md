# 35 min no master: Crônica, objetivo do mapa, guia parado e lista das melhorias (F10, 2026-12-11)

A coordenação jogou 35 min no master `480cbe95` em 1440×900 e achou 4 defeitos de interface. Este trabalho os corrige
no branch `claude/f10-jogo-35min`:

1. a Crônica mostrava a chave crua `chron.event.ambush`;
2. o objetivo do mapa ficava solto embaixo do cartão das salas, em letra miúda, por cima do chão da sala;
3. o balão do guia "Bancada aberta" ficava 25 min ou mais sobre a borda direita da arena;
4. a lista do "Equipar melhorias" era uma caixa escura com borda verde fina, aberta para cima, sobre o centro e a base
   da arena.

## Capturas do jogo de verdade

As capturas usam `?test=1&seed=12345`, em 1440×900 com mouse e em 360×780 com toque e densidade 2. O herói nasce pelo
comando. O script `jogo35.cjs` passa pelas fases do jogo e mede cada uma:

- `guia`: o guia da primeira hora e o botão de melhorias. O script desliga o equipar sozinho pelo mesmo comando da chave
  das Opções, porque sem mexer o jogo o liga depois de 2 mapas e o botão some;
- `melhorias`: a lista à vista (mouse em cima em 1440, foco em 360);
- `guia-parado`: 61 s de relógio sem seguir o passo; depois a marca reaberta (mouse em cima em 1440, toque em 360);
- `objetivo` e `objetivo-feito`: o objetivo do mapa (depois de 3 mapas), por fazer e cumprido.

O "antes" rodou no master `480cbe95` com 2 s de espera no lugar dos 61 s, porque o balão não encolhia.

Uso:

```powershell
node jogo35.cjs <raiz do projeto> <pasta> [porta] [espera-ms] [objetivo]
```

O último argumento, `objetivo`, roda só as fases do objetivo do mapa.

| Achado | Antes (master) | Depois |
|---|---|---|
| Lista das melhorias, 1440 | [436, 595, 736, 696], sem moldura, sobre a arena (o centro vai de y 225 a 675) | [436, 735, 698, 813], moldura `celula.png`, embaixo do botão, sobre a barra |
| Lista das melhorias, 360 | [38, 546, 188, 597], sem moldura, sobre o painel das salas | [38, 617, 169, 656], moldura, sobre a barra |
| Guia parado, 1440 | balão [1122, 429, 1422, 538] o tempo todo | marca [1315, 507, 1422, 538] (107 × 31) depois de 61 s; o mouse em cima mostra o balão |
| Guia parado, 360 | balão inteiro | marca [245, 648, 352, 692] (44 de altura, toque); o toque reabre o balão |
| Objetivo do mapa, 1440 | [1106, 250, 1422, 281], fora do cartão | [1142, 211, 1386, 250], dentro do cartão, em duas linhas |
| Crônica | `chron.event.ambush` | "Emboscada vencida: baú aberto" (`depois-1440-cronica-emboscada.webp`) |

Medidas em `medidas-antes.json`, `medidas-depois.json` e `medidas-objetivo.json`.

### Imagens

- `antes-1440-melhorias.webp` e `depois-1440-melhorias.webp`: a lista das melhorias.
- `antes-1440-guia.webp` e `depois-1440-guia-parado.webp`: o balão do guia e a marca.
- `antes-1440-objetivo.webp` e `depois-1440-objetivo-sem-resumo.webp`: o objetivo do mapa. Na imagem "depois", um
  estilo injetado esconde o resumo "Último mapa" (ver o achado abaixo).
- `depois-1440-cronica-emboscada.webp`: a Crônica.
- `depois-360-melhorias.webp`, `depois-360-guia-parado.webp` e `depois-360-objetivo.webp`: as mesmas peças em pé.

## Achados à parte (não corrigidos aqui)

- **O resumo "Último mapa" não some no avanço rápido do modo de teste.** Mesmo com o jogo parado por 8 s, ele fica sobre o
  cartão das salas, e já ficava no master (`antes-1440-objetivo.webp`). No jogo de 35 min da coordenação ele some (captura
  de 24 min). Quando ele está à vista, o objetivo do mapa, que agora mora no cartão, fica embaixo dele por esses 5 s.
- **`ResizeObserver loop completed with undelivered notifications`** no console do Vite em 360, nas fases do objetivo
  (38 vezes na última corrida; já aparecia no master). A altura da coluna da direita (`--direita-h`) muda a altura da
  arena em pé, e o observador da arena reage no mesmo quadro. O aviso é benigno, mas suja o console.
- **Em pé, a lista das melhorias fica em meia escala**, como toda a barra de ferro (letra de 7 px CSS). Com o dedo, o
  toque no botão equipa direto e a lista quase nunca aparece.
- **A lista não fecha com Esc** (WCAG 1.4.13 pede um jeito de fechar sem mover o mouse ou o foco). Já era assim no master.
