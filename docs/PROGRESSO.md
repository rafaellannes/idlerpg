# Progresso

Atualize este arquivo ao terminar cada sistema (o que foi feito, testes, o que falta).

## Estado atual

**2026-12-14, comparar itens (F10):** a seta verde e a troca automática olham a build: DPS de cada skill da barra
contra a zona e o chefe, vida efetiva contra o dano da zona com a recuperação, e vetos (cadeado na peça vestida, skill,
defesa, recuperação, resistência; limites em `config.json → compare`). Tela lado a lado: passar o mouse abre, clicar fixa,
Esc fecha; no toque e em 360 px, folha com as ações no fim. Testes: `tests/sim/compareBuild.test.ts` (os 5 casos
medidos), `tests/ui/panels/compare.test.tsx`, `tests/browser/layout.test.tsx` (1440, 1280, 1024, 360, 412 e 768).
Capturas do jogo em `docs/propostas/comparar-itens/jogo/`. Ajustes depois das capturas: um fechar por nível ("Fechar Esc"
no pé da fixa; o × só na folha), os dois cadeados com o nome da peça, os ícones com o nome embaixo também no computador.
No computador baixo (até 800 px de altura) o meio da fixa vira as abas "Peças" e "Na sua build" (a do veredito
primeiro): o anel que rolava 139 px em 1024 × 768 cabe, e o pior caso (11 linhas) cabe em 1024 × 768, 1280 × 720,
1366 × 768 e 1440 × 900. Os ícones das ações estão no tamanho nativo (antes: ouro a 0,92× e bigorna a 0,86×).

**2026-12-14, "Como você quer jogar?" (F10b):** ao criar o primeiro herói, o jogo pergunta se a heroína joga sozinha
(liga as cinco automações) ou se o jogador cuida (o guia ensina e as automações vêm por conquista); "Decidir depois" e Esc
seguem como "eu cuido". Lembrete nas 3 sessões seguintes com "Não mostrar de novo", e Opções → Automações → Modo de jogo
para trocar. Save 23. Testes: `tests/sim/playStyle.test.ts`, `tests/browser/modo-jogo.test.tsx` (1440 e 360, teclado,
ponteiro, Opções), `tests/browser-toque/modo-jogo.test.tsx` (toque). Capturas em `art/raw/aviso-modo/`. Com a
automação de equipar ligada, o botão de melhorias vira "Veste no fim do mapa" (discreto; o clique ainda veste na hora).

**2026-12-13, tensão (F1, achado D8):** golpes com aviso no chão batem o dobro (salto do cavaleiro ×3,1). 0,10–0,11 susto
por mapa (antes 0,01) e mortes dentro da meta. Em aberto: jogar ativo não põe à frente (D2); proposta e medidas em
`docs/propostas/tensao.md`.

**Fase 1 (MVP) em construção.** Ordem pedida no design: arquitetura → Fase 1 jogável → simulador → parar e
pedir revisão antes da Fase 2.

**Insígnias, partes A–D na simulação (F13, 2026-12-11; `docs/analise-insignias-2026-12-11.md`)**:
- famílias (`force`, `element`, `trigger`) e um elemento por skill, com confirmação para trocar;
- cada skill do snapshot manda `insigniaRules` (cabe ou o motivo em palavras; dependência de choque ou crítico com a chance atual);
- `insigniaOptions[].gain` virou `{ single, clear, defense }` (`sim/insigniaPreview.ts`); o presente sorteado escolhe por `clear`;
- o quadro da arena marca `ins`, `fresh`, `exec` e `extra` para a F3b.

Falta: a tela (F10: mostrar família, motivo, aviso e os três números; a seta ainda olha só `single`), a prateleira (F1) e os
efeitos (F3b). Corrente, Pressa e Impacto deixaram de caber onde não faziam nada (DECISOES).

## Plano (atualizado em 2026-12-09)

Ordem combinada com o usuário. Cada etapa termina com testes unitários e de navegador, simulador, personas, teste
visual, registros e commit.

1. [x] Combate, efeitos, Skills, Árvore da Brasa, testes de navegador e avanço automático (seção abaixo).
2. [x] **Bancada, tela** (`docs/analise-bancada.md`; feito em 2026-12-09):
   - item no centro com ações por afixo;
   - prévia de cada ferramenta e "antes → depois";
   - martelada;
   - abas Forjar, Mercador e Receitas;
   - celular sem rolar a janela inteira.
3. [x] **Bancada, mecânicas dirigidas** (2026-12-10): Calor do item, Afinar, Grampo e ordens de forja; dreno de ouro
   42–85% em todas as builds (meta ≥ 30%); o filtro Iniciante desmancha Comuns para a Cinza chegar a quem joga no idle.
   Nomes confirmados pelo usuário em 2026-12-10 (Calor, Afinar, Grampo, ordens de forja).
3b. [x] **Auditoria de 2026-12-10, urgentes e rápidas**: save em quarentena com aviso e restauração, inventário no
   tablet, 21 nomes de Encantado, chave repetida, decimal da ficha, `.gitattributes`, CI e glossário. Pendentes da
   auditoria (relatório em `docs/auditoria/2026-12-10/AUDITORIA.md`): perguntas da seção 9, ritmo e conteúdo (P6.x),
   telas secundárias e abertura (P2.x), legibilidade do pico (P3.1), reações em cadeia (4B.3), check-in (P7.2),
   error boundary (P8.3), números do combate em `data/` (P8.4), download inicial < 3 MB.
3c. [x] **Versão mais longa** (2026-12-10): Círculos I–X nas zonas da versão (abrem ao vencer o Salão), Covil da
   Ruptura no nível 14, laboratório só no desenvolvimento, simulador com modo `versao`. Pendente: o martelo de crítico
   mata chefe um pouco rápido demais (16–19 s); perguntas 2 e 3 da auditoria (metas de ritmo, automação para quem
   não clica) explicadas ao usuário, esperando resposta.
3d. [x] **Ritmo do design e automação para quem não mexe** (2026-12-10): metas do design sem folga no simulador
   (tempo para matar por tipo, primeira hora separada), `npm run personas`, vida/dano/XP/materiais/densidade
   rebalanceados, 2 mapas de aprendizado no Pátio, recuo que não prende o herói, automações ligadas com aviso depois de
   2 mapas parados (save versão 8). Pendente: dreno de ouro que escale (43–100%, meta 80–90%).
3e. [x] **Variedade de skills** (2026-12-10, `docs/skills-variedade.md`): 4 skills novas (Revide, Salto Brutal, Febre de
   Sangue, Marca Desperta), 3 por vaga; vagas abrem por marco com o rank 1 grátis (área no nível 2, buff no Pátio,
   suprema ao chegar ao Salão); respec grátis por skill e troca livre; save versão 9; 4 skills na 1ª hora em 8/8
   sementes; chefe do Salão no 3º mapa e vida dos monstros +12% para manter o ritmo. Pendente: arte da lâmina das
   Lâminas Espectrais (ainda por código); Redemoinho de Sangue rápido no modo versão; tela de Skills para 3 por vaga
   (com a sessão das telas).
3f. [x] **Poções e balanceamento depois das skills** (2026-12-10, frente F4 parte A; detalhes em `docs/DECISOES.md`):
   - vida efetiva conta a poção (com a dica na tela), e o "Equipar melhorias" passa a escolher afixo de poção (10 de 12
     cintos finais);
   - elite, raro e chefe devolvem cargas, e o chefe também a cada degrau de vida (75/50/25%);
   - o cartão de morte diz "Sem poção" e o que fazer;
   - tipos de poção nas vagas do cinto (Regeneração, Fúria, Guarda), com gatilho por condição, em dados
     (`potions.json`), na aba IA do herói; save versão 11 (a 10 é da F1);
   - checks de resistência dos Círculos refeitos pela sonda de perigo e XP mais lenta: nível 30 em 4,05–5,86 h no modo
     versão (sementes 1 e 3).

   Medido (`diversao.ts` 10 h, sementes 11–14): mortes com o frasco vazio de 76% para 14% (parado) e de 60% para 20%
   (ativo), com 0,2–0,25 morte/h. A 1ª hora (personas) segue sem morte, com o Pátio aos 9 min e a campanha aos 27 min.
   Depois do rebase sobre a F1: frasco vazio em 37% (2 de 6 mortes) e 13% (1 de 9), 0,16–0,23 morte/h, campanha aos
   25–26 min; o nível 30 voltou a chegar um pouco antes (mediana 4,5 h; Redemoinho da semente 1 em 3,5 h), reajuste no
   fim da parte B (horda).
   Pendente:
   - Antídoto e doenças na heroína (parte C, decisão da coordenação);
   - desenho do gole por tipo na arena (F3);
   - poções do cinto no HUD;
   - melhoria da poção na Bancada (esperando a F1);
   - check de resistência só dos elementos da zona e "Equipar melhorias" que olhe o check (proposta, código);
   - regeneração, roubo de vida e vida por abate fora da vida efetiva;
   - Muralha lenta para limpar (comum 1,6–1,9 s);
   - dreno de ouro (F1).
3g. [x] **Gatilhos, horda e Embalo** (2026-12-10, frente F4 parte B; detalhes em `docs/DECISOES.md`):
   - sistema de gatilhos da especificação (C1–C7, menos o desenho de `trig` e `chain`, que é da F3);
   - 3 Insígnias de cadeia, a onda do Turbilhão no marco 5 do Redemoinho e Fúria ao bloquear na Guarda Erguida;
   - grupos maiores e mais fracos e a Ruptura com mais vivos;
   - Embalo por abate dentro do mapa;
   - ritmo reajustado com a Muralha: nível 30 em 4,07–5,05 h nas sementes 1 e 3.

   Pendente:
   - cadeias e abates em massa antes de 3 h (fonte de cadeia mais cedo, grupos maiores no começo ou Insígnia de presente encaixada sozinha);
   - desenho dos efeitos de gatilho e do contador de cadeia na arena (F3);
   - previsão de dano com a mecânica (1.9 da especificação; vai junto com os Abrasados, F5);
   - propriedade de término com invocações;
   - FPS do pico com CPU 4× (1% pior 39 fps, antes 69; tetos da arena na F3).
3h. [x] **Presente de cadeia e chefe mais curto** (2026-12-10, frente F4; detalhes em `docs/DECISOES.md`):
   - a 1ª vitória no Salão dá a Insígnia Estopim já encaixada na skill principal, com um aviso só (`onboarding.json → insigniaGift`);
   - cadeias de 3+ elos perto de 1 por mapa de 1 a 2 h e 3 por mapa de 2 a 3 h (antes 0,02–0,45);
   - chefe em 37–60 s (antes 64–74 s) pelo multiplicador do tier, com os chefes da campanha compensados;
   - nível 30 em 4,02–5,11 h nas 3 builds em 6 sementes; 1ª hora igual.

   Pendente:
   - abates de 10+ em 1 s antes de 3 h: resolvido, era a medida (`diversao.ts` não contava as janelas de 10+); corrigida na parte C, já são ~3 por mapa de 30 a 60 min (ver `docs/DECISOES.md`).
3i. [x] **Abrasados, a raridade dos únicos** (2026-12-10, frente F5; detalhes em `docs/DECISOES.md`):
   - os 8 Abrasados do Guerreiro (`src/data/uniques.json`), save 13, drop por chefe com proteção contra azar, 1º garantido no
     Círculo I, despertar por abates, aposta do Mercador com o Abrasado antes da tabela;
   - Bancada, filtro, bolsa e automação nunca destroem nem trocam um Abrasado;
   - carta com nome, cor de brasa, mecânica com os números dos dados, desvantagem e barra do despertar; chance por chefe nos Círculos;
   - medido (com o Fervor): 1,2–1,6 Abrasado/h, maior intervalo ≤ 2,27 h, Registro 5–7/8 em 10 h, nível 30 em 3,85–4,49 h
     (master 4,05–5,31 h); 1ª hora igual.

   Pendente:
   - previsão de dano da mecânica na dica e no "Equipar melhorias" (I7);
   - tela do Registro de Abrasados (I8, com a F10);
   - arte: escudete, anel de brasas, 8 ícones e feixe próprio; som `drop3` (I9, com aprovação);
   - quem joga parado nunca equipa um Abrasado (a automação só sugere): decidir se o 1º garantido entra sozinho.
3j. [x] **Variedade: doenças na heroína, golpes de chefe e regra por Círculo** (2026-12-10, frente F4 parte C; detalhes em
   `docs/DECISOES.md`):
   - doenças na heroína nos Círculos (fogo queima, golpe físico de elite sangra, gelo deixa lenta e congela, raio aumenta o
     dano recebido) e o Antídoto no cinto, com gatilhos por doença;
   - um golpe próprio por chefe, com aviso no chão (corrente, coroa de gelo, chuva de raios, poças de fogo);
   - uma regra por Círculo (`circleRules.json`), avisada ao entrar e mostrada no cartão do Círculo na janela de Mapas;
   - novidade por 10 min ≥ 1 até 3 h (antes 0,6–0,7 de 2 a 3 h); nível 30 em 4,28–5,27 h; chefe em 46–57 s; 1ª hora igual.
   - quem matou em cada morte (`die.by`) e o recorde de estouro da Era no save e no snapshot, para a F3 (save 15);
   - aviso no chão legível em qualquer piso (área que enche, borda forte, contorno escuro, acima da escuridão da sala),
     e as poças de fogo desenhadas como área de perigo;
   - ajuste final: estouro da Febre ≤ 35% dos lançamentos depois de 3 h (antes 54–68%); congelamento que de fato acontece;
     nível 30 em 4,02–5,06 h (sementes 1–4); sustos de 1 a 3 h ~0,10 por mapa, no limite de baixo da meta (0,1–0,3).

   Pendente:
   - a arena não pinta a heroína com a doença (F3) e o cartão do HUD não separa efeito ruim de bom (F10);
   - poça de outro elemento pede cor própria na arena (F3); hoje o schema só aceita poça de fogo;
   - a heroína não desvia no meio do próprio golpe (regra antiga; mudar mexe no ritmo).
3k. [x] **Implícito por base** (2026-12-10, frente F5; `docs/analise-afixos-por-peca.md`): a arma nunca tem resistência; cada
   base tem o implícito da sua identidade, as armaduras uma resistência fixa por espaço; save 14; propriedade de que
   nenhum item tem stat fora da lista da peça. Ritmo e 1ª hora iguais. Pendente: afinidade de elemento e recombinador por
   família (proposta no documento).
3l. [x] **Crisol na simulação** (2026-12-10, frente F5; detalhes em `docs/DECISOES.md`): o recombinador da forja com a chance
   à vista por número de marcados, o resto sorteado com peso nas famílias das peças de entrada, o custo em Cinza pelo nível
   e a prévia, a validação e o resultado no snapshot (`crucible`). Medido: 3,5–9,6 fusões e 1,1–3,2 mil de Cinza por hora,
   sem mudar o ritmo. Pendente: a tela (F10b).
3m. [x] **Quem usa o Crisol, nas personas** (2026-12-11, frente F5): as personas ativas forjam à mão (Têmpera, Crisol, Afinar); custo 30 → 15 por peça; +9% de DPS em 10 h e ~9% da Cinza (a Têmpera continua o principal escoadouro).
4. [ ] **Identidade visual** (pedido de 2026-12-09: "todo o game tá com uma cara de dungeon crawler genérico"):
   - [x] referências e proposta: `docs/identidade-visual.md` (quadro em `art/raw/telas2/id/`), esperando o usuário;
   - [x] janelas na altura do conteúdo (Skills e Talentos sem o vazio embaixo) e nenhuma peça nativa do navegador
     nas janelas (2026-12-10);
   - [x] ícones próprios por talento (ramos sem ícone repetido), 2026-12-10;
   - [x] partes 1 e 2 (2026-12-10): ar da Era (cinza e brasas), sala escura com poças de luz quente e fumaça no
     lugar da grade de rocha;
   - [ ] partes 3 (marca em brasa no chão) e 4 (abertura): com a frente F8 do quadro da coordenação.
5. [ ] **Progressão para testar** (pedido repetido em 2026-12-09: "não consegui distribuir muita coisa porque não
   ganho os pontos e a campanha termina"; enquanto isso, laboratório de teste no modo de desenvolvimento):
   - [x] laboratório de teste em Opções (+5 níveis, materiais, item Primoroso), só no desenvolvimento e no teste;
   - [x] a distribuição automática espera o jogador: o ponto novo fica parado até o fim do próximo mapa, com aviso
     (decisão do usuário em 2026-12-09); falta no celular: o aviso cita as teclas C e T;
   - a campanha desta versão acaba no Salão e o jogador não chega a usar árvore, ranks nem bancada;
   - rever o ritmo de pontos e o conteúdo até o limite da versão, e o que fazer depois dela;
   - junto, o pedido anterior "avança muito rápido sem distribuir nada" (progressão e loot).
6. [x] **Tela de inventário** (2026-12-10): boneco menor com o quadro do herói ao lado (DPS, vida efetiva,
   resistências e quanto muda ao passar o mouse), as 60 casas da bolsa, marca de novo, ordem em botões e rodapé.
7. [ ] **Ícones:**
   - [x] moedas da barra (ouro, Cinza, Lascas) com ícone desenhado (2026-12-09);
   - [x] glifos que destoam nas Skills (punho e chefe): os 14 refeitos em 2026-12-10 (estilo detalhado, no tamanho
     do medalhão).
8. [x] **Painel das salas** (2026-12-10): rota do mapa com o que há em cada sala (raro, cofre, santuário, Ruptura,
   chefe) e o que vem na próxima.
9. [ ] **Monstros e chefes:**
   - IA e movimentação dos monstros (cercar, recuar, flanquear);
   - ~~golpes próprios por chefe~~ feito na parte C da F4 (3j);
   - efeito da Ruptura melhor.
10. [ ] **Personagem** (tela).
11. [ ] **Revisão da Fase 1 com o usuário.**
12. [ ] **Endgame com juice, mais para o fim do jogo** (decisão do usuário em 2026-12-09: "não precisa ser
   prioridade agora, mas é bom ter a ideia e as mecânicas estruturadas"; estrutura em `docs/endgame-juice.md`):
   - Fervor do mapa;
   - painel "Força da build";
   - sensação de limpar a tela;
   - habilidades "ao matar";
   - depois, Selo de Mapa, Carta das Cinzas e Espiral infinita (Fase 2).

## Revisão das mecânicas e telas (2026-12-09)

Plano e medições em `docs/revisao-mecanicas.md`. Feito: "Equipar melhorias" clicável com plano por espaço, trilha
das salas clara, Insígnia de presente que melhora a skill, avisos que não engolem cliques, auditoria de controles
no teste visual. Próximo, na ordem do documento: Skills e Insígnias; pontos por nível (decisão do usuário);
hordas, ondas e checks; inventário; Personagem.

## Combate e telas depois do teste do usuário (2026-12-09)

- Feito:
  - ondas de reforço por sala (a partir do Salão) e golpes especiais por espécie, com aviso no chão;
  - recarga legível na barra; nome da área em destaque e anúncio ao entrar; aviso de onda;
  - baú, santuário e fenda em HD, com o efeito de abrir o baú;
  - Guarda do Cofre e Cria da Ruptura em HD;
  - efeitos dos monstros (projéteis por elemento, runas no aviso, garra e corte, gelo, moedas);
  - 4 formatos novos de sala por área;
  - janela de Skills com a árvore de medalhões;
  - raro com barra dourada no alto (nome e afixos) e sinais na arena; golpe cresce no rank 5 e ganha eco no rank 10;
  - Árvore da Brasa em 3 ramos (Sangue, Ferro, Fúria) com notáveis;
  - piso de vida dos chefes nos Círculos (o chefe do Pátio deixou de ser o farm óbvio).
  - testes de navegador (`npm run test:browser`): layout real e vitrine de efeitos; corrigidos as caixas pretas dos efeitos, o anel de depuração, a Fenda Sísmica, o Grito, a aura invisível e a árvore de Skills no celular;
  - glifos nos medalhões das Skills e nos talentos.
  - avanço automático respeita os checks também na 1ª vitória (espera com aviso), check de vida do Salão 260 e vida de sobra compensando DPS: 1ª hora com 2 mortes em 8 sementes (antes 8).
- Pendente:
  - progressão e loot ("avança muito rápido sem distribuir nada", fica para depois por decisão do usuário);
  - economia (dreno de ouro);
  - inventário e Personagem.

## Sistemas: passos 1 a 4 feitos (2026-12-09)

- Feito (detalhes em `docs/analise-sistemas.md` e `docs/DECISOES.md`):
  - 1 ponto de atributo por nível valendo 5×; movimento base 3,0 com bota de 10–30%;
  - doenças por elemento, resistência dos monstros e conversão que soma;
  - afixos com assinatura por espaço, "+rank" e 22 famílias novas (algumas da wiki do Hero Siege);
  - marcos das skills com escolhas e janela de Skills nova.
- Simulação crítica:
  - personas na 1ª hora: guiado e veterano com 0 mortes, Salão aos 12–17 min;
  - simulador de 10 h dentro das metas (mapas de 82 a 115 s), com duas exceções: o dreno de ouro abaixo de 30% em
    algumas builds e a `thunder_hammer` da semente 3, que ficou 6 h presa no Círculo 1 por azar de equipamento
    (nas sementes 1, 2 e 4 chega ao Círculo 3).
- Próximo:
  - efeitos que seguem a build e efeitos dos monstros (passo 5);
  - Árvore da Brasa em 3 ramos (passo 6);
  - inventário e Personagem (telas);
  - economia: dreno de ouro e uma saída para quem fica preso num Círculo;
  - arte dos ícones dos marcos.

## Sistemas: análise e primeira mudança (2026-12-09)

`docs/analise-sistemas.md`: mapa de como cada mecânica funciona hoje, inconsistências (conversão que tira DPS,
elemento sem efeito no ataque, velocidades pela metade, atributo de 5 em 5, nada liga item a skill), regras do
sistema consistente e propostas para afixos, as 8 skills (comparadas com PoE, Hero Siege e Torchlight), árvore e
efeitos. Feito: 1 ponto de atributo por nível valendo 5× (save v3) e movimento (base 3,0, bota 10–30%). Próximo,
na ordem do documento: doenças por elemento e conversão que soma; afixos por espaço com "+rank"; subárvore por
skill e tela de Skills; efeitos que seguem a build e efeitos dos monstros; Árvore da Brasa em 3 ramos.

## Próximo ponto (roteiro combinado em 2026-12-09, depois do primeiro teste do usuário)

O usuário testou a versão jogável: "o caminho é esse". Feedback e ideias, organizados na ordem de trabalho.

**Limite desta versão: zonas 1 e 2** (decidido com o usuário em 2026-12-09: "fazer um limite de zonas e melhorar os
detalhes antes de avançar"). `flags.json` → `content.zoneLimit: 2`; as zonas 3–5 e os Círculos aparecem "em breve" e
o modo automático para no Salão. A Bancada passou a destravar na zona 2, para o crafting caber na versão. O
simulador de balanceamento continua medindo a campanha inteira (`new Game(state, { zoneLimit: Infinity })`). Tudo
abaixo é o polimento **dentro** desse limite; só depois se abre a zona 3.

### Prioridade: jornada progressiva (análise de 2026-12-09, refeita a pedido do usuário)

"De início tem que ser progressivo para o jogador entender como equipar, como melhorar, distribuir os pontos; a
mecânica pode ficar numa área intermediária." Análise com medição por persona e pesquisa de primeira experiência:
`docs/jornada-progressiva.md`.

**Achado principal:** hoje oito sistemas chegam em 7 minutos. O Pátio cai em 1 mapa (0,9 min) e o Salão em 5,9 min.
Equipar e distribuir pontos vêm automáticos desde o minuto 1, então o jogador não aprende nada fazendo. Com a
automação desligada, um novato morre 16 vezes em 1 h sem que o jogo diga o que fazer.

**Feito em 2026-12-09:**
- primeira hora guiada (passos, automação conquistada, aberturas por gatilho, Pátio com chefe no 5º mapa);
- teste visual jogando (`scripts/playtest/visual.mjs`, `docs/teste-visual.md`);
- medição por persona.
Detalhes e números em `docs/jornada-progressiva.md` → "Implementado".

**Ordem:**
1. [x] As zonas 1 e 2 viram "Fundamentos", com um sistema por vez:
   - um motor de passos guiados (`src/data/onboarding.json`; o worker decide, a interface destaca);
   - ritmo e escada de raridade por dados;
   - automação que se conquista depois de 2 ou 3 ações à mão;
   - Bancada e Filtro abertos por gatilho.
2. As telas na ordem dos passos: inventário e dica, Personagem, Skills, Bancada.
3. **Área intermediária** (zona 3 em diante): estados elementais, raros com placa, Ruptura, modificadores de mapa,
   efeitos das Insígnias, loot que mexe na skill. Os Círculos ficam para depois da campanha.

1. [x] **Heroína com mais detalhe e identidade** (2026-12-09): conceito A1 escolhido pelo usuário entre três (trança
   cinza-cinza, aço escuro com bronze, marca do juramento em brasa no peito e na capa, montante com runas); atlas por
   `art/prompts/heroina.json`, retrato do cartão recortado de novo.
2. **Arte das zonas 1 e 2**: monstros de evento ainda com arte antiga (filhote da Ruptura, guarda do Cofre
   Selado); kit do Salão da Geada, cavaleiro, espectro e a Castelã Gélida. Cada zona carregando sob demanda.
3. **Sensação de impacto (efeitos)**: efeitos das skills (hoje traços e círculos simples; bolas de fogo do diabrete
   são círculos laranja), números de dano (tamanho, cor por elemento, crítico com destaque), subida de nível
   (coluna de luz, som), mortes com queda pela direção do golpe. Ver `docs/retencao.md` (itens abertos da Fase 1).
4. **Balanceamento** (fino fica para depois, decisão do usuário em 2026-12-09; agora só o que abre espaço de teste,
   item 1 das prioridades de mecânica): a build inicial está forte demais no começo (sensação do usuário). Medir com
   `npm run balance` e a skill `arpg-balance` (tempo para matar, tempo por mapa, mortes) antes de mexer em números;
   ajustar em `src/data`, nunca no código.
5. **Telas de informação, revisão completa** (pedido do usuário em 2026-12-09): inventário e o fluxo de equipar
   (comparar, trocar, anéis), os **modificadores de cada item** legíveis (afixo, tier, faixa, o que muda no DPS e na
   vida), as **passivas** (Árvore da Brasa desenhada como árvore, não lista), a **escolha de skills** (o que cada uma
   faz, ranks, Insígnias) e as demais janelas (personagem, bancada, filtro, Era, opções) no estilo novo.
   Inclui a **tela inicial** e a **seleção de personagem** (hoje dois quadros simples): abertura com a identidade do
   jogo, heróis da Era com retrato, classe, nível e onde pararam.
   **Plano feito com base nas referências** (2026-12-09): `docs/revisao-telas.md`. Inclui o que PoE, PoE 2, Hero
   Siege e Ashensfall fazem e a gente não, a linguagem visual (fontes, cores, janela única com abas para a build, a
   marca do juramento como elemento memorável), o plano por tela, a arte a gerar e a ordem: kit comum → Skills e
   Insígnias → inventário e dica → personagem e Árvore da Brasa → abertura e escolha do herói → demais. Quadros lado a
   lado em `art/raw/ref/quadros/`. Fontes baixadas (Jacquard 12, Alegreya SC, Alegreya; OFL). Nomes e peças iguais ao
   Ashensfall trocados a pedido do usuário (ver DECISOES, 2026-12-09).
   - [x] **Desequipar** (relato do usuário, 2026-12-09): a regra funcionava, mas ao clicar na peça com o mouse em
     cima o painel não mostrava botões, e passar por outra peça trocava o item. Agora o item escolhido manda no
     painel, o botão se chama "Desequipar", o clique direito equipa (bolsa) e desequipa (boneco), e o escolhido e o
     equipado ficam lado a lado com as ações fixas embaixo, sem rolar (`tests/ui/panels/inventory.test.tsx`).
   - [x] **Teste jogando** (pedido do usuário, 2026-12-09): `docs/playtest-2026-12-09.md`. Corrigidos: desequipar
     (seleção, clique direito, aviso de comando recusado), objetivo que apontava para a zona 3 trancada e selos do
     menu vindos do worker (Insígnia parada, bolsa cheia). Para decidir: a versão acaba em 15 min (proposta: abrir
     os Círculos I–X nas zonas 1 e 2), build inicial forte demais (0 mortes em 3 h), Ruptura sem saída (Arauto
     nível 44).
   - [ ] **Rework pedido pelo usuário** ("todas essas telas precisam de rework"): Materiais (lista de texto),
     Lixeira (lista com "Desfazer"), Baú da Era (vazio com "Aba 1/2/3"), Personagem (lista longa) e Skills (selects
     nativos). Segue a ordem do plano: kit comum primeiro.
6. **Sistemas de combate** (etapa de desenvolvimento, ver backlog):
   - **Monstros raros "amarelos" mais visíveis e mais recompensadores**: já existem (4% no Pátio, drop ×10,
     afixos veloz/ardente/blindado/frenético), mas só ganham um tom dourado. Placa com nome e afixos, contorno
     dourado, tamanho maior e drop garantido de qualidade; pensar em grupos de raros.
   - **Insígnias que mudam a skill de verdade**: já existem 13 (incluem velocidade, área e encadear); faltam as de
     projétil e o efeito visual de cada uma (área maior desenha maior, encadear mostra o salto). Novas: projéteis
     extras, perfuração, repetição, retorno, duração.
   - **Efeitos elementais e interações entre skills** (queimadura, congelamento, choque, sangramento com marca no
     monstro e skills que reagem ao estado) e **3 builds por classe** (itens do backlog abaixo).

## Arte em alta definição (2026-12-09)

- [x] Heroína do PixelLab na arena: 5 clipes (parada, andar, ataque, dano, morte) × 8 direções (5 desenhadas + 3
      espelhadas), atlas `src/assets/sprites/heroi.{png,json}` gerado por `scripts/art/atlas.mjs` (PNG com paleta,
      215 KB). Escolha do quadro em `src/render/heroAnim.ts` (testada em `tests/render/heroAnim.test.ts`).
- [x] Canvas renderiza na escala da tela (× devicePixelRatio); personagens HD a 1/4 (4 px do sprite por px lógico).
- [x] Personagens acima da escuridão pontilhada, iluminados por tinta contínua (`lightLevel`/`shadeFor` em
      `render/room.ts`, testados em `tests/render/room.test.ts`).
- [x] **HUD sobre o mundo** (`src/ui/frame.tsx`, análise em `docs/ux-hud.md`, mockup `art/raw/mockup2/v4.html`):
      arena em tela cheia; faixa do topo (moedas e janelas com atalho), cartão da heroína (retrato do atlas, DPS,
      vida efetiva, efeitos), zona e chefe com nome na barra, trilha das salas (com tempo e abates), objetivo,
      Crônica (com os últimos drops em ícone); XP/h na barra de XP e ouro/h ao lado do ouro (o painel "Caçada" saiu
      em 2026-12-09 por ser igual ao do Ashensfall) (`src/ui/chronicle.ts`) e o bloco de baixo (vida, barra de ferro
      com habilidades, poção e fúria, mana, XP, "Equipar melhorias"). Abas viraram janelas presas à direita
      (`src/ui/nav.ts`: a mesma tecla abre e fecha, Esc fecha). Testes em `tests/ui/`.
- [x] Refinos do HUD ("menos genérico", "muita tela preta", "informações muito espaçadas"):
      - molduras de pixel art geradas no PixelLab (`src/assets/ui/`): célula de ferro com rebites nos painéis
        (cartão, objetivo, Crônica, avisos, dica de item), retrato em moldura de latão, barra do chefe com
        crânio de cobre e pontas com correntes;
      - sem faixa preta: fora da sala o mundo continua em rocha (o mesmo topo de parede da borda, `buildSurround`)
        que escurece rumo à beira da tela (vinheta a partir das quinas da sala, `roomRect`);
      - HUD numa caixa centrada de 16:9 a 4:3 (`ui/layout.ts`): perto da sala em tela alta, sem ir às bordas;
      - líquido dos globos com pontilhado de pixel e linha de superfície; miolo das janelas sem caixas, títulos
        em bronze.
- [x] **Inventário no estilo das referências** (`ui/panels/inventory.tsx`): abas (equipamento e bolsa, materiais,
      lixeira, baú), boneco no arranjo do Path of Exile (pedido do usuário: elmo no alto, peito no centro, arma e
      escudo altos dos lados, anéis junto do peito, amuleto ao lado do elmo, cinto abaixo, luvas e botas nos
      cantos), bolsa 10×6 inteira à vista em 1080p, dica do item flutuando à esquerda da janela com comparação.
- [x] Ícones de item em pixel art (`scripts/art/icons.mjs` sobre o lote 9 do FLUX), com o id da base; teste em
      `tests/ui/icons.test.ts` garante que todo arquivo corresponde a um id dos dados. Sem ícone, mostra a sigla.
- [ ] Ícones que faltam ou foram reprovados na revisão (machadinha, maça e machado do carrasco refeitos no
      lote 10); ícones das habilidades novas (heavy, ironskin, unleash, blades).
- [x] Escurecimento longo nas capturas: era o bug do reenvio da sala (o roteiro clicava em "Entendi" logo antes da
      captura), não a fila de quadros.
- [x] **Monstros do Pátio em HD** (Esqueleto, Diabrete, Carcereiro Ossudo): criados no PixelLab no estilo da
      heroína (`create-character-pro` com `style_character_id`), andar/golpe/morte nas direções desenhadas (as outras
      espelhadas ou trocadas pela vizinha), atlas em `src/assets/sprites/` por `scripts/art/personagem.mjs`.
      Na arena: olha para onde anda e, na preparação do golpe, para a heroína; o golpe começa com a preparação;
      a morte toca no corpo e some (`src/render/monsterAnim.ts`, testado). Elite e raro com toque de cor.
- [x] **Monstros da zona 2 em HD** (2026-12-09): Cavaleiro Amaldiçoado, Aparição Gélida e Castelã Gélida, no mesmo
      fluxo dos do Pátio (`art/prompts/monstro-{cavaleiro,espectro,castela}.json`).
- [ ] Monstros das outras zonas (gárgula, cria da ruptura, guarda do cofre e os chefes da 3 em diante).
- [x] Bug: cada comando da interface (dispensar dica, equipar, vender) reenviava a sala e a arena a reconstruía,
      recriava os monstros e escurecia a tela. Agora a sala só vai quando muda (`src/worker/roomSender.ts`,
      testado) e a arena ignora sala repetida.
- [ ] **Heroína (e futuras classes) com mais detalhe e identidade** (pedido em 2026-12-09, depois das salas HD):
      na arena nítida (escala 4) ela ficou pequena e genérica, "perdeu bastante a identidade". Rever silhueta,
      cores próprias (capa, marca em brasa), arma legível e tamanho na tela; comparar lado a lado com as
      referências (Hero Siege, PoE 2) e com os monstros novos. Fazer depois dos monstros do Pátio.
- [ ] Ataque NE da heroína: hoje usa o de perfil (leste), porque o NE gerado golpeava para o lado errado.
- [x] Altura da arena: com o HUD sobre o mundo a arena ocupa a tela (escala 5 em 1080p).
- [x] **Salas do Pátio em Cinzas com arte HD** (`src/render/roomKit.ts`, `buildRoomHD` em `render/room.ts`, atlas
      `src/assets/rooms/patio.{png,json}` de 102 KB): muralhas montadas com o kit de peças de canto do PixelLab
      (todas as combinações das salas de `rooms.json` cobertas, teste em `tests/render/roomKit.test.ts`), lajes
      sorteadas com 3 variações e blocos 2×2 (cinza, fuligem, mato, ossos, corrente) que emendam sem costura,
      objetos por caractere (pilar, entulho, mato, runa de brasa, velas, tocheiro, estandarte, fenda de lava) e
      rocha HD em volta e no miolo da muralha. Pixel inteiro em 1080p (escala 4); escuridão lisa nas salas HD.
- [x] **Ajustes das salas do Pátio** (2026-12-09): iluminação em poças (queda quadrática, tochas que lançam luz no
      chão em frente à parede, muralha que bloqueia a luz, penumbra azulada de noite, brasas do chão com luz fraca);
      saídas laterais que escurecem rumo à rocha; portão de grade do kit como marco (sempre na sala do chefe, às vezes
      nas outras); 3 a 5 blocos 2×2 por sala e estandarte extra às vezes. Teste da queda em `tests/render/room.test.ts`.
- [x] **Janela de Mapas como rota do Ato** (`ui/panels/maps.tsx`): medalhões de nível ligados por uma linha (bronze
      até onde já se venceu), zona atual em brasa, bloqueadas apagadas, modo automático numa linha.
- [x] **Salão da Geada (zona 2) com arte HD** (2026-12-09, `src/assets/rooms/salao.{png,json}`): kit, rocha,
      lajes (rachada, neve, quebrada, gelo, runa), blocos 2×2 congelados e objetos (pilar com pingentes, entulho,
      candelabro, tocheiro, estandarte duro de gelo). Arte por zona carregada sob demanda (`src/render/zoneArt.ts`):
      a zona 1 antes da primeira tela, a seguinte em pré-carga. Testes em `tests/render/zoneArt.test.ts` e
      `tests/render/roomKit.test.ts`.
- [ ] Kits das outras zonas (cripta, forja, trono, ruptura): mesmo fluxo (`art/prompts/sala-salao.json`).
- [x] Orçamento do download: total subiu para 6 MB (decisão do usuário), com relatório por parte no build.
- [x] **Desempenho com a zona 2** (2026-12-09, build de produção):
      - download: inicial 2,58 MB (código 1,37, zona 1 0,74, arte da heroína/HUD/efeitos 0,33, fontes 0,12);
        a zona 2 (0,72 MB) vem durante a zona 1. Em 3G (1,6 Mbit/s) a tela inicial aparece em 3,7 s e a arena
        2 a 3 s depois de criar a heroína; a zona 2 leva ~4 s para baixar, contra minutos de jogo na zona 1. A
        emulação de rede do Chrome não freia as imagens (o PixiJS as busca num worker), então o tempo das imagens
        é estimado pelo tamanho;
      - quadros na zona 2 com até 12 monstros: 144 fps e 95% dos quadros abaixo de 7 ms; com CPU 4× mais lenta,
        igual, com um único quadro de 69 ms (troca de sala). Heap JS 16–18 MB;
      - memória de textura decodificada: zona 1 14 MB, zona 2 14 MB, arte inicial 6 MB. Nada é descarregado:
        com as 5 zonas seriam ~75 MB. **Próximo passo de desempenho:** descarregar as texturas das zonas que
        ficaram duas ou mais para trás (manter a atual, a anterior e a seguinte).
- [ ] Ícone "fúria liberada" perde a silhueta em 48 px. (Os 35 ícones de item estão completos.)

## Checklist da Fase 1

- [x] Arquitetura curta (`docs/ARQUITETURA.md`)
- [x] Scaffold (Vite 8 + TS 7 estrito + Preact 11 + Pixi 8 + Vitest 5 + zod 4)
- [x] RNG com seed (`sim/rng.ts`) + dados JSON validados por zod (`data/schemas.ts`, `sim/data.ts`)
- [x] Geração de itens (Comum/Encantado/Primoroso, implícitos, tiers T1–T5, teto por item level) — `sim/items.ts`
- [x] Stats, DPS e vida efetiva — `sim/stats.ts`, `sim/skills.ts`
- [x] Economia (EconomyService, ledger, compactação) — `sim/economy.ts`
- [x] Crafting Fase 1 + preview + proteção contra azar (drops) — `sim/crafting.ts`, `sim/loot.ts`
- [x] Filtro de loot (presets + regras) + bolsa de materiais + lixeira (desfaz 20) — `sim/filter.ts`, `sim/game.ts`
- [x] Combate (SoA, IA do herói, 4 skills + Insígnias, poção, sai de golpe marcado) — `sim/combat.ts`, `sim/monsters.ts`
- [x] Ato 1 (4 zonas + boss) + Círculos I–III + checks + resumo da morte + avanço/recuo automático
- [x] Ruptura + Santuário + Cofre Selado (interface `MapEvent`, feature flags) — `sim/events/`
- [x] Personagens (até 6), atributos, árvore, Renome, Nível de Lenda (contagem), presets + alocação automática
- [x] Telemetria local (amostras dos últimos 20 mapas por personagem)
- [x] Simulador de balanceamento (`npm run balance`, `sim/headless.ts`, `sim/bot.ts`) — 3 presets dentro das metas
- [x] Testes: 97 (simulação, fast-check, golden, simulador rápido, templates de sprite, trava, migrações, relatório)
- [x] Skills do Claude Code no projeto (`.claude/skills/`, ver `SOURCES.md`)
- [x] Worker + bridge + snapshots + driver de tempo, ligados no navegador; modo `?test=1` com `window.__TEST__`
- [x] Save IndexedDB (versionado, backup, migração) + trava de aba com fallback + save por evento + aviso de falha
      + registro de comandos/relatório de bug (falta mostrar avisos na UI)
- [x] Lint (oxlint, `npm run lint`, sem avisos)
- [ ] Playwright (testes ponta a ponta no navegador)
- [x] Render Pixi (`render/arena.ts`): salas, heroína e monstros HD no Pátio (outras zonas ainda com arte por
      código), efeitos, números, luz
- [x] UI (HUD sobre o mundo, janelas, inventário, tooltip com tiers e comparação, "Equipar melhorias", bancada,
      filtro, mapas)
- [ ] CI (`.github/workflows/ci.yml`)

## Resultado do simulador (10 h, seeds 1 e 3)

Nível 30 em 3,5–6 h; nível 40 em 8–10 h; campanha em 1,1–3,2 h; ~3.000–4.700 kills/h; mapa médio 106–115 s;
boss 25–48 s; mortes 0,4–1,6/h (0–0,1/h "no tier certo"); dreno de ouro 57–98%. Todos chegam ao Círculo III
em ~8 h. Metas no script: `scripts/balance.ts` (`TARGETS`).

## Próximos passos

Ver checklist acima, de cima para baixo.

## Backlog para as próximas implementações (pedidos do usuário)

- **Minimapa e modos de exploração** (pedido em 2026-12-09, depois do mockup de HUD): mapas maiores que a tela, com
  câmera que segue o herói e minimapa no canto superior direito (hoje o HUD mostra só a trilha das salas). Com isso,
  estratégias do idle: **correr** direto ao chefe ou **vasculhar** o mapa atrás de baús, Cofres e eventos, trocando
  tempo por recompensa. Depende da decisão sobre câmera e tamanho de mapa (ver `docs/arte.md`, mockup 2). Fora da
  Fase 1.
- **Bolsa de transbordo limitada** (pedido em 2026-12-09): quando o inventário de 60 enche, os itens guardados pelo
  filtro vão para uma bolsa extra com limite (ex.: 20–30 slots) em vez de serem vendidos na hora. Ao abrir o jogo,
  o jogador revisa a bolsa. Hoje (Fase 1) a regra provisória é: inventário cheio → se o item novo for melhor que o
  pior item destravado, o pior é vendido (vai para a lixeira, desfazível); senão o novo é vendido.
- **Opções do inventário cheio** (configuráveis pelo jogador): o que fazer quando inventário + bolsa enchem —
  vender o pior, desmanchar o pior, parar de guardar (só materiais), ou guardar só "melhor que o equipado".
- **Descarte/venda automática configurável**: regras de auto-venda/auto-desmanche por raridade, item level, slot e
  tier, além dos presets do filtro; resumo do que foi vendido/desmanchado por sessão (liga com RF-40).
- **Builds com variação de verdade** (pedido em 2026-12-09): pelo menos **3 builds viáveis por classe** (ex.: no
  Guerreiro, um de golpe único pesado, um de giro/área e um de sangramento ou brasa), cada uma com caminho próprio
  na **Árvore da Brasa** (pontos de passiva, notáveis e keystones que mudam a regra, não só +%), habilidades e
  Voto que combinem, e itens que puxem para cada uma. Validar no simulador (`npm run balance`) que as 3 chegam
  ao fim do conteúdo em tempo parecido (nenhuma obrigatória), com a skill `arpg-balance`. Revisar o que a Fase 1
  já tem (árvore de ~40 nós, Encarnação depois do nível 100 em `docs/design.md`) antes de propor nós novos.
- **Skills com interação e efeitos que se veem** (pedido em 2026-12-09, para a etapa de desenvolvimento): cada
  elemento deixa um estado no monstro (queimadura, congelamento, choque, sangramento, já previstos em
  `docs/design.md` → classes e builds) com **marca visual nele** (brasa no corpo, gelo, faíscas, sangue) e duração
  legível; skills que **reagem ao estado** do alvo (ex.: golpe que espalha a queimadura, raio que estoura o
  congelado, giro que faz sangrar mais quem já sangra), combinações entre elementos e animação própria de cada skill
  (heroína e efeito no mundo). Regras no worker (sim determinística), números em `src/data` com a skill
  `arpg-balance`; a arena só desenha o que o snapshot manda. Liga com as 3 builds por classe (item acima).
- **Online (Fase 3, decisão futura)**: cada jogador na sua instância, como ARPG comum, com **mercado** e **grupos
  (party)**. Party em tempo real exige revisar a arquitetura antes (ver `docs/DECISOES.md`).
- **Versão Windows e Steam** (futuro): empacotar o bundle estático (Tauri ou Electron, a decidir), conquistas e
  saves na nuvem da Steam atrás de interfaces de plataforma. Hoje: nada de CDN, caminhos relativos, save exportável.

## Notas para a próxima sessão

Já existe, mas ainda não ligado/testado no navegador:
- `src/bridge/snapshots.ts`, `src/bridge/client.ts` (inclui `saveError` e `report()`), `src/sim/snapshot.ts`,
  `src/worker/sim.worker.ts` (save agrupado por evento, `saveFailed`, relatório)
- `src/persist/` (save IndexedDB com backup, migrações, trava de aba com fallback) — testado em `tests/persist/`
- `src/i18n/` (pt-BR completo, en parcial)
- `src/render/pixel.ts`, `templates.ts`, `sprites.ts` (atlas), `room.ts` (salas + luz em faixas com dithering)

Antes de escrever código de render/UI, carregar as skills `pixijs` e `preact-ui` (Preact 11: sem `px` automático,
`useRef` com valor inicial, tipos JSX vindos de `preact`). Atenção, segundo a skill `pixijs`: `Texture.from` só
lê o cache (usar `Texture.from(canvasSource)` / `CanvasSource`) e redesenhar `Graphics` com `clear()` a cada frame
custa caro.

Falta (nesta ordem): ESLint + Playwright → `src/render/arena.ts` (Pixi: salas, entidades interpoladas, efeitos, números de dano em
fonte pixel, feixes de drop) → `index.html` + `src/main.tsx` (trava de aba, `?test=1`, `window.__TEST__`) →
UI Preact (`src/ui/`: HUD com globos, abas Inventário/Personagem/Skills/Filtro/Bancada/Mapas/Ruptura/Opções,
tooltip com tiers, seletor de personagem, resumo da morte) → teste no navegador → CI (`.github/workflows/ci.yml`)
+ `scripts/bundle-budget.mjs` (o `npm run build` já referencia esse script) → manifest/service worker (PWA).
Commits: sempre SEM linha Co-Authored-By (pedido do usuário).

## Economia, objetivo e lojinha (frente F1 do `docs/QUADRO.md`, 2026-12-10)

Branch `claude/f1-economia-2b8bf0`. Evidências: `docs/auditoria/2026-12-10-diversao/DIVERSAO.md` (D3, D4, D5) e o adendo
(seção 2). Decisões e porquês em `docs/DECISOES.md` (entrada "Frente F1").

- Feito:
  - **bolsa cheia** avisa uma vez por conta e a bolsa mostra quantos o jogo vendeu sozinho;
  - **objetivo** com o que falta (nível e checks, tem/precisa), mapas até avançar, e metas curtas alternando por mapa
    (Covil, Insígnia para encaixar, item para forjar);
  - **Covil no modo avançar** quando a build passa nos checks dele (espera 15 mapas depois de vencer, 20 depois de perder);
    **forja do Coração** como automação conquistada;
  - **Mercador**: trocas de taxa fixa (Lascas, Pedras, Martelos e Óleos → Cinza; Lascas → Coração; 3 Insígnias iguais →
    1 à escolha) e **estoque por área** (Pátio, Salão, Círculos; 4–6 Encantados e Primorosos do nível da área; renova a
    cada 10 mapas jogados, nunca pelo relógio; preço pelo nível);
  - **lista de compras** (automação conquistada, regras liga e desliga em Opções) e **Mercador Errante** (evento de mapa
    com 3 ofertas);
  - **Avivar o Calor** (escolha do usuário para o dreno de ouro): ouro devolve o Calor do item, preço
    pelo nível que dobra a cada vez no mesmo item; as ordens de forja e o bot usam;
  - **regra da tarefa parada**: 5 mapas com Lascas ou sobras paradas ligam a automação daquela tarefa, com aviso;
  - save versão 10 (migração única da frente, depois da 9 das skills).
- Testes: 532 unitários (novos: `bagFull`, `objective`, `autoLair`, `trades`, `shop`, `shopList`, `merchant`, `kindle`,
  telas da Bancada, Opções, Ruptura e objetivo, migração 8 → 9, chaves de texto) e 51 de navegador (Mercador no celular
  e no computador, com captura em `art/raw/telas2/mercador-*.png`).
- Medição de diversão, 10 h, sementes 11–14, parado e ativo (`scripts/auditoria/diversao.ts`), antes → depois:

  | | Antes (parecer) | Depois |
  | --- | --- | --- |
  | Lascas no fim | 6.638–11.966 | 111–280 |
  | Insígnias iguais (máx.) | até 20 | 4–5 |
  | Mapas no Covil | 0 em 8 partidas | 6–7 em 7 partidas; 0 na ativa da semente 14 (ver pendente) |
  | Avisos de bolsa cheia | 583–784 | 1 |
  | Objetivo parado (maior) | 65–333 min | 12–20 min |
  | Ouro parado no fim | 61–122 mil | 13–82 mil |
  | Nível em 10 h (parado) | 35–39, Círculos VI–VIII | 39–42, Círculo IX |
  | Recompensas a cada 10 min, 1–2 h (parado) | 4,2 | 5,6 |

- Simulador (`npm run balance -- 10 1 all versao` e semente 3), dreno de ouro: antes 82/85/98% e 45/100/43%; depois
  70/98/57% e 41/95/59% (blood_whirl, living_wall, thunder_hammer). Primeira hora (`npm run personas`) igual: nível ~12,
  Pátio aos 8–9 min, campanha aos 24–25 min, 0,3–1,1 morte/h.
- Pendente:
  - **dreno de ouro fora de 80–90% em 4 de 6 corridas**: até ~6 h o dreno passa de 95%; depois o bot chega ao Círculo X
    (último desta versão), o equipamento fica no teto do nível do item e o ouro não tem onde ir. Fecha com conteúdo depois
    do Círculo X ou troca de base (item de nível maior para afinar), não com outro sumidouro;
  - **herói preso por resistência**: a ativa da semente 14 ficou no Círculo III das 2,5 h às 10 h com 11% de resistência a
    raio (o Círculo IV pede 20%; o Covil, 25% depois da penalidade), sem nenhuma peça com raio no caminho; o parecer já
    tinha o mesmo caso (ativa 13, 333 min no Círculo V). Proposta: a lista de compras comprar do estoque o que falta no
    check e o "Equipar melhorias" pesar o check que trava o avanço;
  - o tempo para matar chefe no simulador ficou acima de 60 s em 2 corridas porque o bot deixou de fazer o Covil (Arauto
    nível 14) a cada 100 Lascas: antes eram 81–95 Covis em 10 h, a ~30 s cada, escondendo que os chefes dos Círculos já
    levavam 71–80 s (hoje 74 s). Fica com a frente de combate (F4);
  - a arena não desenha o Mercador Errante (`arena.ts` é da sessão de skills); a rota usa a moeda de ouro até ele ganhar
    arte própria;
  - nomes (Mercador Errante, Avivar o Calor, Lista de compras) e a regra da tarefa parada confirmados pelo usuário em
    2026-12-10.
- **Parte 8 da F1, aposta no Mercador** (pedido da coordenação, decisão do usuário): espaço à escolha, chance de cada raridade
  à vista, preço pelo nível da área, 5 apostas por área renovadas com o estoque, só à mão; pronta para receber o Abrasado
  (`gamble.unique`, parte I11). Testes em `tests/sim/gamble.test.ts` e na tela da Bancada; captura em
  `art/raw/telas2/mercador-aposta-*.png`. Sugestão pendente: proteção contra azar para o Primoroso da aposta.
- **Medição da F1 depois do rebase sobre o master com as skills novas** (mesmos comandos): diversão em 10 h, 8 partidas,
  Lascas 118–289, no máximo 4–5 Insígnias iguais, Covil em todas (5–9 mapas, 1º aos 91–252 min; a ativa da semente 14
  deixou de ficar presa), 1 aviso de bolsa cheia, objetivo parado no máximo 12–18 min, 1–4 mortes. Dreno de ouro no
  simulador: 80/94/71% (semente 1) e 69/90/65% (semente 3), dentro de 80–90% em 2 de 6; o resto do pendente acima vale.
  Primeira hora (`npm run personas`): nível 13, Pátio aos 9 min, campanha aos 25–28 min, 0,1–0,3 morte.
- **Parte 9 da F1: Primoroso nos Círculos sobre o Pátio** (bug achado na F1): o teto de raridade virou campo do conteúdo
  (`ContentInfo.rarityMax`, só na campanha) e vale igual para drop, aposta, estoque e Mercador Errante. Teste em
  `tests/sim/rarityCap.test.ts`. Simulador antes → depois: Primorosos guardados 11/11/11 → 11/12/12 e 10/10/10 → 12/13/13;
  dreno de ouro 80/94/71 → 41/99/54 (semente 1) e 69/90/65 → 68/70/57 (semente 3), com o blood_whirl da semente 1 ganhando
  +56% de ouro por um item com 76% de achado de ouro; nível 30 do living_wall saiu da meta (3,59 e 3,92 h). Primeira hora
  igual. Pendente para o balanceamento (F4): o ritmo até o nível 30 já estava abaixo de 4 h nas outras builds.

## Identidade visual, frente F8 (2026-12-10)

Partes 3 e 4 de `docs/identidade-visual.md` e a lâmina das Lâminas Espectrais, no branch `claude/f8-arte-identidade-d1d016`.

### Lâmina das Lâminas Espectrais (feita)

- A lâmina desenhada por código (barra de 9×3, pendência herdada da F0b) virou arte de efeito do FLUX local (lote 22,
  3 sementes, GPU livre combinada com a sessão de telas): `src/assets/fx/blade.png`, 48×14, em cinza para o jogo
  tingir pelo elemento.
- O `scripts/art/fx.mjs` ganhou `--level`, `--band`, `--squash` e `--tip`: nivelar, recortar a faixa, encurtar e
  afinar a ponta de um projétil comprido. A receita está em `art/prompts/lote22-lamina.json`.
- Arena: a textura entra com as outras artes de efeito (`fxArt.blade`, escala 1/HD); `bladeProj` saiu de `fxtex.ts`.
- Teste `tests/render/bladeArt.test.ts`: cinza, comprida com a ponta à direita, tamanho de projétil.
- Comparação na vitrine: `art/raw/lamina/vitrine/antes-depois2.png`.


### Parte 3: marca em brasa no chão (feita)

- O anel da marca (FLUX, lote 22, semente 8201) em 3 estados com a mesma forma: apagada (sulco carbonizado), acesa
  (luz somada) e brilho (clarão de acender). Gerados por `node scripts/art/marca.mjs` (`art/prompts/marca.json`):
  `src/assets/marca/`, 96 px nas portas e 128 px no altar.
- `src/render/brandMark.ts`:
  - a marca da entrada já vem acesa;
  - a da saída (e o altar do chefe, no alto da sala em frente ao portão) acende quando a fase vira
    `toExit`/`done`, com o clarão e uma poça de luz que abre e assenta;
  - tremula em degraus;
  - sem clarão nem tremular com "Reduzir tremidas e flashes".
- Na `arena.ts`, só acréscimos (combinado com a F3).
- Testes: `tests/render/brandMark.test.ts` (posições em todas as salas, regra de acender, clarão) e
  `tests/browser/brandMark.test.ts` (sala limpa na arena de verdade; capturas `art/raw/fx-vitrine/marca-*.png`).
- Pendente (fora do escopo): som de "sala limpa" (a simulação não emite evento; seria da F3).
- **Parte 10 da F1: backup do save (R4 da reauditoria)**: uma cópia ilegível em `current` não vira mais o backup, nem com
  `trustCurrent`; o jogo só pula a validação na cópia que ele mesmo gravou (mesmo `savedAt`). Testes em
  `tests/persist/save.test.ts`; as 13 invariantes da auditoria passam.
- **Parte 11 da F1: proteção contra azar do Primoroso na aposta** (decisão do usuário): onde o teto da área deixa sair
  Primoroso, a 20ª aposta seguida sem ele é garantida (`economy.json → gamble.exquisite.guaranteeAt`). O contador fica no
  `pity` do save (`gamble:exquisite`, sem mudar o formato) e é um só para todas as áreas. O Mercador mostra "Primoroso
  garantido em até N apostas", e na aposta garantida a tabela mostra 100%. No Pátio da campanha nada muda: não sai
  Primoroso e a aposta não conta. Testes em `tests/sim/gamble.test.ts` e `tests/ui/panels/bench.test.tsx`.
- **Parte 12 da F1: a Cinza Arcana não empilha mais** (achado da medição de diversão 2 da coordenação): a Têmpera e o
  Afinar custam Cinza pelo nível do item (`economy.json → ash.costIlvlDiv: 7,5`, base 6 e 7). Item de nível 5 custa o
  mesmo de antes, o de nível 55 custa 5 vezes mais. Cinza no fim de 10 h (`scripts/auditoria/diversao.ts`, sementes
  11–14): parado 1.777–5.986 → 61–817, ativo 3.873–8.872 → 25–1.448. Primeira hora (`npm run personas`) igual; as metas
  do simulador (sementes 1–5) iguais nas médias. Testes em `tests/sim/crafting.test.ts` (custo pelo nível, conta dos
  dados, dados que recusam custo crescendo mais devagar que o desmanche, propriedade de que nunca fica mais barato num
  nível mais alto). Pendentes: o ouro parado no fim subiu na persona parada (253–455 mil), porque forjar menos também gasta
  menos ouro; quem desmancha tudo pela Fornalha ainda passa de mil Cinza em 2 de 4 sementes. Detalhes em `docs/DECISOES.md`.
- **Parte 13 da F1: Pátio curto e explicado** (P0 do teste do usuário, `docs/analise-teste-2026-12-10.md`, 1b): o
  objetivo do HUD diz para onde a heroína vai, o que falta nos checks e o que fazer ("Para ir ao Salão da Geada: Falta:
  DPS 18/28 · Vida 170/260 — equipe a peça melhor (Arma)"), com a dica calculada no worker. No Pátio, todo mapa com
  espaço vazio garante um Encantado para ele (`z1.emptySlotDrop`) e a experiência é dobrada (`z1.xpMult`). Entrada no
  Salão (`npm run personas`): média 18 → 11–12 min (7 a 15), 6–15 → 5–9 mapas no Pátio, sem mais mortes; campanha aos
  18 min em vez de 25. Testes em `tests/sim/objective.test.ts`, `tests/ui/objective.test.tsx`,
  `tests/sim/emptySlotDrop.test.ts`, `tests/sim/zoneXp.test.ts` e no navegador (objetivo inteiro no celular e no
  computador, capturas `art/raw/telas2/objetivo-preso-*.png`).
  Remedido sobre o master `3c86a1a`: entrada no Salão aos 14–15 min sem as alavancas e aos 9–10 min com elas (8 a 11).

## Efeitos e legibilidade da arena, frente F3 (2026-12-10)

Feito no branch `claude/f3-efeitos-eb7c22` (relatório: `docs/auditoria/2026-12-10-efeitos/EFEITOS.md`):
- heroína achável no pico (cópia por cima dos efeitos, contorno com muitos efeitos ou monstros em volta), BLQ/ESQ dentro do limite de números;
- peso: tremida por trauma com teto por evento, pausa de impacto no crítico, morte de elite, raro e chefe diferentes da do comum, subida de nível com a heroína acesa;
- skills novas legíveis: névoa e rubor da Febre, Estouro de Sangue como explosão, mira e rastro do Salto com poeira no gelo, contragolpe do Revide, aura da Marca;
- números com sombra e tamanho mínimo, cor por elo de cadeia pronta para os gatilhos;
- som com teto de 12 vozes e prioridade, tom variado, abates subindo de tom, sons próprios de elite, raro, "melhor que o equipado" e Estouro.

Testes: `tests/render/feel.test.ts`, `heroOverlay.test.ts`, `numbers.test.ts`, `tests/audio/*` (propriedades com fast-check) e cenas novas na vitrine (crítico, mortes por tipo, nível, drops, pico, números em 3 chãos).

Falta: brilho contínuo da guarda armada do Revide (precisa de campo no snapshot), `depth` nos golpes em cadeia (F4, parte B), mover o `switch` de sons do `App.tsx` para `src/audio` (F10).

Parte 6 (2026-12-10): a arena desenha as reações em cadeia da F4 (`trig` por tipo com teto de 24 por frame, `chain` com
"x5", pausa e tremida, brasas no chão, lâmina errante), som por gatilho subindo 2 semitons por elo, fanfarra de fim de
cadeia, "sala limpa" e a guarda armada do Revide (campo `hero.guard` no snapshot). Falta: mover o `switch` de sons do
`App.tsx` para `src/audio` (F10).

Parte 7 (2026-12-10): cadeias legíveis. Explosão de brasa em pixel art (FLUX local) no lugar dos anéis, crescendo e
esquentando com o elo; números somados por alvo e por aglomerado, afastados do corpo da heroína; a heroína fica por cima
do fogo pela cobertura dos efeitos sobre ela.

### Emblemas de atributo (feitos)

- Para a tela de Atributos (esqueleto aprovado em `docs/auditoria/2026-12-10-ui/prototipo-atributos`, branch da
  coordenação), no lugar dos provisórios (maça, adaga, ícone das Lâminas e gota). Um por atributo:
  - Força: cabeça de touro em brasa `#f07a24`;
  - Destreza: olho de fera violeta `#c07af0`;
  - Inteligência: tomo com chama azul `#8ab8ff`;
  - Vitalidade: coração anatômico vermelho `#e0483a`.
- PixelLab: 10 gerações (64 candidatos de 28 px, os glifos do jogo como estilo).
- Contorno osso de 1 px como os glifos; quadro de 28×28 para os quatro escalarem 2× exato a 56 px.
- Gerados por `node scripts/art/emblemas.mjs` (`art/prompts/emblemas-atributos.json`): `src/assets/attrs/<str|dex|int|vit>.png`.
- `attrIcon(id)` e `ATTR_ICON` em `src/ui/icons.ts`. Teste `tests/ui/attrIcons.test.ts`:
  - todo atributo com emblema;
  - quadro de 28×28 e contorno osso;
  - nenhum é cópia dos glifos fúria, força, crítico e sangue.
- Antes × depois no esqueleto: `art/raw/atributos-esqueleto/antes-depois.png`.
## Interface nova, partes 1 a 3 (frente F10 do `docs/QUADRO.md`, 2026-12-10)

Pela estrutura aprovada pelo usuário ("Sim, é esse"; esqueleto em `docs/auditoria/2026-12-10-ui/prototipo-equipamento/`).
Branch `claude/f10-interface-a49259`; capturas antes e depois e medidas em `docs/auditoria/2026-12-10-f10/parte1..3`.

- **Parte 1, base:** texto em Alegreya e números em Alegreya SC com algarismos tabulares (saíram system-ui, Consolas e
  Bahnschrift); escala de 6 tamanhos (12, 14, 16, 20; 24 e 48 nos títulos) em tokens `--fs-*`, com o "Tamanho do texto"
  valendo nas janelas; um aviso por vez numa faixa acima do altar (no celular em pé, embaixo da arena), com o histórico
  na Crônica; acessibilidade A1–A6 (contraste sem opacidade, "+" e "−" de 24 px, chave "Atalhos de uma tecla" em Opções,
  "Reduzir tremidas" ligado com `prefers-reduced-motion` no primeiro uso, `main` e `h1`, títulos da Bancada em sequência,
  contorno de foco no Fechar).
- **Parte 2, Tela do Herói** (`src/ui/heroScreen.tsx`): menu de tela cheia no lugar das janelas soltas, trilho de ícones
  grandes à esquerda (embaixo no celular em pé), nome da tela em Jacquard, jogo rodando atrás escurecido e o HUD inerte;
  Esc fecha, os atalhos trocam de tela, setas andam pelo trilho, o foco entra e volta. As telas ainda não refeitas
  aparecem numa coluna de ferro centrada.
- **Parte 3, Equipamento** (`src/ui/panels/equipment.tsx`, `src/ui/heroSprite.tsx`): a heroína grande respirando, do
  atlas da arena, em escala inteira; os 10 espaços em volta do corpo com a silhueta da peça; Dano, Vida e Defesa grandes
  com a prévia do worker (`cmp.delta`); bolsa com brilho de raridade, marca de melhor, de novo e de travado, filtro por
  raridade, o contador de vendidos da F1, Baú da Era, Lixeira e Materiais; fornalha e ouro para soltar peças; ação
  direta (arrastar com o ponteiro, inclusive no toque segurando; dois cliques; botão direito; Enter e Delete); carta do
  item com faixa de raridade e comparação (`ItemCarta` no kit), presa por clique com as ações; som e brilho ao equipar.
- **Defeito achado e corrigido:** a comparação de itens (marca de melhor, "Equipar melhorias") usava os +rank de skill do
  equipamento atual e subestimava peça com "+skills"; achado pelo teste de propriedade da prévia
  (`tests/sim/itemPreview.test.ts`). O golden de 10 min não mudou.
- **Medido** (`ui-metricas.ts` e `a11y.ts`, 1440 e 360 px): 0 bloco em fonte de sistema em todas as telas (antes 17–74),
  no máximo 6 tamanhos de letra (antes 10–16), 1 aviso (antes 4), Equipamento com 70 palavras (o inventário tinha 229);
  axe sem violação nas 16 telas nas duas larguras.
- **Pendente / para as próximas telas** (cada uma começa por esqueleto em HTML aprovado pelo usuário, montado pela
  coordenação): Atributos, Skills, Talentos, Bancada, Mapas, Filtro e Opções; os ícones do menu são 32 × 36 e ficam
  pequenos nos botões de 68 px do trilho (pedem arte maior pela `pixel-art-pipeline`); o som de equipar usa o "unlock"
  até a frente de efeitos (F3) dar um próprio; o cartão de morte fica atrás da Tela do Herói enquanto ela está aberta.
- **F10, achado R1 da reauditoria e cartão de morte (2026-12-10):** no Equipamento, a prévia não muda a altura de nada (a
  diferença dos três números tem lugar fixo, invisível sem prévia) e, em pé ou sem mouse (`(hover: none)`), não há prévia
  por passar o mouse: o primeiro toque escolhe a peça, prende a carta com as ações e mostra a prévia nos números. Projeto
  de teste novo `browser-toque` (Chromium em modo toque, toque de verdade do Playwright pelo comando `tap`), no
  `npm run test:browser`; clique de ponteiro de verdade em 768, 820 e 1024 px. Os testes falham com a correção desfeita
  (a bolsa descia 19 px sob o dedo). O cartão de morte saiu do centro da arena: canto de baixo à esquerda, no lugar da
  Crônica (em pé, logo abaixo da arena, sem chegar à barra). Ícone de Vida do Equipamento: a gota (`glyphs/blood`).

## Bancada nova (frente F10b, 2026-12-10)

- **Feito:** a Bancada pelo esqueleto aprovado (`src/ui/panels/bench.tsx`, bloco "Bancada (Tela do Herói)" no
  `styles.css`): prateleira com as 5 ferramentas (material e quanto há; apagada quando não dá; setas no teclado; carta com
  a receita), a peça na bigorna (clicar usa a ferramenta; golpe, faíscas e o som), o Calor em até 20 gomos com o gasto do
  próximo uso listrado e o Avivar com o preço, a carta da peça com tier, faixa, espaços livres, o Grampo na Reforja, o
  Afinar direto no afixo que pulsa e a chance do Polimento ao lado de cada afixo, a prévia com o custo em ícones e o botão
  que diz o que acontece, os três números com a prévia da Têmpera e o ▲/▼ depois de cada forja, e as peças (na heroína e
  na bolsa) embaixo. Materiais e ouro ao lado do título (`BenchPocket`, pelo `subtitle` da Tela do Herói). Em pé: números
  numa fileira, prateleira em 5 ícones, a tela rola só na vertical e escolher uma peça volta para a bigorna.
- **Worker:** `temper.delta`, `last.delta`, `last.n` e `maxAffixes` em `BenchView`; `Game.swapDelta` e `absDelta` (a
  mesma conta do `compare().abs`). Teste: a prévia da Têmpera é igual ao que a ficha mostra depois de temperar.
- **Medido:** axe sem violação em 1440 e 360 px; testes de navegador em 1440, 1366, 1280 × 720, 768 × 1024 e 360 × 780
  (nada passa da largura, todo controle recebe o clique; capturas em `art/raw/telas2/bancada-*.png`).
- **Falta:** ícone próprio do Grampo (hoje o glifo de escudo). O Mercador saiu da Bancada para a tela própria (abaixo).

## Mercador em tela própria (frente F10b, 2026-12-10)

- **Feito:** o Mercador pelo esqueleto aprovado (`src/ui/panels/merchant.tsx`, bloco "Mercador (Tela do Herói)" no
  `styles.css`), no trilho logo depois da Bancada (tecla V): carteira ao lado do título (o que muda pisca), o Mercador
  Errante quando passou no mapa, o estoque com as abas das áreas, a prateleira com etiqueta de preço, carta e prévia nos três
  números ao passar o mouse, o botão "Comprar <peça> por N" sempre à vista (um clique escolhe outra peça; dois cliques
  compram direto no computador; apagado e com o motivo quando falta ouro), a aposta com os 9 espaços, as
  chances em barras (com o Abrasado quando pode sair), a garantia em gomos e a peça que gira e para na raridade, e o balcão
  (comprar materiais, trocar com taxa fixa em conta de ícones, desmanchar em lote com a Cinza à vista). A Bancada ficou só
  com a forja (o botão provisório saiu).
- **Worker:** `disenchantBatch` (com `batchVictims`, a mesma regra do comando), `shop.gamble.exquisiteAt` e
  `shop.gamble.last` (a peça da última aposta, com contador).
- **Provisório:** a troca de Insígnias fica no balcão até a tela de Skills ter a sacola de Insígnias.
- **Medido:** axe sem violação em 15 telas em 1440 e 360 px; testes de navegador em 1440, 1366, 1280 × 720, 768 × 1024 e
  360 × 780 (capturas em `docs/auditoria/2026-12-10-f10b/mercador/`).
- **Falta:** ícone próprio do Mercador no trilho (hoje a moeda de ouro, como no esqueleto).

## Mercador Errante por 3 mapas (frente F10b, 2026-12-11)

- **Feito:** ofertas guardadas no save por `merchant.offerMaps` mapas (3; save 16), "as ofertas somem em N mapas" na tela,
  marca com o número de ofertas no trilho e no menu do HUD (celular incluído), aviso que diz onde ir conforme o aparelho,
  coluna de luz, moedas e som próprio quando o Errante aparece, brilho de lanterna no chão no lugar da figura.
- **Testes:** as ofertas sobrevivem ao fim do mapa e somem no fim do 3º (`[3, 2, 1, null]`), compra depois do mapa, lista
  de compras entre mapas, migração 15 → 16, marcas e textos (`tests/ui/wanderer.test.tsx`), som, HUD em pé com 9 ou mais
  telas em 360 e 375 px, vitrine de efeitos "Mercador Errante".
- **Medido:** axe sem violação em 15 telas em 1440 e 360 px; capturas em `docs/auditoria/2026-12-10-f10b/errante/`.
- **Falta:** a figura do Errante na arena (F8); hoje brilho de lanterna e pilha de moedas.

## Crisol na Bancada (frente F10b, 2026-12-11)

- **Feito:** o Crisol pelo esqueleto aprovado (`src/ui/panels/crucible.tsx`, bloco "Crisol" no `styles.css`), sexta
  ferramenta da Bancada: vagas com a coroa da base, afixos com a chave de ferro e brasa, prévia com chance, sorteados, famílias
  e custo, peças apagadas com o motivo, confirmação pelo kit e a carta do resultado (veio, novo, não veio) com os três números.
- **Testes:** `tests/ui/panels/crucible.test.tsx` (seleção com propriedade fast-check, comandos, prévia, confirmação, resultado
  depois de uma fusão de verdade) e `tests/browser/layout.test.tsx` "Crisol no navegador" (1440, 1366, 1280 × 720, 360; o
  resultado em 1440 e 360); o axe passa também na Bancada › Crisol.
- **Capturas:** `docs/auditoria/2026-12-10-f10b/crisol/`.
- **Falta:** ícone próprio do Crisol (hoje a chama dos glifos, como no esqueleto); o nome "Crisol" ainda é provisório.

## Cadeado do item travado (frente F10b, 2026-12-11)

- **Feito:** o emoji 🔒 saiu; o cadeado da F8 `src/assets/ui/cadeado.png` (16 px) marca a peça travada na bolsa, no `ItemSlot` do kit e
  no botão Travar/Destravar; "Travado" no nome acessível das duas peças. Testes em `tests/ui/panels/equipment.test.tsx`,
  `tests/ui/kitControls.test.tsx`, `tests/ui/icons.test.ts` (16 × 16) e `tests/browser/layout.test.tsx` (canto livre, escala
  inteira, sem cobrir Têmpera, ▲ nem novo; 1440 e 360).
- **Falta:** nada do cadeado.

## Peças travadas nas listas (frente F10b, 2026-12-11)

- **Feito:** o cadeado e "Travado" no nome acessível nas peças da Bancada e do Crisol (a mesma lista); no Crisol a travada não
  entra como doadora (ela some): fica apagada com o motivo do worker (`crucible.err.locked`) e o clique não manda nada; como base
  entra. No Mercador, o desmanche em lote já deixava as travadas; agora o worker manda quantas ficam (`disenchantBatch[].locked`)
  e a linha mostra o cadeado com o número (o leitor de tela ouve "N peças travadas ficam na bolsa"); "1 peça" no singular pelo `tn`.
  O `ItemSlot` sem uso saiu do kit, com as regras `.slot*` do CSS.
- **Testes:** `tests/sim/merchantView.test.ts` (propriedade: as travadas da faixa ficam e a prévia diz quantas),
  `tests/ui/panels/crucible.test.tsx`, `tests/ui/panels/merchant.test.tsx` e `tests/browser/layout.test.tsx` "peças travadas nas
  listas" (1440 e 360, com capturas em `docs/auditoria/2026-12-10-f10b/travadas/`).

## Passada do tablet: Bancada, Crisol e Mercador (frente F10b, 2026-12-11)

- Capturas de todas as telas e do HUD em 768 × 1024, 820 × 1180 (em pé) e 1024 × 768 (deitado), com toque e densidade 2:
  `TABLET=1 AUDIT_OUT=art/raw/tablet npx tsx scripts/auditoria/play.spec.ts 768,820,1024 teste` (o play.spec ganhou o
  820, o modo tablet, a auditoria de alvos na Bancada, no Crisol e no Mercador e a carta do Mercador). Revisadas com a lista
  da skill game-ui.
- Achados e correções nas telas da F10b:
  - **1024 deitado (901 a 1279 px):** a carta da Bancada ficava com 196 px e cortava o nome, a Reforja e o botão; o Crisol
    cortava "Afixos para manter"; a Aposta do Mercador espremia 9 espaços de 25 px e o último anel vazava. Agora os
    números viram uma coluna de 176 px, a prateleira sobe para uma fileira de 6 (ícone em cima do nome) e a Aposta põe 5
    espaços por fileira.
  - **Rótulos das ferramentas entravam na moldura:** "Polimento" 3 px em 1440 e 17 px em 1280/1366 (com "Têmpera" e
    "Ascensão"). Coluna de 158 px em 1440, 150 px e `--fs-m` no computador baixo.
  - **Aposta em 1280/1366:** 9 espaços numa fileira encolhiam a arte para 32 px e ela vazava 2 px; agora 5 por fileira,
    com a arte no tamanho natural.
  - **Pixel art fracionária:** a peça da bigorna (`width: 88px` dava 2,51 numa espada de 35 px; agora `zoom: 2` sobre o
    tamanho dos atributos), as vagas do Crisol (56 px dava 1,6; agora o tamanho natural), os ícones das ferramentas em pé
    (máximo de 28 px dava 0,62) e os ícones dos números em pé na Bancada e no Mercador (32 px dava 0,67 e 0,73).
  - **Mercador no toque:** a dica dizia "toque numa peça para ver a carta" e nenhuma carta abria (só existia no mouse).
    Agora o toque escolhe e abre a carta presa, com o botão de comprar; tocar de novo fecha, o × fecha. Dois cliques compram
    só com mouse (no toque, dois toques rápidos abriam e fechavam a carta e compravam). A carta deitada fica limitada à
    altura que sobra da tela.
  - **× do Crisol no toque:** 36 px; agora 44 px.
- Testes novos: em `tests/browser/layout.test.tsx` o bloco do tablet (Bancada, Reforja, Crisol e Mercador nos três
  tamanhos: nada mais largo que a tela, nada cortado nem vazando da moldura, todo controle recebe o clique, arte das peças,
  ferramentas e números em escala inteira; a carta do Mercador deitado dentro da tela) e a checagem de "nada cortado" nos
  testes de 1440, 1366, 1280 e 360 que já existiam; `tests/browser-toque/tablet.test.tsx` (alvos de 44 px nos três tamanhos
  de tablet; a carta do Mercador no toque em 360, 768, 820 e 1024; dois toques não compram; o × fecha).
- Ficam com a F10 (HUD, avisos e telas dela), mandados à coordenação: ver a mensagem da F10b de 2026-12-11.

## Caixa reservada nas imagens de interface (frente F10b, 2026-12-11)

- Continuação da falha do primeiro toque: um ícone sem tamanho reservado que chega atrasado empurra os vizinhos. Teste
  novo `tests/browser/caixas-imagem.test.tsx`: mede tudo o que é clicável com a arte carregada, troca cada `<img>` por
  uma num endereço que nunca responde e confere que nada mudou de lugar nem de tamanho. 10 telas (HUD, Equipamento,
  Bancada, Mercador, Atributos, Skills, Talentos, Mapas, Filtro, Opções) em 1440 × 900 e 360 × 780. Antes da correção
  falhavam a Bancada em 360 (ferramentas 77 → 64 px de altura, a grade subia 35 px), o Mercador nos dois tamanhos
  (ofertas, Comprar e Apostar estreitavam 24 a 42 px sem a moeda) e o Redistribuir de Atributos, Skills e Talentos.
- Correção: `src/assets/tamanhos.json` (gerado por `scripts/art/tamanhos.mjs`, conferido com os PNGs em
  `tests/ui/tamanhos.test.ts`) e `dims(url)` em `src/ui/icons.ts`, espalhado nas `<img>` dos painéis. No CSS, as 32
  regras de imagem com `width: auto; height: auto` perderam o `height: auto` (sem atributo a altura já era `auto`; com
  ele, a altura vem do atributo e `max-height` encolhe na proporção). As 10 regras com `max-width` e `max-height` ganharam
  `object-fit: contain` (com a altura vinda do atributo, o `max-width` estreitava sem baixar a altura e o coração das
  Opções saía 40 × 40 em vez de 40 × 37), e `.menu button img` e `.op-icone img` ganharam `width: auto`.
- Conferido contra o master com a arte carregada, nas 10 telas e nos 2 tamanhos: tudo o que é clicável no mesmo lugar e
  do mesmo tamanho; as imagens iguais, menos três ícones de Cinza do Mercador 1 px mais baixos (arredondamento) e os
  dois do selo das Opções, numa caixa de 40 × 40 com o desenho em 40 × 37 dentro (o selo tem 56 px fixos). Ficaram de
  fora `frame.tsx` e `kit.tsx` (arquivos da F10): o HUD já passa no teste.

## Teste instável do primeiro toque na bolsa (frente F10b, 2026-12-11)

- Causa: no celular em pé, a fileira da fornalha e do ouro fica entre as abas e a grade, e os ícones (Cinza 42 × 21,
  ouro 44 × 39) tinham `width/height: auto`. Com a máquina carregada eles chegavam depois da medida "antes", a fileira
  crescia 39 px (nenhum) ou 18 px (só a Cinza) e a grade descia: exatamente os 291 e 312 contra 330 que barraram o lote C
  da F8. O ResizeObserver do boneco muda a escala da heroína, mas ela é absoluta e não mexe na grade (medido com ele
  atrasado 400 ms e com a CPU 20× mais lenta).
- Correção: caixa reservada de 44 × 39 com `object-fit: none` (cada ícone no tamanho nativo, no centro). Teste novo em
  `tests/browser-toque/equipamento.test.tsx` troca os dois ícones por imagens que nunca chegam (`holdRequests`) e
  confere que a grade não sai do lugar; falhava com 291 contra 330 antes da correção. Suíte de navegador 3 vezes seguidas.

## Som da fusão no Crisol (frente F10b, 2026-12-11)

- A fusão toca o som da forja da F3 (`forge`) no lugar do drop Primoroso (`drop2`) e, se deu T1 (`crucible.last.top` do
  worker: um afixo T1 que a base não tinha assim, pela mesma regra do `top` da Bancada), `forgeT1` um passo (`REVEAL_MS`)
  depois. Movimento reduzido: um som só, o do T1 se veio. Testes em `tests/ui/panels/crucible.test.tsx`.

## Revelação da forja na Bancada (frente F10b, 2026-12-11)

- **Feito:** o retorno da forja pela tabela "Forge" da skill game-feel. O worker manda em `bench.last.reveal` os afixos
  (implícitos inclusive) que entraram ou mudaram no que a carta mostra (tier e valor), na ordem da carta, com o tier, `top`
  (T1) e como eram (`was`), e em `gone` os que saíram (`forgeReveal` em `src/sim/snapshot.ts`). A carta revela um a cada
  `REVEAL_MS` (150 ms): à espera, a linha mostra o que havia ali (o mesmo afixo antes, ou um dos que saíram), apagado;
  revelada, vira o novo com "antes T4 · 14" riscado ao lado; o T1 tem flash e borda dourada; os que saíram são uma linha só
  ("5 afixos saíram", a lista para leitor de tela), para a carta não crescer. Clique ou tecla mostram tudo; "Reduzir tremidas
  e flashes" ou prefers-reduced-motion mostram tudo de uma vez, sem animação (a borda do T1 fica).
- **Sons:** `FORGE_SFX` (`src/ui/panels/bench.tsx`) com os nomes da F3: `forge` (martelada), `affix` (cada afixo, 2
  semitons acima a cada passo; `useSfx` aceita `semis`) e `forgeT1`; com movimento reduzido não há sequência e só o T1 toca,
  uma vez. O branch foi rebaseado sobre `claude/f3-feel` (fab0c8f), que tem de entrar antes.
- **Testes:** `tests/sim/forgeReveal.test.ts`, `tests/ui/panels/bench.test.tsx` (ordem, espera, pular com tecla e clique,
  movimento reduzido, T1 e sons) e `tests/browser/layout.test.tsx` "Bancada: revelação da forja" (1440 e 360, a carta não
  cresce uma linha por afixo que saiu); capturas em `docs/auditoria/2026-12-10-f10b/forja/`.

## Prateleira de Insígnias no Mercador (frente F10b, 2026-12-11)

- **Feito:** a vista "Mercador · Prateleira" do esqueleto prototipo-insignias dentro da tela do Mercador: três ofertas (uma
  de cada família) com o medalhão do kit da F10, o que faz, "Cabe em" pelas skills da barra e o preço, `buyShelf`; a troca
  3 iguais → 1 com os medalhões no lugar da janela provisória. Worker: `fits` e `params` em cada oferta, família em
  `trades.insignia.all`. A "Insígnia aleatória por 2.500" saiu (dados, comando `buy`, balcão).
- **Testes:** `tests/sim/merchantView.test.ts` (propriedade: `fits` é a regra dos encaixes da barra), `tests/ui/panels/merchant.test.tsx`
  (ofertas, compra, levada, sem ouro, troca, venda antiga fora) e `tests/browser/layout.test.tsx` "Prateleira de Insígnias
  no Mercador" (1440, 1280 × 720, 360); capturas em `docs/auditoria/2026-12-10-f10b/prateleira/`.
- **Lista de compras na prateleira (2026-12-11):** regra nova `shopList.shelf` (save 21, ligada como as outras): no fim do
  mapa leva a oferta que cabe numa skill da barra e rende ≥ `shopList.shelfMinGain` (10%) pela prévia, no encaixe vazio ou
  no lugar da atual, e encaixa; uma por rodada, dentro da mesma verba do estoque. Regra pura em `shelfPick`
  (`src/sim/insigniaPreview.ts`); testes em `tests/sim/shelfAuto.test.ts` (fast-check: no máximo uma por rodada, nunca abaixo
  da reserva, só o que a prévia aprova, igual com a mesma semente). Personas (8 sementes, 60 min, limite da versão), antes →
  depois: encaixadas 1,0 → 1,6 (parado) e 1,0 → 2,3 (ativo); prateleira 0,6 compra/500 de ouro (3/8 sementes, 1ª aos 40 min)
  e 1,3/1.000 (6/8, 43 min); forja 3.788 → 3.728 e 3.392 → 3.248 de ouro (pior semente: ativo 12, 3.348 → 2.694); Martelo e
  Óleo: nenhuma compra na 1ª hora, antes e depois; nível, mapas e mortes iguais. `npm run personas` agora mostra as
  encaixadas e o ouro por destino.

## Fervor do mapa (2026-12-10, frente F6)

Feito: dados em `zones.json → fervor`, regra em `game.ts`/`map.ts` (automático com teto `auto.below`, recuo, recorde por
Círculo), comandos `setFervor`/`setFervorAuto`, `maps.fervor` no snapshot, save 12, controle mínimo na janela de Mapas
(Stepper e Toggle do kit), 24 testes (fast-check: o automático nunca passa do teto e não trava morrendo); custo de nível
1,159 → 1,165 para compensar os abates a mais. Números em `docs/DECISOES.md`. Pendente:
- meta do D2 (+15% em 6 h) não batida só com o Fervor (+2,4% de nível em 6 h, +9% de Círculo em 10 h); a bênção (Fase 2)
  era a outra metade;
- 10+ abates em 1 s antes de 2 h: depende de ferramenta de limpeza cedo, não de densidade (medido);
- banco "pico" com CPU 4× instável nesta máquina (1% pior 9, 52 e 33 fps em 3 rodadas); o cenário não mudou na F6, então
  remedir com a GPU livre e comparar com o master;
- levar o Fervor à tela nova de Mapas (o esqueleto já tem o Fervor; dados prontos em `maps.fervor`).
- **F10, Atributos (2026-12-10, esqueleto aprovado pelo usuário: "Gostei da tela de Atributos"):** a tela de Personagem
  virou Atributos (`src/ui/panels/attributes.tsx`), no desenho de `docs/auditoria/2026-12-10-ui/prototipo-atributos/`: a
  heroína no centro com os 4 emblemas reais (`src/assets/attrs/`, em dobro) que pulsam com ponto livre; clique põe 1,
  Shift + clique (ou segurar no toque) põe todos, a brasa voa do poço até o emblema, o número conta e a heroína acende na
  cor do atributo; sem ponto, o emblema balança. Poço com a sugestão (pontos fantasmas e prévia ao passar o mouse; aplica
  só nos atributos) e o Redistribuir (confirmação com o preço). Os três números com a prévia de +1 ponto. Ficha embaixo
  (Ataque, Defesa com as resistências em 15 gomos e a parte comida pela penalidade da área listrada, Outros), cada linha
  com a carta da origem do número. Worker: `attrPreview`, `attrSplit`, `origin`, `bases`, `resZone`, `caps`,
  `attrSuggest`, `attrSuggestPreview`, `attrSpent` e `suggest` com `only: 'attrs'` (`src/sim/origin.ts`). A lista de
  heróis foi para Opções e o ritmo da sessão para Mapas, até as telas deles. Medido: 95 palavras (a tela de Personagem
  tinha 408), 6 tamanhos, 0 fonte de sistema, axe sem violação em 1440 e 360 px.
- **F10, teste de toque instável (2026-12-10, pedido da coordenação):** causa achada com evidência: com a máquina
  carregada, o Playwright solta o dedo atrasado; aos 350 ms o arrasto começava sozinho e engolia o clique, então o toque
  não escolhia a peça (reproduzido: dedo parado 400 e 600 ms → sem carta; 100 e 300 ms → carta). Correção: no toque,
  segurar só arma o arrasto, que começa quando o dedo anda; os testes esperam o estado (a carta) e não um número fixo de
  quadros, e rolam até a bolsa antes de tocar. Em pé, a fornalha e o ouro vão para cima da grade (embaixo das 60 casas
  ficavam fora da tela e não dava para arrastar até eles); teste novo de arrastar com o dedo até a fornalha. Pendente: o
  teste do toque lento de 600 ms ainda falha às vezes (pulado, com nota) mesmo escolhendo a peça no fim do toque armado.
- Margem do automático: 2 pontos abaixo do limite dos checks (decisão do usuário); quem decide ganha +4,9% de nível em 6 h e
  +12,9% de Círculo em 10 h (meta de 15% ainda não batida); nível 30 em 3,96–5,62 h.

## Escala da build, frente F11, etapa 1 (2026-12-10): medida e proposta, sem mudança no jogo

- `scripts/escala.ts` (teste em `tests/scripts/escalaCurve.test.ts`): curva de poder por hora para os 3 presets. Hoje, em
  10 h (nível 36–41), só 13–16 pontos estão na árvore e há 0–1 notável, porque os ranks de skill comem os pontos. O poder
  cresce 1,65–2,33× por hora de 1 a 3 h e 1,12–1,17× depois.
- `docs/proposta-arvore.md` + `docs/proposta-arvore.json`: 66 nós em 3 ramos × 3 sub-ramos, 27 notáveis, 5 Votos
  (Pacto de Sangue, Estopim, Bastião, Mão Firme, Brasa Contida), capacidade 192. O protótipo (branch `claude/f11-prototipo`,
  não integrar) mediu: com pontos separados, 47–49 pontos e 6–8 notáveis em 10 h e 1,7–2,0× o poder de hoje; a build de
  explosões leva o maior estouro a 126 mortes em 1 s. Três dos quatro Votos medidos saíram fracos; os valores foram
  ajustados na proposta.
- Próximo: decisão D1, esqueleto HTML da tela de Talentos (sessão coordenadora) e só depois a etapa 2 (simulação e testes).

## Escala da build, frente F11, etapa 2 (2026-12-11): árvore nova e Votos na simulação, sem tela

- Pontos de Talento separados (D1, save 18), anéis por ramo (0/3/8/14/22 pontos), `reqAny`, os 66 nós e os 5 Votos
  (Pacto de Sangue, Ruína em Cadeia, Bastião, Mão Firme, Pira Adormecida) em `classes.json`; tirar 1 ponto de talento
  (`refundTalent`, com `canRefund` e o motivo no snapshot). O snapshot da árvore traz pronto para a tela (F10): pontos
  livres, pontos por ramo e quanto falta para o próximo anel, estado de cada nó (aceso, compra, travado com o motivo), o
  "e se" de cada nó e de cada Voto (ganho e fraqueza na ficha) e os avisos de Votos que se anulam. Decisões e regra dos
  Votos em `docs/DECISOES.md` ("Árvore nova e Votos na simulação").
- Medidas (sementes 1 e 3, zonas da versão): nós pequenos ×0,6. Muralha nas metas (chefe 31–34 s, nível 30 em ~4 h);
  Redemoinho e Martelo ainda rápidos (chefe 18–28 s, nível 30 em 3,6–3,9 h). Personas: nível
  13,9 parado / 13,6 ativo na 1ª hora (master 13,0/13,3), Pátio em 7–8 min, campanha em 22 min, 0,1 morte.
  `scripts/escala.ts`: `docs/escala/arvore-nova.json` (3 presets) e `docs/escala/pira.json` (Pira com ÷ sem, 4 sementes).
- Bench de FPS (`scripts/auditoria/bench`, cena nova `ruina`, CPU 4×, máquina carregada): pico 1% baixo 7,9 fps;
  ruina 1% baixo 2,8 fps, 115 efeitos por tick contra 18. A simulação aguenta (1,8 ms por tick); o desenho dos efeitos
  de gatilho precisa agrupar (frente F3). Medir de novo em máquina livre (mediana de 3).
- Degrau tardio da vida dos monstros (×1,02 por nível acima do 15, `monsters.json → scaling`), 4 sementes: Redemoinho
  chefe 24–32 s e nível 30 em 3,6–4,0 h, Muralha 37–52 s e 4,4–5,2 h, Martelo 27–30 s e 3,7–3,8 h (semente 1: 6,8 h,
  gear fraco). Primeira hora igual. Números em `docs/DECISOES.md`.
- Gatilho cedo: Corpos que Estouram, Concussão (20%) e Veterano (15%) (4º ponto de cada ramo) explodem parte dos abates e passam a
  cadeia adiante; os presets compram perto do nível 9. Cadeias de 3+ elos aos 30–60 min: 0,44/0,60 → 1,70/1,97 por mapa,
  com o mesmo ritmo (`docs/DECISOES.md`).
- Meta do comum por tipo de build (provisória): 0,35–1 s para as de limpeza (Redemoinho, Martelo), 0,5–1 s para as
  outras; `npm run balance` imprime abates por minuto no mapa. A fraqueza das de limpeza está na vida efetiva
  (11–22 mil contra 37–45 mil da Muralha), não no chefe.
- Para a F3b (visual dos Votos): o quadro traz `hero.vows`, `hero.bankMax` e `bank` (brasas guardadas); o abate
  guardado sai como `trig` `e: 'bank'`, a detonação como `e: 'pyre'`, e todo `trig` leva `src` (id do gatilho).
- Os 46 ícones novos dos nós (F8, 6d24f73, aprovados pela coordenação) estão em `src/assets/talents`. Falta: a tela nova
  (F10).
- **F10, Skills (2026-12-10, esqueleto aprovado pelo usuário com os 9 da fila):** a aba Skills virou tela própria
  (`src/ui/panels/skillScreen.tsx`), no desenho de `docs/auditoria/2026-12-10-ui/prototipo-skills/`: a barra com as 4
  vagas embaixo (rank, brasa quando há ponto, os 2 encaixes); a skill em foco no centro com o ícone grande, como a heroína
  a usa (ícones com número: recarga, mana, Fúria, inimigos perto, duração, aura), as opções da vaga ("Pôr na barra" com
  "sai X", dois cliques ou arrastar até a vaga), a trilha de 10 ranks (laranja os pontos, azul os itens, a próxima pulsa
  e sobe com um clique e a brasa voa do poço; botão direito ou Delete devolve; tracejada no teto do nível, com o nível em
  que abre) e os medalhões dos marcos (escolha em cima e embaixo; o marco alcançado acende) e as Insígnias (2 encaixes e
  as guardadas que cabem, seta verde nas que dão dano; arrastar, dois cliques ou Enter encaixam; botão direito ou Delete
  tira). A heroína à esquerda dá o golpe ao trocar de skill (quadros de ataque do atlas, com o corte da arena); o poço
  tem o Redistribuir (confirmação com o preço). Os três números mostram a prévia de +1 rank, de trocar a skill da vaga e
  de encaixar a Insígnia, prontas do worker (`rankPreview`, `swapPreview`, `insigniaOptions[].preview`,
  `rankCapNext`). No toque, cada toque seleciona e prende a carta com a ação (Encaixar, Tirar, Devolver, Subir 1 rank);
  em pé a barra fica embaixo dos números e, no celular, a trilha fica de pé. Talentos e IA do herói ganharam o item
  Talentos do trilho (atalho N) até as telas deles. O número de inimigos da Suprema saiu do código do combate para
  `config.json → ultimatePack` (mesmo valor, 5) e vem no snapshot.
- **F10, ações da carta do Equipamento (2026-12-10, pedido da coordenação):** a pilha de seis botões de texto da carta
  presa virou uma fileira de ícones no pé da carta (elmo para equipar, ouro e Cinza com o valor embaixo, escudo para
  travar, baú, bigorna; mochila para desequipar ou tirar do baú), com nome acessível completo e o rótulo curto ao passar
  o mouse ou focar; no toque, o rótulo fica escrito e a fileira vira grade de 3 colunas presa no pé da carta. Saiu o
  rodapé com os atalhos (estão nas Opções) e, na carta presa da bolsa, a linha "vende por · desmancha em" (o valor está
  nos ícones). Antes e depois em `docs/auditoria/2026-12-10-f10/acoes/`.
- **F10, toque lento na bolsa (2026-12-10, achado na revisão das ações):** o teste do toque lento que estava pulado
  tinha causa: no toque lento a carta abre no fim do toque e o clique que o navegador manda logo depois caía nela, sob
  o dedo (no × fechava a carta; num ícone de ação, equipava a peça sem querer; reproduzido com registro de eventos:
  `click: acao-ic primaria | Equipar` e `equip` enviado). Agora esse clique é engolido em qualquer lugar por 600 ms;
  teste novo (peça sob a fileira de ações, 450 e 700 ms) e o teste antigo voltou a rodar (projeto de toque 5 × 13 de 13).
- **F10, dois P0 do teste do usuário (2026-12-10):** (1a) ponto sem destino: o worker diz para onde o ponto de skill
  pode ir agora (`tree.pointSink`: skills, talentos ou nenhum). Na tela de Skills, com ponto e nenhuma skill podendo
  subir, aparece o motivo ("Rank 2 no nível 4. Gaste o ponto em Talentos.") e o botão "Ir para Talentos"; o passo
  "Ponto de skill" do guia aponta para os Talentos nesse caso (`skillsTalents`), com o talento aceso pulsando. Nível 3
  com 1 ponto: 2 cliques até gastar (teste). (1c) a bolsa mostra as 60 vagas (as livres apagadas), num retângulo de
  colunas que dividem 60 (15 × 4 em 1366 e 1440, 20 × 3 em 1920), sem rolagem no computador; no celular continua
  rolando. Antes e depois em `docs/auditoria/2026-12-10-f10/bolsa/`.
- **F10, acertos do ponto sem destino (2026-12-10, revisão da coordenação):** "Ir para Talentos" usa o botão de ação
  novo do kit (`ActionButton`: ferro com borda de brasa, 44 px; também em "Aprender" e "Pôr na barra"). No toque, todo
  passo do guia tem texto próprio, sem tecla ("Toque em Talentos, no menu de baixo…"), com teste por passo e teste no
  projeto de toque.
- **F10, Esc e janelas do kit (2026-12-10, achado da F10b):** Esc numa janela do kit (Modal, como a confirmação do
  Redistribuir) fechava também a Tela do Herói: o App e o Modal escutavam o Esc no window e o do App rodava primeiro.
  Agora as janelas do kit ficam numa pilha (`closeTopLayer` em `kit.tsx`) e o teclado do jogo (`onGameKey`, em
  `src/ui/keys.ts`, extraído do App) fecha primeiro a de cima. O Modal ganhou o × (44 px) para o toque. Testes: Esc
  duas vezes (a janela, depois a tela), o × e o toque fora no projeto de toque.
- **F10, falhas raras dos testes de toque (2026-12-10):** a da bolsa (a peça andando 39 px) era o clique atrasado do
  toque lento equipando a peça pela carta recém-aberta: a dica de duas linhas acima da grade some ao equipar. A causa já
  estava corrigida neste branch; o teste agora exige que o toque não mande comando, para a causa aparecer direto. A de
  Atributos não se reproduziu (nem com a CPU 24 × mais lenta, que não alonga o toque); o teste registra quanto o dedo
  ficou, para a próxima falha dizer se o toque virou "segurar".
- **F10, falha rara do toque no emblema de Atributos (2026-12-11, pedido da coordenação):** causa achada. Os ícones de
  Dano e Defesa da fileira de números (o `Numero` do kit) não tinham caixa reservada: enquanto carregavam, ocupavam 0 px.
  No celular em pé a fileira fica acima da roda; quando os ícones chegavam depois de o teste medir, a fileira crescia de
  97 para 101 px e a roda descia 4 px. Com a máquina ocupada, o servidor demora a mandar as imagens. Conserto: caixa fixa
  no ícone (`object-fit: scale-down`, a mesma aparência), nas cinco telas que usam o `Numero`. Teste novo que desenha a
  fileira com os ícones carregando de verdade (comandos `holdRequests`/`releaseRequests` no `vitest.config.ts`): falhava
  (97 contra 101) e passa. O teste do emblema agora explica a própria falha (dedo, top antes e depois, comandos
  enviados, estado dos ícones), em cada `expect` e no console.

### Parte 3 refeita: marca gravada no chão (2026-12-10)

- **Pedido da coordenação**: a marca era uma argola laranja pequena e lisa, com cara de marcação de interface.
- **Como ficou**: o anel com a gota da marca do peito, com entalhes e rachaduras saindo dele, gravado na pedra. Mede 2
  lajotas nas portas e 3 no altar do chefe.
  - Na luta: sulco escuro com a quina de baixo pegando luz e restos de brasa.
  - Com a sala limpa: as rachaduras acendem em brasa do anel para fora, em 8 quadros de 60 ms, com a frente mais
    quente e uma poça de luz laranja que abre e assenta.
  - Depois: brasa acesa, tremulando em degraus.
  - Com "Reduzir tremidas e flashes": acende de uma vez.
- **Arte**: FLUX local, lote 23 (`art/prompts/lote23-marca-chao.json`), semente 8301. As sementes 8302 e 8303 saíram
  com letras sem sentido no anel e foram reprovadas.
- **Empacotamento**: `node scripts/art/marca.mjs` (`art/prompts/marca.json`) gera o sulco e a folha do acender, com as
  cores na rampa do fogo do jogo. A folha usa PNG com paleta e alfa por cor (`indexedPngAlpha` em `png8.mjs`): 9 KB na
  porta e 15 KB no altar, contra 91 e 153 KB em RGBA.
- **Elipse azul**: a "elipse de pontinhos azuis" das capturas anteriores é a aura de buff da heroína (`heroAura`,
  `0xd8e8ff`, `arena.ts`, visível enquanto um buff está ativo), que caiu no mesmo quadro; não é da marca.
- **Testes**:
  - `tests/render/brandMark.test.ts`: quadros só avançam e terminam no aceso; modo reduzido; folha com os quadros
    certos e sem pixel azulado;
  - `tests/browser/brandMark.test.ts`: arena real, capturas `marca-0-luta`, `marca-1-acende`, `marca-1b-acende` e
    `marca-2-acesa`.
- **Comparação**:
  - antes e depois na porta: `art/raw/marca2/antes-depois-2.png` (tamanho de jogo e 2×);
  - altar: `art/raw/marca2/altar-192.png`.

### Falha instável do `test:browser` na integração da marca (F8, 2026-12-10)
- **Causa**: testes de toque herdavam o último toque do teste anterior, que virava duplo toque. Não era a marca.
  Detalhes em `DECISOES.md` ("Testes de toque isolados por tempo").
- **Conserto**: espera de 650 ms desde o último toque antes de cada teste de toque (`tests/browser-toque/setup.ts` e
  `touchGap` em `vitest.config.ts`).
- **F10c, Mapas (2026-12-10, esqueleto aprovado pelo usuário: "Sim, aprovado"; branch `claude/f10c-mapas-filtro-opcoes-48e0f6`):**
  a janela de Mapas e a da Ruptura viraram uma tela só (`src/ui/panels/maps.tsx`), no desenho de
  `docs/auditoria/2026-12-10-ui/prototipo-mapas/`: a rota do Ato I numa estrada (a parte vencida em bronze), o poço dos
  Círculos com 10 anéis (grupo de rádio pelo teclado; no celular em pé, uma fileira de botões I–X para o dedo), o destino
  com o retrato do chefe (primeiro quadro do atlas da arena; glifo nos outros), os ganhos, as zonas do Círculo com o selo
  do bônus, os checks em três ícones (vida, dano e a pior resistência, que o worker aponta) com a carta de cada um, o
  Fervor em brasas (controle novo do kit, `Brasas`, com o recorde, o limite dos checks e o teto do automático) e "Ir para
  cá" com a confirmação quando um check falha; os três números; embaixo, o automático, o Covil (Lascas, Forjar Coração,
  Enfrentar o Arauto) e as Rupturas (entrar ou ignorar). Saíram a aba Ruptura do trilho (R abre os Mapas) e o
  `league.tsx`. Worker: `ZoneCard.worst` e `circles[].worst` (`worstRes`), checks dos destinos de um Círculo com o Fervor
  escolhido nele, `byCircle[].target`/`autoCap` e `bonusGain` (a margem `fervor.below` veio da F6); o snapshot leva 1,9 ms. axe sem violação em
  1440 e 360 px (a barra do kit ganhou nome acessível). Os testes de toque da F10 passaram a carregar todas as faces antes
  de medir (com um arquivo a mais no projeto browser, a troca de fonte chegava depois da medida). Pendente: o ritmo da
  sessão (abates, XP e ouro por hora), que estava nos Mapas até o esqueleto, não tem lugar no esqueleto aprovado e saiu
  da tela (pergunta à coordenação). Em 1280 × 720 e 1366 × 768 o destino cabe inteiro sem rolar (checks em linha, base mais
  baixa com mouse), com teste. A regra de cada Círculo (F4) aparece no destino e na carta do anel; a chance de Abrasado foi
  para o cabeçalho do destino, ao lado do retrato.
- **F10c, Filtro (2026-12-11, esqueleto `docs/auditoria/2026-12-10-ui/prototipo-filtro/`; branch `claude/f10c-filtro`, aguarda
  aprovação do usuário):** tela cheia (`src/ui/panels/filter.tsx`): os filtros prontos ao lado do título (no celular em pé,
  grade 2 × 2 embaixo dele), as regras como portões (fichas de raridade ■◆★, tier T3→T2→T1, quantos afixos, "▲ melhor", a
  ação em três ícones, ▲ ✕ ▼ e "+ regra"), a linha "se nenhuma regra casar", os últimos 30 itens nos três destinos (passar
  o mouse, focar ou tocar acende o portão que decidiu e mostra a carta) e os três números por hora; embaixo, a regra fixa.
  Mexer em qualquer regra manda o Personalizado. Worker: `decideDrop` (Abrasado e "melhor que o equipado" sempre
  guardados, antes de qualquer regra; os filtros prontos perderam a regra "melhor"), `recentDrops` (só da sessão e da
  personagem em jogo) e `StateSnapshot.filter` (destino, quem decidiu, tier, valor e o rendimento por hora da amostra).
  Revisão: desligar a raridade do meio não fazia nada (a regra guarda uma faixa) e a queda do item que mudou de destino
  era cortada pelo snapshot de 250 ms; os dois com teste.
- **F10c, Opções (2026-12-11, esqueleto `docs/auditoria/2026-12-10-ui/prototipo-opcoes/`; branch `claude/f10c-opcoes`, aguarda
  aprovação do usuário):** tela cheia em três colunas (`src/ui/panels/settings.tsx`): as automações como selos (o ícone acende
  quando ligada; trancada, os gomos e o que fazer à mão), com o critério de "melhor" e as regras da lista de compras em fichas;
  som e tela só com controles do kit (correntes de volume, interruptores, "Aa" em três tamanhos, números de dano, idioma) e a
  **intensidade dos efeitos** (`prefs.fxIntensity`, 0–100% de 10 em 10, passada à arena no `Arena.create`, pedido da F3); a Era
  com a luz de "salvo há N s", salvar, relatório de erros, laboratório (só em dev), atalhos tirados de `SHORTCUTS`, os heróis
  (até a tela de abertura existir) e apagar a Era, que pede para escrever APAGAR (componente novo do kit, `Campo`). O teste de
  navegador achou o campo sem foco ao abrir (o atributo autofocus só vale ao carregar a página): o `Campo` foca por efeito.
## Salas que não se repetem (2026-12-10, frente F6; `docs/proposta-salas.md`)

Feito:
- **3.1:** peças que variam nos desenhos do Pátio e do Salão;
- **3.3:** peça marcante por zona e tom de cada Círculo;
- **3.2:** Cofre Selado na câmara, Santuário no nicho, Emboscada e Tesouro do chefe;
- **3.4:** objetivo pequeno quando não dá para avançar, com a recompensa sorteada à vista;
- **sala de enxame** (2026-12-11): Elite Conjurador e crias fracas para a explosão em massa (`src/sim/events/swarm.ts`,
  `scripts/auditoria/enxame.ts`); a F3b usa os `FrameFx` `conjure` e `brood`; arte e ícone próprios ficam para a F8;
- save 17 (a 14 é da F5, a 15 da F4 e a 16 do Mercador), testes de propriedade e vitrine `tests/browser/salas.test.ts` (capturas em `art/raw/salas-vitrine`).

Medido em `docs/DECISOES.md`: salas sem nada especial de 43–48% para 30–33%, ritmo e 1ª hora iguais. Pendente:
- arte da F8 (lista em `docs/proposta-salas.md`, seção 7);
- o objetivo na linha do objetivo do HUD (F1);
- formas novas (3.5), depois desta medida;
- modificador de mapa (3.6), na Fase 2.





## Tela de Talentos, frente F12 (2026-12-11)

- A aba Talentos virou tela própria (`src/ui/panels/talents.tsx`, geometria em `src/ui/talentLayout.ts`), no desenho do
  esqueleto aprovado (`docs/auditoria/2026-12-10-ui/prototipo-talentos-2/`). Tem os 66 nós nos 3 ramos, com os anéis
  de cada ramo (3, 8, 14 e 22 pontos, cada marca explica o anel) e as linhas acesas entre nós comprados. Os Votos são
  losangos dourados: a carta mostra o ganho, a fraqueza e o aviso de conflito ("Os seus 2 pontos em Crítico deixam de
  valer"), e fazer o Voto pede confirmação com "dá para desfazer". O "−" e o clique direito (ou Delete) tiram 1 ponto, de
  graça; quando não dá, o "−" fica tracejado e a carta diz o motivo vindo do worker. Os pontos livres e os gastos ficam
  no topo, ao lado de "Redistribuir · 1 grátis nesta Era" (com confirmação e preço). À direita ficam os três números,
  com a prévia de +1 ponto e de −1, e os Votos feitos com a fraqueza à vista; embaixo, "A árvore dá", riscado o que um
  Voto apaga. No celular e no tablet em pé há um ramo por vez, com abas; no toque, o toque prende a carta com
  "+1 ponto", "Fazer o Voto" e "−1 ponto".
- A tela de Skills conta só os pontos de skill. "Redistribuir" ali tira só os ranks (`resetTree` com `part`). O aviso
  "sem destino" diz que o ponto de Talento entra na árvore e leva até ela.
- Testes: `tests/sim/talentScreen.test.ts` (snapshot: motivos, prévias, Redistribuir por parte, atenção);
  `tests/ui/panels/talents.test.tsx` (23: comandos, cartas, Voto, Esc e foco, "−", geometria sem sobreposição);
  `tests/browser/layout.test.tsx` com a tela em 360, 768 (em pé), 1024 e 1440 px (todo nó, todo "−" e os botões do topo
  dentro da tela e recebendo o clique, cada aba em pé), a IA do herói e as capturas.
- Capturas em `docs/auditoria/2026-12-10-f10/capturas-talentos/`: vazia, com pontos (4 larguras), com Voto, aviso de
  conflito (carta e confirmação) e tirar ponto bloqueado.
- Sobre o master 25111ff (com a F11 e a F6, save 18), com a pilha de Esc da F10 e os 66 ícones dos nós (F8).

## Visual dos Votos e dos notáveis, frente F3b (2026-12-11)

Branch `claude/f3b-votos-visual-5b1e22`. Só `src/render`, `src/audio`, o tipo do quadro (`src/bridge/snapshots.ts`, campos
opcionais) e arte; nada em `src/sim` nem `src/data`. A simulação da árvore é da F11 (fora do master): a vitrine
(`tests/browser/votos.test.ts`) e a cena `votos` do banco põem no quadro o que ela vai mandar.

- **Pira Adormecida** (`src/render/pyre.ts`): as brasas guardadas são estado do quadro (`bank`, `hero.bankMax`), desenhadas
  no chão embaixo dos personagens; apagadas com a pira vazia, acendem juntas conforme ela enche e soltam faíscas a partir de
  75%. A detonação (`trig` com `e: 'pyre'`) é um estouro só: as brasas acendem brancas por 0,14 s, viram colunas de fogo
  (arte nova `fx/pira.png`) numa onda do centro para fora e o centro recebe o estouro em massa completo com o "×N" das brasas
  e o som `pyre` (no lugar do `mass`). No máximo 32 colunas (16 com "Reduzir tremidas e flashes"); as demais brasas só
  explodem no chão. Vitrine: 60 brasas com 150 monstros, legível.
- **Ruína em Cadeia**: 8 cores de elo (`CHAIN_COLORS` em `numbers.ts`: amarelo, laranja, vermelho, carmim, magenta,
  violeta, azul), explosão crescendo até 1,64× no 8º elo, som subindo 2 semitons por elo até 16, contador "×N" na cor do elo
  mais fundo e anel extra no fim de cadeias de 6+.
- **Votos na heroína** (`src/render/vows.ts`): Pacto (halo carmim batendo como coração), Bastião (borda de bronze com
  reflexo), Mão Firme (halo frio parado), Ruína (veios de brasa recortados pela silhueta, arte `fx/racha.png`), Pira (brasas
  orbitando a cintura, mais vivas com a pira cheia). Tudo atrás do corpo ou em linha fina; nada cobre a heroína. Os veios
  ficam só na armadura escura (`veinPixels`) e o atlas deles é feito na primeira vez que a Ruína aparece.
- **Bloqueio** (o Bastião bloqueia até 75%): arco de escudo (`fx/bloqueio.png`) do lado de quem bateu, faíscas de metal,
  brilho curto no corpo e o som `block`; de bronze e maior com o Bastião; no máximo um a cada 0,1 s.
- **Mão Firme no golpe**: estrela do golpe maior, fria e sempre no mesmo ângulo; sem crítico, não há pausa nem tremida.
- **Notáveis com gatilho**: efeito próprio pelo id do gatilho (`src` no `trig`, pedido à F11): Hemorragia e Gume Afiado
  (sangue, `fx/sangue.png`), Corpos que Estouram (ossos e carne), Estilhaços de Osso / Instinto Assassino / Desforra
  (lascas de osso, ouro e aço), Reação em Cadeia (anel na cor do elo), Concussão (anel branco seco), Passo Sísmico e Réplica
  (chão rachado e brilhando, poeira, pedras; a Réplica treme), Retaliação (onda de aço). Condutor e Tormenta já tinham raio
  e brasas próprios.
- **Fila de efeitos** (`stepEffects` em `feel.ts`): o efeito sai da fila antes de o fim dele rodar. O estouro da Pira
  roda no fim de um efeito e, com a fila cheia, aposenta os mais antigos; tirar depois removia outro efeito (sprite
  preso na tela) e terminava este duas vezes. Teste de propriedade em `tests/render/effectQueue.test.ts`.
- Arte: lote24 do FLUX local (`docs/arte.md`, "Efeitos dos Votos e dos notáveis"), refazível por `scripts/art/votos.mjs`.
  Antes e depois de cada item em `art/raw/fx-vitrine/f3b-comparacao/`.

**Segunda rodada (2026-12-11, pedidos da coordenação):**
- **Gatilhos agrupados** (`src/render/trigGroup.ts`): os do mesmo tipo, elemento e notável a até 1,2 tile viram um
  (maior pela contagem) e o teto de 24 por quadro corta pelos elos mais fundos (antes, os primeiros, que são os rasos).
  Teto de 160 faíscas por quadro. Números já somavam por alvo. Carga real medida na cena `ruina` da F11: até 53 gatilhos
  e 158 golpes de elo por tick (39 grupos); a cena `votos` do banco foi completada até essa carga.
- **Um estouro só:** o estouro em massa é decidido antes de desenhar as mortes; com ele médio ou completo, as mortes
  comuns não soltam o estouro pequeno.
- **Sala de enxame (F6):** Elite Conjurador com aura violeta, tinta e seis runas girando nos pés; leitura antes da luta
  (chão violeta, onda, faíscas e o zumbido `swarm`); aviso de conjuração (chão e oito runas acendendo no raio das crias,
  som `conjure`); surgimento curto de cada cria; crias morrendo juntas garantem estouro médio (6+) ou completo (12+);
  morte do Conjurador maior que a de elite (ondas, coluna, pausa de raro, som de raro) e o "×N" das crias da sala.
- **Escala comum < cadeia:** Corpos que Estouram (o gatilho cedo) com teto de 85% do menor fim de cadeia (`swarm.ts`).
- **Insígnias (F13)** (`src/render/insigniaFx.ts`): Brutalidade, Vastidão, Sangramento, Corrente, Pressa, Carrasco
  (marca provisória: estrela vermelha no lugar da caveira), Impacto, Vampiro, gatilhos na cor da família e o brilho de
  runas do 1º golpe depois do encaixe. Elementos já trocavam a cor do golpe. No HUD (`src/ui/frame.tsx`): Ritmo faz a vaga
  da skill piscar duas vezes na cor de brasa quando a recarga volta; Constância põe marcas de tempo na barra do efeito da
  skill (`hero.buffs` com o id da skill, como a F13 indicou). As duas seguem "reduzir efeitos" e `prefers-reduced-motion`.
- Vitrine nova `tests/browser/enxame.test.ts` (enxame, escala, Insígnias), rodada e aprovada pela coordenação.
- **Selo do estouro completo** (`src/render/badge.ts`): o usuário viu "um ícone de espada meio perdido na tela". O ícone da
  skill nascia no centro das mortes (no alto da sala, longe dela) e durava mais que o "×N", então ficava sozinho num
  quadrado preto. Agora o ícone e o "×N" formam um selo só, na moldura da célula do kit, preso acima da heroína (o lugar do
  contador de abates), que entra com um pulo e sai inteiro. O ícone carrega já no golpe (antes, o 1º estouro saía sem ele).
  Vitrine `tests/browser/selo.test.ts` em 1440 e 360.
- **Manchas no chão até a sala acabar** (`src/render/stains.ts`, ideia 2 da nota sobre How Many Dudes?): cada morte deixa
  uma mancha na cor do monstro (pó de osso, sangue, ectoplasma, icor violeta das crias) e o estouro grande deixa a marca
  queimada maior. Ficam num anel de 120 (60 com "Reduzir efeitos"), somem na troca de sala, sem passo por quadro. A arte é o
  estouro de sangue que já existia, passado para cinza tingível, engrossado e em poucos degraus de alfa (pixel duro, na
  densidade dos monstros HD). Vitrine `tests/browser/manchas.test.ts` (enxame e pico, 1440 e 360). Banco pico com CPU 4×
  (3 rodadas sobre o master 7014bd0 com a máquina parada, 120 manchas no chão e 4 marcas queimadas): quadro p95
  6,4 / 6,4 / 6,5 ms (meta 16,7), desenho médio 3,6 ms (p95 5,7), picos isolados de 38–40 ms (1% mais lento a 59 fps).
  Logs em `docs/auditoria/2026-12-11/logs/f3b-pico-calmo-{1,2,3}.json`. Uma rodada anterior, com outra sessão rodando
  a suíte de navegador ao mesmo tempo, deu 6,8–8,3 ms e foi descartada.
  Revisão da coordenação: no enxame o acúmulo virava uma nuvem laranja e magenta que lia como aura. A causa era a ordem:
  a mancha ficava embaixo da luz somada da sala, e o chão escurecido ficava só com o laranja da luz. Agora a mancha vem
  depois da luz e multiplica (só escurece, sem mudar o matiz). As cores viraram tons médios quase sem saturação, com alfa
  0,35 (a marca queimada 0,45), 8 poses em quartos de volta e um pouco de tamanho e deslocamento. Uma grade de ocupação
  (2 por casa de 8 px) espalha a mancha nova para a casa vizinha quando a casa enche, e a poça cresce para fora em vez de
  virar um borrão preto. Capturas `F3b-capturas/manchas-v2-antes|manchas-v2-depois`.
- **Contagem na sala de enxame** (ideia 1): o quadro do enxame traz `n` (crias mortas) e `of` (total) no `EventView`,
  e o HUD mostra "Crias 28/52" com o ícone do evento e uma barra violeta no trilho das salas, mais o aviso "Enxame! 52
  crias vêm aí" quando a sala abre. Testes: os números batem com a simulação e a mesma semente dá os mesmos números
  (`tests/sim/swarm.test.ts`), o aviso some mesmo com um quadro novo a cada 100 ms (`tests/ui/frame.test.tsx`), e no
  navegador em 1440 e 360 (`layout.test.tsx`). Em pé, os avisos de onda e de enxame sobem para a borda da arena: antes
  ficavam atrás do cartão das salas.
- **Um "×N" por vez** (revisão da coordenação: no pico, um "x40" pequeno colado em cima do selo "x40"). A causa: o "×N"
  solto do estouro médio de uma leva anterior (vive 0,7 s) seguia subindo quando o estouro completo abria o selo. O mesmo
  acontecia com o "×N" do fim do enxame e com dois estouros médios seguidos. Agora o selo esconde os "×N" soltos
  ainda vivos e, enquanto ele está à vista, nenhum novo nasce. O estouro médio novo também tira o do anterior.
  O teste (`manchas.test.ts`, enxame e pico, 1440 e 360) confere a cada quadro que não há dois juntos. Ele falhou antes
  da correção (pico: selo com até dois soltos e dois "×N" de estouro juntos; enxame: selo e o "×26"). Capturas em
  `F3b-capturas/selo-unico-antes|selo-unico-depois` e `selo-unico-zoom-pico-1440-23.png`.
- **Teste intermitente do enxame** (`tests/browser/enxame.test.ts`, falhou 3 vezes nas integrações e passava sozinho).
  A causa: os corpos eram contados 0,7 s de relógio de parede depois do estouro, mas somem pelo relógio da arena, que
  anda com os quadros (no máximo 0,1 s por quadro) e fica atrás quando a máquina está carregada. A folga era de 0,1 s.
  Com o ticker a 6 fps a falha se repete sempre ("expected 28 to be less than 5"). Agora a leitura espera o relógio da
  arena (`arenaClock`), sem mudar tempo-limite. Um teste novo, com o ticker a 6 fps, falha sem a correção e passa com ela.
  Prova: o arquivo passou 10 vezes seguidas com a suíte unitária rodando junto (19 vezes).

**Falta (depende da F11 no master):** ligar os eventos reais (`hero.vows`, `hero.bankMax`, `bank`, `e: 'bank' | 'pyre'`,
`src` no `trig`), conferir na vitrine com a simulação de verdade e rodar o banco `BENCH_SCENES=pico,votos BENCH_CPU=4`
numa janela calma.
### F1 parte 14: Cinza e ouro parado (2026-12-11)

Medido: nenhum número do jogo mudou. O bot do balance passou a desmanchar só quando falta Cinza (`src/sim/bot.ts`,
teste `tests/sim/botSalvage.test.ts`). Em aberto: Cinza de quem desmancha tudo e ouro do jogador parado (ver
`DECISOES.md`).

### F1: prateleira de Insígnias, simulação (2026-12-11)

Pronta no worker, sem tela: comando `buyShelf`, `snapshot.shop.shelf` (ofertas com família, preço, se já levou a deste
mapa) e as garantias da 1ª Insígnia de cada família (save 19). Falta a tela do Mercador (F10b, pelo esqueleto da
coordenação), que também tira a Insígnia aleatória do vendedor.

### F1: caminhos da dica (Bancada e Mercador) (2026-12-11)

`objective.paths` no snapshot e os dois botões no HUD. No celular em pé aparece só o melhor caminho (`paths.best`), num botão ao lado do texto, sem tirar altura da arena;
caso no `layout.test` em 360 e 390 (menu em uma e duas fileiras) e 1440.
- **F10, base da tela de Insígnias (2026-12-11, pedido da coordenação; ainda sem tela visível):** peças do kit em
  `src/ui/insigniaKit.tsx`, prontas para o esqueleto que a coordenação refaz quando a F8 mandar os medalhões revisados.
  - `Medalhao`: um clique escolhe, dois usam. A que não cabe fica apagada, com o motivo do worker no nome. O ▲ leva o
    ícone de cada número que sobe (chefe, área, escudo), e a pilha mostra a quantidade.
  - `PrateleiraInsignias`: sempre as três famílias, com nome e uma linha do que fazem; a vazia diz "Nenhuma guardada".
  - `PreviaTres`: dano no alvo, limpeza e defesa do `gain` da F13, com sinal, traço no zero e barra só do que sobe.
  - `sacolaDaSkill`: junta `trades.insignia.owned` com `insigniaRules` e `insigniaOptions` da skill.
  - Arte: `insigniaArt(id, 64 | 32)` lê `src/assets/insignias/<id>-64.png` e `-32.png`, os nomes do branch da F8.
    Sem esses arquivos, a arte provisória é o glifo (`insigniaGlyph`, que a tela de Skills agora usa daqui) num
    medalhão liso no metal da família.
  - Testes: 11 de componente; no navegador, em 360 e 1440, nada mais largo que a tela, medalhões de 44 px ou mais,
    toda imagem carregada e escolher não mexe em nenhuma caixa. Capturas em `docs/auditoria/2026-12-11-f10/insignias-base/`.
  - Falta ao ligar: a tela de Skills ainda acende o ▲ só pelo `gain.single`; trocar pelos três números quando a base
    entrar na tela, junto com a carta (motivo, dependência, prévia e o botão de usar).
- **F10, tela de Insígnias (2026-12-11, pedido da coordenação):** a base do kit ligada à tela de Skills, pelo esqueleto
  aprovado (`docs/auditoria/2026-12-10-ui/prototipo-insignias`), com os medalhões da F8 (`src/assets/insignias`).
  - Vista nova na tela de Skills: o seletor "Ranks · Insígnias" fica ao lado do título (`SkillsSubtitle`, sinal
    `skillsView`), e a fileira de Insígnias dos ranks ganhou o botão "Ver as Insígnias". A barra das 4 vagas e os três
    números continuam na vista nova, e a vaga escolhe a skill.
  - `src/ui/panels/insigniaScreen.tsx` (`InsigniaPanel`) tem três painéis:
    - os dois encaixes da skill, ou, numa aura, a frase de que auras não recebem Insígnias;
    - as guardadas por família, com os textos e a legenda do ▲ novos;
    - a carta, com nome, família, descrição com os números, motivo de não caber, dependência (choque, crítico),
      prévia em três números e o botão que diz o que faz ("Encaixar em <skill>", "Trocar pela <Insígnia>", "Tirar").
    No celular em pé, a carta é uma folha que sobe ao escolher, com "Fechar". Dois cliques no medalhão encaixam direto.
  - O ▲ acende pelos três números (alvo único, limpeza, defesa), também na fileira dos ranks, que agora mostra os medalhões.
  - O worker manda pronto o que faltava: `params` em cada regra (a descrição da que não cabe sai com os números) e
    `index` em cada opção (o encaixe em que ela entra; a tela não escolhe mais o encaixe).
  - Escolher uma guardada põe a prévia nos três números ao lado. A prévia sai do snapshot atual e some ao trocar de
    skill ou de vista.
  - Testes:
    - 14 de tela (`tests/ui/panels/insigniaScreen.test.tsx`), 1 do kit (todo id dos dados tem medalhão) e 1 do worker;
    - no navegador, em 360 e 1440: nada mais largo que a tela; todo controle dentro e recebendo o clique; medalhão em
      64 px inteiros; botões dentro da carta; a folha inteira na tela;
    - axe-core 4.13.0 no jogo de verdade, 1440 e 360, com e sem carta: 0 violações.
    Capturas e o resultado do axe em `docs/auditoria/2026-12-11-f10/insignias/`.
  - Conserto de passagem na vista dos Ranks (já estava no master): a `.opcoes` solta da tela de Opções (562bee9) dava 3
    colunas e recuo à `.skl .opcoes`, e o nome da skill quebrava em duas linhas por cima de "Opções da vaga". Agora o
    teste de layout confere a coluna das opções e o nome numa linha.
  - Pendente:
    - o texto "Na arena" da carta: espera os textos da F3b;
    - a prateleira do Mercador: com a F1;
    - na vista das Insígnias, só as skills da barra se escolhem pela vaga; uma skill fora da barra se escolhe nos Ranks.
### Arauto da Ruptura em HD (F8, 2026-12-11)

- **Feito:** atlas `src/assets/sprites/arauto.{png,json}` (PixelLab semente 12, estilo da Cria; 98 quadros únicos, 296 KB),
  `rupture_herald` com escala 1,15 no `MONSTER_ART` e o Covil (`rupture_lair`) no `ZONE_ART`: a arte vem quando a primeira
  sala do Covil aparece (o Arauto só nasce na última). Luz de borda lavanda e brilho magenta no empacotamento
  (`personagem.mjs`, campos `borda` e `brilho`); golpe com o impacto no quadro 5 nas cinco direções (campo `quadros`).
  Custo: 97 gerações. Testes: o Covil tem atlas para os seus monstros; em todo atlas o golpe ainda está na tela quando o
  dano cai; vitrine `covil-arauto` em `art/raw/fx-vitrine` (anda, golpeia, morre; confere que a vista usa o atlas HD).
- **Próximo:** Elite Conjurador (plano do PixelLab), hoje o Espectro ×1,2.

### Contorno dos comuns da horda (F8, 2026-12-11)

- **Feito:** Esqueleto, Diabrete, Cria, Cavaleiro e Espectro com contorno escuro de 1 px assado no atlas
  (`personagem.mjs`, campo `contorno`, um matiz por família); o Cavaleiro tinha perdido o contorno no ajuste de gama.
  Teste `tests/render/spriteOutline.test.ts`. Antes e depois em `art/raw/contorno/` (fora do git).

### Elite Conjurador em HD (F8, 2026-12-11)

- **Feito:** atlas `src/assets/sprites/conjurador` (102 quadros, 222 KB), `conjurer` com 0,9 no `MONSTER_ART` (132 px
  na tela como elite), fora do `MONSTER_ALIAS`; contorno e golpe com impacto no quadro 6. Folhas em
  `art/raw/conjurador-pacote/` (fora do git).
- **Pendente (arena, fora da F8):** o tom azulado de elite (`TIER_TINT`) e a sombra da sala escurecem muito quem tem
  paleta escura (o Conjurador vira silhueta quase preta longe da luz da heroína); a barra de vida dos monstros HD não
  conta a escala de tamanho (`setMonsterScale`) e cai dentro da cabeça de elites e de quem tem tamanho > 1.
## Marcar várias peças na bolsa, frente F10 (2026-12-11)

- Na bolsa do Equipamento, o botão "Marcar" (tecla X) liga o modo, pelo esqueleto aprovado
  (`docs/auditoria/2026-12-10-ui/prototipo-marcar/`). No toque, também entra segurando uma peça meio segundo parado.
  Marcando, o clique marca e desmarca. A peça marcada tem o selo com visto; a travada balança e a barra diz para tirar o
  cadeado. Os atalhos são "Todos os Comuns", "Tudo pior que o equipado" e "Desmarcar". A barra embaixo mostra a
  contagem, o ouro e a Cinza que vêm do worker, o aviso e "Vender N", "Desmanchar N" e "Sair (Esc)"; no celular em pé
  ela fica no lugar do trilho. Com Primoroso, Abrasado, melhor que a equipada ou temperada no lote, abre a confirmação
  com "só as outras".
- Worker: comandos `bagMark` e `bagBatch`, prévia `bagMarked` no snapshot. A Lixeira guarda lotes (save 20): o lote é
  uma linha, e Desfazer devolve todas as peças. Os lotes do Mercador e da fornalha também viram uma linha só.
- Testes: `tests/sim/bagBatch.test.ts` (propriedades: nunca vende travada; sem confirmar, nunca vende Abrasado, Primoroso,
  temperada nem a melhor; "só as outras" e Desfazer devolvem exatamente as peças e a carteira; cliques seguidos com
  `toggle`); `tests/ui/panels/bagMark.test.tsx` (18: modo, X e Shift+X, Esc, travada, atalhos, confirmação e foco,
  Lixeira, toque longo); `tests/browser/marcar.test.tsx` (1440 e 360: tudo dentro da tela e recebendo o clique, a barra
  em pé, a última fileira acima dela); migração 19 → 20 em `tests/persist/migrations.test.ts`; testes de toque do
  Equipamento atualizados para os 500 ms.
- axe 4.13 no jogo de verdade (modo ligado e confirmação, 1440 e 360): 0 violações. Capturas e relatório em
  `docs/auditoria/2026-12-11-f10/marcar/`.
- Pendente: o `Modal` do kit não move o foco (cada janela resolve por conta própria; ver DECISOES).

## Insígnias: só o ▲ verde na coluna, frente F10 (2026-12-11)

- Na coluna de Insígnias (e na fileira compacta da tela de Skills), cada medalhão que sobe mostra só o ▲ verde; os ícones
  do que sobe aparecem na escolhida e no foco do teclado. Teste no navegador em 1440 e 360 (`tests/browser/insignias.test.tsx`);
  antes e depois em `docs/auditoria/2026-12-11-f10/insignias-setas/`.
## Cor de ambiente por bioma, frente F3 (2026-12-11)

Cada bioma tem a sua cor sobre o chão e as paredes (`rooms.json → biomes.*.ambient.cor`), e o Fervor do mapa esquenta a
sala (`fervorHeat`: tinta clara mais brasa nas bordas), com transição suave. Vitrine: `tests/browser/ambiente.test.ts`
(biomas, pico e Fervor 0 e máximo, em 1440 e 360; capturas em `art/raw/ambiente`).

**Falta:** rodar o banco "pico" com a GPU livre (VRAM em 9,7 de 11 GB na entrega, ComfyUI na porta 8188).

## Monstros no escuro e morte do chefe, frente F3 (2026-12-11)

Elites, raros e o Conjurador se leem longe da luz, a barra de vida não entra na cabeça, e o chefe cai à vista antes da luz
e do item. Vitrines: `tests/browser/monstros.test.ts` e `tests/browser/chefe.test.ts`. Banco "pico" CPU 4× do ambiente
(mediana de 3 pares): 4,1 ms por quadro no master e no branch; 1% piores 16,9 ms contra 17,6 ms.

**Falta:** uma faixa quadriculada na abertura da sala de enxame, ainda sem origem achada.

### Golpes das skills da heroína (F8, 2026-12-11)

- **Feito:** clipes `giro`, `salto`, `pancada` e `grito` no atlas `src/assets/sprites/heroi` (5 direções, 9 quadros;
  mapa `art/prompts/heroina.json`, quadros crus em `art/raw/pl/heroi-golpes`, fora do git). `heroFrame` escolhe o
  golpe pela skill (`SKILL_CLIP`), o giro roda em laço no canal e o salto segue o `leapFrac` novo do snapshot.
- **Testes:** `tests/render/heroAnim.test.ts` (golpe por skill, ids que existem nos dados, laço do giro sem a pose de
  partida, salto pela fração do voo e na frente do golpe e do dano, nunca volta quadro no voo, atlas com os 9 clipes);
  a vitrine (`tests/browser/fx.test.ts`) confere, com a simulação de verdade, que cada skill toca o próprio golpe
  (`heroClip` no `debugInfo` da arena, só enquanto a skill está em curso) e que no ar aparece só o `salto`. A cena do
  Redemoinho passou a pôr a skill no espaço 0: antes o canal pulsava a skill do espaço (o Cutelo) e a cena não mostrava
  o Redemoinho de verdade.
- **Pendente:** Febre de Sangue e Marca (buffs) ainda usam o corte do ataque; o Grito serviria para as duas.
- **Depois da revisão da coordenação:** o giro foi limpo à mão, sem gerar (pasta `giro-limpo`): saíram os rastros
  brancos e os arcos laranja soltos, e a ponta da lâmina foi desenhada nos 3 quadros do sudeste em que a tela cortava. O
  arco laranja na capa do leste é a marca do juramento vista de lado e ficou. Febre de Sangue e Marca passaram a usar o
  grito (`SKILL_CLIP`), e a vitrine confere as duas.
- **Candidato a carregar sob demanda:** o atlas da heroína (445 KB) entra no download inicial. Se o orçamento apertar,
  os golpes das skills (giro, salto, pancada, grito) podem ir num atlas à parte, carregado depois do primeiro mapa (no
  começo ela só usa o ataque).

F3 (2026-12-11): o xadrez no anel de morte do chefe e na onda do enxame saiu (anel e disco em faixas). Bench pico CPU 4×, mediana de 3: master 3,9 ms por quadro, 1% pior 16,8 ms; com o anel 4,0 ms e 15,9 ms.
### Kit do Covil da Ruptura (F8, 2026-12-11)

- **Feito:** kit de sala do Covil (`src/assets/rooms/covil.{png,json}`, 98 KB, paleta `rupture` em `KIT_ART`), feito
  pelo mapa `art/prompts/sala-covil.json` (crus em `art/raw/pl/salas/covil`, fora do git). Inclui muralhas sem capim e
  sem cerca, com borda de basalto; rocha de basalto com cristais; laje cinza; e 9 variações de chão: quebrada, cristal,
  duas fendas, veio, abismo e drusa 2×2, e duas redes de fendas 2×2. Objetos: pilar, entulho, candelabro, tocha,
  estandarte e drusa de cristais (`l` da sala do chefe). Tom do bioma `#e0d4f2`.
- **Luz por caractere no kit:** `chars.<c>.light` troca cor, força, raio e tipo da luz padrão do caractere (`charLight`).
  O empacotador (`scripts/art/roomkit.mjs`) aceita `rock.mul`/`rock.desat` para recuar a rocha do entorno.
- **Vitrine de efeitos:** `art/raw/covil-pacote/vitrine-antes-depois.png` (cena `covil-arauto`, quadro 12).
- **Testes:** `tests/render/roomKit.test.ts` (peça para toda posição de toda sala e todo caractere das salas do bioma com o
  kit do Covil), `tests/render/zoneArt.test.ts` (o Covil tem kit), `tests/render/room.test.ts` (`charLight`).
- **Vitrine no jogo de verdade:** `art/raw/covil-pacote/jogo/covil-{1440,360}-{sala1,chefe}.png`. Para chegar lá: `createChar`,
  laboratório (níveis e itens, `equipUpgrades`), `forgeHeart`, `enterLair`.
- **Orçamento:** o relatório do build (`scripts/bundleParts.ts`) passou a contar as zonas fora da campanha como pacote
  próprio depois das zonas: o Covil (kit, Arauto e Cria, 568 KB) carrega quando a primeira sala dele aparece e era
  somado à arte inicial. Download inicial 4339,7 KB; total 5647,5 de 6144 KB.
- **Luz no jogo, depois da revisão da coordenação:** a sala inteira ficava escura e roxa (chão longe das tochas a 60% do cinza
  da folha, poças violeta das fendas e velas). O Covil passou a ambiente 0,68 com tom `#f0edf4` e atmosfera própria (a
  padrão com `darkMax` 0,55): o chão longe das tochas fica a cerca de 80% do cinza da folha. As luzes de `r`, `k` e `l`
  ficaram fracas, e o halo que tremula por cima ganhou um fator (`glow`, `glowAlpha`; padrão 1, Pátio e Salão iguais). O
  violeta fica só nos monstros e nos cristais.
- **Extração do kit:** `scripts/art/pixellab.mjs room` extrai o `kit.zip` com `scripts/art/unzip.mjs` (só Node e zlib), igual
  no Git Bash e no PowerShell; antes usava `tar`, que no Git Bash não lê zip. Teste em `tests/scripts/unzip.test.ts`.
- **Para depois:** as rachaduras da face da muralha se repetem a cada peça (o mesmo traço a cada 64 px), como no Pátio e no
  Salão; pede variação da face (espelhar não basta) ou peças de face extras.

## Arena no celular em pé, frente F10 (2026-12-11)

- Pedido da coordenação: a arena com pelo menos 45% da altura no retrato. Antes, em 360×780, a arena tinha 313 px
  (40%) e a sala ficava em 1× (192 px de sala, o resto rocha); o cartão das salas tinha 160 px, o objetivo outra moldura
  e o cartão da heroína 109 px. Na sala de enxame o objetivo cobria a barra de skills, e a barra do chefe ficava
  escondida atrás do cartão das salas.
- Agora (medido na vitrine, `tests/browser/layout.test.tsx`, "arena no celular em pé"): 360×780 com 443–479 px
  (57–61%), 375×812 com 471–507 px (58–62%), as duas com a sala em 2×; 768×1024 com 698–714 px (68–70%) e a sala em 3×.
  A arena desce até a faixa das salas (`--direita-h`, medida pela `RightColumn`); a faixa é uma linha com "Sala 1 de 4",
  os losangos e "Faltam 13 de 14" (no tablet, o texto inteiro com a onda), e o objetivo embaixo em até 2 linhas (4 quando
  falta algo). A barra do chefe e a do raro sobem para cima do nome da área, na borda de baixo da arena. O cartão da
  heroína ficou com ~70 px: retrato e moldura pela metade, nome, vida e dois efeitos, sem a linha da classe. O cartão de
  morte em pé fica logo acima da barra de skills (a arena agora ocupa o lugar onde ele ficava).
- Testes: vitrine com arena e HUD juntos (Pátio, sala de enxame e chefe do Covil, em 360×780, 375×812 e 768×1024): arena
  ≥ 45% e sala em 2× ou mais, faixa numa linha, objetivo em até 2 linhas, cartão da heroína menor, faixa encostada na
  barra de skills e barra do chefe à vista. A rota mais longa (6 salas, chefe, onda) cabe numa linha em 360 com o
  contador inteiro. `debugInfo().view` da arena diz a escala.
- No jogo de verdade com devicePixelRatio 2 (360×780): arena com 460 px e a sala em 2× com o pixel nítido; axe sem
  violações em 360, 375 e 768.
- Capturas antes e depois: `docs/auditoria/2026-12-11-f10/arena-retrato/`.

### Câmera da sala do chefe no celular em pé, frente F10 (2026-12-11)

- Na sala do chefe a câmera em pé enquadra a heroína e o chefe juntos: olha para o meio dos dois, presa à sala, sem
  deixar a heroína a menos de 28 px lógicos da borda (`panFocus` em `render/viewport.ts`); enquanto o chefe cai, fica
  com a morte dele. Antes, em 360 px, o Arauto ficava colado na borda direita (157 de 180 px lógicos), cortado.
- Testes: propriedades em `tests/render/viewport.test.ts` (a heroína sempre à vista; o chefe à vista sempre que os dois
  cabem; nada muda quando a sala cabe inteira) e, na vitrine em pé (`layout.test.tsx`), os dois longe das bordas no
  chefe do Covil em 360, 375 e 768 e a câmera com o Arauto durante a morte dele (falha sem a correção).
  `debugInfo()` da arena ganhou `viewW`, `heroSx`, `bossOn` e `bossSx`.
- A captura do Covil entregue com a arena em pé tinha o kit antigo: foi tirada antes do rebase sobre o kit novo da F8
  (ba8ba6b). A cena do teste já usa o Covil certo (`pendingLair`, bioma do `ruptureBoss`); as capturas foram refeitas.
- Capturas: `docs/auditoria/2026-12-11-f10/camera-chefe/`.
- **Teste intermitente da morte do Arauto (corrigido no mesmo dia):** a checagem `bossDying > 0` falhava às vezes com a
  suíte toda rodando. A causa não era o relógio: a cena roda sem pausa até o Arauto aparecer, e a arte do Covil (kit e
  atlas dele) só começa a carregar no primeiro quadro da cena. Quando o kit chegava antes do atlas, a sala era remontada
  e o Arauto renascia sem arte HD. Sem arte HD não há clipe de morte nem corpo, e `bossDying` ficava em 0. Agora a cena
  só começa com a arte da zona carregada (`loadZone`, espera por condição), e o teste confere que o Arauto está com arte
  HD antes de matá-lo. A troca anterior, de 250 ms de relógio para dois quadros, partia do diagnóstico errado e deixou a
  checagem da câmera sem efeito: a pausa de impacto do chefe (0,09 s) segura o relógio da arena, então os dois quadros
  liam a câmera de antes da morte, e o teste passava mesmo sem a câmera segurar. Agora ele espera quadro a quadro até
  o relógio da arena passar do instante da morte. Caso novo, "máquina carregada" (atlas do Arauto chegando 2 s depois
  e arena a 6 fps): falha sem a correção (3 de 3) e passa com ela. Sem a câmera segurar a morte, os 4 casos falham.
  A leitura da câmera com o chefe vivo também passou a esperar o relógio da arena: 1,5 s de arena depois de o chefe
  aparecer, porque a câmera anda até o alvo pelo relógio da arena, não 30 ticks de 60 ms de relógio de parede.
## Lote A da F8: efeitos dos casts, atordoado, seta e ícone do app (2026-12-11)

- **Feito:**
  - os anéis e discos por código dos casts viraram efeitos do FLUX (`onda`, `clarao`, `grito`, `libertar`;
    lote26-casts, 0 gerações). O Grito de Guerra e o Libertar ganharam efeito próprio;
  - aura de elite, raro, chefe e Conjurador (`aura`, na luz somada do chão);
  - a poça de sangue da Febre usa o estouro de sangue da Hemorragia;
  - estrelas do atordoado à mão (três em elipse);
  - seta de "melhor que o equipado" à mão (`src/assets/ui/seta-melhor.png`), entregue à F3, que liga no drop;
  - favicon de 16 e 32 px e ícones de 192 e 512 do PWA à mão a partir da marca da Era. Sai o elmo ciano.
- **Testes:**
  - `tests/render/castArt.test.ts`: as frações medidas nos PNGs, a correção de escala e a órbita das estrelas;
  - `tests/scripts/mapaPx.test.ts`: o aro e cada peça à mão saindo do seu mapa;
  - `tests/scripts/casts.test.ts`;
  - `tests/ui/appIcons.test.ts`: o manifest, o HTML e a saída do `icon.svg`;
  - vitrine nova `aura-atordoado` em `tests/browser/fx.test.ts`.
- **Orçamento:** download inicial 4377,8 KB (eram 4339,9); total 5685,6 de 6144 KB.
- **Para depois (lotes B e C da coordenação):** poço, trono e Mercador no PixelLab; botões, avisos e modal em nine-slice;
  o logo; ícones de abas e eventos; aviso no chão; projétil físico e de raio; anel do Conjurador; ícones dos Abrasados.
  O anel dourado grande das réplicas do Libertar é o aviso no chão desenhado por código (item 11 do levantamento).

## Lote B da F8: poço do Pátio, trono do Salão e Mercador Errante (2026-12-11)

- **Feito:**
  - o poço (Pátio) e o trono com geada (Salão) são a peça marcante `o` dos kits, no lugar do piso de runa;
  - a luz da peça marcante ficou mais fraca e mais larga no kit;
  - o carimbo do Salão ficou simétrico;
  - o Mercador Errante tem figura (parado e aceno quando a heroína chega) no lugar da pilha de moedas. As moedas ficam
    só até o atlas carregar.
- **Testes:**
  - `tests/render/merchantView.test.ts`: quadro do parado e do aceno; o atlas tem os dois clipes com os pés na âncora;
  - `tests/render/roomKit.test.ts`: os kits do Pátio e do Salão desenham a peça marcante, e o carimbo do Salão é
    simétrico;
  - `tests/scripts/retoque.test.ts`;
  - o tamanho do PNG em `bundleParts` é conferido com a imagem decodificada (o atlas do Salão cresceu);
  - na vitrine do Mercador, a heroína fica ao lado dele, dentro da distância de encontro.
- **Orçamento:** download inicial 4412,4 KB (eram 4382,7); total 5723,5 de 6144 KB.
- **Para depois:** a pasta principal ainda tem o `m5.png` novo do Salão (ver DECISOES). Lote C: nine-slice das telas,
  logo, FLUX 9/10/11/15/16 e, por último, o 17.
- **Ajustes da coordenação no lote B:**
  - Pátio: carimbo sem runas em volta do poço; o poço lê cinza frio na tela, com luz fria;
  - Salão: trono 1,4× (redesenhado no PixelLab, 3 gerações), sempre logo acima da passagem, com as cores do atlas; as
    outras peças do Salão ficam iguais às do master;
  - luta: o poço e o trono são obstáculos. A heroína não passa mais atrás do trono nem por cima do poço;
  - eventos: o ponto de cada evento sorteado sai de cima dos obstáculos;
  - movimento: quando empaca, a heroína contorna o obstáculo por 2 s. O ritmo ficou igual ao de antes.
- **Testes:**
  - `tests/scripts/retoque.test.ts`: operações `paleta`, `fundo` e `coresDe`;
  - `tests/render/roomKit.test.ts`: carimbos simétricos; Pátio sem runa encostada no poço; trono na linha de baixo
    do carimbo e sem cor própria no atlas;
  - `tests/sim/rooms.test.ts`, peça marcante: obstáculo do tamanho do bioma, fora da passagem, trono acima dela;
  - `tests/sim/rooms.test.ts`, `clearSpot`, `steerAround` e `pushOutOf`: com os casos medidos das sementes 12, 218
    e 2024.
- **Orçamento:** download inicial 4414,7 KB; total 5728,4 de 6144 KB.
- **Para depois:** o teste "covil-chefe em 375" do `layout.test.tsx` às vezes falha com a suíte inteira rodando (passa
  sozinho, 3 de 3). É a espera da morte do Arauto (F10), fora da F8.

## HUD em escala inteira, frente F10 (2026-12-11)

- **Pedido.** A coordenação, a partir de um achado da F8: o HUD só em escalas inteiras de pixel art, a maior que cabe, e
  a sobra resolvida no layout. Antes ele saía a k = 0,84 em 1440×900, por `transform`, e toda a arte borrava.
- **`ui/layout.ts`:** `crispScale`, `hudFit`, `hudScale(w, h, dpr)`, `hudWide`, `portraitScale(w, dpr)` e
  `hudLayout`. O App lê o `devicePixelRatio` e o acompanha: levar a janela a outro monitor ou dar zoom troca a escala.
- **Arranjo estreito (`html.hud-estreito`).** Vale de 1280 a 1831 px de desenho: a Crônica, o cartão de morte e o menu
  (5 colunas) sobem para cima dos globos. A seta do guia acerta a coluna, e os avisos ficam entre eles.
- **Peças:**
  - ornamento do chefe em 1×;
  - ícones das skills `pixelated`;
  - em pé: cartão da heroína a 0,5 com o retrato a 2×, e menu de 56 px com a altura medida (`--nav-h`).
- **Testes:**
  - `tests/ui/layout.test.ts`: propriedades de escala inteira para qualquer tela e densidade comum, mais os exemplos;
  - `tests/browser/layout.test.tsx` → "HUD em escala inteira": 3 cenas × 10 telas, incluindo a densidade 1,25, o 4K e
    o retrato com densidade 2. Toda peça de pixel art do HUD fica em escala × densidade inteira; em paisagem, nenhum
    grupo (nem o aviso mais longo) cobre outro;
  - seta do guia sobre o ícone alvo em 1440 (5 colunas) e em 1920 (4);
  - o `afterEach` do arquivo limpa a classe e a caixa do HUD. O vazamento derrubava 7 testes de celular.
- **Resultados:**
  - suíte de navegador 332 de 332;
  - unitários 1738 de 1738;
  - typecheck e lint limpos;
  - axe sem violações em 1440×900, 1280×720 e 360×780.
- **Capturas antes e depois:** em `docs/auditoria/2026-12-11-f10/hud-inteiro/`, com zoom da barra, do cartão e do globo.
- **Para depois:**
  - arranjo baixo em 1× para janelas de densidade 1 com menos de 720 px de altura (notebook 1366×768 a 100%);
  - barra mais estreita no retrato, para densidade ≥ 2,5;
  - ícones em 1× da F8: moedas, aba do Mercador e conteúdo das salas.
## Lote C da F8: botões, avisos, modal e cartão de morte (2026-12-11)

- **Feito à mão, 0 gerações**, a 2 px de tela por pixel (a densidade da `janela.png`). Peças e papéis em `docs/arte.md`;
  decisões em `docs/DECISOES.md`.
- **Botões:** ferro com placa e cravo em cada canto, com uma peça por papel e estado: comum, passar o mouse, apertado,
  apagado, principal (brasa), perigo (sangue), escolhido (aceso) e principal do Covil (violeta). A moldura fica numa
  camada atrás do texto, então o tamanho dos botões não mudou. Vale para `.btn`, `.acao-btn`, as ferramentas e o
  Avivar da Bancada, e o fechar das telas e do modal (X de osso).
- **Avisos:** placa presa por duas braçadeiras, com luz nos cravos, e a gema do tipo no lugar da faixa colorida.
- **Modal:** usa a moldura das janelas.
- **Cartão de morte:** a moldura das janelas em sangue seco, com caveira no título.
- **Correções pedidas na aprovação:**
  - "Polimento" com respiro em 360: em retrato até 520 px, as ferramentas ficam em 3 colunas, com o ícone em cima do
    rótulo;
  - luz nos cravos das braçadeiras;
  - botão violeta no Covil;
  - "Manter" como principal na confirmação de apagar a Era.
- **Testes:**
  - `tests/scripts/mapaPx.test.ts`: cada PNG sai do seu mapa (variantes incluídas); a variante troca só as cores que
    diz; as bordas das nove-fatias são uniformes;
  - `tests/browser/molduras.test.tsx`, vitrine em 1440 e 360 (Bancada, avisos, morte, modal e galeria de botões),
    com capturas em `art/raw/molduras/`. Na Bancada, nenhum rótulo encosta na borda da peça ou cobre o ícone. No
    modal e na galeria, cada botão tem a peça do seu papel.
- **Verificação** (depois do rebase no master ce16916):
  - typecheck e lint passam;
  - `npm test`: 1756 testes passam;
  - `test:browser`: 313 de 314. A falha é o teste de toque "o primeiro toque numa peça da bolsa…", já anotado pela F10
    e pela F10c como instável com a máquina carregada. Ele passou sozinho 3 de 3, e a rodada seguinte da suíte deu
    315 de 315.
- **Orçamento:** download inicial 4437,9 KB; total 5751,7 de 6144 KB.
- **Para depois:**
  - lote C2: abas da Tela do Herói e menu do HUD com a mesma peça;
  - borda da carta do item, depois da versão de teste;
  - HUD escalado por `transform` em 1440×900, que borra a pixel art (com a F10);
  - o teste de toque instável sob carga: a medida "antes" sai 18 ou 39 px acima da medida "depois" (330).

## Escolhas, passos e abas internas com a peça do botão (frente F10b, 2026-12-12)

- A pendência do lote C2: o `Choice` e o `Stepper` do kit, os Círculos para o dedo dos Mapas e as fichas das Opções saem
  da borda antiga para a peça do botão do lote C (`botao`, `-claro` ao passar o mouse, `-baixo` ao apertar, `-off`
  apagado), numa camada atrás (`::before`) a 2×. O escolhido fica aceso (`botao-aceso`), também com o mouse em cima.
  Isso cobre as abas internas do Mercador (áreas do estoque), dos Mapas (zonas do Círculo, Automático, Rupturas, Círculos
  em pé), do Filtro (prontos e ações) e das Opções (critério, tamanho do texto, números de dano, idioma, fichas da lista
  de compras). A Bancada não tem aba interna além da prateleira, que já usava a peça.
- O tamanho fica o de antes, medido nas 4 telas e nos 4 tamanhos contra o master: onde havia borda de 2 px ela ficou
  transparente e a moldura cobre a caixa toda (`--b`); a divisória de 1 px da escolha comum virou vão de 1 px (cada botão
  depois do primeiro 1 px mais estreito, o grupo do mesmo tamanho). No Automático e nas Rupturas dos Mapas, a bolinha
  passou do `::before` para o `::after` (com `order: -1`).
- Corrigido junto: no toque, as zonas do Círculo nos Mapas tinham 38 px de altura (a regra própria ganhava da regra
  geral da escolha); agora 44.
- Testes: `tests/browser/escolhas.test.tsx` (Mapas, Filtro, Opções e Mercador em 1440, 1024, 768 e 360: cada controle
  na peça, o escolhido aceso, escala inteira, moldura cobrindo a caixa, todo controle recebe o clique; vitrine com
  escolha e passo comuns, acesos e apagados e o foco do teclado à vista; capturas em `art/raw/molduras/escolhas-*`) e
  `tests/browser-toque/escolhas.test.tsx` (44 × 44 px no toque em 1024, 768 e 360). Contra o CSS do master os 20 da
  vitrine falham.
- Ficam de fora (o pedido não as incluía): as vistas da bolsa do Equipamento e os ramos dos Talentos. O `Stepper` não é
  usado por nenhuma tela hoje; aparece só na vitrine.

## Cartões da Prateleira de Insígnias sem corte (frente F10b, 2026-12-12)

- Defeito (coordenação, 1440 × 900, master 1d725445): os três cartões da prateleira desciam até y 720 e a coluna do
  Estoque mostra só até 658; a faixa Comprar/Trocar/Desmanchar cortava o "Cabe em" do Estopim. Causa: o cartão tinha o
  texto inteiro (até 5 linhas de descrição e 2 de "Cabe em") e a coluna rola por dentro (`max-height: 100cqh`).
- Fora do retrato a descrição para em 3 linhas e o "Cabe em" em 1, com reticências; o título do cartão tem nome,
  descrição e "Cabe em" inteiros (mouse), e o texto é um botão sem cara de botão: clique, toque ou Enter abre o resto
  (`.inteira`, `aria-expanded`). Em pé nada muda (a linha larga cabe). Respiro do cartão 6 px e o vão duplo sob o título
  da prateleira saiu (16 → 8 px). Em 1440 × 900 os cartões vão de 439 a 655 (a coluna até 658).
- Em 1366 × 768, 1280 × 720 e 1024 × 768 a coluna mostra 430–478 px e o Estoque ocupa 270–290: os cartões começam
  na borda e só aparecem inteiros com a coluna rolada (cada um cabe inteiro na parte visível). Caber na abertura nesses
  tamanhos pede mudar a tela (abas Estoque/Insígnias ou a prateleira recolhível), o que precisa do esqueleto aprovado.
- Teste: `layout.test.tsx` → "nada cortado nos cartões com o texto mais longo" (a descrição mais longa de cada família,
  cabendo nas skills de nome mais longo, uma por espaço da barra) em 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768 e
  360: em 1440 os três cabem na abertura; em todos, cada cartão rolado até aparecer fica inteiro, sem filho fora dele, e
  todo texto que não cabe tem reticências com o texto inteiro no título; o clique no texto abre a descrição. Contra o
  CSS do master falha (447–720 com a vista até 658). O `cortados()` aceita texto encolhido com reticências e dica
  (`encolhido()`). Capturas: `art/raw/telas2/mercador-prateleira-cartao-*.png` (`-rolada` nas telas baixas).

## Lote C2 da F8: abas da Tela do Herói e menu do HUD (2026-12-11)

- **Feito:** o trilho de abas da Tela do Herói e o menu de janelas do HUD usam a peça do botão do lote C, a 2×, com 0
  gerações. A aba ou janela aberta fica acesa; passar o mouse e apertar têm peça própria. O menu deixa a
  `celula-bolsa`. Detalhes em `docs/arte.md`; decisões em `docs/DECISOES.md`.
- **Ícones:** tamanho nativo no trilho e no menu do computador. No menu em pé (44 px) ficam na caixa de 28 px de
  antes; no tamanho nativo cobriam o aro.
- **Tecla, ponto e selo do menu:** voltam para dentro do canto. Sem a borda de 10 px, saíam 8 px para fora do botão.
- **Testes** (`tests/browser/molduras.test.tsx`, menu e trilho em 1440 e 360):
  - cada botão com a sua peça;
  - os botões recebem o clique;
  - os ícones ficam em escala inteira e dentro do aro;
  - tecla, ponto e selo ficam dentro do botão. O teste falha com a posição antiga da tecla.
- **Teste do lote C mais firme:** a checagem da peça de cada botão agora ignora o estado de passar o mouse. O ponteiro
  do teste anterior às vezes ficava em cima do "Apagar".
- **Verificação:**
  - typecheck e lint passam;
  - `npm test`: 1756 testes passam;
  - build: download inicial 4440,8 KB; total 5754,5 de 6144 KB;
  - `test:browser`: 317 de 318. A falha é de novo o teste de toque "o primeiro toque numa peça da bolsa…".
- **Causa do teste de toque instável** (achada aqui, fora da F8, sem correção):
  - em pé, a fileira `.alvos` (fornalha e ouro) fica entre as abas e a grade da bolsa, e os ícones dela não têm
    tamanho reservado (`.fornalha img, .ouro img { width: auto; height: auto }`);
  - `gold.png` tem 39 px de altura e `ash.png`, 21;
  - com a máquina carregada, o ouro chega depois da medida "antes" e a grade desce 18 px (39 − 21), ou 39 px quando
    nenhum dos dois chegou. Medido: `.bolsa`, `.bolsa-topo`, a dica e a rolagem ficam iguais; só a altura do conteúdo
    cresce os mesmos 18 px;
  - o teste espera as fontes, mas não as imagens;
  - para quem joga num celular lento, a bolsa pula debaixo do dedo depois que a tela abre.
- **Também com a máquina carregada,** numa rodada: `drop.test.ts` "drop por raridade em 1440" deu `[2, 1]` contra
  `[2, 4]` (fora da F8).
- **Para depois:**
  - `.escolha`, `.passo` e as abas de dentro das telas com a mesma peça;
  - ícones de menu de 28 px;
  - a janela em pé a 1×, com os botões a 2×.
- **Rebase do C2 sobre o HUD em escala inteira da F10 (bec5e2f):**
  - mantidos o `--k` inteiro, o menu em 5 colunas e a faixa de avisos da F10;
  - o menu em pé passou a ter 56 px, com os ícones no tamanho nativo. A caixa de 28 px e a borda zerada que o C2
    punha em pé saíram;
  - a vitrine monta o arranjo como o App (`hudLayout`, com a densidade 2 no celular em pé);
  - verificação: typecheck, lint, `npm test` (1763), `test:browser` 350 de 350 (com o "HUD em escala inteira", 30 de
    30) e build (4441,9 KB no download inicial; 5755,6 de 6144 KB no total).

## F1: ajuste de ritmo da versão divertida (2026-12-11)

Chefe +20% de vida e `xpCurve.growth` 1,175 (ver DECISOES). Chefe 33–54 s, nível 30 em 4,15–5,01 h, 1ª hora igual.
Aberto: raro fora de 5–8 s em parte das builds, dreno de ouro 77–96%, `balance` sem Crisol (Cinza inflada), novidade
abaixo de 1 por 10 min entre 2 e 3 h (0,8, antes 0,7–0,8).
- **F10c, acessibilidade dos botões e do Modal (2026-12-11, branch `claude/f10c-a11y-botoes` sobre `a56c77d2`):**
  - axe 4.13 em 15 telas a 1440 e 17 a 360: nenhuma violação (`docs/auditoria/2026-12-11-f10c-a11y/a11y/`); Esc fecha
    todas as janelas; zoom 200% sem estouro;
  - `tests/browser/contraste-botoes.test.tsx`: texto de cada variante (ferro, brasa, sangue, aceso, violeta, ação) em
    normal, mouse, apertado, foco e desligado contra a face da peça; contorno de foco contra o fundo ou o aro; texto do
    aviso, do modal e do cartão de morte contra a placa;
  - `tests/browser/modal-foco.test.tsx`: askConfirm e APAGAR (foco entra, Tab preso, Esc fecha, foco volta);
  - pendentes (branch `claude/f10c-a11y-pendentes`): "espaço livre" da Bancada a 5,0:1 (`#86779a`; era 3,53 sobre
    `#050307`), medido no teste de contraste; clique em texto solto ou na moldura do Modal não tira mais o foco da janela
    (`mousedown` fora de controle não muda o foco; teste em `modal-foco`);
  - o "incompleto" `aria-allowed-role` do axe (13 telas) é real: `<ul id="melhorias-lista" role="tooltip">` em
    `src/ui/frame.tsx` (um `ul` não aceita esse papel; com a lista visível vira violação). Correção pedida à coordenação
    porque o arquivo é da F10.

## Ícones 1× do HUD da F8 (2026-12-11)

- **Feito à mão (0 gerações):** as 3 moedas da barra (16 px), a aba do Mercador (a lanterna, 28 × 35) e o conteúdo das
  salas na rota (20 px, um para cada evento de mapa, também no contador de crias). Lista em `docs/arte.md`, "Ícones 1×
  do HUD".
- **Testes:**
  - `tests/ui/icons.test.ts`: moedas de 16 px; um ícone de 20 px na rota para cada evento do simulador (um evento novo
    sem ícone falha); a lanterna cabe nos 36 px do menu;
  - cada PNG contra o seu mapa (`tests/scripts/mapaPx.test.ts`);
  - vitrine "ícones 1× do HUD" (`tests/browser/molduras.test.tsx`, 1440 e 360): os ícones certos e nada borrado;
  - "HUD em escala inteira" sem a exceção das peças que esperavam arte, com as 3 moedas na conta.
- **Verificação:** typecheck e lint passam; `npm test` 1777; `test:browser` 352 de 352; build 4449,2 KB no download
  inicial e 5762,9 de 6144 KB no total.

## F1: Crisol no simulador e novidade às 2–3 h (2026-12-11)

`npm run balance` joga com o Crisol. Drop de Insígnia 0,0015 → 0,001 (ver DECISOES). Aberto: buracos de 23–27 min sem
nada novo entre 2 e 3 h em parte das corridas (precisa de conteúdo), raro fora de 5–8 s, dreno de ouro.
- **Pedido do usuário pela coordenação:** "ta bem feio essa parte inicial ainda".
- **Esqueleto clicável** em `docs/auditoria/2026-12-10-ui/prototipo-abertura/` (`abertura.html`, README com a pesquisa
  das referências, capturas em 1440 e 360):
  - a cena do pátio em ruínas com o braseiro, em escala inteira;
  - o letreiro;
  - a heroína de pé, com o nome numa placa gravada aos pés;
  - a lista "Heróis da Era" com a peça dos botões do lote C;
  - Jogar em brasa, com a marca acendendo ao entrar;
  - a criação com a classe, as skills e o nome escrito na placa;
  - a confirmação de excluir.
- **0 gerações novas:** a arte é a abertura de `072bf29` (33 gerações do PixelLab, nunca integrada) mais o kit do lote C.
- **Falta:** a aprovação do usuário e as três decisões do README (classes "em breve", onde a marca acende, zona e
  Círculo de cada herói vindos do worker).

## Abertura e escolha do herói no jogo, F8 (2026-12-11)

- **Aprovação:** o usuário aprovou o esqueleto (`34137b7`) com "Aprovar" e escolheu as três recomendações. Elas e os
  retoques da coordenação estão em `docs/DECISOES.md`.
- **Abrir o jogo cai na abertura.** Fora do `?test=1`, o pátio em ruínas aparece com o braseiro, o letreiro, a heroína
  com o nome na placa e a coluna "Heróis da Era".
  - Jogar acende a marca atrás da heroína e entra no jogo.
  - Opções → "Ir para a abertura" volta a ela. A lista de heróis saiu de Opções.
- **Lista:** cada herói tem retrato, nome, zona e Círculo (dado novo do worker, `CharSummary.zone` e `circle`) e nível.
  O escolhido fica aceso. Embaixo vêm "Novo herói" com as vagas, Excluir em sangue e Jogar em brasa.
- **Criação:**
  - Guerreiro escolhido, e Caçador, Mago e Necromante trancados, "em breve";
  - a carta da classe com as 4 skills;
  - o nome no `Campo` do kit, dentro da placa;
  - "Pular a campanha" com a `Toggle` do kit;
  - Voltar (ou Esc) volta para a lista.
- **Excluir:** pergunta no `Modal` do kit, com "Manter" em foco.
- **Celular em pé:** a cena fica em cima e a coluna embaixo, com Jogar sempre à vista e 16 px entre o letreiro e a cabeça.
- **Arquivos:**
  - `src/ui/opening.tsx`, `opening.css`, `openingLayout.ts` (enquadramento puro), `openingScene.ts` (canvas) e
    `title.ts` (sinal de navegação);
  - `App.tsx` (a abertura sob demanda, com plano B);
  - `toasts.ts` (dicas esperam a abertura fechar).
- **Achados da revisão adversarial, corrigidos com teste que falhava antes:**
  - clique duplo em Jogar mandava dois `selectChar`, e cada um reinicia o mapa;
  - uma dica que chegava com a abertura na tela vencia atrás dela;
  - a lista e o corpo da criação rolam e cortavam o contorno do foco nos lados (o teste de navegador agora confere isso
    em todo controle);
  - o teste de Opções ainda procurava a lista de heróis, que saiu dali;
  - o teste do plano B montava a arena do PixiJS no happy-dom, uma rejeição sem tratamento.
- **Testes:**
  - `tests/sim/heroList.test.ts`;
  - `tests/ui/opening.test.tsx` (19), `openingFallback.test.tsx` (3), `openingLayout.test.ts` (fast-check) e
    `toasts.test.ts`;
  - `tests/browser/opening.test.tsx`, em 1440×900 e 360×780: primeira vez, com heróis, criar, excluir e Jogar;
  - `layout.test.tsx`, "abertura e escolha do herói", em 9 tamanhos.
- **Capturas:** `art/raw/fx-vitrine/abertura-{primeira,lista,criar,excluir,jogar}-{1440,360}.png`.
- **Download:** a parte `abertura` tem 29,4 KB de arte (0,5 MB de textura), carregados junto com a tela, e entra no download
  inicial (4511,9 KB). O total é 5825,6 KB de 6144 KB.
- **Para depois:**
  - "Necromante" fica justo na célula em 1440;
  - a dica de "Pular a campanha" quebra em duas linhas em 1440;
  - `Arena.create` sem `catch` no App: sem WebGL, a rejeição fica sem tratamento (já era assim);
  - dois testes de navegador falharam uma vez cada no `test:browser` completo e passaram sozinhos 2 e 3 vezes. Nenhum
    deles lê o que mudou aqui:
    - `manchas.test.ts`, pico em 360: o selo do combo junto com o contador;
    - `layout.test.tsx`, HUD em escala inteira, morte em 768×1024: 9 peças carregadas, menos que as 15 esperadas.

## Criação em pé sem a carta cortada, F8 (2026-12-11)

- **Achado da coordenação em `abertura-primeira-360`:** na criação em pé, a carta do Guerreiro ficava cortada pelo
  "Criar herói", com a descrição sumindo no meio da linha e as 4 skills fora de vista. O esqueleto aprovado tinha o mesmo
  defeito.
- **Correção:**
  - em pé, a carta compacta: descrição curta e as skills só com o ícone, sem moldura e sem o título repetido;
  - "em breve" embaixo dos cadeados;
  - o letreiro cai para 1× só quando a coluna não basta (`CREATE_COLUMN`; em 360×760, só com "Pular a campanha");
  - numa tela mais baixa, "Mais abaixo" enquanto houver o que rolar.

  As decisões estão em `docs/DECISOES.md`.
- **Medido no Chromium**, com a altura de coluna que a criação pede:
  - sem a chave, 345 px;
  - com a chave, 409 px;
  - 360×760 tem 382 px, ou 418 com o letreiro a 1×;
  - 390×844 tem 466 px, com o letreiro a 2×.
- **Testes:**
  - `tests/browser/opening.test.tsx`, "criação em pé", em 360×760 e 390×844, sem e com a chave: nenhum texto da carta
    cortado (fora da tela, cortado por caixa que rola ou esconde, sob o esmaecido, ou com reticências), as 4 skills à
    vista e nada a rolar;
  - 360×640: rola com "Mais abaixo", que some no fim, e "Criar herói" não se mexe;
  - `openingLayout.test.ts`, com fast-check: a coluna alcança o que a criação pede, ou o letreiro já está a 1×; o
    respiro até a cabeça continua; o letreiro só encolhe quando precisa;
  - `opening.test.tsx`: em pé, descrição curta e nomes das skills no `alt`; deitado, descrição inteira.
- **Capturas:** `art/raw/fx-vitrine/abertura-criar-pe-{360x760,360x760-pular,390x844,390x844-pular,360x640}.png`.

## Arranjo baixo do HUD e avisos fora da arena e das janelas, frente F10 (2026-12-11)

- **Pedido.** A coordenação aprovou o HUD inteiro e pediu:
  - o arranjo mais baixo em 1× para o notebook 1366×768;
  - o aviso longe dos pés da heroína, com uma checagem de que nenhum aviso cruza o centro da arena.
  Depois, com as capturas de 1440 do master, mais três defeitos:
  - "Você está aquiSaída" no cartão das salas;
  - o aviso por cima do título e do subtítulo das janelas;
  - o aviso nos pés da heroína durante o combate.
- **Arranjo baixo (`html.hud-baixo`, `hudLayout().low`).** Na caixa estreita com menos de 740 px de desenho na
  altura:
  - o menu desce para baixo do cartão da heroína (`--heroi-h` medida);
  - o cartão de morte e o balão do guia vão para o canto de cima à direita, por cima da rota;
  - a Crônica fica com 2 linhas;
  - com a barra do chefe, o nome da zona some.
  A menor janela em 1× é 1280×620, e a caixa alarga até 1280·k em janelas mais largas que 16:9.
- **Avisos:**
  - **no HUD:** no alto, no centro, logo abaixo do nome da zona ou da barra do chefe (`--zona-h` medida), entre o
    cartão e a rota;
  - **em pé:** letra 12 px com linhas juntas, para a dica de 4 linhas com o Entendi não chegar ao meio da arena;
  - **no celular deitado:** uma faixa da largura da caixa do HUD;
  - **com a Tela do Herói aberta:** numa faixa própria embaixo dela (`Toasts inWindow`), e o aviso de cima some.
    Saíram as regras antigas que levavam o aviso para o alto da janela.
- **Cartão das salas.** Na penúltima sala fica só o rótulo da última ("Saída"/"Chefe"). A sala atual segue acesa, no
  título e no nome dela.
- **Celular deitado.** As regras da caixa estreita e do arranjo baixo ficam dentro de `@media (min-height: 521px)`.
  O seletor delas era mais forte e derrubava o arranjo do celular deitado (menu em 5 colunas por cima dos globos,
  regressão do bec5e2f). O cartão de morte e o balão do guia (sem a seta, que não apontava para nada) também vão
  para o canto de cima à direita.
- **Outros:**
  - o resumo do mapa cobre a caixa da rota em vez de alongar a coluna;
  - o balão do guia fica acima do menu medido (em 1920 com 9 telas, ele cobria as moedas);
  - o subtítulo de cada tela saiu do App para `ui/heroSubtitle.tsx`, para o teste montar a Tela do Herói como o jogo;
  - o "Entendi" da dica virou `TipOk`, e só ele usa o cliente, então a Tela do Herói monta sem `RuntimeProvider`;
  - a dica inicial diz "siga o balão do guia", sem o canto, porque o balão fica em cima em pé e no arranjo baixo.
- **Testes:**
  - `tests/ui/layout.test.ts`: `hudLayout` (arranjo baixo, exemplos e propriedade);
  - `tests/ui/frame.test.tsx`: o rótulo da penúltima sala;
  - `tests/ui/touch.test.ts`: a dica inicial sem o canto do balão;
  - `tests/browser/layout.test.tsx`:
    - "HUD em escala inteira": 4 cenas × 13 telas (com 1366×641, 1280×620, o celular deitado e o fim de mapa).
      Nenhum aviso cruza o retângulo central da arena; no Pátio, a dica "Seu herói luta sozinho…";
    - "nenhum texto do cartão das salas encosta em outro": rotas de 2 a 6 salas, cada sala, chefe ou saída, em 1440,
      1280 e 360;
    - "avisos com a Tela do Herói aberta": Mapas, Talentos, Equipamento e Bancada, × 1440, 1280, 844×390 e 360, × o
      presente e a dica. O aviso fica fora do título, do subtítulo, do fechar, do corpo e do trilho;
    - o balão do guia em 1280×720 e 1366×641 com todas as telas, em 1920 com 9 telas e no celular deitado.
- **Resultados:**
  - suíte de navegador 442 de 442 depois do último rebase (sobre 0b69d636). Na primeira rodada, o "toque lento" da bolsa (browser-toque) falhou
    uma vez com a máquina carregada; sozinho, passou 3 de 3, e a suíte inteira de novo passou toda;
  - unitários 1770 de 1770;
  - typecheck e lint limpos;
  - axe-core sem violações no jogo de verdade, em 7 casos (4 com uma janela aberta);
  - nenhum aviso no retângulo central da arena em 13 capturas do jogo de verdade.
- **Capturas:** `docs/auditoria/2026-12-11-f10/hud-baixo/`.
- **Para depois:**
  - celular em pé com densidade ≥ 2,5 (decisão da coordenação);
  - nos Talentos do celular deitado, os números ficam por baixo da faixa dos pontos (já era assim antes, sem aviso);
  - a tela de Skills não tem arranjo para o celular deitado: as peças se sobrepõem e o botão que leva aos Talentos
    fica fora da tela (já era assim; o teste do guia no celular deitado só confere o balão);
  - texto maior nas Opções (1,3×) deixa a dica mais longa chegar ao meio da arena no celular em pé;
  - em retrato, ao abrir o jogo, o Vite registra "ResizeObserver loop completed with undelivered notifications" (já
    acontecia antes; o jogador não vê).

## Celular em pé: balão do guia e aviso fora da arena, frente F10 (2026-12-11)

- **Pedido.** No celular em pé, o balão "Item novo" (uns 270 px) e a dica "Seu herói luta sozinho…" (uns 200 px)
  ficavam juntos sobre a arena, na primeira hora. A coordenação pediu um de cada vez, o aviso compacto e o balão
  embaixo, perto do menu, sem cobrir a heroína.
- **Feito:**
  - os dois num lugar só, logo acima do menu (por cima da barra de skills e da rota), nunca na arena;
  - o aviso esconde o balão, e o cartão de morte esconde os dois;
  - o aviso em duas linhas com "OK"; o texto cortado abre num toque e fica 15 s (44 px de altura no toque);
  - o balão com texto menor e sem a seta (o botão alvo pulsa); em 768, os dois com até 480 px, no centro;
  - a skill game-ui descreve o lugar em pé e não diz mais "balão no alto".
- **Teste.** `tests/browser/layout.test.tsx`, "em pé: balão do guia e aviso fora da arena", em 360×780 e 768×1024:
  - um de cada vez;
  - menos de 25% da arena coberta e nada na faixa da sala, onde a heroína anda;
  - o aviso em até 2 linhas com "OK", e a dica longa abre num toque;
  - o balão de 0 a 16 px acima do menu;
  - os dois somem com o cartão de morte.
  Falhava antes nos três casos.
- **Jogo de verdade** (`docs/auditoria/2026-12-11-f10/guia-em-pe/`): 0% da arena coberta em todas as fases, axe sem
  violação e nenhum erro de página.
- **Resultados:** typecheck e lint limpos; unitários 1770 de 1770; navegador 461 de 462 (a falha é a de
  `manchas.test.ts`, da seção abaixo).
- **Resolvido junto:** o texto em 1,3× já não leva a dica até o meio da arena em pé.

## Dica do botão de melhorias e teste intermitente do HUD, frente F10 (2026-12-11)

- **Dica de "Equipar melhorias"** (achado da F10c no axe): `<div role="tooltip">` com o `<ul>` dentro, sem margem nem
  marcador. Teste de navegador: o alvo do `aria-describedby` do botão tem `role=tooltip`, não é `ul`, `ol` nem `li`,
  aparece com o foco e a lista segue sem marcador. Falhava antes.
- **Teste intermitente "morte em 1840×1035"** (1 falha em 397 na suíte da F10c, na checagem de escala inteira):
  - a medida da pixel art não esperava as `<img>` do HUD carregarem, e pulava sem aviso as que ainda carregavam. Na
    repetição com a máquina ocupada, 3 casos ficaram com 3 a 6 peças e todas as imagens sem carregar;
  - agora ela espera toda `<img>` carregar. O caso novo "máquina carregada" (imagens com 400 ms de atraso) falhava sem a
    correção;
  - o caso só monta com a janela já no tamanho dele;
  - a falha diz a origem de cada escala.
  - **Medido:**
    - antes, 52 casos × 13 rodadas deram 3 falhas;
    - depois, 676 de 676;
    - a escala fracionária de 1840 não se repetiu em 197 rodadas (104 neste branch e 93 na árvore do master a56c77d2).
- **Achado para outra frente:** `tests/browser/manchas.test.ts`, "pico: a horda caindo em levas…", falhou 1 vez na
  suíte inteira ("quadro 18: selo e mais 0 solto(s), contador 1"). Passou 2 de 2 sozinho. É da arena (6c25d8a1), fora
  desta frente.
- **Resultados:** typecheck e lint limpos; unitários 1770 de 1770; navegador 463 de 464. A falha é de novo a de
  `manchas.test.ts`: caiu nas duas suítes inteiras desta frente e passa sozinha.

## Passada do tablet nas janelas e no HUD, frente F10 (2026-12-11)

Achados da F10b mandados pela coordenação (Equipamento, Atributos, Filtro, Opções, HUD; a Bancada, o Crisol e o Mercador
são da F10b).

- **Alvos de 44 px no toque**, também no tablet deitado com o HUD em 0,5 (`--escala` e `--cela`, ver DECISOES):
  - antes: "Entendi" do balão 74×32, chips de raridade 40×44, abas do Equipamento em 1024 com 32 de altura, chips do
    Filtro 34×44, subir/tirar/descer 44×30, escolhas de Opções com 36, menu do HUD em 1024 com 28×28, linhas de Atributos
    em 1024 com 40;
  - o menu do celular deitado vai para 5 colunas logo acima do globo;
  - o "Equipar melhorias" ganha alvo de 44 sem mudar o desenho.
- **Números das janelas em pé em escala inteira** (eram 0,67 e 0,73 em Equipamento e Atributos).
- **A dica inicial já não dizia o canto do balão** (resolvido no arranjo baixo); só o comentário do teste foi corrigido.
- **play.spec com `TABLET=1`:** as 3 falhas também aconteciam sem o modo tablet. A causa era um rótulo mudado
  ("Desmanchar por …"), que derrubava 3 passos em cascata. Corrigido o rótulo, e o passo que falha agora fecha o que
  deixou aberto. Resultado: 768 e 1024 sem `TABLET`, e 768, 820 e 1024 com, todos os passos passam.
- **Testes:**
  - `tests/browser-toque/alvos.test.tsx`: HUD (guia e morte) e 7 janelas em 6 telas de toque; o alvo é medido com
    `elementFromPoint`, o menu não encosta em nenhum grupo e nenhum nome sai do botão. Falhava antes em todos os itens
    acima e no "Entendi" que passava da moldura;
  - os números em pé em escala inteira (18 casos; falhavam todos);
  - a sala do mapa com papel que aceita nome.
- **Jogo de verdade** (`docs/auditoria/2026-12-11-f10/toque-tablet`, 6 telas × 6 fases): nenhum alvo pequeno e nenhum
  grupo sob o menu, e o axe sem violação. A exceção é o "Equipar melhorias" em 360 em pé com o balão ou o aviso no lugar
  dividido: o alvo fica 82×22 ou 82×39, porque o lugar cobre a barra (o master tem 82×17 sempre). Isso pede uma decisão
  de desenho.
- **Achados antigos (já no master), para outra frente:**
  - **Atributos de 901 a 1279 px e no celular deitado:** armadura, esquiva, bloqueio e regeneração ficam em linhas de
    68 px com a coluna do texto em 0. Os nomes passam por baixo dos ícones dos Outros, também com mouse em 1024.
    Documentado em `it.fails` em alvos.test.tsx;
  - **Filtro no celular deitado:** a coluna das condições da regra fica com 0 px (grade `32px 0px 152px 44px`), e os
    chips saem empilhados dela;
  - **Equipamento no celular deitado:** um anel do palco cobre a aba "Lixeira", e os números ficam atrás da fornalha;
  - **celular deitado:** o cartão "Último mapa" fica sob o globo da Fúria;
  - **em 360:** os nós dos Talentos se sobrepõem (alvo efetivo 46×28), e os círculos dos Mapas ficam em parte cobertos
    (66×29);
  - aviso do PixiJS "arauto… not found in the Cache" no play.spec.
- **Resultados:** typecheck e lint limpos; unitários 1823 de 1823; navegador 596 de 596, mais o `it.fails` do defeito
  antigo de Atributos.
## Abertura acessível, frente F8 (2026-12-11)

- **axe 4.13 na abertura** (achado da F10):
  - antes: `region` em 360 e 1440 (o letreiro e a placa fora de ponto de referência) e `color-contrast` em 1440 (os 4
    nomes de skill da carta, 4,28:1);
  - depois: 0 violações em primeira, lista, criar e excluir, em 1440×900 e 360×780, no componente e no jogo de verdade
    (`?test=1`);
  - os "incompletos" que restam são textos sobre imagem, que o axe não sabe medir. O teste abaixo mede cada um.
- **Correção:**
  - a raiz é `<main>`, e a coluna não é mais `<aside>`;
  - nomes das skills em pedra clara (6,45:1);
  - "em breve" na cor do botão desligado (3,69:1; era 2,96);
  - faixa de penumbra atrás do nome da Era: 11,5:1 no pior pixel da cena (era 1,88 com a cinza atrás).
- **Teste** (`tests/browser/opening.test.tsx`, "abertura acessível", 16 casos):
  - todo conteúdo dentro de um ponto de referência, um só main, nenhum main ou complementar dentro de outro, nenhum nome
    repetido;
  - cada texto à vista, e o placeholder, contra o pior pixel atrás dele: 4,5:1, ou 3:1 se for grande ou estiver num botão
    desligado;
  - falhava antes em 15 dos 16.
- **Resultados:** typecheck e lint limpos; unitários 1823 de 1823; navegador 539 de 539; build dentro do orçamento
  (5891,4 KB de 6144).
- **Decisão pendente do usuário:** um teste com o axe de verdade pede `axe-core` (MPL-2.0) como dependência de
  desenvolvimento.

## F1: segunda regra do Círculo (2026-12-11)

`circleRules.json → late` (save 22), regras de III a X, linha na janela de Mapas. Maior buraco de novidade às 2–3 h: mediana
23 → 20 min, 16 → 13 de 24 corridas acima de 20 (meta de todas abaixo de 20 não batida; ver DECISOES).

## 35 min no master: Crônica, objetivo do mapa, guia parado e lista das melhorias, frente F10 (2026-12-11)

Achados da coordenação (35 min no master `480cbe95` em 1440). Evidência: `docs/auditoria/2026-12-11-f10/jogo-35min/`.

- **Crônica sem chave crua**: faltavam `chron.event.ambush`, `treasure` e `swarm`. O Enxame termina em `done` e também entra
  agora ("Enxame vencido: o Conjurador caiu").
- **Objetivo do mapa dentro do cartão das salas**, numa placa, em duas linhas: "Objetivo: …" e "Prêmio: material 40% · barra
  35% (2/5) · baú 25%". O detalhe fica na dica e no texto para leitor de tela. Em pé, é uma linha embaixo das salas.
- **Balão do guia parado encolhe depois de 60 s** para uma marca com o título, no mesmo canto. O mouse em cima mostra o
  balão; o toque ou o clique reabre por mais 60 s, e o foco vai para ele. Passo novo vem inteiro.
- **Lista do "Equipar melhorias"**: moldura `celula.png`, abre embaixo do botão sobre a barra de ferro, em colunas de 3
  (4 em pé), centrada na barra quando passa de uma coluna. 10 trocas cabem de 360 a 1920.
- **Testes** (falhavam antes):
  - `tests/ui/chronicle.test.ts`: todo id de `DATA.flags.events` com a chave em PT-BR em cada estado de fim (falhava com 3);
  - `tests/ui/goalLine.test.tsx`: o texto curto à vista e o detalhe na dica e para o leitor;
  - `tests/ui/frame.test.tsx`: o balão encolhe em 60 s, a marca reabre e leva o foco, e o mouse em cima mostra;
  - `tests/browser/layout.test.tsx`: o objetivo dentro do cartão em até 2 linhas (13 telas); a marca do guia na tela, com
    menos de 30% da área do balão e fora do centro da arena (5 telas); a lista das melhorias com a moldura, inteira na
    tela, embaixo do botão, sem subir acima da barra, sem vão para o mouse e cada texto com 4,5:1 sobre o miolo da
    moldura (8 casos, com 3 e 10 trocas; o azul do Encantado dava 4,33 ali e passou ao tom da Crônica, 5,69);
  - `tests/browser-toque/alvos.test.tsx`: a marca com 44 px de alvo, na tela e longe do menu (6 telas de toque).
- **Resultados:** typecheck limpo; unitários 1836 de 1836; navegador 638 de 638 mais 1 falha esperada (a ficha de
  Atributos de 901 a 1279, já conhecida); build dentro do orçamento (5905,3 KB de 6144).
- **Achados à parte** (no README da evidência): o resumo "Último mapa" não some no avanço rápido do modo de teste (já no
  master); o aviso `ResizeObserver loop` no console em pé; a lista em meia escala em pé; a lista não fecha com Esc.

## Toque lento do Equipamento sem falha instável, frente F10 (2026-12-11)

- **Causa:** o teste esperava os 450 ms do toque lento no relógio do Node. A página via 460–476 ms com tudo parado e,
  com o Node ocupado, mais de 500, que entram no modo Marcar; a carta não abria. Barrou a integração do `08cb0f4c`.
- **Reprodução** (`tests/browser-toque/equipamento.test.tsx`, "toque lento de 450 ms com o Node ocupado 250 ms"): o
  comando `nodeBusy` prende o laço de eventos do Node no fim do gesto. Falhava 3 de 3 com a espera no Node.
- **Correção (só nos testes):** gesto em partes pelo CDP e o tempo parado no setTimeout falso da página. Mudaram o
  toque lento, o toque lento sob as ações da carta e o arrasto até a fornalha. Passa 3 de 3 sozinho e 5 de 5 com os 16
  núcleos ocupados.
- **Resultados** (sobre o master `dd269032`): typecheck limpo; unitários 1836 de 1836; navegador 639 de 639 mais 1 falha
  esperada (a ficha de Atributos, já conhecida).
- **F10c, sobras da partida de 35 min (2026-12-12, branch `claude/f10c-sobras-partida`):** avanço do modo de teste que
  espera o worker (o resumo "Último mapa" não fica mais "preso"), `--direita-h` sem laço de ResizeObserver em pé e Esc
  na lista do "Equipar melhorias". Testes `avanco-teste`, `altura-coluna` e `melhorias-esc`; medidas e capturas em
  `docs/auditoria/2026-12-12-f10c-sobras/`. Para a F10: no arranjo estreito o resumo cobre o objetivo do mapa por 5 s.
## Moldura da carta do item, frente F8 (2026-12-12)

- **Moldura de ferro e bronze por raridade** em `src/assets/ui/carta-{comum,encantado,primoroso,abrasado}.png`:
  - 18×18, fatia 8, a 2× na tela;
  - mapas em `art/prompts/ui-carta-*.json`, 0 gerações do PixelLab;
  - a linha de dentro na cor do slot (dupla no Abrasado), e a pedra do canto na forma da raridade.
- **Onde:** a carta do item na bolsa, no baú, nos itens equipados e na comparação ao equipar; a dica da Bancada e a
  carta da bigorna; o Mercador (dica e folha presa).
- **Contraste:** a linha de base passou a pedra clara (dava 3,4:1 na faixa do Primoroso), e a faixa da bigorna desceu a
  24% (dava 4,44:1).
- **Testes:**
  - `tests/browser/carta-item.test.tsx`, a vitrine, com capturas em `art/raw/carta-item/`. São 12 casos: bolsa
    (Primoroso com a comparação, Comum e Abrasado), baú, Bancada (bigorna e dica) e Mercador, em 1440×900 e 360×780.
    Em cada carta ele confere a peça da raridade, a escala inteira, a carta inteira na tela, nenhum texto vazando e o
    contraste de cada texto contra o pior pixel atrás. Os 12 falhavam antes;
  - `tests/ui/cartaMoldura.test.ts`: a cor e a linha dupla iguais às do slot, e as pedras com formas diferentes.
- **Folha de revisão e capturas** (antes e depois): `docs/auditoria/2026-12-12-f8-carta/`.
- **Resultados:** typecheck e lint limpos; unitários 1849 de 1849; navegador 650 de 650 mais 1 falha esperada (a ficha de Atributos de 901 a 1279, já conhecida); build dentro do orçamento (5912,4 KB de 6144).
- **Fica para depois:** as dicas tingidas (talento, atributo e as outras) ainda usam a borda fina de uma cor.

## Resumo do mapa sem cobrir o objetivo, frente F10 (2026-12-12)

- **Achado da F10c:** na caixa estreita o resumo "Último mapa" cobria a caixa da rota inteira, e o objetivo novo do mapa
  (que mora nessa caixa) ficava escondido nos 5 s depois de cada mapa. Captura:
  `docs/auditoria/2026-12-12-f10c-sobras/1440-melhorias-aberta.webp` (branch `claude/f10c-sobras-partida`).
- **Correção** (`src/ui/styles.css`, bloco `hud-estreito`): o resumo sobe para o alto da coluna e toma o lugar do
  título e das salas, que somem enquanto ele está à vista. O contador, o objetivo e o tempo seguem embaixo dele.
  Ele fica por cima da faixa de cima da moldura da caixa, e a coluna não cresce. Em pé segue escondido; em 1920 fica
  embaixo do objetivo, como antes.
- **Teste** (`tests/browser/layout.test.tsx`, "HUD em escala inteira", cena fim-de-mapa, 13 telas):
  - o objetivo é o que está por cima em seis pontos dele;
  - o resumo fica à vista e inteiro na tela (menos em pé);
  - na caixa estreita: a coluna não cresce com ele, a faixa de cima da moldura fica inteira por baixo dele, e a borda
    dele não corta nenhuma parte da caixa; sem a caixa na coluna (antes do primeiro quadro do HUD), ele não cobre o
    cartão do objetivo de baixo.
  - Com o CSS do master falhava em 6 telas estreitas (1280×720, 1366×641, 1280×620, 1366×768, 1440×900 e
    1440×900@2). Agora passa nas 13.
- **Duas tentativas que o teste pegou:**
  - o resumo na altura dele, sem esticar, cortava a fileira "Você está aqui / Saída" ao meio;
  - com `position: relative`, o `bottom: 8px` do `.report-card` solto voltava a valer e o subia 8 px, e os cantos da
    moldura apareciam embaixo dele.
- **Capturas conferidas** (`art/raw/telas2/hud-inteiro/fim-de-mapa-*.png`): 1440×900, 1366×768, 1280×620, 1920×1080 e
  360×780.
- **Resultados** (sobre o master `521bf13e`): typecheck limpo; unitários 1836 de 1836; navegador 639 de 639 mais
  1 falha esperada (a ficha de Atributos, já conhecida).
- **F10c, decimais com vírgula (2026-12-12, branch `claude/f10c-decimais`):** 12 dicas de talento com gatilho mostravam
  ponto decimal (Concussão, Tremor, Hemorragia…). Agora passam por `numParams`, e o `t()` não escreve mais número com
  ponto em PT-BR. Insígnias, Votos, skills e afixos já usavam os helpers. Teste `tests/ui/decimais.test.tsx`.

## Equipamento em tela baixa e aviso fora da barra de skills, frente F10 (2026-12-12)

Branch `claude/f10-equip-baixo`, sobre o master `32934eff`. Evidência em `docs/auditoria/2026-12-12-f10-equip-baixo/`.

- **N1, Equipamento em tela baixa** (bloqueava a versão de teste): o palco tem altura mínima (boneco de 325 px, espaços
  de 44 px), e a bolsa rola por dentro. A dica da bolsa quebra no vão entre as abas e os filtros.
  - Teste novo em `tests/browser/layout.test.tsx` ("em tela baixa o boneco fica grande…"), em 1024×768, 1280×720,
    1366×768, 1366×657 e 1440×900. Ele confere: boneco de 324 px ou mais; os 10 espaços com 44 px ou mais e por cima;
    os três números, o rótulo e o valor por cima sem rolar; a janela sem rolar; a grade da bolsa rolando, com duas fileiras
    à vista e a última peça alcançável; a fornalha e o ouro inteiros.
  - Com o CSS do master falhava nas 5 janelas. O boneco tinha 160, 276, 316 e 213 px nas quatro baixas, e em 1440 a
    grade não rolava por dentro.
  - No jogo de verdade (`medir.cjs`, a medida da reauditoria, sem aviso na tela), o boneco passou de 160, 276, 316,
    213 e 490 px para 325, 325, 358, 325 e 490 px (1024×768, 1280×720, 1366×768, 1366×657, 1440×900). Os três números
    ficam por cima em todas. Em 1366×768 e 1440×900, as 60 vagas da bolsa ficam à vista sem rolar.
  - Com a dica das automações na faixa de avisos da janela (15 s, uns 60 px), o boneco fica com 325 px nas quatro
    pedidas e cai para 277 em 1366×657 (antes: 85, 206, 241, 143 e 415). Os 92, 208 e 422 px da reauditoria foram
    medidos com essa dica na tela.
  - Na suíte inteira, o teste N1 falhava em 1366×657: um aviso deixado por um teste anterior aparecia na faixa da
    janela. Agora o teste limpa os avisos antes de medir.
- **N4, aviso sobre a barra de skills em pé:** o aviso e o balão do guia vão para a linha da sala, entre a arena e a
  caixa do mapa. Enquanto estão à vista, o nome da área e a linha da sala somem, e o objetivo, o prêmio e a meta seguem
  à vista. A linha da sala tem 32 px no mínimo. O balão fica mais baixo: "Já conheço ARPG" vai para a linha do título.
  A marca do guia recolhido vai para o canto de cima à direita.
  - Testes em `layout.test.tsx` ("em pé: balão do guia e aviso fora da arena", 360×780 e 768×1024). Eles conferem que
    nada fica sobre os espaços de skill, a poção e o XP, que nenhuma linha da faixa fica cortada, que o nome da área não
    aparece cortado e que o objetivo e a meta do mapa ficam à vista e descobertos.
  - No fim do mapa (cena "fim-de-mapa" do HUD em escala inteira), nenhum aviso cobre o objetivo novo.
  - Na marca do guia recolhido (`layout.test.tsx` em 5 telas, `tests/browser-toque/alvos.test.tsx` em 6 telas de
    toque), nada fica sobre a barra. Em pé, também nada fica sobre a rota e a meta.
  - Falhavam antes: em 360 o aviso cobria os 5 espaços, e em 768 o balão também. Nas tentativas do meio, a borda cortava
    a linha da sala e o nome da área, e depois o aviso cobria o objetivo no fim do mapa. No toque em 360, a marca de
    44 px cobria a poção.
  - O teste antigo media a barra pelo `elementFromPoint`, mas a faixa dos avisos deixa o ponteiro passar. Agora a
    medida é pela caixa.
- **Resultados:** typecheck sem erro; `npm test` 1859 de 1859; `npm run test:browser` 698 passam (mais 1 falha esperada);
  `browser-toque` 114 passam (mais 1 falha esperada).

## README com o ápice do jogo, frente F8 (2026-12-13)

- **Topo novo do README:** o letreiro do jogo, uma frase do que é, o botão "Jogar" (o do próprio jogo, cortado da
  abertura) e o link para o GitHub Pages, a horda como imagem principal, o estado da Fase 1, e uma seção curta com uma
  imagem para cada momento: abertura, chefe, drop Primoroso, cadeia de gatilhos, subida de nível, Ruptura, Equipamento,
  Reforja, Talentos, Mapas e Mercador. O resto continua (Bancada, celular, comandos, como é feito, documentação,
  licenças). O nome da zona 2 ficou certo: Salão da Geada (o README antigo dizia Salão Gelado).
- **Imagens em `docs/readme/`** (WebP animado, em laço):
  - horda 3,25 MB (3,0 s), chefe 2,53 MB (3,2 s), drop 2,34 MB (3,1 s), cadeia 2,99 MB (3,0 s), subida de nível
    1,49 MB (3,4 s, close 2×), Reforja 1,78 MB (3,1 s), abertura 0,67 MB (4,0 s, sem perda);
  - telas paradas: Equipamento 133 KB (1440×900) e Talentos 153 KB (1440×780); o letreiro (3×) e o botão em PNG;
  - ficam do README antigo: Ruptura, Mapas, Mercador e as duas do celular. Saíram as outras nove;
  - total do README: 15,9 MB (15,2 MiB).
- **Como foi feito** (detalhes em `docs/arte.md`, "Capturas do README"): o jogo de verdade no servidor de
  desenvolvimento, em tempo real, com o laboratório de Opções para chegar ao Círculo IX; gravação pelo screencast do
  Chromium e WebP animado montado à mão, sem dependência nova. Scripts em `scripts/readme/`: `cenas.ts` (roteiro),
  `capturar.ts` (biblioteca), `recortar.ts`, `codificar.ts`, `parado.ts`, `revisar.ts` e `webp.ts` (o contêiner).
- **Testes:**
  - `tests/scripts/readmeWebp.test.ts` (11): o retângulo do quadro, a composição que devolve cada quadro exato
    (propriedade), a ampliação inteira sem mistura (propriedade), o cabeçalho e os ANMF do contêiner e as recusas;
  - `tests/browser/readme-webp.test.ts`: o WebP montado abre no ImageDecoder do Chromium com cada quadro igual ao
    original e o tempo certo.
- **Resultados:** typecheck e lint limpos; unitários 1907 de 1907; navegador 702 de 702 mais 1 falha esperada
  (a ficha de Atributos de 901 a 1279, já conhecida); build dentro do orçamento (5753,5 KB de 6144; download inicial
  3379,3 KB de 3584). As imagens do README ficam fora do pacote do jogo.
- **Fica para depois:**
  - a faixa "A árvore dá" dos Talentos corta a primeira linha em 1440×900 com um ramo cheio (`.tal-soma`,
    `align-items: center` com `overflow-y: auto`), por isso a tela do README sai sem ela;
  - imagens paradas para quem pede menos movimento (`<picture>` com `prefers-reduced-motion`), cerca de 0,5 MB a mais.
- **F10c, "A árvore dá" com ramo cheio (2026-12-13, branch `claude/f10c-tal-soma`):** a 1ª linha cortada e fora da rolagem
  em 1440 e 1366; `align-items: safe center`. Teste e capturas em `docs/auditoria/2026-12-13-f10c-tal-soma/`.
- **F8, README regravado (2026-12-13, branch `claude/f8-readme-cadeia`):** cadeia, horda, chefe e drop gravados de novo
  sobre o master 3b358a5d (BLQ, ESQ e curas sem borrão), a 16 quadros por segundo (antes 8 a 12, pelas rajadas do
  screencast; `scripts/readme/tempo.ts`, 14 testes em `tests/scripts/readmeTempo.test.ts`).
  - Laços de 3 s em 800×450: horda 2,65 MB (q 0,7), cadeia 2,94 MB, drop 2,70 MB e chefe 1,86 MB (q 0,65); o README todo
    tem 14,9 MB (eram 15,9 MB). O drop agora é um Cinto de Placas Primoroso depois de uma cadeia de 68.
  - A cena do drop esvazia a bolsa enquanto espera (cheia, o Primoroso era vendido sem efeito e a cena não vinha).
  - Fica: os números de dano que ainda se empilham (com a F3). Dentro dos laços sobram o crítico "2937!" sobre "7412" na
    cadeia (2 quadros) e um "1567" sumindo colado no "1791" no chefe (1 quadro). Regravar quando a correção entrar.
- **F8, roadmap público (2026-12-13, branch `claude/f8-roadmap`):** página estática em `public/roadmap/`, publicada ao
  lado do jogo em https://rafaellannes.github.io/idlerpg/roadmap/, com a cena da abertura, as fontes e as molduras do
  jogo. Etapas: Agora (versão de teste, com o que está em ajuste), Depois do teste, Fase 1 completa, Fase 2 e Fase 3. O
  README ganhou o link "Roadmap" debaixo do "Jogar no navegador".
  - No subcaminho (`scripts/playtest/subcaminho.ts`): 200 em /idlerpg/roadmap/ (também vindo de /roadmap sem barra), as
    três fontes e a arte carregam, nada passa da largura em 1440/1024/768/360, e o botão volta ao jogo; 0 problemas.
    Capturas em `docs/auditoria/2026-12-13-roadmap/`.
  - Manter: quando uma etapa mudar, editar o HTML (`docs/PUBLICAR.md` → Roadmap).
  - "Agora" conferido contra o que a versão de teste entrega em 1 a 3 h (`alcance.ts`, na pasta das capturas): só os
    Círculos até o V e o rank de skill mudaram de texto; o resto da lista aparece nas primeiras horas.
- **F10c, escolha do Círculo nos Mapas (2026-12-14, branch `claude/f10c-mapas-piso`):**
  - **Causa:**
    - os anéis do poço se cobriam: a 1440 px, 63 de 240 pontos caíam no Círculo errado;
    - o dourado da escolha sumia com o mouse em cima ou com o foco;
    - em 1024×768 o poço cobria o destino (a coluna não tinha `grid-template-columns`);
    - em pé, cada Círculo aparecia em dois controles.
  - **Mudou:**
    - o poço virou dez degraus (esqueleto aprovado, direção A), com teclado completo e 44 px no toque;
    - com a build falhando, o botão diz "Tentar mesmo assim" e o risco de morrer, e a confirmação conta o recuo do
      automático (o número de mortes vem do worker);
    - o celular deitado ganhou um arranjo próprio (o poço tinha 40 px).
  - **Varredura dos seletores:** `tests/browser/selecao.test.tsx`, 9 telas em 1440 e 360. Achou as vistas da Bolsa e os
    ramos dos Talentos sem setas e com uma parada de Tab por aba; os dois foram corrigidos.
  - **axe-core 4.13:** nenhuma violação nos Mapas de 1440 a 360. O `@axe-core/cli` não roda aqui (ChromeDriver × Chrome
    158).
  - Detalhes, capturas de antes e depois, e o que fica para depois: `docs/auditoria/2026-12-14-mapas/README.md`.
- **F8, entrar direto (2026-12-14, branch `claude/f8-entrar-direto`):** com um herói, abrir o jogo leva à arena; sem herói,
  a criação; com dois ou mais, a abertura com a lista. A volta é Opções → "Ir para a abertura".
  - Testes: `tests/ui/title.test.ts` (a regra e a decisão única) e `tests/browser/entrar-direto.test.tsx` (0, 1 e 2
    heróis e o caminho de volta, em 1440 e 360 px; o modo de teste com dois heróis entra direto).
  - O subcaminho recarrega com um herói (arena), abre uma segunda aba (trava), cria o segundo herói pela Opções e
    recarrega (abertura com os dois; Jogar volta à arena). A cena "abertura" do README passa por Opções.
  - O roadmap já carrega as peças de passar o mouse e de apertar o botão (o clique em "Jogar no navegador" cortava esses
    pedidos, e o subcaminho contava como falha). Capturas em `docs/auditoria/2026-12-14-entrar-direto/`.
- **F10c, destino dos Mapas (2026-12-14, branch `claude/f10c-destino-ajustes`):** a chave "Fervor automático" ficava
  atrás do botão "Tentar mesmo assim" (1440 no Círculo X, 1024 do III ao X), e a nota do Covil saía cortada em 1366 e 1024.
  Agora o botão fica fora da área que rola e a nota aparece inteira. O teste `tests/browser/mapas-destino.test.tsx`
  cobre seis telas, os dez Círculos e a campanha. Detalhes e capturas: `docs/auditoria/2026-12-14-mapas-destino/`.
- **F10, comparar itens (2026-12-14, branch `claude/f10-comparar`):** diagnóstico do "melhor" e esqueleto da
  comparação lado a lado, para o usuário aprovar antes de qualquer código. Nada do jogo mudou.
  - Diagnóstico e proposta: `docs/propostas/comparar-itens.md`; casos medidos em `docs/propostas/comparar-itens/casos.ts`
    (saída em `casos-saida.txt`).
  - Esqueleto: `docs/esqueletos/comparar-itens.html` (abre sem servidor); capturas em 1440, 1024 e 360 px em
    `docs/esqueletos/comparar-itens/capturas/`, feitas por `capturar.cjs` com o ponteiro do Playwright (passar, clicar,
    tocar). Nada sai da tela nem fica cortado nas três larguras; em 1440 a comparação cabe sem rolar.
  - Próximo, se aprovado: os números novos no worker (`compareItem`, vetos na troca automática), com um teste que falha
    por caso, e depois a tela.
- **F10, comparação no computador baixo e ícones das ações (2026-12-14, branch `claude/f10-comparar-1024-icones`):**
  até 800 px de altura, a comparação fixa mantém o veredito e as ações, e o meio vira as abas "Peças" e "Na sua build"
  (kit `Choice`, setas e Tab). As duas abas têm a mesma altura, então trocar não mexe nas ações. A caixa da troca
  automática fecha a parte da build no computador. Os ícones das ações da peça estão no tamanho nativo. Decisões e
  números: `docs/DECISOES.md`.
  - Testes:
    - `tests/ui/panels/compare.test.tsx`: a aba de partida, setas e foco, troca de anel e de peça, a folha sem abas;
    - `tests/browser/layout.test.tsx`: o caso difícil cabe sem rolar em 1024 × 768, 1280 × 720, 1366 × 768 e 1440 × 900,
      com foco à vista e as ações paradas; a escala inteira dos ícones nas cartas e na comparação.
  - Capturas do jogo em `docs/propostas/comparar-itens/jogo/`: 1440, 1366 e 1024, com as duas abas, e 360.
