# Proposta: aviso do modo de jogo no início (F10b, 2026-12-14)

Pedido do usuário: "ao início colocar um aviso se quer que o jogo jogue sozinho ou o player mexe, aparecer algumas vezes
o aviso falando que pode ser alterado nas opções e a opção de não exibir novamente a msg".

Esqueleto clicável: `docs/esqueletos/aviso-modo-de-jogo.html`. O arquivo é montado a partir de
`docs/esqueletos/aviso-modo-de-jogo/modelo.html` com `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs
../../esqueletos/aviso-modo-de-jogo ../aviso-modo-de-jogo.html`. O fundo é uma captura real do jogo, logo depois de
criar a heroína. Nada está implementado.

## O que existe hoje

- **Automação conquistada** (DECISOES, 2026-12-09). "Equipar melhorias" e "Pôr pontos" começam travados. O primeiro
  libera depois de 3 peças equipadas à mão; o segundo, depois de 1 distribuição de atributo e 1 rank de skill.
  Também há Ordens de forja (3 forjas), Forja do Coração (1 Coração) e Lista de compras (2 compras ou trocas). Tudo em
  `onboarding.json → automation`.
- **Liga sozinho para quem não mexe** (DECISOES, 2026-12-10, usuário: "Sim, pode ligar, mas dê um aviso"). Depois de
  2 mapas seguidos sem nenhum comando, o jogo libera e liga as automações que faltam e mostra `tip.idleAuto`. A regra
  está em `idleAuto.maps`. A "tarefa parada" (`taskAuto`, 5 mapas) faz o mesmo para forja, Coração e compras.
- **Guia.** O balão fica no canto de baixo à direita no computador e no alto no celular. Os passos dele estão em
  `onboarding.json → steps`, e o primeiro balão tem "Já conheço ARPG: liberar tudo" (`skipOnboarding`).
- **Boas-vindas.** Ao criar o herói, um aviso no alto (embaixo da arena, no celular) diz: "Seu herói luta sozinho. O
  equipamento e os pontos são com você: siga o balão do guia". Ele fica até a pessoa clicar em "Entendi".
- **Opções → Automações.** Uma chave por automação. A travada mostra "Para liberar: … (n de N)".

## Referências

- **Apple, "Onboarding for Games":** o Carcassonne pergunta se a pessoa quer as regras explicadas; "Depois" deixa jogar
  na hora. A mesma página recomenda não pôr outra distração no começo. Por isso a pergunta segura o balão do guia até ser
  respondida.
- **Roblox, "Onboarding techniques":** dar escolha faz o tutorial parecer menos forçado, e o roteiro rígido cansa quem
  já sabe.
- **Idle Moon Rabbit:** o combate é automático desde o início, com um botão para alternar e controle manual por cima. O
  automático é o padrão do gênero idle; o manual é camada.
- **Torchlight Infinite:** a coleta automática vem com o passe de temporada (nível 15) e se liga em Configurações →
  Coleta. É uma automação conquistada, com a chave num lugar fixo das opções, como as nossas.
- **Path of Exile, Last Epoch e Hero Siege:** não há automação de equipamento nem de pontos, então não há pergunta
  equivalente. O padrão que serve de modelo é o filtro de loot, que fica sempre num lugar só das opções.

Fontes: [Apple](https://developer.apple.com/app-store/onboarding-for-games/),
[Roblox](https://create.roblox.com/docs/production/game-design/onboarding-techniques),
[Idle Moon Rabbit](https://www.appgamer.com/idle-moon-rabbit-afk-rpg/beginners-guide),
[Torchlight Infinite](https://thegameslayer.com/guides/torchlight-infinite-auto-loot-system-explained).

## Fluxo proposto

### 1. A pergunta, ao criar um herói

O cartão "Como você quer jogar?" entra no lugar do aviso de boas-vindas: no alto, no centro, no computador; entre a arena
e o objetivo, no celular. Ele tem duas opções do mesmo tamanho, sem nenhuma marcada.

- **Deixar a heroína jogar sozinha:** "Ela veste o que for melhor e distribui os pontos pela build. Você assiste e mexe
  quando quiser."
- **Eu cuido do equipamento e dos pontos:** "O balão do guia ensina. Cada automação libera depois que você fizer a tarefa
  à mão algumas vezes."

Embaixo das opções vai a linha "Dá para mudar a qualquer hora em Opções → Automações", e no canto, "Decidir depois".

- **O jogo não para.** A heroína luta enquanto o cartão está aberto, e o cartão não cobre o centro da arena.
- **O balão do guia espera.** Ele só aparece depois da resposta, ou depois de "Decidir depois".
- **A UI só manda o comando.** O comando é `playStyle { mode: 'auto' | 'manual' }`; o worker decide o que liberar e
  ligar e responde no snapshot (`onboarding.playStyle`).

O que cada escolha faz (no worker):

| | Sozinha | Eu cuido | Decidir depois (ou Esc) |
| --- | --- | --- | --- |
| Automações | todas liberadas e ligadas (equipar, pontos, forja, Coração, compras) | como hoje: travadas até a pessoa fazer à mão | como "Eu cuido" |
| Passos do guia | os de equipar, atributos e rank de skill contam como feitos; os que abrem janela (Skills, Bancada, Filtro, Insígnia) continuam pelo gatilho | todos, como hoje | todos |
| Abas | abrem pelo gatilho, como hoje (não é o "Já conheço ARPG") | como hoje | como hoje |
| Regra dos 2 mapas parado | sem efeito (nada falta ligar) | continua (ver pergunta 2) | continua |
| Lembrete | sim | sim | sim, com "Você ainda não escolheu" |

### 2. O lembrete, algumas vezes

É uma plaqueta de aviso (a mesma moldura dos avisos do jogo, `aviso.png`, com a gema de dica), no mesmo lugar da
pergunta.

- **Texto:** "Modo de jogo: a heroína joga sozinha." (ou "você cuida do equipamento e dos pontos"), e na linha seguinte
  "Para mudar: Opções → Automações."
- **Controles:** "Abrir Opções", "Entendi" e a chave "Não mostrar de novo" (o `Toggle` do kit, não uma caixa de seleção).
- **Quando aparece:** no começo das 3 próximas sessões (quando o jogo abre com o herói) e quando um herói novo é criado.
  Nesse caso o herói novo herda o modo da conta, e o lembrete diz qual é. Nunca aparece duas vezes na mesma sessão.
  Espera se outro aviso estiver na tela. O número de vezes fica em dados: `onboarding.json → playStyle.reminders: 3`.
- **Some sozinho?** Não. Fica até "Entendi", como o aviso de boas-vindas de hoje, porque é informação que a pessoa
  precisa ler uma vez.
- **"Não mostrar de novo"** vale para a conta toda. Volta a aparecer só se a pessoa religar "Lembrete do modo de jogo"
  em Opções.

### 3. Opções → Automações

O topo da seção ganha "Modo de jogo", um `Choice` com "A heroína joga sozinha" e "Eu cuido". O worker responde:

- **"Sozinha"** libera e liga todas as automações.
- **"Eu cuido"** desliga todas, mas não trava de novo as que a pessoa já liberou.
- **Chaves misturadas:** o `Choice` fica sem marcação e a linha diz "Do seu jeito: n de 5 ligadas".
- **"Lembrete do modo de jogo"**, uma `Toggle` no fim da seção, desfaz o "Não mostrar de novo".

## Capturas do esqueleto

Ficam em `art/raw/aviso-modo/`, fora do git:

- **Pergunta:** `esqueleto-pergunta-1440.png` e `esqueleto-pergunta-360.png`.
- **Depois de "Sozinha":** `esqueleto-sozinha-1440.png` (a confirmação, com o foco em "Entendi").
- **Depois de "Eu cuido":** `esqueleto-eucuido-1440.png` e `esqueleto-eucuido-360.png` (o balão do guia).
- **Lembrete:** `esqueleto-lembrete-1440.png` e `esqueleto-lembrete-360.png`.
- **Opções:** `esqueleto-opcoes-1440.png` e `esqueleto-opcoes-360.png`.

No fundo, que é o jogo de hoje, a Crônica ainda mostra a boas-vindas antiga e o botão "Equipar melhorias" continua lá.
Na implementação, a Crônica registra a escolha.

## Onde aparece (game-ui)

- **Computador:** no alto, no centro (onde hoje fica a boas-vindas), largura até 640 px. Cobre só a parede de cima da
  sala, nunca o centro da arena, a heroína, o mapa de salas ou o retrato.
- **Celular em pé:** entre a arena e o objetivo, na largura da tela (até 480 px). Como as opções não cabem lado a lado
  em 360 px, ficam uma sobre a outra, com 44 px ou mais de alvo.
- **Teclado:** o foco vai para a primeira opção quando o cartão aparece, sem roubar a tecla de skill. As setas trocam
  de opção e Enter escolhe. Esc vale "Decidir depois". As teclas 1–4 e Q continuam das skills, por isso a pergunta não
  usa atalho de número.
- **Leitor de tela:** o cartão é `role="dialog"` não modal, com `aria-labelledby` no título. As duas opções são botões
  (escolher já age), e o nome de cada um inclui a descrição.
- **Opções:** a janela de Opções abre ancorada à direita, como as outras.

## Esboço da implementação (depois da aprovação)

- **Worker:** comando `playStyle` (zod em `bridge/protocol.ts`) e a função `setPlayStyle` em `sim/onboarding.ts`, ao
  lado de `skipOnboarding`. Para o lembrete, o comando `noticeSeen { id: 'playStyle', never?: boolean }`.
- **Save:** `onboarding.playStyle: 'auto' | 'manual' | null` por herói; na conta, `notices.playStyle: { shown, never }`.
  Sobe a versão do save (saves de teste podem ser descartados).
- **Dados:** `onboarding.json → playStyle: { reminders: 3 }`.
- **Texto:** em `i18n` (PT-BR e EN).
- **UI:** um componente `AvisoModo` no lugar da boas-vindas (`hud.tsx`) e o `Choice` em Opções.
- **Testes:** no worker (cada escolha, a regra dos 2 mapas, o lembrete contado e o "não mostrar"); no navegador (1440,
  1024, 768 e 360: não cobre o centro da arena, recebe clique e toque, foco à vista); e as personas (`npm run personas`)
  com quem escolhe "sozinha" e quem escolhe "eu cuido".

## Perguntas para o usuário

1. **Contar a pergunta:** a pergunta deve dizer quantas vezes a pessoa precisa fazer cada tarefa à mão para liberar a
   automação ("equipe 3 peças")? Ou isso fica só no guia?
2. **Regra dos 2 mapas parado:** quem escolheu "Eu cuido" e deixa o jogo parado continua com as automações ligando
   sozinhas depois de 2 mapas (com o aviso de sempre)? Recomendo manter: é o que evita a heroína morrer presa. O aviso
   passaria a lembrar a escolha.
3. **Herói novo:** o herói novo herda o modo da conta com o lembrete, como no esqueleto? Ou a pergunta aparece de novo a
   cada herói?
4. **"Sozinha" e as automações das telas que ainda não abriram:** forja, Coração e compras ficam ligadas já de início
   (cada uma só age quando a tela dela abre)? Ou só equipar e pontos?

## Contrato ético (docs/retencao.md)

As duas opções têm o mesmo peso: nenhuma vem marcada, nenhuma é "recomendada", e as cores e os tamanhos são iguais. O
lembrete aparece no máximo 3 vezes e tem "Não mostrar de novo". A pergunta não segura o jogo, não pede nada em troca e
não usa contagem regressiva.
