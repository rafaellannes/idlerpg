# Variedade de skills do Guerreiro (2026-12-10)

Pedido do usuário: "Tá faltando variedade de skills também, hoje só tem 2 praticamente". Proposta aprovada ("Pode
implementar"), com dois pedidos juntos: respec das skills e troca livre para experimentar; no fim, revisar os efeitos
de todas as skills.

## O que estava errado

- 8 skills, 2 por vaga; buff só com 5 pontos gastos e suprema com 12. O preset gastava antes em talentos, então na
  primeira hora (nível ~12) o herói usava só Golpe Cortante e Redemoinho, e as vagas de buff e suprema ficavam vazias.

## Referências (wikis lidas no navegador embutido)

- **Last Epoch, Sentinela** ([wiki](https://lastepoch.fandom.com/wiki/Sentinel)): 6 skills diferentes até o nível 8
  (nível 1 golpe que prepara o revide, 2 giro andando, 3 martelo arremessado, 4 avanço até o inimigo, 6 o 3º golpe em
  círculo, 8 golpe de escudo que fica mais forte com o bloqueio); 5 vagas na barra.
- **Path of Exile 1** ([wiki](https://www.poewiki.net/wiki/Quest_reward), [Maxroll](https://maxroll.gg/poe/build-guides/marauder-leveling-build-guide)):
  cada chefe do Ato 1 dá uma escolha entre 3 e 6 skills; o guerreiro tem 3 ativas no nível 4 e 4 ou mais no 8.
- **Path of Exile 2** ([PCGamesN](https://www.pcgamesn.com/path-of-exile-2/warrior)): as gemas do tier 1 já trazem 3
  golpes diferentes; depois grito que fortalece os próximos golpes, investida com escudo, totem e salto.
- **Hero Siege, Viking** ([wiki](https://herosiege.fandom.com/wiki/Viking)): árvores de escudo e de berserker com
  skills em fileiras por nível (1, 12, 24, 36, 48): golpe de escudo, investida, grito que provoca, agarrar e arremessar.
- **Torchlight Infinite** ([Gfinity](https://www.gfinityesports.com/article/torchlight-infinite-rehan-build)): golpe de
  fogo, buffs de sangue e de fúria, aura de maldição, salto.
- **Ashensfall** (idle, só alerta): a barra abre nos níveis 1, 8, 18 e 30 e usa "Investida", "Estandarte", "Martelo do
  Juízo". Não copiamos nem o ritmo nem os nomes (nomes novos conferidos em `art/raw/ref/ashens-wiki/`).

## O que entrou

| Vaga | Skills (a nova em negrito) | Mecânica que a nova traz |
| --- | --- | --- |
| Principal | Golpe Cortante, Golpe Pesado, **Revide** | golpe com escudo que arma a guarda: o próximo golpe recebido sai mais fraco e é revidado; o bloqueio vira dano |
| Área | Redemoinho, Fissura, **Salto Brutal** | pula num grupo longe (a IA usa quando nada está perto) e bate no chão ao cair; não leva golpe no ar |
| Buff | Grito de Guerra, Pele de Ferro, **Febre de Sangue** | cada abate soma um acúmulo de velocidade e dano e estica a duração; pagar vida é escolha do rank 4 (Pacto) |
| Suprema | Fúria Desencadeada, Lâminas Espectrais, **Marca Desperta** | transformação por alguns segundos: parte do dano vira fogo (ou raio, no rank 8), e explode ao acabar |

- **Vagas por marco** (`classes.json → slotUnlock`): principal no começo, área no nível 2, buff ao vencer o Pátio,
  suprema ao chegar ao Salão. Ao abrir, as 3 skills da vaga chegam no rank 1 de graça e a do preset entra na barra,
  com aviso. Os pontos só sobem ranks (`src/sim/slots.ts`).
- **Respec e troca**: trocar a skill da vaga é grátis; o "−" da janela de Skills devolve 1 rank comprado (comando
  `refundSkill`), sem custo, desde que nenhum talento fique sem os pontos que a faixa dele pede. O reset da árvore
  continua (custa ouro depois do primeiro) e agora mantém o rank grátis e a barra.
- **Save versão 9**: abre as vagas pelo progresso e devolve os pontos que tinham pago o rank 1.

## Medições

Personas (8 sementes, 1ª hora, limite da versão):

| | Antes | Depois |
| --- | --- | --- |
| Skills diferentes usadas | 2 | 4 (8/8), a 4ª aos 18–19 min |
| Pátio | 8–9 min | 9 min |
| Campanha da versão | 27 min | 26–28 min |
| Mortes por hora | 0,6–1,4 | 0,4–0,5 |
| Nível aos 60 min | 11,8–12,3 | 12,6–13,5 |

Simulador 10 h (bot, sementes 1 e 3, jogo inteiro): mapa 110–163 s (antes 99–172), chefe 36–64 s (antes 31–66),
nível 30 em 4,2–5,6 h (antes 3,4–6,9 h). Modo versão: o Redemoinho de Sangue sobe de nível mais rápido que antes
(nível 30 em 2,9–3,5 h contra 4,1 h); fica como pendência.

O que mudou no caminho (medido antes de mexer):
- **Febre pagando vida** como base matava o herói idle no Salão (8–13 mortes em 6 sementes, contra 3 com o Grito; sem o
  custo, igual ao Grito). Virou acúmulo por abate; o custo de vida ficou no marco do rank 4.
- **Revide** rearmava a cada golpe (guarda quase permanente): ganhou recarga de 3 s depois de revidar.
- **Suprema "ao vencer 1 mapa do Salão"** só abria no fim da campanha (o 1º mapa do Salão tinha o chefe): virou "ao
  chegar ao Salão".
- **Chefe do Salão no 3º mapa** (como o do Pátio, no 5º): sem as mortes, a campanha caía para 21 min; a vida da Castelã
  não mexia nisso (sala do chefe já em 51–120 s).
- **Vida dos monstros +12%** (`monsters.json → scaling.hpBase` 10 → 11,2): com buff e suprema cedo, mapas e níveis
  ficavam 10–25% mais rápidos que antes.

## Efeitos (revisão das 12 skills na vitrine)

- Novas: arco do Salto (sombra fica no chão), onda e pedras na queda; escudada com clarão e revide em arco largo
  (anel no rank 5); ondas rubras, rubor e estouro de sangue na Febre; coluna e aro de brasa na Marca, com explosão no fim.
- Antigas: os redemoinhos soltos do Tornado e o corte voador do Golpe Cortante usavam a mesma barra azul das Lâminas;
  agora cada projétil tem a sua arte e a cor do elemento. Os crescentes do Redemoinho por cima da heroína baixaram
  para alfa 0,5 (ela continua achável no giro).
- Pendente: a lâmina das Lâminas Espectrais ainda é desenhada por código (marcador provisório); pede arte no FLUX.
- Leitura geral: a heroína não cresce na Marca (escala fracionada borra o pixel; a forma aparece pela luz e pelo aro).
