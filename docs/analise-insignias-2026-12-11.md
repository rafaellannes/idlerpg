# Análise das Insígnias (2026-12-11)

Pedido do usuário: "Faça uma análise no esquema de insígnias, tá meio confuso ainda" e "Adicionar efeito nas insígnias também".
Base: master `b1cbd42` (`src/data/insignias.json`, `src/sim/skills.ts`, `src/sim/game.ts`, `src/ui/panels/skillScreen.tsx`,
`src/i18n/pt-BR.json`, `src/data/economy.json`).

## Como funciona hoje

- **17 Insígnias**, de três tipos misturados:

  | Tipo | Quantas | Quais | Nome |
  | --- | --- | --- | --- |
  | Modificam números | 10 | Brutalidade, Vastidão, Sangramento, Corrente, Pressa, Ritmo, Carrasco, Impacto, Vampiro, Constância | "Insígnia da/do X" |
  | Convertem o elemento | 3 | Trovão, Brasa, Inverno | "Insígnia da/do X" |
  | Gatilhos (fazem algo acontecer) | 4 | Fagulha, Estilhaço, Rescaldo, Estopim | Nome solto |

- **Encaixe:** 2 encaixes por skill, na tela de Skills. A Insígnia pertence à skill, não ao item.
- **Regra de encaixe:** a Insígnia precisa combinar com as tags da skill (`insigniaFits`).
- **Como se ganha:** são cinco caminhos, todos sorteados entre as 17, exceto o presente:
  - **Drop:** 0,15% por monstro. Estimo 2–5 por hora, mas não medi.
  - **Mercador:** uma aleatória por 2.500 de ouro.
  - **Troca no Mercador:** 3 iguais por 1 à escolha.
  - **Troca automática** da "Lista de compras", nas Opções.
  - **Presente:** o Estopim, pela 1ª vitória no Salão.
- **Na tela:** os 2 encaixes e uma sacola de gemas. O encaixe é por duplo clique, arrasto ou Enter. Um "▲" marca a gema que aumenta o DPS.

## O que confunde (com evidência)

1. **Três coisas diferentes com o mesmo nome e a mesma cara.** Uma Insígnia que muda um número (+30% físico) e uma que faz
   o monstro explodir aparecem iguais na sacola. Os nomes também não seguem regra: 13 são "Insígnia da/do X" e os 4 gatilhos
   têm nome solto (`pt-BR.json`, `ins.*`). O jogador não sabe o que esperar de uma Insígnia nova.
2. **A regra de tags é invisível e quase não filtra.** Cruzando os dados:

   | Skills | Insígnias que cabem |
   | --- | --- |
   | Toda skill de ataque | 14 a 16 das 17 |
   | Buffs (Grito, Febre, Despertar) | Só 2 (Ritmo e Constância) |
   | Aura (Pele de Ferro) | Nenhuma |

   O erro "Essa Insígnia não combina com as tags da skill" fala de tags que a tela nunca mostra. As únicas regras reais são
   quatro: só área (Vastidão), só com recarga (Ritmo), só corpo a corpo (Impacto) e só buff (Constância).
3. **Dependências escondidas.**
   - **Fagulha** só age "ao chocar". O Guerreiro não choca sem o Trovão, que dá 10% de chance. Sozinha, ela não faz nada, e a tela não avisa.
   - **Estilhaço** depende de crítico.
   - Duas conversões de elementos diferentes na mesma skill: vale a maior, em silêncio (`skills.ts`, `mergeConvert`).
4. **O "▲" engana.**
   - **O que ele mede:** o ganho vem de `mainDps`, que conta só o golpe num alvo, mais sangramento, queimadura e choque.
   - **O que ele ignora:** área, alvos extras, gatilhos, atordoar, roubo de vida e recarga.
   - **Consequência:** Estopim, Vastidão, Corrente, Rescaldo, Estilhaço, Impacto, Vampiro e Ritmo nunca ganham "▲", embora sejam as melhores para limpar o mapa.
   - **Pior caso:** o presente do tutorial é o Estopim, que a própria tela mostra como se não ajudasse.
5. **Ganhar é disperso e muito sorteado.** São cinco caminhos em três telas (arena, Mercador, Opções), sempre sorteando entre 17.
   Com 2–5 por hora, ter a que se quer depende da troca 3→1, que pede 3 iguais. É raro no começo.
6. **Sem efeito na tela.** Só os 4 gatilhos (desenhos da F3) e a cor das conversões aparecem na arena. Brutalidade, Pressa,
   Vampiro, Carrasco, Corrente e Vastidão não deixam marca visível. Encaixar uma Insígnia não muda nada que se veja,
   e o jogador não sente que a skill mudou.

## Proposta

### A. Três famílias com nome, forma e cor

| Família | O que faz | Insígnias | Forma da gema |
| --- | --- | --- | --- |
| **Força** | muda números da skill | Brutalidade, Vastidão, Sangramento, Corrente, Pressa, Ritmo, Carrasco, Impacto, Vampiro, Constância | losango |
| **Elemento** | troca o tipo do dano e dá o estado | Trovão, Brasa, Inverno (só uma por skill; a segunda pede trocar) | círculo na cor do elemento |
| **Gatilho** | faz algo acontecer (explodir, raio, estilhaços, brasas) | Estopim, Fagulha, Estilhaço, Rescaldo | estrela de 4 pontas em brasa |

- Todos os nomes passam a seguir "Insígnia do/da X" (Insígnia do Estopim, da Fagulha, do Estilhaço, do Rescaldo).
- Na sacola, as gemas ficam agrupadas por família, com o nome da família como título.

### B. Regras em palavras, sem "tags"

- Uma gema que não cabe fica apagada, com o motivo em palavras: "só skills de área", "só skills com recarga",
  "só corpo a corpo", "só buffs".
- O worker manda o motivo pronto.
- A aura (Pele de Ferro) mostra "Auras não recebem Insígnias" no lugar dos encaixes.

### C. Dependências à vista

- A carta da Fagulha diz "Precisa de choque: esta skill choca 0%". Com o Trovão encaixado, diz "choca 10%".
- O Estilhaço mostra a chance de crítico atual.
- Ao pôr um segundo elemento, a tela confirma: "Trocar Brasa por Inverno?". Hoje vale a maior, em silêncio.
- Tudo calculado no worker.

### D. Prévia "e se" honesta

O worker calcula, para cada gema, três números contra a skill como está:

| Número | O que conta |
| --- | --- |
| **Dano no alvo** | o que o "▲" mede hoje |
| **Limpeza** | dano por segundo no grupo: área, alvos e gatilhos médios |
| **Defesa** | vida roubada, atordoamento |

- O "▲" aparece quando qualquer um dos três sobe, com o ícone do que sobe.
- Assim o Estopim passa a mostrar "+X% limpeza".

### E. Ganhar com escolha, em um lugar só

- Drop continua sorteado, para manter a surpresa.
- O Mercador ganha uma prateleira de Insígnias: 3 ofertas que mudam a cada mapa, e o jogador escolhe uma. Isso substitui a "aleatória por 2.500".
- A troca 3→1 fica na mesma prateleira.
- A troca automática continua nas Opções.
- A primeira de cada família vem garantida cedo:
  - o Estopim no Salão, como já é;
  - uma de Força no 1º chefe da campanha;
  - uma de Elemento no Pátio.
- Assim o jogador vê as três famílias na 1ª hora.

### F. Efeito na tela para cada Insígnia (pedido do usuário)

Regra de escala: o efeito de Insígnia fica menor que o fim de cadeia e que os Votos (comum < Insígnia < cadeia < Voto). Ele
aparece em cima do golpe da skill, não em cima da heroína, com alfa ≤ 0,55 sobre ela (skill `game-feel`).

| Insígnia | Efeito |
| --- | --- |
| Brutalidade | estrela de impacto maior e mais escura, faíscas vermelho-escuras, 1 px a mais de recuo |
| Vastidão | borda de runas violeta no anel da área |
| Sangramento | gotas no golpe; números do sangramento em vermelho-escuro |
| Trovão, Brasa, Inverno | o golpe inteiro troca de cor (branco-azulado, laranja, ciano), mais o estado no monstro |
| Corrente | linha curta de luz até o alvo extra |
| Pressa | rastro (imagem fantasma) no golpe da heroína |
| Ritmo | o ícone da skill no HUD pisca quando a recarga volta |
| Carrasco | marca de caveira pequena sobre quem está abaixo de 35%; o golpe que executa ganha um corte vermelho |
| Impacto | anel de choque no chão quando atordoa (a estrela girando já existe) |
| Vampiro | partículas vermelhas indo do alvo até a heroína |
| Constância | anel do buff com marcas de tempo que se apagam |
| Estopim, Fagulha, Estilhaço, Rescaldo | já têm desenho (F3 partes 6 e 7); ganham a cor da família (brasa) |

- **Momento do encaixe:**
  - na tela, a gema voa para o encaixe e o ícone da skill pulsa na cor da família;
  - na arena, o próximo golpe da skill sai com um brilho de runas único, que mostra que mudou;
  - o som de encaixe já existe.
- **Na Crônica, uma linha:** "Estopim encaixado no Redemoinho".

## Quem faz (se aprovado)

| Parte | Frente |
| --- | --- |
| A, B, C, D: regras e prévia no worker | uma frente nova da simulação (dona de `skills.ts` depois da F11) |
| A, B, C, D, E: tela | F10, pelo esqueleto que eu monto primeiro (seção Insígnias da tela de Skills e prateleira do Mercador) |
| E: prateleira e garantias | F1 (economia) |
| F: efeitos | F3b, junto dos Votos, com vitrine |
| F: gemas por família (3 formas × cores), se o ícone atual não servir | F8 (arte) |

Número que muda: preço e ritmo das ofertas do Mercador, medidos com `npm run personas` (a 1ª hora tem de mostrar as 3 famílias).
