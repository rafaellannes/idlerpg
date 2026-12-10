# Análise dos sistemas: stats, afixos, skills, árvore e efeitos (2026-12-09)

Pedidos do usuário que esta análise responde:
- "analisar quais afixos entram nos itens, por exemplo o boneco se move muito rápido sem uma bota de movespeed…
  cast speed, attack speed, chance de crítico";
- "A árvore de habilidades/skills estão pobríssimas e sem visual";
- "A mesma coisa com mudança de efeitos, efeitos dos monstros";
- "Repassa as skills e veja exemplos dos outros jogos ARPG… analise com o nosso";
- "Não é só velocidade, analise sempre o panorama total".

**Referências:** PoE 1, PoE 2, Hero Siege e Torchlight (2 e Infinite) para os sistemas de ARPG; o Ashensfall só para
o ritmo e a interface de idle. Fontes no fim.

## 1. Resumo

O jogo tem a base certa: atributos, afixos com tier, 8 skills com rank 1–10 e mudanças nos ranks 5 e 10, e
Insígnias que modificam a skill. O que falta é **identidade e consequência**:

- **Itens sem identidade:**
  - quase todo afixo cabe em quase todo espaço;
  - os elementos só diferem pela resistência;
  - não há afixo que mexa em skill, como "+1 no rank" no Hero Siege, "+nível de gema" no PoE e bônus de tier no
    Torchlight.
- **Velocidade de movimento sem sentido:**
  - a heroína anda a 3,6 casas/s;
  - todo monstro do Ato anda mais devagar (1,6 a 2,6; só a Cria da Ruptura, 3,0, chega perto);
  - a bota dá no máximo +25%;
  - resultado: ela já é rápida demais sem bota, e a bota não se sente.
- **Árvore pobre:**
  - 12 nós passivos, todos "+X% de um stat";
  - nenhuma escolha que mude o jeito de jogar;
  - nenhum nó que mexa numa skill específica;
  - nenhuma ilustração.
- **Efeitos que não respondem à build:**
  - o efeito da skill depende só de qual skill é: rank, Insígnia e elemento não mudam nada na tela;
  - os monstros atacam sem efeito próprio;
  - o projétil é a mesma bolinha para todos, só tingida pelo elemento;
  - o raro não mostra o que tem.

## 1b. Como cada mecânica funciona hoje (lido no código)

Pedido do usuário: "Entenda todas as mecânicas para criar um sistema consistente". Antes de mudar uma peça, o mapa
inteiro:

- **Dano da heroína** (`hitDamage` em `src/sim/skills.ts`):
  1. **Base:**
     - físico = (média da arma + físico somado) × eficiência da skill;
     - fogo, frio e raio = só o somado × eficiência.
  2. **Conversão** (Insígnia): move parte do físico para um elemento **antes** dos aumentos.
  3. **Aumentos (somam entre si):**
     - físico: % físico + % dano + % dano com Fúria alta;
     - elementos: um só "% elemental" para os três (não existe % fogo, % frio ou % raio).
  4. **"Mais" (multiplicam):** o da skill por tipo (Insígnias), a Fúria consumida e a execução.
  5. **Crítico:**
     - chance = crítico da arma × (1 + % crítico), com teto;
     - multiplicador = 150% + afixos.
  6. **Tempo de uso:**
     - ataque = 1 / (golpes por segundo da arma × (1 + % vel. ataque) × "mais" da skill);
     - o que não é ataque leva 0,5 s fixo.
  7. **No monstro:**
     - o dano sofre só a **redução geral** do monstro (`dr`: Cavaleiro 15%, raro blindado 25%);
     - o monstro **não tem resistência por elemento**;
     - depois vem a variação (85–115%).
  8. **Doenças:**
     - sangramento (Insígnia e skill);
     - lentidão do frio (Insígnia do Inverno);
     - atordoamento;
     - execução.
     - Fogo e raio não têm doença.
  9. **Roubo de vida:** % do dano causado.
- **Defesa da heroína** (`heroHit` em `src/sim/combat.ts`):
  - esquiva (sorteio, com teto) → bloqueio (sorteio, com teto) → armadura no físico ou resistência no elemento;
  - armadura: redução = A / (A + constante × nível do monstro), com teto;
  - resistência = afixos − penalidade do Círculo, com teto;
  - não existe "% de dano reduzido".
- **Recursos:**
  - **Fúria:** sobe por golpe (skill e afixo) e cai fora de combate. Com 50 ou mais, ganha "% dano com Fúria alta".
    Skills que gastam Fúria ganham "mais" pelo que gastaram.
  - **Mana:** paga as skills de área, de buff e as supremas; regenera por segundo.
- **Progressão:**
  - curva de XP e penalidade de XP por nível acima do conteúdo;
  - por nível: +5 de atributo, +1 de skill, vida e mana da classe;
  - teto de rank da skill = 1 + nível/4, até 10;
  - faixas da árvore por pontos gastos: 0, 5, 12 e 22.
- **Itens:**
  - a base dá dano, golpes por segundo e crítico na arma, ou armadura, bloqueio e vida;
  - 1 implícito;
  - afixos sorteados por raridade, com tier pelo nível do item;
  - o afixo guarda o percentil;
  - Têmpera 0–5 e crafting por receitas.
- **Monstros:**
  - vida, dano e XP = base × nível^potência × crescimento^nível;
  - multiplicadores por tipo (comum, elite, raro, chefe);
  - 4 afixos de raro (veloz, em chamas, blindado, frenético);
  - cada espécie tem velocidade, alcance, tempo de golpe, preparação, projétil, redução e tamanho;
  - os chefes têm habilidades com aviso.
- **Zonas:**
  - nível, salas, pacotes e tamanho dos pacotes, chance de elite e de raro;
  - checks (vida, DPS e resistência) que decidem o avanço automático.

### Inconsistências achadas

1. **Conversão é perda.**
   - O dano convertido sai do "% físico" e só ganha o "% elemental", que o começo do jogo quase não tem.
   - No PoE, o dano convertido aproveita os aumentos **dos dois tipos**: a conversão abre escala nova sem tirar a
     antiga.
   - É por isso que as Insígnias de Trovão, Brasa e Inverno tiravam 6–11% de DPS.
2. **Elemento não importa no ataque.**
   - O monstro não resiste a nenhum elemento.
   - Só 2 das 4 doenças existem.
   - Os três elementos dividem o mesmo "% elemental".
   - Escolher fogo, frio ou raio não muda nada, e por isso o efeito visual também não tem motivo para mudar.
3. **Velocidades pela metade.**
   - Existem velocidade de ataque, de movimento e recarga.
   - Não existe velocidade de uso das skills que não são ataque (0,5 s fixo).
   - O movimento base passa a velocidade de todos os monstros do Ato menos a Cria da Ruptura (3,6 contra 1,6–3,0).
4. **"Mais" fora do lugar.**
   - A regra do projeto (skill `arpg-balance`) diz que "mais" vem só de Votos, especializações e Insígnias.
   - Hoje a árvore só tem "aumentado" (ok) e não existe Voto. O lugar para os "mais" grandes (as pedras-chave)
     está vazio.
5. **Atributo de 5 em 5.** Cada ponto vale pouco e chegam 5 por nível (decidido: 1 ponto valendo 5×).
6. **Sem ponte item → skill.** Nenhum afixo mexe no rank, mas o rank 5 e o 10 são onde a skill muda.

### Regras do sistema consistente (valem para tudo o que vier)

1. **Quatro tipos de dano, cada um completo:**
   - fonte somada e aumento próprio (% físico, % fogo, % frio, % raio), além do % elemental e do % dano gerais;
   - resistência no monstro (físico: armadura ou redução);
   - doença: sangramento, queimadura, lentidão e congelamento, choque;
   - defesa na heroína;
   - cor e efeito na tela.
2. **Conversão soma, não troca:** o dano convertido usa os aumentos do tipo de origem **e** do de destino, e
   ganha a doença do destino.
3. **Ordem fixa de cálculo:** base e somado → conversão → aumentado (soma por grupo) → "mais" (multiplica) →
   crítico → resistência do alvo → variação. Todo stat novo diz em que passo entra.
4. **"Aumentado" vem de itens, árvore e atributos; "mais" só de skill (rank 5 e 10), Insígnia e Voto.**
5. **Família de velocidade:**
   - ataque (golpes), uso (skills que não são ataque), movimento, recarga e velocidade de projétil;
   - cada uma com base, teto e espaço de item de assinatura.
6. **Defesa em camadas, cada uma com fonte principal:**
   - esquiva (Destreza, botas e elmo);
   - bloqueio (escudo);
   - armadura (peito);
   - resistência (anéis e joias);
   - % dano reduzido (pedra-chave e buff).
7. **Todo stat tem fonte, efeito, lugar na ficha e retorno na tela.** Se não muda nada visível ou mensurável, não
   entra.
8. **Rank:** pontos até o teto do nível; "+rank" de item passa do teto (como "+skills" no Hero Siege) e pode cruzar
   os marcos 5 e 10.

## 2. Stats e afixos (o panorama inteiro)

### 2.1 O que existe

- **37 stats** no código (`STAT_KEYS`).
- **39 afixos sorteáveis** e implícitos por base.
- **Por raridade:** Comum 0 afixos; Encantado 1–3; Primoroso 3–5.
- **Tiers** por nível de item: 1, 8, 18, 30, 44.

| Família | Afixos hoje | Espaços |
| --- | --- | --- |
| Vida | vida, % vida, regeneração, roubo de vida | quase todos |
| Mana | mana, regeneração de mana | elmo, amuleto, anel, cinto, luvas, arma |
| Defesa | armadura, % armadura, esquiva, bloqueio | armaduras; bloqueio só escudo |
| Resistência | fogo, frio, raio, todas | quase todos |
| Dano somado | físico, fogo, frio, raio | arma (alto); anel, luvas, amuleto (baixo) |
| Dano aumentado | % físico, % elemental | arma, amuleto, luvas, anel |
| Velocidade | % ataque; % movimento (só botas, 5–25%) | arma, luvas, anel, amuleto; botas |
| Crítico | % chance, multiplicador | arma, amuleto, anel, elmo, luvas |
| Atributos | Força, Destreza, Inteligência, Vitalidade | quase todos |
| Utilidade | achado de item, de ouro, recarga, área, fúria por golpe | elmo, botas, amuleto, anel, cinto |

### 2.2 Problemas

1. **Movimento.**
   - Heroína a 3,6 casas/s, contra 1,6–2,6 dos monstros do Ato (só a Cria da Ruptura, 3,0, chega perto).
   - Bota até +25%.
   - No PoE a velocidade só sai de bota, de 10% a 35%, e é o afixo que mais se sente; no Torchlight Infinite os
     guias pedem velocidade de movimento "no equipamento e na árvore".
   - Com a base alta, a bota não faz diferença e a sala é atravessada rápido demais para o combate ser lido.
2. **Espaços sem identidade.**
   - Nas referências cada espaço tem assinatura: bota = movimento, luva = velocidade de ataque e dano somado ao
     ataque, elmo = vida e recarga, amuleto = "+skills" e multiplicador de crítico, anel = resistência e dano
     somado, cinto = vida e poção, arma = dano, crítico e velocidade, escudo = bloqueio e resistência.
   - Aqui as luvas aceitam 15 famílias e a bota não tem nada exclusivo além do movimento.
3. **Nenhum afixo mexe em skill.**
   - Hero Siege: "+1 a 3 em todas as skills" é o afixo mais buscado.
   - PoE: "+1 no nível das gemas" no amuleto, elmo e arma.
   - Torchlight 2: bônus de tier aos ranks 5, 10 e 15.
   - Aqui os ranks 5 e 10 já mudam a skill, então "+1 em todas as skills" faz o item cruzar esses marcos e mudar o
     jeito de jogar. É a ligação item→skill que falta.
4. **Elementos sem identidade.**
   - PoE: fogo queima, frio esfria e congela, raio choca (o alvo toma mais dano), físico sangra.
   - Hero Siege tem as mesmas ideias de dano ao longo do tempo e lentidão.
   - Aqui o elemento só muda qual resistência o monstro usa. Por isso as Insígnias de conversão só tiravam DPS:
     trocar físico por raio não ganha nada.
5. **Velocidade de conjuração.**
   - Hoje toda skill que não é ataque leva 0,5 s fixo: gritos, Pele de Ferro e supremas.
   - Ela só faz sentido quando houver skills de magia (classe conjuradora) ou se as skills de Fúria passarem a ter
     tempo de uso.
   - Proposta: criar o stat agora (velocidade de uso de skills que não são ataque) com peso baixo no Guerreiro;
     ele vira afixo comum na classe conjuradora. Não entra no sorteio do Guerreiro para não diluir o que importa.
6. **Faltam famílias que dão escolha ao idle:**
   - dano contra chefes e elites;
   - dano de área ou de projétil;
   - redução de dano recebido;
   - vida ao matar;
   - espinhos;
   - chance de atordoar;
   - cargas e cura da poção (cinto: o HUD já tem a poção);
   - duração de buff;
   - fúria por segundo.
7. **Os afixos de atributo (+3 a +32) perdem o sentido** com 1 ponto por nível valendo 5×: precisam ser
   reescalados junto (ver 6.1).

### 2.3 Proposta de afixos

| Espaço | Assinatura (peso alto) | Também |
| --- | --- | --- |
| Arma | dano físico e elemental somado, % físico, % ataque, % crítico | +rank da skill principal, roubo de vida |
| Luvas | % ataque, dano somado ao ataque | crítico multiplicador, fúria por golpe, atributo |
| Botas | **% movimento (10–30%, o afixo mais comum)** | vida, resistência, esquiva, atributo |
| Elmo | vida, recarga, **+1 rank de uma skill de buff/área** | crítico, resistência, armadura |
| Peito | vida, % vida, armadura | resistência, redução de dano |
| Cinto | vida, **carga e cura da poção** | resistência, armadura |
| Amuleto | **+1 em todas as skills (raro)**, multiplicador de crítico | % dano, atributo, achado |
| Anel | resistência, dano somado | % ataque, roubo de vida, achado |
| Escudo | bloqueio, resistência | vida, espinhos |

- **Base de movimento:**
  - 3,6 → 3,0 casas/s (ainda mais rápida que todo monstro do Ato menos a Cria da Ruptura);
  - bota até +30% (3,9 no máximo, parecido com a velocidade de hoje);
  - um nó da árvore com +% de movimento.
  - Medir o tempo de mapa antes e depois (meta 2–4 min).
- **Doenças por elemento**, com afixo e Insígnia que aumentam a chance:
  - fogo queima;
  - frio deixa lento e, acumulando, congela;
  - raio choca: +% de dano recebido;
  - físico sangra.

### 2.4 Feito em 2026-12-09 (com a wiki do Hero Siege)

- **Assinatura por espaço**, com teste de dados que exige que ela pese mais naquele espaço:

  | Espaço | Assinatura |
  | --- | --- |
  | botas | movimento |
  | luvas | velocidade de ataque, afixo próprio de peso 90 |
  | escudo | bloqueio |
  | cinto | cura da poção |
  | arma | +rank da skill principal |
  | amuleto | +rank em todas |
  | elmo | +rank nas skills de área |

  As luvas perderam mana, Inteligência, % físico, achado e roubo de vida.
- **"+rank"** passa do teto de rank do nível, até 10 + 3, e só vale em skill aprendida.
- **Famílias novas, cada uma com efeito no combate e teste:**
  - % de fogo, de frio e de raio;
  - chance de sangrar, queimar, chocar e congelar;
  - dano contra chefes;
  - % de dano recebido a menos (com teto de 40%; entra na vida efetiva);
  - vida a cada abate;
  - espinhos;
  - cura e cargas da poção;
  - velocidade de uso das skills que não são ataque (stat sem afixo por enquanto: entra com a classe conjuradora).
- **Ideias da wiki do Hero Siege aproveitadas:**
  - penetração por elemento (ignora a resistência do monstro);
  - dano contra inimigos com doença ("dano extra em monstros queimando");
  - % de experiência.
- **Do Hero Siege, para um passo próprio:**
  - **gatilhos**: "chance ao golpear, ao matar, ao ser atingido ou ao usar skill: lança X", que no idle é ótimo de ver;
  - **atributo especial** sorteado nas raridades altas e trocável por um item próprio (o Unholy Stat);
  - **runas** em engastes;
  - **conjuntos** de itens;
  - **custos em troca de bônus** no mesmo item (como os amuletos com desvantagem);
  - **raio de luz** (combina com as salas escuras);
  - golpe mortal e golpe esmagador (% da vida atual).
- **Fontes:**
  - [Hero Siege wiki: atributo especial](https://herosiege.wiki.gg/wiki/Unholy_Stat)
  - [Hero Siege wiki: amuletos](https://herosiege.wiki.gg/wiki/Charms)
  - [Hero Siege wiki: relíquias](https://herosiege.wiki.gg/wiki/Relics)
  - [Hero Siege wiki: anéis](https://herosiege.wiki.gg/wiki/Rings)
  - [Hero Siege wiki: engastáveis](https://herosiege.wiki.gg/wiki/Socketables)

## 3. As skills, uma a uma

Hoje cada skill tem rank 1–10, ganha ~7–10% por rank e muda de comportamento no rank 5 e no 10. O teto de rank
sobe com o nível (rank 1 + 1 a cada 4 níveis).

| Nossa skill | O que faz (rank 5 / 10) | Nas referências | O que falta aqui |
| --- | --- | --- | --- |
| **Golpe Cortante** (principal) | golpe num alvo; 3 alvos; projétil a cada 3 golpes | Cleave (PoE): arco em área desde o início. Rive (Last Epoch, citado como padrão): 3 golpes, o 3º mais forte. Torchlight: golpe básico com tiers que somam efeito | o 3º golpe forte do combo, que é legível e dá ritmo; uma escolha de caminho (área, sangria ou elemento) |
| **Golpe Pesado** (principal) | golpe lento e forte; respingo em área; execução abaixo de 12% | Heavy Strike e Boneshatter (PoE): atordoamento e onda de choque no alvo atordoado | atordoar e "quebrar" (onda quando atordoa): dá identidade de controle |
| **Redemoinho** (área) | gira em área; raio maior; puxa inimigos | Cyclone (PoE), Whirlwind (Hero Siege, Diablo) com redemoinhos que saem | redemoinhos que saem e escolha de elemento; rodar mais rápido com velocidade de ataque |
| **Fissura** (área) | onda no chão; rachadura que fica; 3 ondas | Earthquake e Sunder (PoE): tremor secundário; Seismic Slam (Diablo) | tremor que repete e o rastro de chão quebrado visível |
| **Grito de Guerra** (buff) | fúria e buff; +25 de fúria; dobra a duração | gritos do PoE 2 que fortalecem os próximos golpes; War Cry (Diablo) | "os próximos 3 golpes são mais fortes" (gatilho visível) |
| **Pele de Ferro** (buff) | defesa; aura de bloqueio; reflete | Determination e Molten Shell (PoE): escudo que explode | escudo que absorve e explode quando acaba |
| **Fúria Desencadeada** (suprema) | grande golpe; atordoa todos; tremores | Berserk (PoE), Wrath of the Berserker (Diablo) | modo frenesi com duração: o momento de "dopamina" |
| **Lâminas Espectrais** (suprema) | lâminas em volta; 8 lâminas; voltam | Blade Vortex e Spectral Throw (PoE) | lâminas que somam em vez de só disparar |

**Estrutura comparada:**

| | Skills por classe | Como a skill muda | Ligação com o item |
| --- | --- | --- | --- |
| Torchlight 2 | ~30 em 3 árvores | rank 1–15 com tiers a cada 5 pontos | atributos e afixos de dano |
| Hero Siege (temporada 10) | 2 árvores principais + subárvore por skill ativa | a subárvore "remodela como a skill funciona" | "+skills" |
| PoE 1 e 2 | gemas sem limite | gemas de suporte (no PoE 2, encaixes na própria gema) | nível de gema e afixos de skill |
| **Oathbrand** | 8 | rank 1–10, marcos 5 e 10, 2 Insígnias | nenhuma (só stats) |

**Conclusão:**
- 8 skills bastam para a Fase 1 de um idle.
- Mas cada skill precisa de **escolhas próprias**: uma subárvore curta, como a do Hero Siege, de 4 nós com 1
  escolha entre 2. Um exemplo do Golpe Cortante: "Corte Largo (+2 alvos) ou Sangria (sangra)" e depois "Lâmina de
  Brasa (vira fogo e queima) ou Lâmina de Gelo (vira frio e deixa lento)".
- E cada escolha **muda o efeito na tela**: crescente vermelho de brasa ou azul de gelo, rastro de sangue.
- **As Insígnias passam a ser a terceira camada** (como as gemas de suporte do PoE): uma escolha de 2 encaixes por
  skill, com a descrição e o ganho na tela.

### 3.1 Proposta de subárvore por skill (para revisão)

- **Como funciona:**
  - Cada skill ganha 4 marcos de rank (2, 4, 6 e 8) além dos de hoje (5 e 10).
  - Os marcos 4 e 8 são **escolha entre 2** e não custam ponto (como os tiers do Torchlight, mas com escolha, como
    o Last Epoch e as subárvores do Hero Siege).
  - Trocar a escolha é de graça fora do mapa.
  - Toda escolha muda algo **visível**: alvo, forma, elemento ou doença.
- **No idle**, a IA usa a skill do mesmo jeito; quem decide é o jogador, na janela de Skills.
- **Elementos:** as escolhas com elemento usam as doenças e a conversão que soma (passo 2).

| Skill | Rank 2 | Rank 4 (escolha) | Rank 6 | Rank 8 (escolha) |
| --- | --- | --- | --- | --- |
| Golpe Cortante | +10% de crítico na skill | **Corte Largo** (+2 alvos em arco) ou **Sangria** (+40% de chance de sangrar) | **Ritmo**: o 3º golpe seguido dá +60% de dano | **Lâmina de Brasa** (50% vira fogo e queima mais; crescente vermelho) ou **Lâmina de Gelo** (50% vira frio e congela mais; crescente azul) |
| Golpe Pesado | +15% de chance de atordoar | **Esmagar** (onda de choque em volta do alvo atordoado) ou **Quebra-Armadura** (o alvo toma +15% de dano físico por 4 s) | +20% de dano contra chefes nesta skill | **Martelo do Trovão** (vira raio e o choque é garantido; relâmpago no impacto) ou **Abalo** (deixa uma fenda que queima o chão por 3 s) |
| Redemoinho | +15% de velocidade de giro | **Tornado** (solta 2 redemoinhos que andam sozinhos) ou **Giro Sangrento** (+1% de roubo de vida nesta skill) | +20% de área | **Ciclone de Brasa** (fogo; rastro que queima) ou **Nevasca** (frio; tudo em volta fica lento) |
| Fissura | +1 casa de alcance da onda (2 ondas de saída ficaram fortes demais no simulador) | **Rachadura Larga** (fenda 50% mais larga) ou **Tremor** (atordoa por 0,5 s quem a onda pega) | a fenda dura +50% | **Fissura de Lava** (fogo; a fenda queima) ou **Fissura de Gelo** (frio; a fenda congela quem para nela) |
| Grito de Guerra | +20% de duração | **Grito de Batalha** (os próximos 3 golpes dão +50%) ou **Grito Intimidador** (os monstros em volta dão −20% de dano) | +15 de Fúria ao gritar | **Grito do Sangue** (todos em volta sangram) ou **Grito do Trovão** (todos em volta ficam chocados) |
| Pele de Ferro | +10% de bloqueio no buff | **Casca de Espinhos** (espinhos ×3 durante o buff) ou **Pele de Pedra** (+15% de dano reduzido) | +2 s de duração | **Explosão de Ferro** (ao acabar, explode e causa dano em área) ou **Pele Gelada** (quem bate em você fica lento) |
| Fúria Desencadeada | +20% de dano | **Frenesi** (+30% de velocidade de ataque por 5 s depois) ou **Fúria Imortal** (não cai abaixo de 1 de vida por 3 s) | os tremores dão +30% de dano | **Inferno** (fogo; o chão queima em volta) ou **Tempestade** (raio; descargas em 5 inimigos) |
| Lâminas Espectrais | +2 lâminas | **Lâminas Afiadas** (as lâminas fazem sangrar) ou **Lâminas Velozes** (+40% de velocidade das lâminas) | as lâminas atravessam +1 inimigo | **Lâminas de Gelo** (frio; deixam lento) ou **Lâminas de Raio** (raio; chocam e pulam para outro alvo) |

- **Na tela de Skills:**
  - ícones para os 4 marcos, com a linha acesa até o rank atual;
  - as escolhas como dois medalhões lado a lado;
  - a dica mostra "agora" e "no próximo marco", como no Hero Siege;
  - as Insígnias como os 2 encaixes de cada skill, com o efeito e o ganho escritos.

## 4. Árvore da Brasa (passivas)

- **Hoje:**
  - 12 nós em 4 faixas por pontos gastos (0, 5, 12, 22);
  - todos são "+X% de um stat" (Força Bruta +6% físico, Couro Grosso +5% vida…);
  - só o Veterano é diferente (+20% de dano com fúria);
  - nenhum nó muda o jeito de jogar e nenhum é ilustrado.
- **Nas referências:**
  - PoE: nós pequenos de stat ligam os notáveis (ganho grande, com nome e arte) e as pedras-chave (regra nova com
    custo, como "nunca erra, nunca dá crítico"); o caminho aceso mostra a progressão;
  - Torchlight 2: os passivos ficam dentro das 3 árvores temáticas da classe, junto das skills;
  - Hero Siege: árvores temáticas com ícones e ligações.
- **Proposta:**
  - **3 ramos temáticos** do Guerreiro: Sangue (vida, roubo e sangria), Ferro (armadura, bloqueio e espinhos) e
    Brasa (Fúria, crítico e fogo).
  - Cada ramo tem nós pequenos, 2 notáveis e 1 Voto (pedra-chave com custo). Exemplos de Voto:
    - Sangue: "Sede Sem Fim", roubo de vida dobrado e sem regeneração;
    - Ferro: "Muralha", +40% de bloqueio e −15% de movimento;
    - Brasa: "Fúria Sem Freio", a Fúria não cai e o dano escala com ela, mas a vida máxima cai 20%.
  - Ilustração: ícone em cada nó, linhas que acendem e notável com moldura de bronze (plano visual em
    `docs/revisao-telas.md`).

## 5. Efeitos

### 5.1 Da heroína

- **Hoje:**
  - `cast` diz só qual skill, a posição e o tamanho; o efeito não sabe o rank, a Insígnia nem o elemento;
  - o projétil do Golpe Cortante é sempre ciano;
  - o número de dano muda de cor pelo elemento, mas o golpe não.
- **Referências:**
  - no PoE o mesmo golpe muda de cor e de partícula com a conversão (frio deixa rastro de gelo);
  - no Last Epoch, citado como padrão, nós da árvore da skill trocam o visual;
  - o Hero Siege põe redemoinhos e ondas extras quando a subárvore pede.
- **Proposta:**
  - o `cast` passa a levar o elemento dominante, o rank (1–4, 5–9, 10) e as escolhas da subárvore;
  - o efeito escolhe a arte: crescente de brasa, de gelo, de raio ou de sangue;
  - o tamanho e a quantidade crescem nos marcos (rank 5 com rastro, rank 10 com eco);
  - as doenças aparecem no monstro: chama, geada, faíscas ou gotas.

### 5.2 Dos monstros

| Hoje | Proposta |
| --- | --- |
| o golpe corpo a corpo só tem a animação do sprite | rastro do golpe na cor do tipo (osso, ferro, gelo) e brilho na preparação, que avisa o golpe |
| projétil = a mesma bolinha tingida | projétil por tipo: bola de fogo do Diabrete, lança de gelo da Aparição, estilhaço da Castelã |
| aviso do chefe = disco e anel genéricos | aviso com a arte do golpe: rachadura de gelo da Castelã, correntes do Carcereiro |
| morte = estouro de partículas pela cor do tipo | morte própria por tipo: osso que se desmonta, armadura que cai, gelo que estilhaça (já há na animação; somar partículas da cor) |
| raro e elite = disco tingido no chão | ícone ou cor do afixo do raro (veloz, em chamas, blindado, frenético) e aura com a cor do afixo |
| afixos de raro: 4 (veloz, em chamas, blindado, frenético) | mais afixos com efeito visível: explode ao morrer, gelado, vampiro, invoca, escudo |

## 6. Mudanças já aprovadas

### 6.1 Pontos por nível

- **A mudança:**
  - 1 ponto de atributo por nível em vez de 5, e cada ponto vale 5× (Força: +10 de vida e +2,5% de dano físico);
  - os atributos iniciais caem de 15/10/5/10 para 3/2/1/2;
  - os afixos de atributo caem pela mesma razão.
- **O que fica igual:** a soma do herói é a mesma no mesmo nível, e o primeiro nível chega com 1 ponto de atributo
  e 1 de skill.
- **Saves antigos:** a migração devolve os pontos (atributos voltam ao início e os pontos livres = nível − 1).

### 6.2 Movimento

- Base de 3,6 para 3,0 casas/s; bota de 5–25% para 10–30%; botas de couro com +5% de movimento implícito.
- Medir o tempo de mapa e as mortes no simulador antes e depois.

## 7. Ordem de trabalho

1. [x] Pontos por nível e movimento (feito em 2026-12-09; simulador dentro das metas antes e depois).
2. [x] Doenças por elemento, resistência dos monstros e conversão que soma (feito em 2026-12-09; afixos de chance e de % por elemento ficam para o passo 3).
3. [x] Afixos por espaço com assinatura, "+rank em skills" e as famílias que faltam (feito em 2026-12-09, ver 2.4).
4. [x] Marcos por skill (2, 4, 6 e 8 com escolhas) e a janela de Skills nova com abas, vagas em cartão, trilha de marcos, explicação de cada vaga (o que é Área, Buff, Aura e Suprema, quando a IA usa e quanto custa) e Insígnias com descrição e ganho (feito em 2026-12-09). Ícones próprios dos marcos ainda são losangos na cor do elemento: a arte fica para depois.
5. [~] Efeitos: o golpe da heroína é tingido pelo elemento e o Terceiro Golpe sai maior; os monstros têm projétil por elemento, runas no aviso, garra e corte, gelo e golpes especiais com aviso (feito em 2026-12-09). Falta: o efeito crescer por rank e o raro mostrar o afixo.
6. [~] Árvore da Brasa em 3 ramos com notáveis (feito em 2026-12-09: Sangue, Ferro e Fúria, 20 talentos, 6 notáveis). Falta: os Votos, que o design deixa para depois do nível 100.

## Fontes

- [poedb: velocidade de movimento das botas (PoE)](https://poedb.tw/Movement_speed)
- [Sportskeeda: velocidade de movimento no PoE 2](https://www.sportskeeda.com/mmo/path-exile-2-increase-movement-speed-faster)
- [Hero Siege wiki: espadas (afixos de velocidade e "+skills")](https://herosiege.wiki.gg/wiki/Swords)
- [Hero Siege na Steam (árvores e subárvores por skill)](https://store.steampowered.com/app/269210)
- [Mobalytics: mudanças da temporada 10 do Hero Siege](https://mobalytics.gg/gamebase/guides/hero-siege-season-10-changes)
- [Mobalytics: sistema de gemas do PoE 2](https://mobalytics.gg/poe-2/guides/skill-gem-system)
- [Expert Game Reviews: tiers de skill do Torchlight 2](https://expertgamereviews.com/torchlight-2-best-builds-complete-guide/amp/)
- [PC Gamer: Berserker do Torchlight 2](https://www.pcgamer.com/torchlight-2-berserker-build-guide)
- [Maxroll: skills do Torchlight Infinite](https://maxroll.gg/torchlight-infinite/getting-started/skill-system-overview)
- [Gfinity: Erika no Torchlight Infinite (movimento no equipamento e na árvore)](https://www.gfinityesports.com/guides/torchlight-infinite-erika)
- [Last Epoch: design de skills (visual como nó da árvore)](https://forum.lastepoch.com/t/making-last-epoch-skill-design/78179)
- [Last Epoch: atualização do Rive](https://forum.lastepoch.com/t/skill-updates-coming-in-convergence/52242)
