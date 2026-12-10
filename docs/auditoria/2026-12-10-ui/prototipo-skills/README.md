# Esqueleto da tela de Skills

Pedido do usuário (2026-12-10): "Sim, monta o esqueleto de Skills", depois de aprovar Equipamento e Atributos.

- Abrir: `skills.html` (dois cliques; tudo embutido). O trilho leva ao Equipamento e aos Atributos.
- Montar de novo: `node docs/auditoria/2026-12-10-ui/montar-prototipo.cjs prototipo-skills skills.html`.
- Os nomes, textos dos marcos, escolhas e Insígnias são os do jogo (`classes.json`, `insignias.json`, `pt-BR.json`). Os
  números de dano e o estado da heroína (nível 34, ranks, Insígnias guardadas) são de mentira.
- Referências: barra de skills embaixo, como nos ARPGs de ação (Diablo, Torchlight); a árvore por skill do Last Epoch
  virou uma trilha de 10 ranks; os encaixes de suporte do PoE viraram os 2 encaixes de Insígnia.

## O que a tela faz

- **Barra:** as 4 vagas (Principal, Área, Buff/Aura, Suprema), grandes como a barra de skills de um jogo, com o rank e
  as 2 Insígnias de cada uma. A vaga com ponto para gastar mostra uma brasa. Clicar numa vaga mostra a skill dela.
- **Skill em foco:** ícone grande, nome, rank (com o que vem dos itens) e como a heroína usa (recarga, mana, quantos
  inimigos), em ícones com número. Ao trocar de skill, a heroína dá o golpe.
- **Opções da vaga:** as 3 skills da vaga ficam no canto, com a que está na barra marcada ("na barra"). Clique numa
  para ver. Vendo uma skill fora da barra, o botão "Pôr na barra" (com "sai Redemoinho" ao lado) faz a troca; dois
  cliques na opção ou arrastar até a vaga também trocam. Uma skill não aprendida mostra "Aprender com 1 ponto".
  Passar o mouse numa opção mostra, nos três números, o que muda com a troca. (Ajuste depois do pedido do usuário:
  "não ficou muito claro como troco as skills".)
- **Redistribuir:** a ampulheta ao lado do poço devolve todos os pontos da árvore (skills e talentos), com confirmação de jogo (1 grátis por
  Era, depois ouro; as skills da barra ficam no rank 1, como em `Game.resetTree`, e as Insígnias voltam para a sacola). O botão direito numa marca devolve só o último ponto posto.
  (Ajuste pelo mesmo pedido: "como eu redistribuo os pontos".)
- **Trilha de ranks:** 10 marcas na linha. Laranja são os seus pontos, azul o que vem dos itens. A próxima marca pulsa:
  clique (ou no ícone grande) e uma brasa voa até ela. O botão direito devolve o ponto que você acabou de pôr. Uma
  linha tracejada marca o rank máximo do nível; depois dela, a carta diz em que nível abre.
- **Marcos:** medalhões com o glifo do efeito nos ranks 2, 4, 5, 6, 8 e 10. Nos ranks 4 e 8, a trilha abre em dois
  medalhões (em cima e embaixo); o escolhido fica aceso. Uma escolha que ainda falta pulsa em dourado, e um clique
  troca.
- **Insígnias:** 2 encaixes e, ao lado, só as Insígnias guardadas que cabem nesta skill. A seta verde marca as que
  aumentam o dano. Arrastar ou dar dois cliques encaixa; o botão direito tira e guarda. Passar o mouse mostra a prévia
  nos três números.
- 41 palavras visíveis (a 1ª análise media a janela de Skills com 45 controles); só Jacquard 12, Alegreya SC e
  Alegreya. Cabe em 1366×768 e em 1440×900.

## O que o worker precisa mandar (a tela não calcula nada)

- Prévia de +1 rank por skill (dano, vida, defesa), como `TreeEntryView.preview`; hoje o `SkillView` não tem.
- Prévia de trocar a skill da vaga por outra (o mesmo formato).
- O nível em que o rank máximo sobe (`skillRankCap.perLevels`), para a marca trancada dizer quando abre.
- O resto já existe: `rank`, `rankWithItems`, `cap`, `canRankUp`, `canRefund`, `milestones` com `params` e escolha,
  `insignias`, `insigniaOptions` com `gain`, `use`.

## O que sai desta tela

- **Talentos** ganha um esqueleto próprio (próxima tela da fila).
- **IA do herói:** proposta para os próximos esqueletos.
  - A configuração das poções vai para o cinto, no Equipamento, porque as poções ficam nas vagas do cinto desde a F4.
  - As regras de uso de cada skill vão para os ícones de uso da própria skill: clicar em "3+" muda quantos inimigos
    precisam estar perto.

## Achado no caminho (não é desta tela)

- A Insígnia do Trovão mostra "{more_light}" no texto: `ins.conv_light.desc` pede `more_light`, mas
  `insignias.json` não tem `more.light` (Brasa e Inverno têm `more` de 10%). Repassado à F4.

## Provisório

- As Insígnias não têm arte: aqui são losangos com o glifo do efeito.
- O ícone de mana é o globo da HUD (`ui/globo`).
- O corte do golpe é o `fx/slash` da arena, igual para todas as skills; no jogo, cada skill teria o seu efeito.
