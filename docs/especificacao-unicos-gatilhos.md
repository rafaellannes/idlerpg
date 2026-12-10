# Especificação: sistema de gatilhos e itens únicos (frente F2, 2026-12-10)

Frente F2 do `docs/QUADRO.md`. Pedido: especificar os itens "únicos" (uma camada a mais de poder por build, com
mecânica própria, como os do PoE 2) e o sistema de gatilhos que eles usam. A ordem decidida pela coordenação é:
1. esta especificação;
2. os gatilhos, na frente de combate (F4);
3. os únicos, na frente de itens (F5).

**Só documento.** Nada em `src/`, `tests/` ou `src/data` foi alterado.

Base:
- branch `claude/f2-spec-unicos-da7a14`, sobre `d2cca5d`;
- o trabalho ainda sem commit da sessão de skills na pasta principal (Revide, Salto Brutal, Febre de Sangue e Marca
  Desperta), lido sem editar. As linhas citadas de `src/sim/combat.ts` são as da pasta principal com esse trabalho;
  conferir de novo depois que ele entrar no `master`.

Evidência que motiva:
- **S3**: nada dispara nada (cadeia de profundidade 0); Insígnias paradas.
- **D9**: o drop "melhor que o equipado" cai de 1,5 para 0,12–0,23 por mapa; o Primoroso cai ~8 por hora; não há item
  de caça.
- Ver `docs/auditoria/2026-12-10-diversao/DIVERSAO.md` e `ADENDO-unicos-loja-pocoes.md`, seção 1.

## Decisões

Todas tomadas pelo usuário (repassadas pela coordenação em 2026-12-10):
1. **Nome da raridade: Abrasado**, concordando com a peça (Abrasado, Abrasada, Abrasadas). EN: *Emberwrought*
   (seção 2.1).
2. **Os únicos entram na Fase 1**, na versão atual: 8 Abrasados do Guerreiro, zonas 1–2, Círculos I–X e o Covil da
   Ruptura (3.0).
3. **A aposta com ouro no Mercador foi aprovada** e está sendo feita na F1. A parte do Abrasado na aposta está em 3.11.
4. **Polimento em Abrasado: sim.** O Óleo rerrola os percentis dos modificadores fixos, como o Orbe Divino do PoE 2 nos
   únicos. É mais um destino para o Óleo parado (D3).
5. **Um 7º efeito, `grant`: sim** (dar poção, Fúria ou cura, sem dano). Fica fora da lista pedida, mas sem ele o cinto
   da poção (resposta ao P1: 77–91% das mortes acontecem com o frasco vazio) não cabe no formato. Ele nunca encadeia
   (coeficiente 0).
6. **A aposta dá o Abrasado do espaço apostado; os do Arauto só depois de achados.** Assim a caça ao Covil continua
   valendo (3.11).

Ficam para a Fase 2: a fusão com Primoroso (o Potencial Lendário do Last Epoch), a absorção de cópias repetidas e os
Abrasados das outras classes.

## Referências lidas

| Jogo | O que a fonte diz | O que entra aqui |
| --- | --- | --- |
| Path of Exile 2 ([únicos](https://www.poe2wiki.net/wiki/Unique_item), lida no navegador embutido) | 452 únicos com nome, arte e modificadores pré-definidos. Os exclusivos "às vezes permitem builds novas". A maioria das moedas que mexem em afixos não funciona neles. Caem em 4 faixas: a faixa é sorteada primeiro, depois o item dentro dela. Raridade empurra para as faixas raras. Há drops restritos a chefes | Modificadores fixos guardados como percentil; Reforja e Ascensão recusadas; faixa sorteada antes do item; drop fixo por chefe; um Abrasado abre uma build nova (o Camafeu) |
| Path of Exile 2 ([Energia](https://www.poe2wiki.net/wiki/Energy) e [Gatilho](https://www.poe2wiki.net/wiki/Trigger)) | Efeitos diretos de skills disparadas não geram Energia: é o freio contra o laço infinito. Na 0.1.0d, gatilho calibrado para chefe disparava demais na horda; a correção foi pesar pelo "poder do monstro". Duas fontes disparando a mesma skill a desligam | Coeficiente que **multiplica** a cada elo (decai sozinho) e profundidade máxima; condição `minTier` para gatilhos de chefe e raro; cada gatilho tem uma fonte só |
| Last Epoch ([equipamento único](https://lastepoch.fandom.com/wiki/Unique_Equipment), lido no navegador; [Maxroll: Vontade do Tecelão](https://maxroll.gg/last-epoch/resources/weavers-will-uniques); [Maxroll: lendários](https://maxroll.gg/last-epoch/resources/legendary-items-crafting-guide)) | Único: cor laranja, som de sino e feixe laranja ao cair; o crafting comum não mexe nele. Vontade do Tecelão: cada abate tem uma chance pequena de gastar 1 carga e subir ou somar um afixo, até 4 afixos de tier 7. Vontade do Tecelão e Potencial Lendário são exclusivos entre si. Únicos de chefe se caçam matando aquele chefe. Potencial Lendário (1–4) diz quantos afixos de um item exaltado passam na fusão | **Despertar por abates**, mas determinístico, com barra visível (melhor para quem assiste e para o gradiente de meta de `docs/retencao.md`); fusão com Primoroso fica para a Fase 2 |
| Diablo 4 ([Códice de Poder](https://diablo4.wiki.fextralife.com/Codex_of_Power), [Aspectos](https://diablo4.wiki.fextralife.com/Legendary_Aspects), [Únicos](https://diablo4.wiki.fextralife.com/Unique_Equipment), [Míticos](https://diablo4.wiki.fextralife.com/Mythic_Unique_Equipment); wiki comunitária, porque o Icy Veins pede verificação anti-robô) | O Códice vale para a conta inteira e guarda o melhor valor de cada aspecto; nunca piora. Os míticos se caçam em chefes específicos | **Registro de Abrasados** fora da Era (não some numa Era nova), com a melhor versão achada; tabela por chefe |
| Risk of Rain 2 ([coeficiente de proc](https://riskofrain2.wiki.gg/wiki/Proc_Coefficient)) | O coeficiente multiplica a chance e a duração dos efeitos "ao acertar"; skills rápidas ou de vários acertos têm coeficiente baixo; efeito com coeficiente 0 nunca ativa outro (Ukulele 0,2, ATG 1,0) | `procCoef` por skill e por efeito; espinhos, reflexo, sangramento e queimadura com 0 |
| Já no projeto | `game-feel` → "Chain reactions"; parecer de diversão S3 e D9; adendo, seção 1 | Fila FIFO por tick, profundidade 4 (5 com o Voto Eco), limite por tick, recarga por fonte, mesmo monstro uma vez por cadeia, números juntos |

Não foram lidos:
- Icy Veins: Cloudflare pede verificação anti-robô; não contornei;
- Dot Esports (403) e as wikis Fandom do Grim Dawn (402).

---

## Parte 1 — Sistema de gatilhos

Um sistema só, usado por quatro fontes:
- Insígnias ("a skill com esta Insígnia, ao chocar, solta um arco");
- talentos ("ao bloquear, ganha Fúria");
- marcos de skill ("Febre de Sangue, rank 5: ao matar, estoura em sangue");
- Abrasados.

A regra é da simulação (worker, RNG com semente); a arena só desenha.

### 1.1 Formato de dados

Os gatilhos ficam dentro da fonte (no JSON da Insígnia, do talento, do marco ou do Abrasado). As regras globais e as
invocações ficam num arquivo novo, `src/data/triggers.json`.

```ts
// src/data/schemas.ts (rascunho)
export const TRIGGER_ON = ['hit', 'crit', 'kill', 'freeze', 'ignite', 'shock', 'block', 'minionDeath'] as const;
export const triggerOn = z.enum(TRIGGER_ON);
export const TRIGGER_EFFECTS = ['explode', 'arc', 'shards', 'embers', 'summon', 'shockwave', 'grant'] as const;
export const triggerEffect = z.enum(TRIGGER_EFFECTS);
const ailmentKey = z.enum(['bleed', 'ignite', 'shock', 'chill', 'freeze']);

/** De onde sai o dano do efeito. */
const trigDmg = z.object({
  /** main: golpe da skill principal (como o fim da Marca); hit: o pacote do acerto que disparou (antes da mitigação);
   *  victimLife: fração da vida máxima de quem morreu (só com on = kill; nunca é crítico). */
  from: z.enum(['main', 'hit', 'victimLife']),
  /** Multiplicador sobre a origem (em `embers`, por segundo). */
  eff: z.number().min(0),
  /** Converte todo o dano para este tipo; sem `type`, mantém a mistura da origem. */
  type: dmgType.optional(),
  /** ailmentOnly: só aplica as doenças do pacote, sem dano (o estouro da Febre de hoje). */
  apply: z.enum(['hit', 'ailmentOnly']).default('hit'),
  canCrit: z.boolean().default(true),
});

/** Condições. Todas precisam valer. Chave desconhecida é erro (strictObject), para dado com erro de digitação não passar. */
const trigWhen = z.strictObject({
  /** O alvo (ou quem morreu) tem alguma destas doenças. */
  victim: z.array(z.enum(['bleed', 'burn', 'chill', 'frozen', 'shock'])).optional(),
  minTier: z.enum(['normal', 'elite', 'rare', 'boss']).optional(),
  /** A skill que começou a cadeia tem alguma destas tags (a tag vem da raiz, não do efeito). */
  skillTags: z.array(z.string()).optional(),
  skill: z.string().optional(),
  /** Buff ativo na heroína (id da skill de buff, ex.: 'bloodfever'). */
  heroBuff: z.string().optional(),
  /** Só eventos diretos (profundidade 0), para efeitos que não devem encadear. */
  direct: z.boolean().optional(),
});

const trigBase = {
  id: z.string(),
  on: triggerOn,
  /** Chance por evento, antes do coeficiente: chance efetiva = chance × coeficiente do evento. */
  chance: z.number().min(0).max(1),
  /** Recarga interna da fonte, em segundos (0 = sem recarga; fila e profundidade ainda limitam). */
  icd: z.number().min(0),
  /** Coeficiente que o efeito passa adiante (0 = os acertos dele nunca disparam nada). Em `summon`, é o coeficiente
   *  dos acertos da invocação e da morte dela. */
  procCoef: z.number().min(0).max(1),
  when: trigWhen.optional(),
  /** Chance extra de doença nos acertos do efeito (soma à da heroína, que vem × coeficiente). */
  addAilment: z.partialRecord(ailmentKey, z.number().min(0).max(1)).optional(),
};

export const triggerSchema = z.discriminatedUnion('effect', [
  z.object({ ...trigBase, effect: z.literal('explode'), dmg: trigDmg, radius: z.number().positive() }),
  z.object({ ...trigBase, effect: z.literal('shockwave'), dmg: trigDmg, radius: z.number().positive(), stun: z.number().min(0).default(0) }),
  z.object({ ...trigBase, effect: z.literal('arc'), dmg: trigDmg, jumps: z.number().int().min(1).max(8), range: z.number().positive() }),
  z.object({ ...trigBase, effect: z.literal('shards'), dmg: trigDmg, count: z.number().int().min(1).max(12),
    speed: z.number().positive(), range: z.number().positive(), pierce: z.number().int().min(0) }),
  z.object({ ...trigBase, effect: z.literal('embers'), dmg: trigDmg, radius: z.number().positive(), duration: z.number().positive() }),
  z.object({ ...trigBase, effect: z.literal('summon'), summon: z.string(), duration: z.number().positive(), max: z.number().int().min(1).max(4) }),
  z.object({ ...trigBase, effect: z.literal('grant'), procCoef: z.literal(0),
    grant: z.object({ potion: z.number().int().min(0).optional(), fury: z.number().min(0).optional(), heal: z.number().min(0).max(1).optional() }) }),
]);
export type TriggerDef = z.infer<typeof triggerSchema>;

// src/data/triggers.json → regras globais e invocações
export const triggersDataSchema = z.object({
  rules: z.object({
    maxDepth: z.number().int().min(1).max(6),          // 4
    maxDepthEco: z.number().int().min(1).max(6),       // 5, com o Voto Eco (Fase 2)
    maxPerTick: z.number().int().min(1),               // 48 eventos processados por tick (10 ticks/s)
    maxQueue: z.number().int().min(1),                 // 256; acima disso o evento novo é descartado e contado
    dotKillCoef: z.number().min(0).max(1),             // 0,5: abate por sangramento/queimadura
    maxSummons: z.number().int().min(1),               // 6 invocações vivas no total
  }),
  /** Coeficiente dos golpes (o padrão é 1). Chave = id da skill ou do golpe derivado que já tem nome no FrameFx
   *  (riposte_counter, tornado, aura_pulse, awaken_end...). Golpe que acerta muitas vezes tem coeficiente menor. */
  skillCoef: z.record(z.string(), z.number().min(0).max(1)),
  /** Como a invocação se move e bate. O coeficiente dos acertos dela é o `procCoef` do gatilho que a chamou. */
  summons: z.array(z.object({
    id: z.string(),
    speed: z.number().positive(), range: z.number().positive(), hitEvery: z.number().positive(),
    dmg: trigDmg,
  })),
  /** Alvos esperados por efeito, só para a previsão de dano do worker (1.9). */
  previewTargets: z.partialRecord(triggerEffect, z.number().positive()),
});
```

O que o zod não enxerga fica em `src/sim/data.ts`, como as outras referências cruzadas:
- todo `summon` existe em `triggers.summons`;
- todo `when.skill` e `when.heroBuff` existe em `classes.json`;
- todo `id` de gatilho é único no jogo inteiro (a recarga e o "uma vez por cadeia" usam o id);
- toda chave de `awaken.add` aponta para um gatilho e um campo numérico que existem (2.5).

Onde cada fonte ganha o campo `triggers: z.array(triggerSchema).optional()`:

| Fonte | Arquivo e esquema | Quando vale |
| --- | --- | --- |
| Insígnia | `insignias.json → insigniaDef` | Só nos eventos cuja raiz é a skill onde ela está encaixada (`when.skill` implícito) |
| Talento | `classes.json` (nós da árvore) | Enquanto o nó estiver comprado |
| Marco de skill | `rankStep` (`at`, `set`, `add`, `options` e agora `triggers`) | Com a skill na barra e o rank ≥ `at` |
| Abrasado | `uniques.json → mechanic` e `awaken[].triggers` | Equipado; números conforme o nível de despertar |

Os gatilhos ativos são resolvidos fora do combate, numa função pura `resolveTriggers(char, skills) → ResolvedTrigger[]`
em `src/sim/triggers.ts`. Cada `ResolvedTrigger` tem:
- `key`: a fonte, por exemplo `u:bellringer`, `ins:spark@heavy`, `node:echo_shield` ou `skill:bloodfever@5`;
- a definição com os números do despertar já aplicados;
- a recarga em ticks.

Ela roda quando a build muda, no mesmo lugar onde `setStats` recebe os stats (`MapRun.setStats`, combat.ts:168).

Exemplos, um por fonte:

```jsonc
// Insígnia nova (frente de combate): "Faísca"
{ "id": "spark", "anyTags": ["attack"], "triggers": [
  { "id": "ins_spark", "on": "shock", "effect": "arc", "dmg": { "from": "hit", "eff": 0.3, "type": "light" },
    "jumps": 2, "range": 2.5, "chance": 0.5, "icd": 0, "procCoef": 0.4 } ] }

// Talento notável do ramo Ferro: "Eco do Escudo"
{ "id": "echo_shield", "triggers": [
  { "id": "node_echo_shield", "on": "block", "effect": "grant", "grant": { "fury": 10 }, "chance": 1, "icd": 2, "procCoef": 0 } ] }

// Marco da Febre de Sangue (rank 5): o estouro de hoje (combat.ts:884, `killBurst`) migrado para o formato
{ "at": 5, "id": "fever_burst", "triggers": [
  { "id": "skill_fever_burst", "on": "kill", "when": { "heroBuff": "bloodfever" }, "effect": "explode",
    "dmg": { "from": "main", "eff": 1, "apply": "ailmentOnly" }, "addAilment": { "bleed": 1 },
    "radius": 1.6, "chance": 1, "icd": 0, "procCoef": 0 } ] }
```

### 1.2 Números globais (`triggers.json`)

| Regra | Valor inicial | Por quê |
| --- | --- | --- |
| `maxDepth` | 4 (5 com o Voto Eco) | Regra da `game-feel` e do S3 |
| `maxPerTick` | 48 eventos (480/s) | O que passa espera o tick seguinte, na ordem |
| `maxQueue` | 256 | Garante término mesmo com fontes demais; o descarte é contado (medida `trigDropped`) |
| `dotKillCoef` | 0,5 | Abate por sangramento ou queimadura dispara "ao matar", mas mais fraco |
| `maxSummons` | 6 | Teto global de invocações vivas |

Coeficiente dos golpes do Guerreiro (`skillCoef`; o padrão 1 mantém o jogo de hoje igual):

| Golpe | Coef. | Golpe | Coef. |
| --- | --- | --- | --- |
| Golpe Cortante, Golpe Pesado, Revide e contragolpe | 1 | Lâminas Espectrais (cada lâmina) | 0,6 |
| Redemoinho (cada pulso; são 3) | 0,5 | Tornado (marco) | 0,4 |
| Fissura, Salto Brutal (queda), Fúria Desencadeada | 1 | Explosão do fim da Marca | 0,8 |
| Onda da aura (Explosão de Ferro) | 0,25 | Fenda no chão do Golpe Pesado (por tick) | 0,2 |
| Espinhos, reflexo, sangramento e queimadura (por tick) | 0 | | |

### 1.3 A fila por tick

```ts
// src/sim/triggers.ts (rascunho)
interface TrigEvent {
  on: TriggerOn;
  x: number; y: number;
  /** Monstro alvo (índice) ou -1. No abate, os dados de quem morreu vêm copiados (o índice pode ser reaproveitado). */
  target: number;
  victim?: { maxHp: number; tier: number; ail: number /* máscara de doenças na hora da morte */ };
  /** Pacote do acerto (antes da mitigação), para `dmg.from = 'hit'`. */
  pk?: DmgPacket;
  depth: number;          // 0 = ação direta da heroína
  coef: number;           // coeficiente acumulado do elo que causou
  chain: number;          // id da cadeia (a raiz)
  rootTags: number;       // máscara de tags da skill raiz
  rootSkill: number;      // índice da skill raiz (-1 = nenhuma)
}
```

Regras:
1. **Quem emite:** só os ganchos do `MapRun` (1.4). Um evento com `coef` 0 não é emitido.
2. **FIFO:** `emit()` põe no fim da fila. `process()` roda uma vez por tick e tira do começo até a fila esvaziar ou até
   `maxPerTick` eventos. Os eventos criados durante o processamento vão para o fim da mesma fila e podem ser tratados
   no mesmo tick, se couberem.
3. **Casamento:** para cada evento, os gatilhos com o mesmo `on` cujas condições valem, na ordem fixa da lista
   resolvida (fontes ordenadas por `key`).
4. **Profundidade:** o gatilho só dispara se `depth + 1 ≤ maxDepth`. Os acertos do efeito emitem eventos com
   `depth + 1`.
5. **Coeficiente:**
   - chance efetiva = `chance × ev.coef`;
   - os acertos do efeito levam `ev.coef × trigger.procCoef`.

   O coeficiente **multiplica** a cada elo, então a cadeia decai sozinha. O Risk of Rain 2 não multiplica; aqui
   multiplica de propósito, porque ninguém está olhando para segurar a cadeia. A profundidade continua sendo o teto
   duro.
6. **Recarga por fonte:** um contador em ticks por `ResolvedTrigger`, que começa quando ele dispara.
7. **Uma vez por cadeia:** o mesmo monstro não é atingido duas vezes pelo mesmo gatilho na mesma cadeia. O conjunto
   `(cadeia, gatilho, monstro)` é limpo quando a cadeia não tem mais eventos na fila.
8. **Fila cheia:** acima de `maxQueue`, o evento novo é descartado e somado em `run.trig.dropped`. Nunca bloqueia
   nem joga erro.
9. **Sorteio próprio:** o RNG dos gatilhos é um fluxo à parte, `new Rng(hash32(plan.seed, 0x74726967 /* 'trig' */))`.
   - Sem nenhum gatilho ativo, o combate consome o `run.rng` exatamente como hoje, e os snapshots golden não mudam.
   - Os acertos dos efeitos ainda usam o `run.rng` (crítico, variação, doença), como qualquer acerto.
10. **`grant`** não causa dano nem emite evento (coeficiente 0 pelo esquema).
11. **Chance efetiva ≥ 1 não sorteia.** Assim um gatilho garantido não consome o fluxo de sorteio, e a Febre migrada
    (C4) fica igual à de hoje.
12. **Abate por doença começa uma cadeia nova** (profundidade 0, coeficiente `dotKillCoef`). O sangramento e a
    queimadura não guardam de qual elo vieram; guardar custaria um campo por monstro e por doença.
    - Não cresce sem fim: cada monstro morre uma vez, e a cadeia nova já começa com coeficiente 0,5.
    - Hoje já é assim: a Febre estoura em qualquer abate, inclusive por sangramento.
13. **Invocação:**
    - nasce na profundidade do evento + 1;
    - os acertos dela e a `minionDeath` saem nessa profundidade, com `ev.coef × procCoef` do gatilho que a chamou;
    - o teto `maxSummons` e o `max` do gatilho limitam quantas vivem ao mesmo tempo.

### 1.4 Onde entra no `MapRun` (`src/sim/combat.ts`)

| Gancho | Onde (pasta principal) | O que muda |
| --- | --- | --- |
| Ordem do tick | `tick()`, combat.ts:257–290 | `this.trig.process()` logo depois de `tickDots()` e antes do teste de morte da heroína; depois dele, `flushTrigNumbers()`. Todas as fontes de dano do tick já agiram, e um abate de efeito ainda conta para limpar a sala no mesmo tick |
| Acerto e crítico | `hitMonster`, combat.ts:815 | Recebe `origin?: { depth; coef; chain; rootTags; rootSkill; trig }`; sem ele, é golpe direto (profundidade 0, `coef = skillCoef[skill]`). Depois do dano, emite `hit` (e `crit`, se foi crítico) com o pacote antes da mitigação |
| Doenças | `applyAilments`, ailments.ts:22 | Passa a devolver uma máscara do que foi **aplicado agora**: `ignite` só se o monstro não queimava, `shock` quando o acúmulo sobe, `freeze` quando sai de 0. O `hitMonster` emite `freeze`, `ignite` e `shock` com o mesmo `origin` |
| Abate | `kill`, combat.ts:854 | Emite `kill` com os dados de quem morreu copiados. O `coef` é o do pacote que matou; por sangramento ou queimadura (`tickDots`), é `dotKillCoef`. O `vanish` não emite |
| Bloqueio | `heroHit`, combat.ts:1124–1128 | Emite `block` com alvo = quem bateu, `coef` 1, profundidade 0, antes do `riposte` que já existe |
| Morte de lacaio | `tickSummons()` (novo, depois de `tickProjectiles`) | Emite `minionDeath` quando a invocação expira, com o `coef` e a profundidade dela |
| Febre de Sangue | `feverOnKill`, combat.ts:884 | O estouro (`killBurst`) vira o gatilho `skill_fever_burst`. A extensão de duração e os acúmulos continuam no `feverOnKill` |
| Build | `setStats`, combat.ts:168 | Recebe também os `ResolvedTrigger[]` (ou `setTriggers()` à parte) |
| Ganchos do jogo | `RunHooks`, combat.ts:50 | Nada novo. O despertar conta abates no `Game.onKill`, que já existe |

Os acertos dos efeitos usam o `hitMonster` com `s = null` (sem atordoar, executar ou outra regra própria de skill),
mais o `origin`:
- leech, `furyOnHit` e chance de doença saem multiplicados pelo `coef`;
- espinhos e reflexo continuam com `coef` 0 e nunca disparam nada.

Abates causados por efeito contam como qualquer abate: XP, loot, carga de poção, evento de mapa e despertar.

### 1.5 Como os números de dano se juntam

- **Golpe direto:** continua com o próprio número, como hoje.
- **Acertos de efeito** (`origin.depth > 0`): somam num acumulador por monstro dentro do tick
  (`Map<índice, { v, crit, dt, d }>`). O `flushTrigNumbers()` solta **um** `FrameFx` `hit` por monstro, com:
  - a soma;
  - `crit` se algum foi crítico;
  - o tipo de dano que mais pesou;
  - o campo novo `d`, a maior profundidade.
- A mitigação é a de sempre (armadura só no físico, resistência por elemento). Crítico, choque e variação valem para
  cada acerto antes da soma.
- `victimLife` não é crítico nem recebe os aumentos da heroína: é "o monstro explodindo". Recebe a mitigação de quem é
  atingido.

### 1.6 Os efeitos

| Efeito | Geometria e reuso | Parâmetros | `FrameFx` |
| --- | --- | --- | --- |
| `explode` | Círculo no ponto do evento (o `slamAt` sem skill, combat.ts:750) | `radius` × `areaMult` | `{ t: 'trig', e: 'explode', x, y, r, d, el }` |
| `shockwave` | Anel que cresce a partir do ponto; cada monstro é atingido uma vez; atordoa (chefe 30%, como o `slamAt`) | `radius`, `stun` | idem, `e: 'shockwave'` |
| `arc` | Salta do alvo para o vizinho mais próximo ainda não atingido dentro de `range` (como o `nearestTargets`, combat.ts:724, mas a partir do alvo) | `jumps`, `range` | `{ t: 'trig', e: 'arc', pts: [x0, y0, x1, y1, ...], d, el }` |
| `shards` | `count` projéteis em leque radial a partir do ponto, no mesmo vetor `proj`, com `origin` e arte própria | `count`, `speed`, `range`, `pierce` | O projétil sai no `FrameSnapshot.proj` (já existe) com `look` novo |
| `embers` | Chão no ponto (o `Ground` de hoje com `x2 = x` e `y2 = y` vira círculo). Cada segundo é um acerto com `origin` | `radius`, `duration`, `dmg.eff` por s | `{ t: 'trig', e: 'embers', x, y, r, d, el }` + `ground` no quadro |
| `summon` | Invocação simples, sem IA de caminho: voa até o monstro mais perto dentro de `range`, acerta a cada `hitEvery` com o coeficiente do gatilho (regra 13) e expira em `duration` → `minionDeath` | `summon`, `duration`, `max` | `FrameSnapshot.summons` (novo, vetor plano `[x, y, tipo, fração de vida]`, nunca objeto por monstro) |
| `grant` | Sem dano: poção (até o máximo), Fúria (até o máximo) e cura (fração da vida) | `grant` | `heal` (já existe) e `{ t: 'trig', e: 'grant', x, y, d: 0 }` |

Primeira invocação: a **Lâmina Errante** (`triggers.json → summons`):
- velocidade 8, alcance 5;
- acerta a cada 0,5 s com 35% do golpe da principal, físico;
- coeficiente pelo gatilho que a chama (0,4 no Anel de Caronte).

Ela também prepara o terreno para os lacaios do Necromante, sem IA nova agora.

### 1.7 Efeito e som (regras da `game-feel`)

- **Número esquenta com a profundidade:** branco (0) → `#ffc04a` (1) → `#f07a24` (2) → `#b8361a` (3+), pelo campo `d`.
- **Contador de cadeia** a partir de 3 elos: `{ t: 'chain', x, y, n }`, emitido quando a cadeia termina.
- **Som:** o tom sobe cerca de 2 semitons por elo e entra no teto global de vozes (cerca de 12) com a prioridade de
  acerto.
- **Pausa de impacto:** curta no fim de cadeia longa (40 ms com 4+ elos). Nunca mais de uma pausa por quadro (vale a
  maior).
- **Leitura no pico:**
  - no máximo 24 efeitos de gatilho desenhados por quadro; acima disso, só os números;
  - a heroína fica por cima dos efeitos (alfa ≤ 0,55 sobre ela).
- **"Reduzir tremidas e flashes":** sem pausa, metade das partículas; o número e a cor por profundidade ficam.
- **Arte:** a primeira versão usa as texturas de efeito que existem (faísca, estrela, onda de choque, brasa). Arte
  própria por efeito vem num lote do FLUX, na frente de efeitos (F3), pela `pixel-art-pipeline`. Nada desenhado por
  código como arte final.

### 1.8 Medição

`run.trig.stats`, só medição, como o `ttk`:
- `roots`: cadeias iniciadas;
- `links`: eventos que dispararam algo;
- `maxDepth`;
- `long`: cadeias com 3+ elos;
- `deferred`: eventos que esperaram um tick;
- `dropped`: eventos descartados com a fila cheia;
- `procs` por fonte.

Colunas novas no `scripts/auditoria/diversao.ts`, por janela:
- `cadeias3PorMapa`;
- `profundidadeMax`;
- `adiadosPorMapa`;
- `descartados` (meta: 0 em jogo normal).

### 1.9 Previsão de dano com a mecânica (worker)

A automação e a tela comparam itens por DPS e vida efetiva (`Game.score`, game.ts:648). Uma mecânica de gatilho não
entra no `mainDps`. Por isso o worker ganha `mechDps(trigger, ctx)`, uma estimativa de 1 elo:

```
taxa do evento (r)  = medida nos últimos 5 mapas da sessão (acertos, críticos, abates, choques, queimas,
                      congelamentos e bloqueios por segundo de luta), fora do save; sem histórico, os padrões de
                      triggers.json
chance efetiva (p)  = chance × coeficiente médio da fonte do evento
disparos por s      = r × p                          (sem recarga)
                    = 1 / (icd + 1 / (r × p))        (com recarga)
dano por disparo    = origem (main | hit médio | vida média dos monstros do conteúdo) × eff
                      × alvos esperados (previewTargets) × mitigação média
```

- `compare(item)` (game.ts:665) devolve também `mech: { dps, procsPerMin }`.
- A tela mostra a estimativa pronta: "≈ +18% de dano com a mecânica (pelos seus últimos mapas)" e "pode encadear"
  quando o efeito dispara gatilhos.
- O `grant` mostra "≈ +N goles por mapa".
- A UI nunca calcula.

**Prova:** para cada Abrasado com o preset que ele favorece, numa luta de 10 min sem tela com semente fixa, a previsão
fica a ±35% do dano de 1 elo medido no `run.trig` daquela fonte.

### 1.10 Testes

`tests/sim/triggers.test.ts` com fast-check (`javascript-testing-expert`). As arenas são geradas: posições, vidas e
doenças dos monstros. Os gatilhos também: `on`, `effect`, `chance`, `icd`, `procCoef` e `when`. Os eventos raiz são
injetados com a IA da heroína desligada.

| Propriedade | Como |
| --- | --- |
| Profundidade | Todo evento processado tem `depth ≤ maxDepth`, e nenhum efeito dispara de um evento com `depth = maxDepth` |
| Limite por tick | Eventos processados num tick ≤ `maxPerTick`; tamanho da fila ≤ `maxQueue` em qualquer tick |
| Término | Sem raízes novas, sem invocações vivas e sem doença de dano (que abre cadeia nova, regra 12), a fila esvazia em até `(maxDepth + 1) × ⌈maxQueue / maxPerTick⌉` ticks. Com invocações, somar a maior `duration` em ticks. Com doenças, o total de eventos `kill` é no máximo o número de monstros |
| Determinismo | Mesma semente, mesmo plano e mesmos gatilhos dão o mesmo registro de eventos (tick, `on`, efeito, alvo, profundidade) e os mesmos vetores de vida |
| Sem gatilho, nada muda | Com `[]` resolvido, a luta é idêntica à de antes (vida dos monstros, `run.rng` e `FrameFx`); os golden de `tests/sim/__snapshots__` continuam iguais |
| Uma vez por cadeia | Nenhum par (cadeia, gatilho, monstro) aparece duas vezes no registro |
| Recarga | Dois disparos da mesma fonte nunca ficam a menos de `icd` ticks |
| Coeficiente 0 | Acertos de espinhos, reflexo, `grant` e efeitos com `procCoef` 0 nunca emitem evento |

Unitários:
- geometria de cada efeito (raio, saltos, leque, chão);
- máscara do `applyAilments`;
- `victimLife` sem crítico;
- números juntos por monstro e por tick;
- `grant` respeitando os máximos;
- paridade da Febre migrada (mesmos monstros sangrando, nenhum dano direto).

Desempenho:
- `scripts/auditoria/bench`, cenário "pico", com as Insígnias de cadeia e os Abrasados de cadeia equipados: menos de
  16,7 ms por quadro com a CPU 4× mais lenta;
- o `process()` é O(`maxPerTick` × (gatilhos + monstros)) por tick.

---

## Parte 2 — A raridade nova

### 2.1 Nome: Abrasado

Decisão do usuário. EN: *Emberwrought* ("forjado na brasa").

A peça passou pelo fogo que marca a heroína. Liga ao *brand* de Oathbrand (a marca em brasa) e à cor de brasa do
feixe (2.2). Como os Votos da Árvore da Brasa, cada Abrasado dá um poder e cobra um preço.

**Conferido:**

| Onde | "Abrasad" (PT) | *Emberwrought* (EN) |
| --- | --- | --- |
| Texto salvo da wiki do Ashensfall | 0 | 0 |
| `pt-BR.json`, `en.json`, `src/data` e `docs/` de todas as worktrees | 0 (só as decisões da coordenação) | 0 |
| Wikis do PoE 1 e do PoE 2 | — | 0 |
| Busca na web (Last Epoch, Hero Siege, Diablo) | — | 0 |

*Scorched*, a sugestão em inglês, não serve: "Scorch"/"Scorched" é uma doença de fogo do PoE 1 (e "Scorched Farmlands"
é uma área do PoE 2).

Cuidado na tela: a doença de fogo continua "queima"/"queimando". "Abrasado" nunca descreve um monstro em chamas, só a
raridade.

**Concordância:** a etiqueta concorda com o nome da peça. O gênero é do idioma, então fica no i18n, não no dado de
balanceamento:
- `rarity.3` = "Abrasado" e `rarity.3.f` = "Abrasada" (plural, se a tela precisar: `rarity.3.mp`, `rarity.3.fp`);
- cada Abrasado diz o seu em `unique.<id>.gender` (`m`, `f`, `mp` ou `fp`).

| Abrasado | Etiqueta |
| --- | --- |
| Flegetonte, Elmo do Sineiro, Camafeu da Castelã, Anel de Caronte | Abrasado |
| Porta de Dite, Cota da Pira | Abrasada |
| Botas do Desabamento | Abrasadas |
| Cilício do Penitente | Abrasado |

Um teste do i18n exige `gender` para todo id de `uniques.json`.

"Único" continua só como nome interno no código (`uniques.json`, `unique` no item, `gamble.unique`). A tela usa só
`t('rarity.3')`. Também não entram:
- Jurado (Ashensfall: "Juramento", "Lâmina Jurada", "Sangue Jurado");
- Mítico, Épico, Lendário (Ashensfall, Diablo 4, Hero Siege, Last Epoch);
- Satânico (Hero Siege);
- Marcado (a heroína);
- Brasonado (base `crest_shield`);
- Selado (Selo de Mapa);
- Gravado (Gravação).

### 2.2 Cor, forma, feixe e som do drop

A escala da `game-feel` ganha um degrau acima do Primoroso. Os números de hoje estão em `arena.ts:1117–1165`
(`dropFx`, `revealDrop`) e `sfx.ts` (`drop1`, `drop2`).

| | Comum | Encantado | Primoroso (hoje) | **Abrasado** |
| --- | --- | --- | --- | --- |
| Cor | `#e8e8e8` | `#5a8cff` | `#ffd84a` | Texto `#f07a24` (contraste de ~6,5:1 no painel escuro); feixe com miolo `#fff2d8` e borda `#f07a24` |
| Forma | ■ | ◆ | ★ | **Escudete com chama** (silhueta de escudo heráldico, 11×13 px na arena). É diferente de quadrado, losango e estrela, para quem não separa ouro de laranja |
| Feixe | 24 px, alfa 0,45, 1,6 s | 38 px, 1,6 s | 52 px, 2,2 s | **76 px, duas colunas** (miolo branco-quente por dentro da coluna de brasa), pulsa e fica 4 s |
| Antecipação | — | — | 0,32 s, luz que se junta | **0,6 s**: brasas sobem do chão, a luz se junta e o som começa grave. Se o Abrasado cai de chefe, a antecipação começa depois da morte do chefe, para as pausas não se somarem |
| Pausa de impacto | — | — | 60 ms | 90 ms (vale a maior do quadro) |
| Tremor | — | — | — | Trauma 0,35 |
| Partículas | — | Faísca | 14 | 24 + anel de brasas no chão |
| Som | Discreto | `drop1` | `drop2` (arpejo) | **`drop3`**: sino grave, quinta subindo e brilho (~1 s), com prioridade de drop |
| Fora da arena | — | — | Crônica | Aviso no canto ("Abrasado: Elmo do Sineiro"), nunca no centro da arena; Crônica; Registro |
| Camadas | 3 | 4 | 7 | **10** |

Na bolsa e na dica:
- a casa ganha uma borda própria `.rarity-3` (ferro com fio de brasa) e o escudete no canto;
- o nome aparece em `#f07a24`;
- a desvantagem aparece em vermelho, separada dos modificadores;
- a barra do despertar fica embaixo.

Conflito de cor conhecido: `#f07a24` também é a cor do título, do degradê da Fúria e do 2º degrau do número de cadeia.
Os contextos não se misturam (texto de item, barra do HUD, número sobre monstro), e a forma desfaz qualquer dúvida.

O escudete e o anel de brasas precisam de arte (FLUX, junto do lote dos ícones da Parte 3), nunca desenho em código.

### 2.3 Regras

| Regra | Decisão |
| --- | --- |
| Têmpera | **Sim**, +4% por nível nos stats base, como em qualquer item |
| Reforja, Pedra de Ascensão | **Não**: a Bancada recusa com motivo ("Abrasado não se reforja") |
| Afinar, Grampo | **Não**: o Abrasado nasce com Calor 0, e a regra que já existe ("item frio não aceita") recusa |
| Polimento | **Sim** (decisão 4): rerrola os percentis dos modificadores fixos. Custo de Óleo e ouro como em qualquer item |
| Desmanche | Só à mão, com confirmação (destrói algo difícil de refazer, regra do design). Devolve `ash.rarityBase[3]` |
| Filtro de loot | Raridade 3 é **sempre guardada**: nenhuma regra do filtro vende ou desmancha um Abrasado (`evaluateFilter`, filter.ts:27) |
| Bolsa cheia | O Abrasado nasce travado (`locked: true`), e o "vender o pior destravado" (game.ts:321) nunca o escolhe. Se não houver espaço, ele vai para o baú; com o baú cheio, a bolsa aceita até 5 Abrasados acima do limite, com aviso. Nunca vai para a lixeira, que tem tamanho e apaga |
| Equipar melhorias | **Nunca troca um Abrasado sozinha**: não tira o equipado e não equipa o novo. No anel, a outra vaga continua livre para a automação. O Abrasado novo aparece como sugestão, com a previsão do worker |
| Ordens de forja | Temperam o Abrasado; o Afinar o pula (Calor 0) |
| Previsão | DPS com a mecânica e vida efetiva vêm do worker (1.9); a tela só mostra |
| Bot do simulador | O preset ganha `uniques: [...]`, uma lista do que equipar se achar, para medir cada Abrasado na build dele |
| Morte, Era nova | Nada se perde. O Registro fica fora da Era, como a Crônica |
| Fase 3 (online) | Abrasado negociável (`tradable: true`). O despertar fica no item, como a Têmpera |
| Aposta do Mercador | Sim, depois do 1º Abrasado, com chance visível e proteção própria; a automação não aposta (3.11) |

### 2.4 Plano de save

A versão de hoje no `master` é 8. A sessão de skills leva para 9 (trabalho sem commit), e a F1 pode subir de novo. A
migração dos Abrasados é **"a versão do `master` quando a F5 integrar" → +1**. Pela regra de `docs/FLUXO-GIT.md`, quem
integra depois renumera.

Mudanças no formato (`src/sim/state.ts`):

```ts
export const raritySchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

export const itemSchema = z.object({
  // ...campos de hoje...
  /** Abrasado: qual (uniques.json) e quantos abates com ele equipado (o nível do despertar sai da tabela atual). */
  unique: z.object({ id: z.string(), kills: z.number().int().min(0) }).nullable(),
});

export const gameStateSchema = z.object({
  // ...campos de hoje...
  /** Registro de Abrasados (fora da Era): quantos achou, quando foi o 1º, melhor versão e maior despertar. */
  uniqueLog: z.record(z.string(), z.object({
    found: z.number().int().min(1), firstTick: z.number().int().min(0),
    bestLevel: z.number().int().min(1), maxKills: z.number().int().min(0),
  })),
});
```

Como um Abrasado fica guardado:
- `rarity: 3`;
- `baseId` pela regra de nível (3.1);
- `implicits: []`;
- `affixes`: os modificadores fixos, com id `uq0..uqN`, `tier: 1` e `roll` igual ao **percentil**. O
  `resolveAffix` (items.ts:40) ganha o prefixo `uq` ao lado do `fx` de hoje e lê `uniques.json` → `mods[i]`.
  Rebalancear a faixa muda o valor sem mexer no item;
- `name: null` (o nome vem de `unique.<id>.name`);
- `heat` e `heatMax` 0, `clamp: null`;
- `locked: true`;
- `unique: { id, kills: 0 }`.

A proteção contra azar por chefe usa o `pity` que já existe (`z.record`), com chaves `u:<chefe>`: sem mudança de
formato.

Migração `vN → vN+1`:
1. Todo item em `characters[].equipment`, `characters[].inventory`, `chest[][]` e `trash[].item` ganha `unique: null`.
2. `uniqueLog = {}`.

Testes em `tests/persist`:
- fixture `vN` com itens nos 4 lugares, migrada e validada;
- ida e volta de um item com raridade 3;
- um save `vN+1` aberto por um build antigo cai na quarentena (regra da `browser-platform`; o `pickLoad` já trata
  versão futura como ilegível; o teste confirma com o fixture novo).

### 2.5 Rascunho do esquema de `src/data/uniques.json`

```ts
const uniqueMod = z.object({ stat: statKey, range: z.tuple([z.number(), z.number()]) });   // [percentil 0, percentil 1]

/** Nível do despertar: como os marcos de skill (rankStep). Chaves de `add`/`set`: "<id do gatilho>.<campo>",
 *  ex.: "bellringer_arc.jumps", "penitent_toll.grant.fury"; conferidas em data.ts. */
const awakenStep = z.object({
  at: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  add: z.record(z.string(), z.number()).optional(),
  set: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])).optional(),
  triggers: z.array(triggerSchema).optional(),      // gatilho novo a partir deste nível
  mods: z.partialRecord(statKey, z.number()).optional(),
  /** Multiplica a desvantagem (0,5 = pela metade; 0 = some). */
  drawbackMult: z.number().min(0).max(1).optional(),
});

export const uniqueDef = z.object({
  id: z.string(),
  slot: slotId,
  /** Bases por nível: o drop usa a de maior `dl` ≤ nível da área (a 1ª, se nenhuma couber). */
  bases: z.array(z.string()).min(1),
  minLevel: z.number().int().min(1),
  band: z.union([z.literal(1), z.literal(2), z.literal(3)]),     // faixa: 1 frequente, 2 incomum, 3 raríssima
  mods: z.array(uniqueMod).min(2).max(6),
  drawback: z.object({
    mods: z.partialRecord(statKey, z.number().max(0)),           // só valores negativos
    rules: z.array(z.enum(['noLeech'])).default([]),
  }),
  mechanic: z.array(triggerSchema).min(1).max(3),
  awaken: z.tuple([awakenStep, awakenStep, awakenStep]),
  /** Presets e skills que ele favorece (bot, sugestão e texto da dica). */
  builds: z.array(z.string()).min(1),
});

export const uniquesSchema = z.object({
  /** Abates com o item equipado para os níveis 1, 2 e 3 do despertar (crescentes). */
  awakenKills: z.tuple([z.number().int(), z.number().int(), z.number().int()])
    .refine(([a, b, c]) => 0 < a && a < b && b < c, 'despertar precisa crescer'),
  /** Chance de um item que cai virar Abrasado (antes da faixa), × o mesmo multiplicador de raridade do Primoroso. */
  globalChance: z.number().min(0).max(0.05),
  bandWeights: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
  /** Peso a mais para o Abrasado que ainda não está no Registro. */
  newBias: z.number().min(1),
  sources: z.array(z.object({
    boss: z.string(),
    /** Círculo mínimo (0 = qualquer conteúdo, ex.: o Covil). */
    minCircle: z.number().int().min(0),
    chance: z.number().min(0).max(1),
    pity: z.object({ perWin: z.number().min(0), max: z.number().min(1) }),
    /** Garantido na N-ésima vitória seguida sem Abrasado deste chefe. */
    guaranteeAt: z.number().int().min(1),
    uniques: z.array(z.string()).min(1),
  })),
  /** O 1º Abrasado, garantido na 1ª vitória do Círculo I com o Registro vazio, pelo preset do herói. */
  first: z.record(z.string(), z.string()),
  uniques: z.array(uniqueDef),
});
```

Referências cruzadas em `src/sim/data.ts`:
- base existe e é do mesmo `slot`;
- chefe existe em `monsters.json → bosses`;
- todo id de `sources[].uniques` e de `first` existe;
- cada Abrasado aparece em pelo menos uma fonte;
- ids de gatilho únicos;
- chaves de `awaken.add`/`set` válidas;
- `builds` existem (preset ou skill).

E nos números por raridade:
- `items.json → maxAffixes` e `heat.rarity` passam para 4 posições (Abrasado: 0);
- `economy.json → sell.rarityBase` e `ash.rarityBase` também (Abrasado: 60 e 25, a calibrar);
- `rarityWeights` continua com 3, porque o Abrasado não sai do sorteio de raridade.

### 2.6 Onde o código lê a raridade (o que a frente de itens precisa tocar)

`grep` por `.rarity` em `src/`, sem contar `rarityBonus`, `rarityMax` e `content.rarity`:

| Arquivo | Leituras |
| --- | --- |
| `src/render/arena.ts` | 14 |
| `src/sim/items.ts` | 13 |
| `src/sim/game.ts` | 9 |
| `src/ui/kit.tsx`, `src/sim/snapshot.ts`, `src/sim/crafting.ts` | 6 cada |
| `src/ui/format.ts` | 5 |
| `src/ui/panels/inventory.tsx`, `src/sim/map.ts` | 4 cada |
| `filter.tsx`, `bench.tsx`, `frame.tsx`, `chronicle.ts`, `bot.ts` | 3 cada |
| `hud.tsx`, `loot.ts`, `filter.ts`, `snapshots.ts` | 2 cada |
| `maps.tsx`, `state.ts`, `headless.ts`, `migrations.ts` | 1 cada |

Armadilhas que já existem:
- `affixCountFor` trata tudo que não é 0 nem 1 como Primoroso;
- `maxAffixes(3)` hoje dá `undefined`;
- a regra de filtro com `maxRarity: 2` deixaria o Abrasado de fora (por isso a regra "sempre guardar" vem antes das
  regras);
- os modificadores `uq` guardam `tier: 1`. Sem desvio, contariam como afixo T1:
  - no `countTierAtMost` (items.ts, usado pela regra `tierAtMost` do filter.ts:17);
  - no `itemRank` (game.ts:59);
  - no clarão de T1 da Bancada.

  Esses lugares precisam pular o prefixo `uq`, como já pulam o `fx`;
- o Polimento e o Afinar procuram o afixo em `affixes.json` (`crafting.ts`). O `uq` precisa do mesmo desvio do
  `resolveAffix`; o Afinar continua recusado pelo Calor 0.

Teste de exaustividade: para cada raridade de 0 a 3 existem `rarity.N` no i18n (pt-BR e en), a classe `.rarity-N`, a
cor em `RARITY_COLOR`, o som `dropN` e a posição N nas tabelas por raridade.

---

## Parte 3 — 8 Abrasados do Guerreiro

### 3.0 Regras comuns

**Escopo: Fase 1, versão atual** (`flags.json → content.zoneLimit` 2):
- Pátio (z1, nível 1) e Salão (z2, nível 4) na campanha: lá não cai Abrasado, porque é o começo;
- Círculos I–X (níveis 8–44, nas salas das zonas 1 e 2): Carcereiro e Castelã, com a tabela de cada um;
- Covil da Ruptura (nível 14): Arauto da Ruptura;
- Mercador: a aposta da F1 (3.11).

Os chefes de fora da versão (Gárgula Anciã, Mestre da Forja, Senhor das Brasas) ficam sem tabela por enquanto. Quando o
limite da versão subir, cada um ganha Abrasados próprios (as luvas estão livres). As bases dos 8 vão até o nível 38
(égide cinérea), dentro do Círculo X.

**Orçamento de poder** (`arpg-balance`):
- os modificadores fixos valem mais ou menos um Primoroso de 3–4 afixos em tier 2–3; um bom Primoroso de 5 afixos T1
  ganha nos números;
- o que o Abrasado dá é a mecânica, e ele cobra um preço;
- **nenhum Abrasado dá "mais"**: os "mais" continuam só nos Votos, especializações e Insígnias. O dano dos gatilhos é uma
  instância à parte, não um multiplicador;
- toda build fecha as metas **sem** Abrasado ("os raros carregam a build");
- com o Abrasado da build, o poder sobe no máximo 25% contra o Primoroso que o bot usa naquele espaço;
- a fraqueza visível da build continua: Sangue mais lento contra chefe, Muralha mais lenta para limpar, Martelo com
  menos vida.

**Base que acompanha o nível:**
- o Abrasado cai na melhor base da sua lista com `dl` ≤ nível da área (é o item level do Last Epoch);
- um Abrasado achado num Círculo mais alto é uma versão melhor do mesmo item; dá motivo para caçar de novo, e o
  Registro guarda a melhor versão;
- o ícone é o do Abrasado, não o da base.

**Despertar** (`awakenKills`: 500, 2.000 e 6.000 abates com o item equipado):
- no ritmo medido (4.400–6.100 abates por hora em 10 h, menos no começo), fica perto de 10 min, 40 min e 2 h de uso;
- são as recompensas médias que faltam nos desertos de 20–40 min (D6);
- é determinístico, com barra na dica;
- o abate conta em qualquer conteúdo; boss conta 1, como todo abate (simples de ler);
- ao subir de nível: aviso no canto, clarão na heroína, ícone do item sobe como o "+1" do nível, som e Crônica;
- no nível 3 os efeitos ganham o miolo branco-quente, e o nome ganha "Desperto(a)" (`t()`).

**Tabela de drop** (`uniques.json → sources`):

| Chefe | Onde cai | Chance por vitória | Proteção contra azar | Garantido em | Abrasados (faixa) |
| --- | --- | --- | --- | --- | --- |
| Carcereiro Ossudo (`jailer`) | Círculos I+ jogados na zona do Pátio | 1,5% | +10% da chance por vitória sem Abrasado deste chefe, até 3× (4,5%) | 50 vitórias | Cilício do Penitente (1), Porta de Dite (1, nível 12+), Flegetonte (2) |
| Castelã Gélida (`frost_lady`) | Círculos II+ jogados na zona do Salão | 1,5% | +10% por vitória, até 3× | 50 vitórias | Botas do Desabamento (1), Elmo do Sineiro (2), Camafeu da Castelã (2) |
| Arauto da Ruptura (`rupture_herald`) | Covil da Ruptura (nível 14) | 8% | +25% por vitória, até 3× (24%) | 15 vitórias | Cota da Pira (3), Anel de Caronte (3) |
| Qualquer monstro | Item que cai em área ≥ `minLevel` | 0,2% por item × multiplicador de raridade | — | — | Todos, pelas faixas (pesos 6, 3 e 1) |

Como o sorteio funciona:
- dentro da tabela do chefe, primeiro a faixa e depois o item, como no PoE 2;
- o Abrasado que ainda não está no Registro pesa ×2 (`newBias`).

O chefe de um mapa de Círculo é o da zona escolhida (`contentFor`, map.ts:34; o mapa termina no chefe, map.ts:133).
Então **escolher a zona do Círculo é escolher a tabela de Abrasados**, como caçar o único de um chefe no Last Epoch. A
tela do mapa mostra a tabela de cada zona.

**O 1º Abrasado é garantido** na primeira vitória do Círculo I, se o Registro estiver vazio, e ensina a regra (mecânica
com preço) na build do jogador. O garantido ignora a tabela do chefe e o `minLevel` e sai na 1ª base da lista:

| Preset | 1º Abrasado |
| --- | --- |
| Redemoinho de Sangue | Cilício do Penitente |
| Muralha Viva | Porta de Dite |
| Martelo Trovejante | Elmo do Sineiro |
| Outros | Cilício do Penitente |

**Chance visível:** o mapa e o Registro mostram, por chefe, "X% por vitória agora" (já com a proteção contra azar) e
"garantido em até N vitórias". O número vem do worker, da mesma função que sorteia, para a tela nunca mentir.

**Ritmo esperado** (conta para conferir, não promessa):
- **Vitórias:** 22–33 mapas por hora (110–163 s), cada um com o chefe da zona escolhida.
- **Por chefe:**
  - a chance começa em 1,5% e chega a 4,5% em 20 vitórias;
  - a chance de passar dessas 20 sem nenhum é ~55%;
  - a média até o 1º fica em ~27 vitórias, ou 0,8–1,2 Abrasado por hora;
  - ~14% das sequências chegam à garantia de 50 vitórias (1,5–2,3 h).
- **Total:** ~1,0–1,5 Abrasado por hora, contando 0,2–0,3 do drop global (100–150 itens por hora).
- **Coleção:**
  - os 3 de um chefe saem em ~4 Abrasados daquela tabela (com o `newBias`), uns 3,5–5 h na mesma zona;
  - os 3 do outro chefe pedem trocar a zona;
  - os 2 do Arauto dependem das idas ao Covil.
- **Contrato de `docs/retencao.md`:**
  - chance à vista;
  - proteção contra azar com garantia;
  - nada por dinheiro;
  - nada que some com o tempo;
  - nenhuma aposta com ouro até o usuário decidir.

A conferir na I5: qual zona o avanço automático escolhe nos Círculos. Se for sempre a mesma, quem joga parado só vê
uma tabela. Nesse caso, a zona com bônus de drop (`bonusZone`, que gira) pode girar também a tabela.

**Metas para medir** (frente de itens, `diversao.ts`):

| Meta | Valor |
| --- | --- |
| 1º Abrasado | Na 1ª vitória do Círculo I (mediana ≤ 40 min) |
| Frequência entre 1 e 10 h | ≥ 1 Abrasado a cada 90 min |
| Maior intervalo sem Abrasado | ≤ 2,5 h |
| Registro em 10 h | ≥ 3/8 nas personas (uma zona só); 8/8 em 10–20 h para quem troca de zona e vai ao Covil (sonda própria na I10) |
| Abrasados equipados aos 6 h (persona ativa) | 2 ou mais |
| Builds | Nenhuma fora das metas de ritmo, com e sem Abrasados |

Os ids internos são em inglês, como as bases. Os nomes da tela ficam em `unique.<id>.name`, `.mech` e `.drawback` no
i18n, com os números vindos dos dados.

### 3.1 Flegetonte (arma)

> O rio de sangue fervente do 7º círculo de Dante. EN: *Phlegethon*. Id `phlegethon`.

- **Espaço e bases:** arma; machadinha (6) → maça de guerra (18) → machado do carrasco (34). `minLevel` 8.
- **Modificadores fixos** (percentil 0–1 dentro da faixa):

  | Stat | Faixa |
  | --- | --- |
  | Dano físico aumentado (`physInc`) | 50–80% |
  | Chance de sangrar (`bleedChance`) | 15–25% |
  | Velocidade de ataque (`attackSpeedInc`) | 6–10% |
  | Vida por abate (`lifeOnKill`) | 4–8 |

- **Mecânica:** quem morre sangrando explode em sangue, fere em volta e faz sangrar; se o vizinho morre sangrando,
  explode também.

  ```json
  { "id": "phlegethon_burst", "on": "kill", "when": { "victim": ["bleed"] }, "effect": "explode",
    "dmg": { "from": "victimLife", "eff": 0.12, "type": "phys" }, "radius": 1.6, "addAilment": { "bleed": 0.5 },
    "chance": 1, "icd": 0, "procCoef": 0.5 }
  ```

  A cadeia passa por 2 caminhos: o acerto da explosão mata (elo 2, chance 1 × 0,5) ou o sangramento mata (coeficiente
  0,5 de abate por doença).
- **Desvantagem:** seus acertos **não roubam vida** (`rules: ["noLeech"]`); a Febre também perde o roubo. O sustento
  passa do acerto para o abate: forte na horda, pior contra chefe (acentua a fraqueza da build, não a apaga).
- **Build:** Redemoinho de Sangue (Redemoinho com a Insígnia de sangramento, Febre de Sangue, Golpe Cortante).
- **Onde cai:** Carcereiro Ossudo nos Círculos I+, faixa 2.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | Raio +0,4 (`phlegethon_burst.radius`) |
  | 2 | 2.000 | Sangramento garantido na explosão (`addAilment.bleed` +0,5) e `dmg.eff` +0,03 |
  | 3 | 6.000 | A explosão deixa uma poça de sangue por 2 s: gatilho novo `phlegethon_pool` (`kill` com o alvo sangrando → `embers`, físico, `victimLife` 0,03 por s, raio 1,2, recarga 0,5 s, `procCoef` 0,3) |

### 3.2 Porta de Dite (escudo)

> As muralhas da cidade de Dite, que guardam o Inferno baixo. EN: *Gate of Dis*. Id `gate_of_dis`.

- **Espaço e bases:** escudo; escudo de torre (12) → escudo brasonado (24) → égide cinérea (38). `minLevel` 12.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Bloqueio (`block`) | +4–6% |
  | Armadura aumentada (`armorInc`) | 40–60% |
  | Vida (`life`) | 30–50 |
  | Espinhos (`thorns`) | 8–14 |

- **Mecânica:** ao bloquear, a porta bate: uma onda em volta fere e atordoa. Junto com o contragolpe do Revide, o
  bloqueio vira limpeza.

  ```json
  { "id": "dis_wave", "on": "block", "effect": "shockwave", "dmg": { "from": "main", "eff": 0.9 },
    "radius": 2.2, "stun": 0.4, "chance": 1, "icd": 1.0, "procCoef": 0.5 }
  ```

- **Desvantagem:** pesada: −10% de velocidade de ataque e −10% de velocidade de movimento.
- **Build:** Muralha Viva (Revide com o marco "bloqueio revida", Pele de Ferro); ajuda a fraqueza dela (limpar) sem
  torná-la rápida.
- **Onde cai:** Carcereiro Ossudo nos Círculos II+ (pelo nível), faixa 1. É o 1º Abrasado garantido de quem joga a
  Muralha.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | Raio +0,4 |
  | 2 | 2.000 | Recarga −0,3 s e atordoar +0,2 s |
  | 3 | 6.000 | "A porta se abre": a desvantagem cai pela metade (`drawbackMult` 0,5) e `dmg.eff` +0,3 |

### 3.3 Elmo do Sineiro (elmo)

> O sino da torre do castelo tomado. EN: *Bellringer's Helm*. Id `bellringer`.

- **Espaço e bases:** elmo; elmo de ferro (10) → elmo de chifres (22) → elmo do desterro (36). `minLevel` 12.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Dano de raio aumentado (`lightInc`) | 20–30% |
  | Chance de chocar (`shockChance`) | 10–15% |
  | +rank nas skills de área (`rankArea`) | +1 (fixo) |
  | Vida (`life`) | 25–40 |

- **Mecânica:** cada choque novo faz o sino tocar: um arco de raio salta do alvo para até 3 vizinhos, e o arco também
  pode chocar.

  ```json
  { "id": "bellringer_arc", "on": "shock", "effect": "arc", "dmg": { "from": "hit", "eff": 0.4, "type": "light" },
    "jumps": 3, "range": 3.0, "chance": 0.5, "icd": 0, "procCoef": 0.4 }
  ```

- **Desvantagem:** −20% de resistência a frio. Abre um buraco que outra peça precisa fechar: os checks dos Círculos
  cobram resistência.
- **Build:** Martelo Trovejante (Golpe Pesado e Fissura com a Insígnia de Trovão).
- **Onde cai:** Castelã Gélida nos Círculos II+, faixa 2. É o 1º Abrasado garantido de quem joga o Martelo.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | `jumps` +1 |
  | 2 | 2.000 | `chance` +0,25 |
  | 3 | 6.000 | `dmg.eff` +0,2 e o arco choca mais (`addAilment.shock` +0,25): cadeias mais longas |

### 3.4 Cota da Pira (peitoral)

> A marca em brasa no peito da heroína, alimentada. EN: *Pyre Mail*. Id `pyre_mail`.

- **Espaço e bases:** peitoral; cota de malha (10) → couraça (22) → placa cinérea (36). `minLevel` 14.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Dano de fogo aumentado (`fireInc`) | 20–30% |
  | Chance de queimar (`igniteChance`) | 10–15% |
  | Vida (`life`) | 40–60 |
  | Resistência a fogo (`resFire`) | 15–25 |

- **Mecânica:** quem pega fogo derrama brasas no chão em volta, e as brasas queimam quem pisa nelas.

  ```json
  { "id": "pyre_embers", "on": "ignite", "effect": "embers", "dmg": { "from": "main", "eff": 0.25, "type": "fire" },
    "radius": 1.3, "duration": 2.5, "chance": 1, "icd": 0.5, "procCoef": 0.3 }
  ```

- **Desvantagem:** −20% de armadura aumentada (a cota queima por dentro).
- **Build:** Marca Desperta (o modo converte 40% para fogo e queima) e a Insígnia de Brasa; no preset, o Martelo
  Trovejante, que usa a Marca.
- **Onde cai:** Arauto da Ruptura no Covil, faixa 3.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | Duração +1 s |
  | 2 | 2.000 | Raio +0,4 |
  | 3 | 6.000 | "Brasa no peito": com a Marca ativa, quem morre explode em fogo. Gatilho novo `pyre_mark`: `kill` com `heroBuff: "awaken"` → `explode`, fogo, `main` 0,6, raio 1,6, chance 0,3, recarga 0,3 s, `procCoef` 0,4 |

### 3.5 Camafeu da Castelã (amuleto)

> O retrato em pedra gelada da senhora do Salão. EN: *Chatelaine's Cameo*. Id `chatelaine_cameo`.

- **Espaço e bases:** amuleto; amuleto de osso (1) → amuleto de ônix (20) → amuleto rubro (35). `minLevel` 12.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Dano de frio aumentado (`coldInc`) | 25–35% |
  | Chance de congelar (`freezeChance`) | 6–10% |
  | Resistência a frio (`resCold`) | 20–30 |
  | Crítico aumentado (`critChanceInc`) | 15–25% |

- **Mecânica:** quem congela se parte: estilhaços de gelo voam em leque. O frio dos estilhaços acumula lentidão nos
  vizinhos, que podem congelar e se partir também.

  ```json
  { "id": "cameo_shards", "on": "freeze", "effect": "shards", "dmg": { "from": "hit", "eff": 0.5, "type": "cold" },
    "count": 6, "speed": 10, "range": 4, "pierce": 0, "chance": 1, "icd": 0, "procCoef": 0.5 }
  ```

- **Desvantagem:** −20% de resistência a fogo.
- **Build:** abre uma build que nenhum preset tem, **Inverno**: Golpe Cortante e Redemoinho com a Insígnia de Inverno.
  É o "único que permite build nova" do PoE 2. Para medir, o simulador ganha um preset de teste `frost_cleave` (só no
  `scripts/`, não no jogo, até o usuário decidir). Chefe não congela: a build fica fraca contra chefe.
- **Onde cai:** Castelã Gélida nos Círculos II+, faixa 2.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | `count` +2 |
  | 2 | 2.000 | `pierce` +1 e `dmg.eff` +0,1 |
  | 3 | 6.000 | Estilhaço também congela direto (`addAilment.freeze` +0,25; nunca chefe) |

### 3.6 Anel de Caronte (anel)

> O barqueiro que cobra a travessia. EN: *Charon's Ring*. Id `charon_ring`.

- **Espaço e bases:** anel; anel de ferro (1) → de prata (15) → de ouro (30). `minLevel` 14.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Dano físico somado (`physAdd`) | 4–8 |
  | Crítico aumentado (`critChanceInc`) | 15–25% |
  | Vida (`life`) | 20–35 |
  | Resistência a raio (`resLight`) | 15–25 |

- **Mecânica:** golpear um raro ou um chefe chama Lâminas Errantes, que caçam sozinhas; quando uma se desfaz, a
  travessia é cobrada com uma explosão.

  ```json
  [
    { "id": "charon_call", "on": "hit", "when": { "minTier": "rare" }, "effect": "summon",
      "summon": "wandering_blade", "duration": 6, "max": 2, "chance": 0.15, "icd": 3, "procCoef": 0.4 },
    { "id": "charon_toll", "on": "minionDeath", "effect": "explode", "dmg": { "from": "main", "eff": 1.0, "type": "phys" },
      "radius": 1.8, "chance": 1, "icd": 0, "procCoef": 0.5 }
  ]
  ```

- **Desvantagem:** −10% de vida máxima (o barqueiro cobra).
- **Build:** luta contra raro e chefe. Ajuda a fraqueza do Redemoinho de Sangue (chefe) pagando em vida; na Muralha
  Viva, soma às Lâminas Espectrais.
- **Onde cai:** Arauto da Ruptura no Covil, faixa 3.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | `max` +1 (3 lâminas) |
  | 2 | 2.000 | `chance` +0,1 e `duration` +2 |
  | 3 | 6.000 | Elites também chamam (`set`: `charon_call.when.minTier` = `"elite"`) |

### 3.7 Botas do Desabamento (botas)

> Grevas com lajes presas na sola: onde pisam com força, o chão cede. EN: *Rockfall Boots*. Id `rockfall_boots`.

- **Espaço e bases:** botas; botas de couro (1) → grevas (12) → grevas de placa (28). `minLevel` 12.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Armadura (`armor`) | 20–40 |
  | Vida (`life`) | 30–45 |
  | Dano crítico (`critMulti`) | 10–16% |
  | Força (`str`) | 3–5 |

- **Mecânica:** crítico de skill de área faz o chão desabar: uma onda que fere e atordoa.

  ```json
  { "id": "rockfall_quake", "on": "crit", "when": { "skillTags": ["area"] }, "effect": "shockwave",
    "dmg": { "from": "hit", "eff": 0.6, "type": "phys" }, "radius": 2.0, "stun": 0.3,
    "chance": 0.35, "icd": 0.6, "procCoef": 0.5 }
  ```

- **Desvantagem:** −15% de velocidade de movimento. O Salto Brutal compensa: a heroína chega pulando.
- **Build:** Salto Brutal (na Muralha Viva); também a Fissura do Martelo e o Redemoinho (com o coeficiente 0,5 do
  pulso).
- **Onde cai:** Castelã Gélida nos Círculos II+, faixa 1.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | Raio +0,4 |
  | 2 | 2.000 | `chance` +0,15 |
  | 3 | 6.000 | A queda do Salto Brutal sempre racha o chão, mesmo sem crítico. Gatilho novo `rockfall_leap`: `hit` com `when.skill: "leap"` e `direct: true` → `shockwave` com os mesmos números, chance 1, recarga 1,5 s |

### 3.8 Cilício do Penitente (cinto)

> O cinto de penitência que aperta. Dói, mas sustenta. EN: *Penitent's Cilice*. Id `penitent_cilice`.

- **Espaço e bases:** cinto; cinto de corda (1) → de couro (14) → de placas (30). `minLevel` 8.
- **Modificadores fixos:**

  | Stat | Faixa |
  | --- | --- |
  | Vida (`life`) | 35–55 |
  | Cura da poção aumentada (`potionHealInc`) | 15–25% |
  | Todas as resistências (`resAll`) | 5–10 |
  | Fúria máxima (`furyMax`) | 10–20 |

- **Mecânica:** matar um elite, raro ou chefe devolve 1 carga de poção e 15 de Fúria. É a resposta ao P1 (a maioria das
  mortes acontece com o frasco vazio) dentro de uma build, e combina com a horda maior (S1).

  ```json
  { "id": "penitent_toll", "on": "kill", "when": { "minTier": "elite" }, "effect": "grant",
    "grant": { "potion": 1, "fury": 15 }, "chance": 1, "icd": 2, "procCoef": 0 }
  ```

- **Desvantagem:** −1 carga máxima de poção. Paga antes e recupera lutando.
- **Build:** Redemoinho de Sangue (a Febre de Sangue vive de abates; a Fúria alimenta a Fúria Desencadeada) e quem
  joga parado. É o 1º Abrasado garantido do Sangue e o padrão.
- **Onde cai:** Carcereiro Ossudo nos Círculos I+, faixa 1.
- **Despertar:**

  | Nível | Abates | O que muda |
  | --- | --- | --- |
  | 1 | 500 | Recarga −1 s |
  | 2 | 2.000 | `grant.fury` +10 e `grant.heal` +0,03 (cura 3% da vida) |
  | 3 | 6.000 | O aperto some: desvantagem 0 (`drawbackMult` 0) |

### 3.9 Cobertura

| | Arma | Escudo | Elmo | Peitoral | Amuleto | Anel | Botas | Cinto |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `on` | kill | block | shock | ignite | freeze | hit, minionDeath | crit | kill |
| `effect` | explode | shockwave | arc | embers | shards | summon, explode | shockwave | grant |
| Build | Sangue | Muralha | Martelo | Marca (Martelo) | Inverno (nova) | Chefe e raro (Sangue, Muralha) | Salto (Muralha) | Sangue, parado |
| Chefe | Carcereiro | Carcereiro | Castelã | Arauto | Castelã | Arauto | Castelã | Carcereiro |

- Os 8 `on` aparecem; os 6 efeitos pedidos também, mais o `grant`.
- As 4 skills novas têm Abrasado: Revide (Porta), Salto Brutal (Botas), Febre de Sangue (Flegetonte, Cilício) e Marca
  Desperta (Cota).
- Nenhum Abrasado usa luvas: o espaço fica livre para a Fase 2.

**Nomes conferidos:**
- no texto salvo da wiki do Ashensfall (`art/raw/ref/ashens-wiki`, pasta principal): 0 ocorrências de Flegetonte,
  Dite, Sineiro, Pira, Camafeu, Caronte, Desabamento, Cilício, Penitente e "Lâmina Errante";
- no `pt-BR.json` do jogo: 0;
- na busca da wiki do PoE 2: nenhum resultado para Phlegethon, Charon e Bellringer;
- os nomes são de Dante (domínio público), dentro do tema do glossário.

Trocados no caminho por colisão:

| Nome trocado | Colide com |
| --- | --- |
| Sangria, Carrasco | Marco "Sangria", base "Machado do Carrasco", "Insígnia do Carrasco"; "Marca do Carrasco" no Ashensfall |
| Cárcere | "Peitoral do Carcereiro" e "Cárcere de Gelo" no Ashensfall |
| Portão | Ashensfall |
| Sinete | Moeda do Ashensfall |
| Sentinela | Monstros do Ashensfall |
| Muralha | Preset, marco e afixo do jogo |
| Rubro | Base "Amuleto Rubro" |

### 3.10 Ícones (FLUX local)

Arquivo proposto: `art/prompts/lote30-abrasados.json`. O número é alto para não bater com os lotes 21 e 22 das sessões em
andamento; renumerar na integração se quiser. Sementes 3001–3010, 4 imagens por item; ficar com a mais limpa.

Custo: 40 imagens no FLUX local, sem custo em dinheiro. São ~20 min de GPU a ~30 s por imagem, com a GPU livre; com uma
aba de jogo aberta, chega a 6× mais lento (`docs/arte.md`).

Pelo `pixel-art-pipeline`:
- uma geração por vez na GPU, com a GPU livre;
- importar com `node scripts/art/icons.mjs --src art/raw/lote30-abrasados --dest src/assets/uniques`;
- nome do arquivo = id do dado (`tests/ui/icons.test.ts`);
- revisar cada imagem ampliada e lado a lado com os ícones de item do lote 9/10: cabo torto, arma duplicada, glifo sem
  sentido, fundo, contorno.

O escudete da raridade e o anel de brasas do drop (2.2) entram no mesmo lote com o estilo de efeito (fundo preto, luz
vira alfa por `scripts/art/fx.mjs`).

```json
{
  "styles": {
    "abrasado": "single RPG inventory item icon, detailed 16-bit pixel art, centered, plain flat light gray background, dark outline, rich shading, top-left lighting, muted dark fantasy palette of iron greys and worn leather browns, one ornate one-of-a-kind relic piece with a faint white-hot ember glow, no text, no letters, no symbols",
    "fx": "single glowing magic effect sprite on a pure black background, detailed 16-bit pixel art, bright core, soft falloff, no text, no letters"
  },
  "items": [
    { "id": "phlegethon", "style": "abrasado", "w": 384, "h": 384, "seed": 3001, "count": 4,
      "prompt": "a heavy bearded war axe of blackened iron with a crimson-stained blade, thin streams of glowing blood-red light running along the edge, a grip wrapped in dark red leather" },
    { "id": "gate_of_dis", "style": "abrasado", "w": 384, "h": 384, "seed": 3002, "count": 4,
      "prompt": "a massive tower shield shaped like a barred iron city gate, riveted dark iron bars with faint ember orange light glowing between them, a heavy iron ring knocker in the center" },
    { "id": "bellringer", "style": "abrasado", "w": 384, "h": 384, "seed": 3003, "count": 4,
      "prompt": "a closed iron great helm shaped like a church bell, a small bronze bell hanging under the crest, crackling pale blue lightning arcs around the rim" },
    { "id": "pyre_mail", "style": "abrasado", "w": 384, "h": 384, "seed": 3004, "count": 4,
      "prompt": "a dark iron chain mail hauberk with a glowing ember brand burned into the chest, small flames licking from the links at the hem" },
    { "id": "chatelaine_cameo", "style": "abrasado", "w": 384, "h": 384, "seed": 3005, "count": 4,
      "prompt": "a pale blue oval cameo pendant on a silver chain, a carved profile of a stern noble lady in frosted stone, frost crystals and tiny ice shards around the frame" },
    { "id": "charon_ring", "style": "abrasado", "w": 384, "h": 384, "seed": 3006, "count": 4,
      "prompt": "a tarnished silver ring set with an old bone coin, a faint ghostly spectral blade circling the band in pale violet light" },
    { "id": "rockfall_boots", "style": "abrasado", "w": 384, "h": 384, "seed": 3007, "count": 4,
      "prompt": "a pair of heavy plate greaves with cracked stone slabs bolted to the soles, dust and small falling rocks around them, dull ember glow inside the cracks" },
    { "id": "penitent_cilice", "style": "abrasado", "w": 384, "h": 384, "seed": 3008, "count": 4,
      "prompt": "a spiked penitent belt of twisted iron links and worn leather with small hooked barbs, a tiny red potion vial hanging from the buckle" },
    { "id": "fx_rarity_crest", "style": "fx", "w": 256, "h": 256, "seed": 3009, "count": 4,
      "prompt": "a small heraldic shield silhouette made of white-hot light with an ember orange flame inside it, simple bold shape" },
    { "id": "fx_ember_ring", "style": "fx", "w": 384, "h": 384, "seed": 3010, "count": 4,
      "prompt": "a flat ring of glowing ember sparks and small flames on the ground seen from above, orange with white-hot specks" }
  ]
}
```

### 3.11 O Abrasado na aposta do Mercador

A aposta com ouro foi aprovada pelo usuário e é feita na F1: no Mercador, o jogador escolhe o espaço, paga ouro ganho
no jogo e a raridade sai no sorteio. Preço, pesos de raridade e limite por área são da F1. Esta seção define só a parte
do Abrasado.

**Quando a linha do Abrasado aparece:**
- só depois do 1º Abrasado no Registro (`afterFirst`). O 1º sempre vem do chefe, garantido (3.0), e ensina o que é um
  Abrasado antes de ele virar aposta;
- nas luvas não há Abrasado nesta versão: a linha não aparece (0%).

**Qual Abrasado pode sair:**
- o do espaço apostado (na versão, cada espaço tem no máximo um), se o nível da área do Mercador for ≥ `minLevel` dele;
- os de faixa 3 (Cota da Pira e Anel de Caronte) só depois de achados no Registro (`foundOnlyBand: 3`, decisão 6).
  Assim o Covil continua sendo a caça deles;
- sai do mesmo `generateUnique()` do drop: base pelo nível da área do Mercador, percentis sorteados. Entra no Registro
  e pode ser a melhor versão.

**Ordem do sorteio:**
1. "Sai Abrasado?" com `chance × proteção`.
2. Se não sair, a tabela de raridade da F1.

A tabela na tela soma 100%: Abrasado com p, e as outras raridades da F1 multiplicadas por (1 − p).

**Proteção contra azar:**
- contador `pity['gamble:unique']`, no `pity` que já existe (sem mudar o formato do save);
- sobe 1 a cada aposta num espaço que **podia** dar Abrasado e não deu, e zera quando sai;
- chance = `chance × min(max, 1 + perBet × contador)`;
- a aposta número `guaranteeAt` é garantida;
- é separada da proteção dos chefes: a aposta não mexe na `u:<chefe>`, e o drop não mexe na `gamble:unique`;
- o contador é um só para todas as áreas, porque o limite de apostas por área (F1) não pode zerar a proteção.

**Chance visível:** em cada espaço, o Mercador mostra "Abrasado: X% agora · garantido em até N apostas". O worker calcula
com a mesma função que sorteia.

**Automação:** a lista de compras automática da F1 **não aposta**. Apostar é decisão do jogador; a automação compra só
o que tem preço e resultado fixos (recomendação para a F1).

**Contrato de `docs/retencao.md`:**
- só ouro ganho no jogo, nunca dinheiro;
- chance à vista e proteção com garantia;
- nenhuma oferta que some com o tempo;
- o estoque e o limite renovam por mapas, como o resto do Mercador.

**Números** (`economy.json → gamble.unique`; o resto de `gamble` é da F1):

```json
"gamble": {
  "unique": { "chance": 0.025, "pity": { "perBet": 0.1, "max": 3 }, "guaranteeAt": 40, "afterFirst": true, "foundOnlyBand": 3 }
}
```

```ts
// dentro do esquema de `gamble` que a F1 criar em src/data/schemas.ts
unique: z.object({
  chance: z.number().min(0).max(0.2),
  pity: z.object({ perBet: z.number().min(0), max: z.number().min(1) }),
  guaranteeAt: z.number().int().min(1),
  /** A linha do Abrasado só aparece depois do 1º Abrasado no Registro. */
  afterFirst: z.boolean(),
  /** Desta faixa para cima, o Abrasado só sai na aposta depois de achado (3 = só os do Arauto). */
  foundOnlyBand: z.number().int().min(1).max(4),
}),
```

**Calibração** (`arpg-balance`):
- **Conta:** 2,5% subindo até 7,5% em 20 apostas; ~37% das sequências passam das 20 sem Abrasado; garantia na 40ª. A
  média fica em ~18 apostas por Abrasado.
- **Meta:** um Abrasado pela aposta custa **2–3 h de renda de ouro do nível**. Fica mais caro que caçar o chefe (~1 por
  hora na zona certa) e ao alcance de quem junta ouro: o parecer mediu 61–122 mil de ouro parados em 10 h.
- **Como ajustar:** pelo preço da aposta que a F1 definir, mexer só em `gamble.unique.chance`, uma alavanca por vez,
  com duas sementes.
- **Dreno:** a aposta é dreno de ouro. Conferir que o dreno fica em 80–90% (`npm run balance`) com uma sonda que
  aposta uma parte fixa do ouro por mapa. As personas não apostam.

---

## Parte 4 — Plano de implementação

Duas frentes, em partes pequenas. Cada parte termina com teste, commit no branch da frente e relatório à coordenação.
Revisão adversarial no fim de cada parte, carregando as skills da área (regra do projeto).

Dependências:

| Parte | Espera |
| --- | --- |
| C1–C7 (combate, F4) | F0b (skills) integrada, porque mexe em `combat.ts`, e as poções (P1/P2), que vêm antes na mesma frente |
| I1–I10 (itens, F5) | C3 (ganchos no `MapRun`). Nome (Abrasado) e escopo (Fase 1) já decididos |
| I11 (Abrasado na aposta) | I2 e I5, e a aposta da F1 integrada no `master` |

Atritos:
- **Arquivos:** I3 e as poções mexem em `stats.ts` (uma depois da outra). I1 e a F1 mexem na raridade e na versão do
  save; a F1 já usa a versão 9 no branch dela, e a sessão de skills também. Quem integrar depois renumera.
- **Efeitos:** arte e efeitos da cadeia (C6) tocam `arena.ts` junto com a F3; combinar por mensagem.
- **Aposta:** a F1 entrega a aposta sem Abrasado (`economy.json → gamble`); a I11 só acrescenta o bloco `gamble.unique`
  e a linha do Abrasado na tela do Mercador.

### Frente de combate (F4): gatilhos

| Parte | O que entra | Teste | Como verificar |
| --- | --- | --- | --- |
| **C1** Esquema e dados | `triggerSchema`, `triggers.json` (regras, `skillCoef`, `summons`, `previewTargets`), campo `triggers` em Insígnia, talento e `rankStep`, referências cruzadas em `data.ts`, `resolveTriggers()` puro | zod aceita os exemplos da Parte 1 e recusa: `effect` sem os campos dele, `grant` com `procCoef` ≠ 0, id repetido, `summon` inexistente | `npm test`, `npm run typecheck`; golden iguais (nada usa gatilho ainda) |
| **C2** Fila | `src/sim/triggers.ts`: `TriggerRuntime` (emitir, processar, recarga, cadeias, RNG próprio, estatísticas) sobre uma arena falsa (interface mínima) | As 8 propriedades de 1.10 com fast-check (≥ 500 execuções cada) | `npx vitest run tests/sim/triggers.test.ts`; nenhum `Math.random`/`Date.now` (lint) |
| **C3** Ganchos no `MapRun` | Emissões em `hitMonster`, `kill`, `applyAilments` (máscara) e `heroHit` (bloqueio); `process()` no `tick`; `origin` nos acertos; números juntos; efeitos `explode`, `shockwave`, `arc` e `grant` | Propriedades de novo no `MapRun` de verdade: determinismo e "sem gatilho, nada muda" (vida, `run.rng`, `FrameFx` iguais); unitários de geometria | Golden de `tests/sim` **iguais**; `npm run balance -- 10 1 all versao` e `-- 10 3 all versao` iguais aos de antes |
| **C4** Febre migrada | O estouro do rank 5 vira `skill_fever_burst`; sai o `killBurst` | Paridade: mesmos monstros sangrando, nenhum dano direto, mesmo raio | Vitrine (`npm run test:browser`): cena da Febre com o mesmo estouro. Duas diferenças possíveis, a decidir na parte: hoje o raio de 1,6 não escala com área (o `explode` escala) e o estouro sai na hora do abate (o gatilho sai no fim do tick). Se o golden mudar, atualizar de propósito e registrar em `docs/DECISOES.md` |
| **C5** Efeitos restantes | `shards`, `embers`, `summon` + `minionDeath` (`tickSummons`, `FrameSnapshot.summons` plano), com as texturas que já existem | Unitários (leque, chão em círculo, invocação expira e emite); propriedade de término com invocações | Vitrine com uma cena por efeito; quadro sem objeto por monstro (`browser-platform`) |
| **C6** Efeito e som | Número por profundidade (`d`), contador de cadeia, tom que sobe, pausa no fim de cadeia longa, teto de 24 efeitos por quadro, "Reduzir tremidas" | Unitário do teto e da cor por profundidade | Capturas antes e depois lado a lado (vitrine) e tabela de camadas da `game-feel`; bench "pico" < 16,7 ms com CPU 4× |
| **C7** Conteúdo e medida | 3 Insígnias de cadeia (Faísca, mais uma de crítico e uma de abate) e 1 talento ("Eco do Escudo"); colunas novas no `diversao.ts` (1.8) | Dados válidos; Insígnia aplica o gatilho só na skill onde está | `npx tsx scripts/auditoria/diversao.ts parado,ativo 600 11,12,13,14 versao`: **≥ 1 cadeia de 3+ elos por mapa depois de 1 h** (S3), profundidade ≤ 4, `descartados` = 0; mapa de 120–240 s mantido (`npm run balance`) |

### Frente de itens (F5): Abrasados

| Parte | O que entra | Teste | Como verificar |
| --- | --- | --- | --- |
| **I1** Raridade 3 no save | `raritySchema`, `item.unique`, `uniqueLog`, migração `vN → vN+1`, tabelas por raridade com 4 posições, `rarity.3` no i18n (nome decidido), `.rarity-3`, cor e `drop3` provisórios | Fixture `vN` com itens nos 4 lugares; ida e volta da raridade 3; teste de exaustividade (2.6) | `npm test`; `npx tsx scripts/auditoria/save-downgrade.ts` (build antigo põe o save novo na quarentena) |
| **I2** Dados e geração | `uniques.json` com os 8, `uniquesSchema`, referências cruzadas, `DATA.uniqueById`, `generateUnique()` (base pelo nível, percentis, travado, Calor 0), prefixo `uq` no `resolveAffix` | Golden de `generateUnique` por id; propriedade: percentil 0–1 dá valor dentro da faixa; mudar a faixa muda o valor e não o `roll` | `npm test` |
| **I3** Stats e mecânica | Modificadores e desvantagem no `computeStats`; regra `noLeech`; os gatilhos do Abrasado entram no `resolveTriggers` com o nível do despertar | Para cada Abrasado: diferença de stats ao equipar; gatilho presente; nível pelo número de abates | `npm test`; uma luta curta sem tela com cada Abrasado mostra procs da fonte `u:<id>` |
| **I4** Bancada, filtro e automação | Recusas (Ascensão, Reforja, Afinar, Grampo), Têmpera e Polimento (com o desvio do prefixo `uq`), filtro sempre guarda, bolsa sem vender Abrasado, "Equipar melhorias" sem troca, ordens só temperam, lista do bot | Propriedade (fast-check): em qualquer sequência de comandos e mapas, a automação nunca tira, vende, desmancha nem manda para a lixeira um Abrasado | `npm test` |
| **I5** Drop | Fontes por chefe, chance global, faixas, `newBias`, proteção contra azar `u:<chefe>`, garantia em N, 1º Abrasado pelo preset, chance para a tela pela mesma função | Determinismo; a proteção sobe e zera; nunca mais de `guaranteeAt` vitórias seguidas sem Abrasado do chefe; 1º garantido; chance mostrada = chance usada | `npm test`; `diversao.ts`: 1º Abrasado na 1ª vitória do Círculo I |
| **I6** Despertar | Contagem no `Game.onKill` só dos equipados; níveis pela tabela atual; aviso, `{ t: 'awaken' }` e atualização dos gatilhos | O 500º abate sobe o nível; desequipado não conta; mudar `awakenKills` recalcula o nível | Evento `despertar` no `diversao.ts` entra nas recompensas (REWARD); deserto mediano cai |
| **I7** Previsão | Taxas de evento da sessão (fora do save), `mechDps`, `compare().mech`, snapshot da dica e do Registro | Prova de 1.9: ±35% do dano de 1 elo medido, para os 8 com o preset deles | `npm test` |
| **I8** Telas e drop | Com `game-ui` e `preact-ui`: dica (fixos, mecânica com números dos dados, desvantagem em vermelho, barra do despertar), Registro (silhuetas, chance por chefe, garantia, melhor versão), casa `.rarity-3`; na arena, feixe, escudete, antecipação, som e pausa (2.2) | `tests/browser/layout.test.tsx` em 390, 768, 820 e 1280 px; vitrine com o drop do Abrasado | `npm run test:browser`; capturas do drop Comum → Abrasado lado a lado (`game-feel`) |
| **I9** Ícones | Lote do FLUX (3.10), `icons.mjs` → `src/assets/uniques/<id>.png`, escudete e anel de brasas | `tests/ui/icons.test.ts` (todo id tem ícone) | Revisão de imagem da `pixel-art-pipeline` antes de mostrar |
| **I10** Balanceamento e medida | Ajustes só em `uniques.json` e `triggers.json` | Golden atualizados de propósito, motivo em `docs/DECISOES.md` | Ver abaixo |
| **I11** Abrasado na aposta | `gamble.unique` no `economy.json` e no esquema; o sorteio do Abrasado antes da tabela de raridade da F1; proteção `gamble:unique`; chance por espaço no snapshot do Mercador; linha na tela (3.11) | Chance mostrada = chance usada; a proteção só sobe em aposta que podia dar Abrasado e zera quando sai; garantia em `guaranteeAt`; sem linha antes do 1º Abrasado; faixa 3 só depois de achada; luvas com 0%; a tabela da tela soma 100%; determinismo | `npm test`; sonda que aposta uma parte fixa do ouro por mapa: custo médio de um Abrasado em 2–3 h de renda e dreno de ouro de 80–90% (`npm run balance`) |

Medições da I10:
- `npm run balance -- 10 1 all versao` e `-- 10 3 all versao`: com e sem Abrasados, todas as metas;
- cada Abrasado ≤ +25% de poder contra o Primoroso do bot no espaço;
- a fraqueza de cada build continua visível;
- `npm run personas`: a 1ª hora não muda (o 1º Abrasado vem depois dela);
- `diversao.ts` 600 min, sementes 11–14, colunas novas:

  | Coluna | Meta |
  | --- | --- |
  | `abrasadosPorHora` | ≥ 1 a cada 90 min |
  | `primeiroAbrasadoMin` | ≤ 40 |
  | `maiorIntervaloSemAbrasadoMin` | ≤ 150 |
  | `despertares` | — |
  | `registro` | ≥ 3/8 nas personas; 8/8 numa sonda que troca de zona e vai ao Covil |
  | `dropsMelhoresPorMapa` depois de 6 h | ≥ 0,3, contando a sugestão de Abrasado (D9) |

Depois das duas frentes, a reauditoria (R) mede de novo S3 e D9 contra o parecer de 2026-12-10.

Na integração, os documentos de referência ganham as linhas novas:
- `docs/design.md`: tabela "Itens, raridades e crafting" com Abrasado, e a decisão em aberto da linha 871 fechada;
- `docs/DECISOES.md`: nome (Abrasado, depois de "Jurado" ser descartado pelo choque com o Ashensfall), escopo e as
  decisões 4 a 6;
- `CLAUDE.md`: o glossário ganha "Abrasado".

Fica para a coordenação ou a frente que integrar.

---

## Revisão contra as skills

| Skill | O que conferi | O que mudou por causa dela |
| --- | --- | --- |
| `game-feel` | Lista de `on` e `effect`; fila FIFO por tick com profundidade e coeficiente; chance × coeficiente; profundidade 4 (5 com Eco); teto por tick com espera; recarga por fonte; mesmo monstro uma vez por cadeia; números juntos por alvo e tick; cor por profundidade, contador a partir de 3, tom +2 semitons, pausa no fim; testes de fast-check e bench "pico"; tabela de camadas e escala Comum < Encantado < Primoroso < Abrasado; a arena nunca decide | Abrasado com 10 camadas contra 7 do Primoroso; antecipação que começa depois da morte do chefe (uma pausa por quadro); teto de 24 efeitos por quadro; heroína por cima dos efeitos; "Reduzir tremidas" mantém número e cor |
| `arpg-balance` | Números só em `src/data`; percentil; "mais" só de Votos, especializações e Insígnias; toda build com fraqueza; raros carregam a build; medir antes, uma alavanca por vez, duas sementes; lições (evento que estica o próprio tempo, contêiner que enche) | Orçamento de poder (≤ +25%, metas sem Abrasado); nenhum Abrasado dá "mais"; desvantagens que acentuam a fraqueza em vez de apagá-la; bolsa e baú cheios nunca destroem Abrasado; `maxQueue` e descarte contado (nada cresce sem teto); Abrasado da aposta calibrado em horas de renda de ouro e dentro do dreno de 80–90%, mais caro que caçar o chefe |
| `zod-v4` | `discriminatedUnion`; `z.record` com 2 argumentos; `partialRecord` para chave enum opcional; `.int/.min/.max` em vez de checagem à mão; `safeParse` nas bordas; referências cruzadas em `data.ts`; sem `any` e sem cast; save com migração | `grant` com `procCoef: z.literal(0)` no próprio esquema; desvantagem só aceita valor ≤ 0; `awakenKills` crescente por `refine` |
| `browser-platform` | Simulação só no worker; nada de `Date.now`/`Math.random` em `src/sim`; mudança de save = versão + migração + fixture; quarentena para save de versão futura; quadro leve e plano; previsões do worker | RNG de gatilho em fluxo próprio (sem gatilho, nada muda); `FrameSnapshot.summons` plano; taxas de evento na sessão, fora do save; numeração da migração combinada com F0b e F1. Na Fase 2, o progresso offline soma abates ao despertar pela mesma estimativa dos mapas recentes, nunca pelo pico |
| `pixel-art-pipeline` | FLUX local para ícones; prompts versionados em `art/prompts`; nome = id do dado; `icons.mjs`; uma geração por vez na GPU livre; revisão ampliada e lado a lado; nada desenhado em código como arte final | Escudete e anel de brasas no mesmo lote (efeito com fundo preto → alfa); sementes 3001–3010 fora das usadas (até 2305 nos lotes 21) |

Achados da revisão, já corrigidos neste documento:
- "Jurado", "Brasonado" e 6 nomes de peça colidiam com o Ashensfall ou com nomes do próprio jogo (2.1 e 3.9) e foram
  trocados; o usuário escolheu "Abrasado", sem colisão.
- *Scorched*, o inglês sugerido para "Abrasado", é a doença "Scorch" do PoE 1; ficou *Emberwrought* (2.1).
- Recarga por fonte impede cadeia do mesmo gatilho dentro de um tick. Por isso os Abrasados de cadeia (Flegetonte,
  Sineiro, Camafeu) usam recarga 0 e dependem do coeficiente que multiplica e do "uma vez por cadeia". Os de efeito
  pesado (Porta, Botas, Cilício, Caronte) usam recarga.
- O índice do monstro morto pode ser reaproveitado antes do processamento: o evento de abate leva cópia dos dados de
  quem morreu.
- A regra de filtro com `maxRarity: 2` deixaria o Abrasado de fora: a regra "sempre guardar" vem antes das regras.
- `affixCountFor` e `maxAffixes` tratam raridade ≥ 2 como Primoroso: entram no teste de exaustividade.
- Os modificadores `uq`, com `tier: 1`, contariam como afixo T1 no filtro, no `itemRank` e no clarão da Bancada (2.6).
- **O chefe de um Círculo é o da zona escolhida**, não um revezamento. A primeira conta de drop (4% por vitória)
  daria ~2,5 Abrasados por hora numa zona só; baixei para 1,5% subindo até 4,5%, com garantia em 50, e a meta do
  Registro passou a depender de trocar de zona (3.0).
- A invocação tinha dois coeficientes (o do gatilho e o da tabela de invocações). Ficou um só, o do gatilho
  (regra 13).
- Abate por sangramento ou queimadura não sabe de qual elo veio: abre cadeia nova (regra 12), e o teste de término
  trata esse caso à parte.

## Fontes

- [Wiki do PoE 2: Unique item](https://www.poe2wiki.net/wiki/Unique_item) (navegador embutido; a leitura automática
  foi barrada)
- [Wiki do PoE 2: Energy](https://www.poe2wiki.net/wiki/Energy)
- [Wiki do PoE 2: Trigger](https://www.poe2wiki.net/wiki/Trigger)
- [Wiki oficial do Last Epoch: Unique Equipment](https://lastepoch.fandom.com/wiki/Unique_Equipment) (navegador
  embutido)
- [Maxroll: Weaver's Will Uniques (Last Epoch)](https://maxroll.gg/last-epoch/resources/weavers-will-uniques)
- [Maxroll: Legendary Items Crafting Guide (Last Epoch)](https://maxroll.gg/last-epoch/resources/legendary-items-crafting-guide)
- [Fextralife: Codex of Power (Diablo 4)](https://diablo4.wiki.fextralife.com/Codex_of_Power)
- [Fextralife: Legendary Aspects (Diablo 4)](https://diablo4.wiki.fextralife.com/Legendary_Aspects)
- [Fextralife: Unique Equipment (Diablo 4)](https://diablo4.wiki.fextralife.com/Unique_Equipment)
- [Fextralife: Mythic Unique Equipment (Diablo 4)](https://diablo4.wiki.fextralife.com/Mythic_Unique_Equipment)
- [Risk of Rain 2 Wiki: Proc Coefficient](https://riskofrain2.wiki.gg/wiki/Proc_Coefficient)
- Internas:
  - `docs/auditoria/2026-12-10-diversao/DIVERSAO.md` (S1, S3, D6, D9, P1);
  - `docs/auditoria/2026-12-10-diversao/ADENDO-unicos-loja-pocoes.md`;
  - `docs/skills-variedade.md` (pasta principal, sem commit);
  - `docs/retencao.md` (contrato ético);
  - `.claude/skills/{game-feel,arpg-balance,zod-v4,browser-platform,pixel-art-pipeline}/SKILL.md`.
