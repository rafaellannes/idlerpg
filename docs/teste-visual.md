# Teste visual jogando

Pedido do usuário (2026-12-09): "adicione também um teste seu para jogar, visando os elementos a melhorar: sprites,
animações, gráficos, melhorias de interface. Exemplo: não achei onde vejo o level do personagem".

## Como rodar

Precisa do servidor de desenvolvimento ligado.

```powershell
node scripts/playtest/visual.mjs
```

- **O que faz:** um herói novo joga sozinho no modo de teste (`?test=1`, seed fixa, nada gravado) e o roteiro
  captura 13 momentos (início, primeiro segundo, combate, primeiro drop, inventário, dica do item, subida de nível,
  Personagem, Skills, chefe, fim do mapa, Mapas, Opções) em desktop 1920×1080, notebook 1366×768, celular em pé
  390×844 e celular deitado 844×390.
- **Saída:** abrir `art/raw/playtest/visual/index.html`. A pasta não vai para o git.
- **Uma tela só:** `--so desktop`, `--so notebook`, `--so celular` ou `--so celular-deitado`.
- **Quando rodar:** depois de qualquer mudança de arte, efeito ou interface, junto com as personas da jornada
  (`docs/jornada-progressiva.md`).

## O que olhar em cada captura

- **Sprites:**
  - a heroína se destaca do chão;
  - os monstros têm a escala certa em relação a ela;
  - a arte é a mesma em todas as zonas (sem arte antiga);
  - o elite e o raro se distinguem do comum.
- **Animações:**
  - o golpe é legível (preparação, impacto e volta);
  - o monstro reage ao golpe;
  - a morte cai para o lado oposto ao golpe;
  - o chefe avisa o golpe forte.
- **Efeitos e gráficos:**
  - as skills têm efeito desenhado, não círculo ou traço feito em código;
  - os números de dano são legíveis (tamanho, cor por elemento, crítico destacado, sem montoeira);
  - o drop tem feixe ou brilho na cor da raridade;
  - a luz e as sombras das salas funcionam.
- **Interface:**
  - nível, vida, recurso e XP se acham em 1 segundo;
  - os avisos não cobrem a arena;
  - as janelas não precisam de rolagem para a ação principal;
  - os textos estão no tema;
  - no celular dá para jogar.

## Resultado do primeiro teste (2026-12-09)

### Corrigido na hora

- **O nível não se achava.** Era só um número pequeno no canto do retrato e "Nível 4, 17%" minúsculo no pé da
  tela. Agora aparece por extenso no cartão: "Guerreiro · Nível 4".
- **Avisos empilhados cobriam a arena.** Eram seis numa coluna ("Nível 2!", "Nível 3!", "Nível 4!"...). Agora o
  aviso do mesmo tipo troca o anterior, e no máximo 4 aparecem ao mesmo tempo.

### Para fazer (ordem sugerida)

1. [x] **Celular quebrado** (feito em 2026-12-09): a arena praticamente sumia, porque o HUD se espremia numa faixa
   no meio. Agora, em pé:
   - arena no topo (46% da altura), com câmera que segue a heroína (sala em dobro, ~60% da largura à vista);
   - zona e trilha das salas logo abaixo;
   - barra de skills e menu como barra de navegação (alvos de 44 px);
   - vida no cartão;
   - janela como folha de baixo;
   - balão no alto e avisos acima da barra;
   - textos de toque ("toque no item e em Equipar").
   Deitado, a janela aberta usa a altura toda.
2. [x] **Efeito do Redemoinho** (feito em 2026-12-09): o anel branco grosso deu lugar a dois crescentes de brasa
   desenhados, girando em volta da heroína e translúcidos, com anel de poeira nos pés. O Golpe Cortante e o Pesado
   usam o mesmo crescente varrendo na direção do golpe.
3. [x] **Números de dano** (feito em 2026-12-09):
   - fonte 5×7 com contorno escuro, ~21 px em 1080p;
   - cor por elemento; crítico dourado com "!", só um pixel maior;
   - golpes seguidos no mesmo alvo somam; no máximo 12 na tela;
   - "BLQ"/"ESQ" no máximo um a cada meio segundo;
   - opção todos / só críticos / nenhum;
   - contador de abates só a partir de 10, pequeno.
4. [x] **Feixes de drop** (feito em 2026-12-09): coluna de luz desenhada com degradê e poça de luz, tingida pela raridade
   (antes, um retângulo). A subida de nível ganhou a mesma coluna em dourado. As faíscas de impacto e de morte viraram
   estrelinhas de luz (antes, quadradinhos).
5. [x] **Painel "Último mapa"** (feito em 2026-12-09): saiu do alto da sala e foi para a coluna da direita, abaixo
   do objetivo, com a moldura de ferro. Continua sumindo em 5 s; no celular em pé fica escondido.
6. [x] **Globo da direita** (feito em 2026-12-09): virou o globo de Fúria (brasa), a identidade do Guerreiro. A
   mana, que as skills de área, buff e suprema gastam, foi para a barra fina azul embaixo das skills.
7. [x] **Zona 2 com arte antiga** (feito em 2026-12-09): o Salão da Geada ganhou kit HD como o Pátio, e a Aparição,
   o Cavaleiro e a Castelã ganharam atlas no estilo da heroína. A arte da zona é baixada só quando ela chega perto.
8. **Tela inicial:** formulário pequeno num canto escuro. (interface; plano das telas)
9. [x] **Primeiro segundo preto** (feito em 2026-12-09): era o tempo de carregar as imagens da arena. Agora aparece
   "Preparando a arena…" no lugar do vazio, e o teste visual espera a arena ficar pronta.

**Observação sobre as capturas:** no modo de teste, avançar o tempo tick a tick muito rápido acumula efeitos de vários
segundos de jogo em menos de um segundo real (Redemoinhos sobrepostos viram um clarão). Para revisar efeitos, avance
em passos curtos com pausa (`art/raw/shots/fx-passo.js`).

## Auditoria de controles cobertos (2026-12-09)

Em cada momento e em cada tela, o teste confere se todo controle visível recebe o clique (o elemento no centro dele
tem de ser ele mesmo). Uma camada de diálogo (janela, alerta) cobrindo outra coisa não conta. O que ela já pegou:

- "Equipar melhorias" coberto pela moldura de ferro da barra (o botão não funcionava);
- no celular, os avisos cobrindo botões e campos;
- no celular deitado, o menu de janelas atrás do globo de Fúria, os avisos enormes por cima do cartão de morte, o
  balão do guia sobre os "+1" da ficha e o cartão de morte atrás das janelas;
- pendente: no celular em pé, a dica do item cobre a aba "Baú da Era" (entra na reforma do inventário).
