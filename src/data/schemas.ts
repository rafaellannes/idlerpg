import { z } from 'zod';

export const STAT_KEYS = [
  'life', 'lifeInc', 'lifeRegen', 'lifeRegenPct', 'lifeLeech', 'mana', 'manaRegen',
  'armor', 'armorInc', 'evade', 'block',
  'resFire', 'resCold', 'resLight', 'resAll',
  'physAdd', 'fireAdd', 'coldAdd', 'lightAdd',
  'physInc', 'eleInc', 'fireInc', 'coldInc', 'lightInc', 'damageInc', 'furyDamageInc', 'attackSpeedInc', 'critChanceInc', 'critMulti',
  'bleedChance', 'igniteChance', 'shockChance', 'freezeChance',
  'rankAll', 'rankMain', 'rankArea', 'castSpeedInc', 'bossDamageInc', 'damageTakenRed', 'lifeOnKill', 'thorns',
  'potionHealInc', 'potionCharges', 'firePen', 'coldPen', 'lightPen', 'ailingDamageInc', 'xpGainInc',
  'str', 'dex', 'int', 'vit',
  'moveSpeedInc', 'itemFind', 'goldFind', 'cdr', 'areaInc', 'furyOnHit', 'furyMax',
  // Árvore nova (F11): dano dos gatilhos, acúmulos extras de sangramento, espinhos que somam parte da armadura.
  'triggerDamageInc', 'bleedMaxStacks', 'thornsArmorPct',
] as const;
export const statKey = z.enum(STAT_KEYS);
export type StatKey = z.infer<typeof statKey>;

export const SLOT_IDS = ['weapon', 'shield', 'helm', 'chest', 'gloves', 'boots', 'belt', 'amulet', 'ring'] as const;
export const slotId = z.enum(SLOT_IDS);
export type SlotId = z.infer<typeof slotId>;

export const DMG_TYPES = ['phys', 'fire', 'cold', 'light'] as const;
export const dmgType = z.enum(DMG_TYPES);
export type DmgType = z.infer<typeof dmgType>;

const range = z.tuple([z.number(), z.number()]);
const statMods = z.partialRecord(statKey, z.number());

// ─────────────── gatilhos (docs/especificacao-unicos-gatilhos.md, parte 1) ───────────────

/** Eventos que disparam gatilhos. */
export const TRIGGER_ON = ['hit', 'crit', 'kill', 'freeze', 'ignite', 'shock', 'block', 'minionDeath'] as const;
export const triggerOn = z.enum(TRIGGER_ON);
export type TriggerOn = z.infer<typeof triggerOn>;
/** O que o gatilho faz. */
export const TRIGGER_EFFECTS = ['explode', 'arc', 'shards', 'embers', 'summon', 'shockwave', 'grant'] as const;
export const triggerEffect = z.enum(TRIGGER_EFFECTS);
export type TriggerEffect = z.infer<typeof triggerEffect>;
export const TRIGGER_AILMENTS = ['bleed', 'ignite', 'shock', 'chill', 'freeze'] as const;
const ailmentKey = z.enum(TRIGGER_AILMENTS);
/** Doenças do alvo que uma condição pode pedir. */
export const VICTIM_AILMENTS = ['bleed', 'burn', 'chill', 'frozen', 'shock'] as const;
export const TIERS = ['normal', 'elite', 'rare', 'boss'] as const;

/** De onde sai o dano do efeito. */
export const trigDmgSchema = z.object({
  /** main: golpe da skill principal; hit: o pacote do acerto que disparou (antes da mitigação); victimLife: fração da
   *  vida máxima de quem morreu (só com on = kill; nunca é crítico). */
  from: z.enum(['main', 'hit', 'victimLife']),
  /** Multiplicador sobre a origem (em `embers`, por segundo). */
  eff: z.number().min(0),
  /** Converte todo o dano para este tipo; sem `type`, mantém a mistura da origem. */
  type: dmgType.optional(),
  /** ailmentOnly: só aplica as doenças do pacote, sem dano. */
  apply: z.enum(['hit', 'ailmentOnly']).default('hit'),
  canCrit: z.boolean().default(true),
});
export type TrigDmg = z.infer<typeof trigDmgSchema>;

/** Condições (todas precisam valer). Chave desconhecida é erro, para dado com erro de digitação não passar. */
const trigWhen = z.strictObject({
  victim: z.array(z.enum(VICTIM_AILMENTS)).optional(),
  minTier: z.enum(TIERS).optional(),
  /** A skill que começou a cadeia tem alguma destas tags. */
  skillTags: z.array(z.string()).optional(),
  skill: z.string().optional(),
  /** Buff ativo na heroína (id). */
  heroBuff: z.string().optional(),
  /** Só eventos diretos (profundidade 0). */
  direct: z.boolean().optional(),
});

const trigBase = {
  id: z.string().min(1),
  on: triggerOn,
  /** Chance por evento, antes do coeficiente (efetiva = chance × coeficiente do evento). */
  chance: z.number().min(0).max(1),
  /** Recarga interna da fonte, em segundos. */
  icd: z.number().min(0),
  /** Coeficiente que o efeito passa adiante (0 = os acertos dele nunca disparam nada). */
  procCoef: z.number().min(0).max(1),
  when: trigWhen.optional(),
  /** Chance extra de doença nos acertos do efeito. */
  addAilment: z.partialRecord(ailmentKey, z.number().min(0).max(1)).optional(),
  /** Efeito visual que a arena já desenha (`FrameFx` cast com este nome); sem ele, sai o `trig` genérico. */
  fx: z.string().optional(),
  /** A chance não é multiplicada pelo coeficiente do evento: efeito garantido de skill (o estouro da Febre sai em todo
   *  abate, inclusive do Redemoinho e por sangramento, como antes da migração). */
  fixedChance: z.boolean().optional(),
};

export const triggerSchema = z.discriminatedUnion('effect', [
  z.object({ ...trigBase, effect: z.literal('explode'), dmg: trigDmgSchema, radius: z.number().positive() }),
  z.object({ ...trigBase, effect: z.literal('shockwave'), dmg: trigDmgSchema, radius: z.number().positive(), stun: z.number().min(0).default(0) }),
  z.object({ ...trigBase, effect: z.literal('arc'), dmg: trigDmgSchema, jumps: z.number().int().min(1).max(8), range: z.number().positive() }),
  z.object({ ...trigBase, effect: z.literal('shards'), dmg: trigDmgSchema, count: z.number().int().min(1).max(12),
    speed: z.number().positive(), range: z.number().positive(), pierce: z.number().int().min(0) }),
  z.object({ ...trigBase, effect: z.literal('embers'), dmg: trigDmgSchema, radius: z.number().positive(), duration: z.number().positive() }),
  z.object({ ...trigBase, effect: z.literal('summon'), summon: z.string(), duration: z.number().positive(), max: z.number().int().min(1).max(4) }),
  z.object({ ...trigBase, effect: z.literal('grant'), procCoef: z.literal(0),
    grant: z.object({ potion: z.number().int().min(0).optional(), fury: z.number().min(0).optional(), heal: z.number().min(0).max(1).optional() }) }),
]);
export type TriggerDef = z.infer<typeof triggerSchema>;
const triggerList = z.array(triggerSchema).optional();

/** `src/data/triggers.json`: regras globais, coeficiente dos golpes e invocações. */
export const triggersDataSchema = z.object({
  rules: z.object({
    maxDepth: z.number().int().min(1).max(6),
    maxDepthEco: z.number().int().min(1).max(6),
    /** Eventos processados por tick; o resto espera o tick seguinte. */
    maxPerTick: z.number().int().min(1),
    /** Acima disso o evento novo é descartado e contado. */
    maxQueue: z.number().int().min(1),
    /** Coeficiente do abate por sangramento ou queimadura (começa uma cadeia nova). */
    dotKillCoef: z.number().min(0).max(1),
    maxSummons: z.number().int().min(1),
  }),
  /** Coeficiente dos golpes (padrão 1), por id da skill ou do golpe derivado. */
  skillCoef: z.record(z.string(), z.number().min(0).max(1)),
  summons: z.array(z.object({
    id: z.string(),
    speed: z.number().positive(), range: z.number().positive(), hitEvery: z.number().positive(),
    dmg: trigDmgSchema,
  })),
  /** Alvos esperados por efeito, só para a previsão de dano. */
  previewTargets: z.partialRecord(triggerEffect, z.number().positive()),
});

export const configSchema = z.object({
  tickRate: z.number().int().positive(),
  tileSize: z.number().int().positive(),
  room: z.object({ w: z.number().int(), h: z.number().int() }),
  autosaveSeconds: z.number().positive(),
  maxCatchUpTicks: z.number().int().positive(),
  hiddenFrameEvery: z.number().int().positive(),
  inventorySize: z.number().int().positive(),
  chestTabs: z.number().int().positive(),
  chestTabSize: z.number().int().positive(),
  maxCharacters: z.number().int().positive(),
  trashSize: z.number().int().positive(),
  ledger: z.object({ maxEvents: z.number().int(), keepRecentTicks: z.number().int() }),
  maxLevel: z.number().int(),
  attrPointsPerLevel: z.number().int(),
  skillPointsPerLevel: z.number().int(),
  /** Pontos de Talento (árvore da classe), separados dos ranks de skill (decisão D1 da F11). O Renome também dá Talento. */
  talentPointsPerLevel: z.number().int().min(0),
  /**
   * "E se" com sustento (F11, regra dos Votos): a vida efetiva soma o que a heroína recupera numa luta de `fightSeconds`
   * (regeneração, roubo de vida sobre o DPS, vida e cura por abate) com `killsPerSecond` abates por segundo.
   */
  whatIf: z.object({ fightSeconds: z.number().positive(), killsPerSecond: z.number().min(0) }),
  /**
   * Comparação de peças pela build (docs/propostas/comparar-itens.md): `skillWeights` por vaga da barra (a principal pesa
   * mais), `bossWeight` a parte do chefe no dano e na defesa contra a zona, `fightSeconds` a luta em que a recuperação
   * conta. Vetos da troca automática: skill perdendo mais que `skillLossMax`, defesa contra a zona mais que
   * `zoneEhpLossMax`, recuperação mais que `sustainLossMax` (só quando o que se perde numa luta passa de `sustainMinLife`
   * da vida). `betterMin`: ganho mínimo para "melhor"; `gainShow`: ganho mínimo que o veredito cita.
   */
  compare: z.object({
    betterMin: z.number().min(0).max(0.1),
    skillWeights: z.array(z.number().min(0)).length(4),
    bossWeight: z.number().min(0).max(1),
    fightSeconds: z.number().positive(),
    skillLossMax: z.number().min(0).max(1),
    zoneEhpLossMax: z.number().min(0).max(1),
    sustainLossMax: z.number().min(0).max(1),
    sustainMinLife: z.number().min(0).max(1),
    gainShow: z.number().min(0).max(1),
  }),
  deathRestartTicks: z.number().int(),
  roomTransitionTicks: z.number().int(),
  mapEndTicks: z.number().int(),
  maxEventsPerMap: z.number().int(),
  aggroRadius: z.number(),
  /** Inimigos perto (raio 4) para a IA soltar a Suprema fora de chefe e raro. */
  ultimatePack: z.number().int().min(1),
  heroRadius: z.number(),
  monsterRadius: z.number(),
  potion: z.object({
    maxCharges: z.number().int(), healPct: z.number(), cooldown: z.number(), killsPerCharge: z.number().int(),
    /** Parte da cura total das cargas que a vida efetiva conta (a poção não é toda usada em cada luta). */
    useFactor: z.number().min(0).max(1),
    /** Cargas devolvidas ao matar, por tier (além da carga a cada `killsPerCharge` abates). */
    chargesOnKill: z.object({ normal: z.number().int().min(0), elite: z.number().int().min(0), rare: z.number().int().min(0), boss: z.number().int().min(0) }),
    /** O chefe devolve `charges` cada vez que a vida dele cai abaixo de um degrau (fração): a luta longa não seca o frasco. */
    bossSteps: z.object({ at: z.array(z.number().gt(0).lt(1)), charges: z.number().int().min(0) }),
  }),
  /** Embalo (achado S4): +1 acúmulo a cada `killsPerStack` abates, até `max`, cada um com `mods`; parada fora de combate
   *  perde 1 a cada `decayEvery` s. Zera a cada mapa. */
  momentum: z.object({ killsPerStack: z.number().int().min(1), max: z.number().int().min(0), decayEvery: z.number().positive(), mods: statMods }),
  /**
   * Doenças na heroína (parte C da F4), só a partir de `minLevel` do conteúdo (os Círculos): a campanha dos Fundamentos
   * fica sem elas. `chance`: por golpe, na ordem comum, elite, raro, chefe. Fogo queima e o sangue sangra (dano por
   * segundo = `dpsOfHit` × o golpe já reduzido); o gelo deixa lenta (`slow` % a menos de velocidade) e congela quando o
   * golpe passa de `hitFrac` da vida; o raio aumenta o dano recebido em `takenInc` %. O Antídoto (poção) tira e protege.
   */
  heroAilments: z.object({
    minLevel: z.number().int().min(1),
    chance: z.object({ ignite: z.array(z.number().min(0).max(1)).length(4), bleed: z.array(z.number().min(0).max(1)).length(4), chill: z.array(z.number().min(0).max(1)).length(4), shock: z.array(z.number().min(0).max(1)).length(4) }),
    ignite: z.object({ seconds: z.number().positive(), dpsOfHit: z.number().min(0) }),
    bleed: z.object({ seconds: z.number().positive(), dpsOfHit: z.number().min(0) }),
    chill: z.object({ seconds: z.number().positive(), slow: z.number().min(0).max(90) }),
    freeze: z.object({ seconds: z.number().positive(), hitFrac: z.number().positive() }),
    shock: z.object({ seconds: z.number().positive(), takenInc: z.number().min(0) }),
  }),
  combatLogSize: z.number().int(),
  frameEventCap: z.number().int(),
  telemetryMapWindow: z.number().int(),
  bonusZoneMinutes: z.number(),
  aiReactTime: z.number(),
  /**
   * Prévia das Insígnias (`sim/insigniaPreview.ts`): grupo de `group` monstros espalhados num círculo de raio `groupRadius`;
   * cada um morre com `victimHits` golpes da skill como está. `maxChain`: teto do reencadeamento de gatilhos de abate.
   * `giftMinGain`: ganho mínimo de limpeza para a Insígnia de presente sorteada.
   */
  insigniaPreview: z.object({ group: z.number().int().min(1), groupRadius: z.number().positive(), victimHits: z.number().positive(), maxChain: z.number().min(0).max(0.95), giftMinGain: z.number().min(0) }),
  /** Ordens de forja: fração do ouro que a automação nunca gasta. */
  /**
   * `surplus`: a forja automática reforja uma peça sobrando na bolsa rumo aos `wants` do preset com o ouro acima da
   * reserva (`reserveTempers` × a Têmpera mais cara dos equipados), no máximo `maxPerMap` Reforjas por mapa.
   */
  autoForge: z.object({
    keepGold: z.number().min(0).max(1),
    surplus: z.object({ reserveTempers: z.number().min(0), maxPerMap: z.number().int().min(0) }),
  }),
  /** Laboratório de teste: níveis por clique e materiais dados (só no modo de desenvolvimento ou de teste). */
  lab: z.object({ levels: z.number().int().positive(), materials: z.record(z.string(), z.number().int().positive()) }),
  autoProgress: z.object({
    advanceAfter: z.number().int(), fallbackAfter: z.number().int(), maxFailedChecks: z.number().int(), levelSlack: z.number().int(),
    /** Vida acima do check baixa o DPS exigido na mesma proporção, até esta fração (o tanque não fica preso por DPS). */
    dpsFloor: z.number().min(0).max(1),
  }),
});

export const flagsSchema = z.object({
  events: z.object({ rupture: z.boolean(), shrine: z.boolean(), coffer: z.boolean(), merchant: z.boolean(), ambush: z.boolean(), swarm: z.boolean(), treasure: z.boolean() }),
  /** Conteúdo desta versão: quantas zonas da campanha estão abertas (as outras e os Círculos aparecem "em breve"). */
  content: z.object({ zoneLimit: z.number().int().min(1) }),
});

export const progressionSchema = z.object({
  xpCurve: z.object({ base: z.number(), levelExp: z.number(), growth: z.number() }),
  legendXp: z.object({ base: z.number(), growth: z.number() }),
  levelDiff: z.object({ freeRange: z.number(), penaltyPerLevel: z.number(), minMult: z.number() }),
  attrEffects: z.object({ str: statMods, dex: statMods, int: statMods, vit: statMods }),
  resetCost: z.object({ perLevel: z.number(), cheapUntil: z.number(), expensiveMult: z.number() }),
  caps: z.object({
    res: z.number(), evade: z.number(), block: z.number(), crit: z.number(), armorReduction: z.number(), cdr: z.number(),
    damageTakenRed: z.number(),
  }),
  armorConstant: z.number(),
  baseCritMulti: z.number(),
  /** Doença de cada tipo de dano (docs/analise-sistemas.md, regra 1). Chances em fração; o afixo soma em pontos %. */
  ailments: z.object({
    bleed: z.object({ baseChance: z.number(), dotFrac: z.number(), duration: z.number(), maxStacks: z.number().int().min(1) }),
    ignite: z.object({ baseChance: z.number(), dotFrac: z.number(), duration: z.number() }),
    chill: z.object({ slowPerStack: z.number(), maxStacks: z.number().int().min(1), duration: z.number(), freezeChance: z.number(), freezeDuration: z.number() }),
    shock: z.object({ baseChance: z.number(), takenPerStack: z.number(), maxStacks: z.number().int().min(1), duration: z.number() }),
  }),
  itemFind: z.object({ softCap: z.number(), max: z.number() }),
});

const affixDef = z.object({
  id: z.string(),
  stat: statKey,
  int: z.boolean().optional(),
  weight: z.number().positive(),
  slots: z.array(slotId).min(1),
  tiers: z.array(range).length(5),
});
export type AffixDef = z.infer<typeof affixDef>;

export const affixesSchema = z.object({
  tierIlvl: z.array(z.number().int()).length(5),
  /**
   * Famílias de afixo (o que a build procura): ataque físico, cada elemento, defesa, resistência e utilidade. O Crisol
   * sorteia de novo dando peso a mais às famílias das peças que entraram. Um stat pode estar em mais de uma família (o
   * dano elemental serve aos três elementos); todo stat de afixo precisa estar em pelo menos uma (src/sim/data.ts).
   */
  families: z.record(z.string(), z.array(statKey).min(1)),
  affixes: z.array(affixDef),
});

const baseDef = z.object({
  id: z.string(),
  slot: slotId,
  dl: z.number().int(),
  dmg: range.optional(),
  aps: z.number().optional(),
  crit: z.number().optional(),
  armor: z.number().optional(),
  block: z.number().optional(),
  life: z.number().optional(),
  special: z.string().optional(),
  /**
   * Implícito da base: a identidade dela (espada curta: crítico; machado: dano físico; anel de ferro: resistência a fogo),
   * fixo como nos jogos de referência, com o percentil sorteado ao nascer (`fx0`, `fx1`...). O stat precisa estar na
   * lista da peça (os afixos do espaço, `src/sim/data.ts`), menos nas bases especiais (o anel da Ruptura).
   */
  fixedImplicits: z.array(z.object({ stat: statKey, range })).min(1),
});
export type BaseDef = z.infer<typeof baseDef>;

export const itemsSchema = z.object({
  slotWeights: z.record(slotId, z.number()),
  rarityWeights: z.tuple([z.number(), z.number(), z.number()]),
  affixCount: z.object({ common: range, enchanted: range, exquisite: range }),
  /** Por raridade [Comum, Encantado, Primoroso, Abrasado]; o Abrasado não ganha afixo novo (0). */
  maxAffixes: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  temper: z.object({ max: z.number().int(), basePctPerLevel: z.number() }),
  /** Calor do item (orçamento das ações dirigidas): base por raridade, mais por nível do item, com variação ± spread. */
  heat: z.object({ rarity: z.tuple([z.number(), z.number(), z.number(), z.number()]), perIlvl: z.number(), spread: z.number().min(0).max(1) }),
  bases: z.array(baseDef),
  exquisiteNameCount: range,
});

const stepSet = z.record(z.string(), z.union([z.number(), z.boolean()]));
const stepAdd = z.record(z.string(), z.number());
/**
 * Marco de rank da skill: `set` substitui, `add` soma. Marcos com `id` têm nome na tela (2 e 6); `options` é a escolha
 * entre 2 (4 e 8), sem custo, guardada em `character.branches` (sem escolha vale a primeira). Ver docs/analise-sistemas.md.
 */
const rankStep = z.object({
  at: z.number().int(),
  id: z.string().optional(),
  set: stepSet.optional(),
  add: stepAdd.optional(),
  options: z.array(z.object({ id: z.string(), set: stepSet.optional(), add: stepAdd.optional(), triggers: triggerList })).length(2).optional(),
  /** Gatilhos que o marco liga (com a skill na barra e o rank ≥ `at`). */
  triggers: triggerList,
});
export const skillKind = z.enum(['main', 'area', 'buff', 'ultimate']);
export type SkillKind = z.infer<typeof skillKind>;
const SKILL_SHAPES = ['melee', 'nova', 'wave', 'buff', 'aura', 'slam', 'projectile', 'leap'] as const;

export const skillDef = z.object({
  id: z.string(),
  kind: skillKind,
  shape: z.enum(SKILL_SHAPES),
  role: z.enum(['single', 'clear', 'survive']),
  tags: z.array(z.string()),
  cooldown: z.number(),
  mana: z.number(),
  eff: z.number().optional(),
  effPerRank: z.number().optional(),
  attackTimeMult: z.number().optional(),
  range: z.number().optional(),
  targets: z.number().optional(),
  radius: z.number().optional(),
  pulses: z.number().optional(),
  pulseInterval: z.number().optional(),
  length: z.number().optional(),
  width: z.number().optional(),
  projectiles: z.number().optional(),
  spread: z.number().optional(),
  speed: z.number().optional(),
  pierce: z.number().optional(),
  furyGain: z.number().optional(),
  furyCost: z.number().optional(),
  furyMin: z.number().optional(),
  furyMorePer: z.number().optional(),
  stunChance: z.number().optional(),
  stunDuration: z.number().optional(),
  minEnemies: z.number().optional(),
  duration: z.number().optional(),
  mods: z.partialRecord(statKey, range).optional(),
  // ── Revide: depois de acertar, por `riposteWindow` s o próximo golpe recebido sai `riposteGuardPct`% mais fraco e a
  // heroína revida com `riposteEff` do golpe; +`blockDmgPer`% de dano por 1% de chance de bloqueio (aumentado).
  riposteWindow: z.number().positive().optional(),
  /** s depois de um revide até a guarda poder armar de novo (sem isso, golpe a golpe a guarda ficava sempre armada). */
  riposteCd: z.number().min(0).optional(),
  riposteGuardPct: z.number().min(0).max(90).optional(),
  riposteEff: z.number().positive().optional(),
  blockDmgPer: z.number().min(0).optional(),
  // ── Salto: pula num grupo entre `leapMin` e `range` casas; fica `leapTime` s no ar (não leva golpe) e cai em área.
  leapMin: z.number().positive().optional(),
  leapTime: z.number().positive().optional(),
  // ── Febre: cada abate estica `killExtend` s (até `extendCap` × a duração) e soma um acúmulo de `stackMods`, até
  // `stackMax`. Pagar `lifeCost` da vida atual (só acima de `minLifeFrac`) é escolha de marco, não a base: pagar vida
  // sempre matava o herói idle no Salão (docs/DECISOES.md).
  lifeCost: z.number().min(0).max(0.9).optional(),
  minLifeFrac: z.number().min(0).max(1).optional(),
  killExtend: z.number().min(0).optional(),
  extendCap: z.number().min(1).optional(),
  stackMax: z.number().int().min(0).optional(),
  stackMods: z.partialRecord(statKey, z.number()).optional(),
  // ── Marca: enquanto dura, `modeConvert` do dano dos ataques vira outro elemento (+`modeIgnite` de chance de queimar);
  // ao acabar, explode em `endRadius` casas com `endEff` do golpe principal.
  modeConvert: z.object({ to: dmgType, pct: z.number().min(0).max(1) }).optional(),
  modeIgnite: z.number().min(0).max(1).optional(),
  endEff: z.number().min(0).optional(),
  endRadius: z.number().positive().optional(),
  ranks: z.array(rankStep),
});
export type SkillDef = z.infer<typeof skillDef>;

/**
 * Quando cada vaga abre (sem regra = aberta desde o começo). Ao abrir, as skills da vaga chegam no rank 1 de graça e a
 * do preset entra na barra (docs/DECISOES.md, 2026-12-10, "Variedade de skills").
 */
const slotUnlockRule = z.object({
  level: z.number().int().min(1).optional(),
  cleared: z.string().optional(),
  /** Chegou à zona (está nela ou já a venceu). */
  reached: z.string().optional(),
  zoneMaps: z.object({ zone: z.string(), maps: z.number().int().min(1) }).optional(),
});

/**
 * Voto (F11, `docs/proposta-arvore.md` seção 6): uma regra com ganho "mais" e fraqueza que aparece na ficha. `more` e
 * `less` multiplicam (0,4 = 40% mais / menos); as regras mudam o jogo. Os mods comuns do Voto (ex.: +15 de bloqueio do
 * Bastião) ficam em `mods` do nó e os gatilhos (ex.: cura por abate do Pacto) em `triggers`.
 */
const vowDef = z.strictObject({
  more: z.strictObject({
    /** Dano de acerto (qualquer tipo; vale também para os gatilhos que partem do golpe). */
    hit: z.number().min(0).optional(),
    armor: z.number().min(0).optional(),
    lifeOnKill: z.number().min(0).optional(),
    /** Cada elo da cadeia de gatilhos causa esta fração a mais que o anterior. */
    perChainLink: z.number().min(0).optional(),
  }).default({}),
  less: z.strictObject({
    life: z.number().min(0).max(0.9).optional(),
    attackSpeed: z.number().min(0).max(0.9).optional(),
    potionHeal: z.number().min(0).max(1).optional(),
    lifeRegen: z.number().min(0).max(1).optional(),
  }).default({}),
  /** Nunca causa crítico (o crítico da ficha vira 0). */
  noCrit: z.boolean().optional(),
  /** Novo teto de bloqueio (%). */
  blockCap: z.number().min(0).max(90).optional(),
  /** Novo teto de profundidade das cadeias de gatilho, e se a chance deixa de cair pelo caminho (coeficiente da raiz). */
  maxDepth: z.number().int().min(1).max(8).optional(),
  keepRootCoef: z.boolean().optional(),
  /**
   * Acumular e liberar (Pira Adormecida): o abate guarda uma brasa (até `max`) em vez de disparar os gatilhos de abate; a
   * suprema detona todas, cada uma com `eff` do golpe principal, `morePer` mais por brasa guardada, num raio `radius`.
   */
  bank: z.strictObject({ max: z.number().int().min(1), eff: z.number().positive(), morePer: z.number().min(0), radius: z.number().positive() }).optional(),
});
export type VowDef = z.infer<typeof vowDef>;

/**
 * Talento da árvore da classe (docs/proposta-arvore.md): três ramos (Sangue, Ferro, Fúria), cada um com 3 sub-ramos,
 * notáveis a 4, 9 e 15 pontos do ramo e Votos na ponta. Os nós comuns e notáveis são "aumentado"; o "mais" da árvore
 * vem só dos Votos. Dependências só dentro do ramo.
 */
const nodeDef = z.object({
  id: z.string(),
  branch: z.enum(['blood', 'iron', 'fury']),
  /** Sub-ramo (arquétipo) para a tela: root, vow ou o do ramo (bleed, sustain, gore, wall, thorns, quake, crit, rhythm, rage). */
  sub: z.string(),
  notable: z.boolean().optional(),
  /** Anel: o nó abre com `treeTiers[tier]` pontos gastos no próprio ramo. */
  tier: z.number().int(),
  /** Posição aproximada para a tela [coluna, linha] (docs/proposta-arvore.md, seção 7). */
  pos: z.tuple([z.number(), z.number()]),
  max: z.number().int().positive(),
  mods: statMods,
  /** Todos estes com pelo menos o rank pedido. */
  req: z.record(z.string(), z.number().int()).optional(),
  /** Basta um destes comprado. */
  reqAny: z.array(z.string()).min(1).optional(),
  vow: vowDef.optional(),
  /** Gatilhos enquanto o nó estiver comprado. */
  triggers: triggerList,
});
export type NodeDef = z.infer<typeof nodeDef>;

const classDef = z.object({
  id: z.string(),
  resource: z.string(),
  base: z.object({
    life: z.number(), lifePerLevel: z.number(), mana: z.number(), manaPerLevel: z.number(),
    lifeRegen: z.number(), manaRegen: z.number(), furyMax: z.number(), furyDecay: z.number(), moveSpeed: z.number(),
    unarmed: z.object({ dmg: range, aps: z.number(), crit: z.number() }),
  }),
  startAttrs: z.object({ str: z.number(), dex: z.number(), int: z.number(), vit: z.number() }),
  startLoadout: z.array(z.string().nullable()).length(4),
  slotUnlock: z.partialRecord(skillKind, slotUnlockRule),
  /** Teto de rank por pontos (base + nível/perLevels, até max); "+rank" de item passa do teto até max + itemBonusMax. */
  skillRankCap: z.object({ base: z.number(), perLevels: z.number(), max: z.number(), itemBonusMax: z.number().int().min(0) }),
  slotKinds: z.array(skillKind).length(4),
  skills: z.array(skillDef),
  nodes: z.array(nodeDef),
});
export type ClassDef = z.infer<typeof classDef>;

export const classesSchema = z.object({
  treeTiers: z.array(z.number().int()),
  classes: z.array(classDef).min(1),
});

export const INSIGNIA_FAMILIES = ['force', 'element', 'trigger'] as const;
export type InsigniaFamily = (typeof INSIGNIA_FAMILIES)[number];

const insigniaDef = z.object({
  /**
   * Skills em que ela não faria nada, mesmo com as tags certas (por tag ou por forma); `reason` é a chave do motivo
   * (`ins.no.<reason>`).
   */
  exclude: z.object({ tags: z.array(z.string()).optional(), shapes: z.array(z.enum(SKILL_SHAPES)).optional(), reason: z.string() }).optional(),
  /** Força muda números; elemento converte o dano (uma por skill); gatilho faz algo acontecer. */
  family: z.enum(INSIGNIA_FAMILIES),
  id: z.string(),
  anyTags: z.array(z.string()).optional(),
  allTags: z.array(z.string()).optional(),
  cooldownOnly: z.boolean().optional(),
  more: z.partialRecord(dmgType, z.number()).optional(),
  areaMore: z.number().optional(),
  /** Chance somada de sangrar (fração). */
  bleed: z.number().optional(),
  convert: z.object({ to: dmgType, pct: z.number() }).optional(),
  /** Chance somada de congelar quando o frio está no máximo (fração). */
  chill: z.number().optional(),
  ignite: z.number().optional(),
  shock: z.number().optional(),
  addTargets: z.number().optional(),
  speedMore: z.number().optional(),
  cdMore: z.number().optional(),
  executeMore: z.number().optional(),
  executeBelow: z.number().optional(),
  stunChance: z.number().optional(),
  leech: z.number().optional(),
  durationMore: z.number().optional(),
  /** Gatilhos só nos eventos cuja raiz é a skill onde a Insígnia está encaixada. */
  triggers: triggerList,
});
export type InsigniaDef = z.infer<typeof insigniaDef>;
export const insigniasSchema = z.object({
  insignias: z.array(insigniaDef.refine((i) => (i.family === 'element') === !!i.convert && (i.family === 'trigger') === !!i.triggers?.length,
    'family não bate com o que a Insígnia faz (elemento converte, gatilho tem triggers)')),
});

/**
 * Golpe de chefe, sempre com aviso no chão (menos a invocação). slam: pancada onde a heroína está; summon: chama
 * `count` monstros `kind`; line: `count` avisos do chefe na direção dela, a cada `dist`, cada um `stagger` s depois
 * (onda que avança); ring: `count` avisos em anel a `dist` do chefe; rain: `count` avisos sorteados até `dist` dela,
 * um a cada `stagger` s; pools: avisos que viram poça de fogo no chão por `duration` s (dano por segundo = `mult` × o
 * dano do chefe; a arena desenha a poça como brasa, então só fogo). Dano do golpe = `mult` × o dano do chefe.
 */
const ability = z.object({
  type: z.enum(['slam', 'summon', 'line', 'ring', 'rain', 'pools']),
  cooldown: z.number(),
  radius: z.number().optional(),
  mult: z.number().optional(),
  delay: z.number().optional(),
  dmgType: dmgType.optional(),
  kind: z.string().optional(),
  count: z.number().int().optional(),
  dist: z.number().min(0).optional(),
  stagger: z.number().min(0).optional(),
  duration: z.number().positive().optional(),
}).refine((a) => a.type !== 'pools' || (a.dmgType ?? 'fire') === 'fire', { message: 'poça só de fogo (a arena desenha brasa)' });
export type AbilityDef = z.infer<typeof ability>;
/**
 * Golpe especial de monstro comum, elite ou raro (os chefes usam `abilities`). Liberado pelo tipo do monstro
 * (`minTier`) e, para os comuns, pelo nível da área (`minLevel`): quanto mais difícil, mais golpes.
 * charge: avança até onde a heroína estava; leap: salta com impacto em área; volley: vários projéteis; nova: explosão
 * em volta de si. Todos com aviso no chão antes (menos a rajada).
 */
const move = z.object({
  type: z.enum(['charge', 'leap', 'volley', 'nova']),
  cooldown: z.number(),
  minTier: z.enum(['normal', 'elite', 'rare']),
  minLevel: z.number().int().optional(),
  mult: z.number(),
  radius: z.number().optional(),
  delay: z.number().optional(),
  count: z.number().int().optional(),
  spread: z.number().optional(),
  dmgType: dmgType.optional(),
});
export type MoveDef = z.infer<typeof move>;
const monsterKind = z.object({
  id: z.string(),
  hp: z.number(),
  dmg: z.number(),
  dmgType: dmgType,
  speed: z.number(),
  range: z.number(),
  attackTime: z.number(),
  windup: z.number(),
  projectile: z.number().optional(),
  xp: z.number(),
  size: z.number(),
  /** Redução de dano físico (armadura do monstro). */
  dr: z.number().optional(),
  /** Resistência por elemento (fração). */
  res: z.object({ fire: z.number().optional(), cold: z.number().optional(), light: z.number().optional() }).optional(),
  abilities: z.array(ability).optional(),
  moves: z.array(move).optional(),
  /** Multiplicador do drop (item, ouro e materiais) deste monstro; sem o campo, 1. As crias do Conjurador dão pouco. */
  loot: z.number().min(0).optional(),
});
export type MonsterKindDef = z.infer<typeof monsterKind>;
/** `lateHp`: degrau de vida só deste tier, × lateHp^(nível − scaling.hpLateFrom) acima dele (a 1ª hora não muda). */
const tierMult = z.object({ hp: z.number(), dmg: z.number(), xp: z.number(), scale: z.number(), loot: z.number(), lateHp: z.number().min(1).optional() });
export const monstersSchema = z.object({
  scaling: z.object({
    hpBase: z.number(), hpPow: z.number(), hpGrowth: z.number(),
    /** Degrau tardio da vida: × hpLateGrowth^(nível − hpLateFrom) acima de hpLateFrom (a árvore nova escala mais). */
    hpLateFrom: z.number().int().min(1), hpLateGrowth: z.number().min(1),
    dmgBase: z.number(), dmgPow: z.number(), dmgGrowth: z.number(),
    xpBase: z.number(), xpPow: z.number(), xpGrowth: z.number(),
    goldBase: z.number(), goldGrowth: z.number(),
  }),
  tiers: z.object({ normal: tierMult, elite: tierMult, rare: tierMult, boss: tierMult }),
  rareMods: z.array(z.object({
    id: z.string(), speed: z.number().optional(), attackSpeed: z.number().optional(), extraType: dmgType.optional(),
    extraDmg: z.number().optional(), hp: z.number().optional(), dr: z.number().optional(), dmg: z.number().optional(),
  })),
  kinds: z.array(monsterKind),
  bosses: z.array(monsterKind),
});

/**
 * Regra de cada Círculo (achado D1 do parecer de diversão; `circleRules.json`): o que muda nos monstros e o golpe a
 * mais do chefe. rally: quando um monstro morre, os vizinhos até `radius` ficam `speed`% mais rápidos (andar e
 * atacar) por `seconds`; deathBurst: `chance` de quem morre deixar um aviso que explode depois de `delay` s (`mult` × o
 * dano dele, do tipo dele ou `type`); deathPool: `chance` de deixar uma poça de fogo por `seconds` (`mult` × o dano
 * dele por segundo); hitAdds: os golpes somam `frac` do dano em `type`; ward: elite e raro tiram `reduce` do dano que
 * os vizinhos até `radius` recebem; haste: todos `speed`% mais rápidos. Fica fora da campanha e do Covil.
 */
export const circleRuleSchema = z.object({
  id: z.string().min(1),
  rally: z.object({ radius: z.number().positive(), seconds: z.number().positive(), speed: z.number().positive() }).optional(),
  deathBurst: z.object({
    chance: z.number().min(0).max(1), radius: z.number().positive(), delay: z.number().positive(), mult: z.number().positive(), type: dmgType.optional(),
  }).optional(),
  deathPool: z.object({
    chance: z.number().min(0).max(1), radius: z.number().positive(), delay: z.number().positive(), seconds: z.number().positive(), mult: z.number().positive(),
  }).optional(),
  hitAdds: z.object({ type: dmgType, frac: z.number().positive() }).optional(),
  ward: z.object({ radius: z.number().positive(), reduce: z.number().min(0).max(0.9) }).optional(),
  haste: z.object({ speed: z.number().positive() }).optional(),
  bossAbility: ability.optional(),
}).refine((r) => !!(r.rally ?? r.deathBurst ?? r.deathPool ?? r.hitAdds ?? r.ward ?? r.haste ?? r.bossAbility), { message: 'regra sem efeito' });
export type CircleRuleDef = z.infer<typeof circleRuleSchema>;
/**
 * `byCircle[n - 1]`: a regra do Círculo n (todos diferentes; a referência cruzada está em `sim/data.ts`). `maxPools`: teto
 * de poças de fogo deixadas ao morrer (no chão e avisadas), pela leitura da sala e pelo FPS no pico.
 */
export const circleRulesSchema = z.object({
  maxPools: z.number().int().min(1), rules: z.array(circleRuleSchema).min(1), byCircle: z.array(z.string()).min(1),
  /** Segunda regra, no meio do Círculo: depois de `afterMaps` mapas concluídos nele, soma `byCircle[n - 1]` (null: nenhuma). */
  late: z.object({ afterMaps: z.number().int().min(1), byCircle: z.array(z.string().nullable()).min(1) }),
});

const checks = z.object({
  life: z.number().optional(), dps: z.number().optional(),
  resFire: z.number().optional(), resCold: z.number().optional(), resLight: z.number().optional(),
});
export type Checks = z.infer<typeof checks>;
const zoneDef = z.object({
  id: z.string(),
  biome: z.string(),
  level: z.number().int(),
  rooms: range,
  packs: range,
  packSize: range,
  /** Ondas de reforço por sala comum (mín., máx.): entram pelas portas quando a sala está quase limpa. */
  waves: range.optional(),
  families: z.array(z.string()).min(1),
  boss: z.string(),
  eliteChance: z.number(),
  rareChance: z.number(),
  checks,
  unlocks: z.array(z.string()),
  /** O chefe só aparece a partir deste mapa na zona (antes, o mapa termina na última sala): dá tempo de aprender. */
  bossFromMap: z.number().int().min(1).optional(),
  /** Os N primeiros mapas vencidos na zona são de aprendizado: sem elite nem raro (o herói novo não morre no 1º mapa). */
  gentleMaps: z.number().int().min(0).optional(),
  /**
   * Peça garantida para espaço vazio: todo mapa concluído na zona com algum espaço do equipamento vazio (e sem peça na
   * bolsa que caiba nele) dá uma peça para um desses espaços, nesta raridade (limitada por `rarityMax`).
   */
  emptySlotDrop: z.number().int().min(0).max(2).optional(),
  /** O herói novo recebe uma peça para um espaço vazio no abate `atKill` (contado desde a criação): o 1º item não espera o sorteio. */
  firstItem: z.object({ atKill: z.number().int().min(1), rarity: z.number().int().min(0).max(2), slots: z.array(slotId).min(1) }).optional(),
  /** Multiplica a experiência dos abates na zona (campanha; os Círculos jogados nela seguem o multiplicador do Fervor). */
  xpMult: z.number().positive().optional(),
  /** Raridade máxima que cai na zona (0 Comum, 1 Encantado, 2 Primoroso): escada de raridade do começo. */
  rarityMax: z.number().int().min(0).max(2).optional(),
  /** A primeira vitória na zona garante uma Insígnia (ensina o encaixe). */
  firstClearInsignia: z.boolean().optional(),
  /** A 1ª vitória na zona dá uma Insígnia desta família (as três famílias aparecem na 1ª hora). */
  firstClearFamily: z.enum(INSIGNIA_FAMILIES).optional(),
  /** Concluir o mapa `map` da zona (na campanha) dá uma Insígnia da família `family`, uma vez. */
  mapInsignia: z.object({ map: z.number().int().min(1), family: z.enum(INSIGNIA_FAMILIES) }).optional(),
  actBoss: z.boolean().optional(),
  resPenalty: z.number().optional(),
});
export type ZoneDef = z.infer<typeof zoneDef>;
/**
 * Fervor do mapa (nome provisório; docs/endgame-juice.md, item 1): dificuldade que o jogador escolhe por Círculo, de 0 a
 * `max`. Cada ponto soma `perPoint` ("aumentado": grupos a mais por sala com arredondamento para baixo, tamanho do grupo,
 * quantidade, raridade e XP), 1 raro a mais por mapa a cada `rareEvery` pontos e 1 onda a mais por sala a cada
 * `waveEvery`. Os checks de vida e DPS sobem por ponto (`checks`), e o modo avançar sobe 1 ponto depois de `auto.after`
 * mapas limpos até `auto.below` pontos abaixo do mais alto em que a build passa neles (o automático é a opção segura; quem
 * escolhe à mão pode ir até o limite e além); depois de recuar por mortes, espera `auto.afterFall`.
 */
const fervorSchema = z.object({
  max: z.number().int().min(1).max(20),
  perPoint: z.object({
    packs: z.number().min(0).max(1), packSize: z.number().min(0).max(0.5),
    quant: z.number().min(0).max(0.5), rarity: z.number().min(0).max(0.5), xp: z.number().min(0).max(0.5),
  }),
  rareEvery: z.number().int().min(1),
  waveEvery: z.number().int().min(1),
  checks: z.object({ life: z.number().min(0).max(0.5), dps: z.number().min(0).max(0.5) }),
  auto: z.object({ after: z.number().int().min(1), afterFall: z.number().int().min(1), below: z.number().int().min(0) }),
});
export type FervorDef = z.infer<typeof fervorSchema>;
export const zonesSchema = z.object({
  acts: z.array(z.object({ id: z.string(), zones: z.array(z.string()) })),
  zones: z.array(zoneDef),
  circleZones: z.array(z.string()),
  circles: z.array(z.object({
    n: z.number().int(), level: z.number().int(), resPenalty: z.number(), quant: z.number(), rarity: z.number(),
    packBonus: z.number().int(), rooms: range, packs: range, packSize: range, checks,
    /** Ondas a mais nas salas comuns do Círculo. */
    waveBonus: z.number().int().optional(),
    /** Piso do multiplicador de vida do chefe no Círculo: lá todas as zonas têm o mesmo nível, e sem isso o chefe mais fraco vira o farm óbvio. */
    bossHp: z.number().positive().optional(),
  })),
  bonusZone: z.object({ quant: z.number(), rarity: z.number() }),
  fervor: fervorSchema,
  ruptureBoss: zoneDef,
});

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i);
/** Atmosfera de um bioma: quantos flocos de cinza, brasas e nuvens de fumaça (fora da sala), cores e luz. */
export const atmosphereSchema = z.object({
  ash: z.number().int().min(0).max(200),
  embers: z.number().int().min(0).max(80),
  smoke: z.number().int().min(0).max(40),
  ashTint: hexColor,
  smokeTint: hexColor,
  /** Escuridão máxima das salas HD (0 = sem escuro, 1 = preto onde não há luz). */
  darkMax: z.number().min(0).max(1),
  /** Força da luz quente que a heroína carrega (brilho e tinta dos personagens perto dela). */
  heroLight: z.number().min(0).max(1),
});
export type Atmosphere = z.infer<typeof atmosphereSchema>;

export const roomsSchema = z.object({
  legend: z.record(z.string(), z.string()),
  prefabs: z.record(z.string(), z.array(z.string())),
  biomes: z.record(z.string(), z.object({
    rooms: z.array(z.string()).min(1), boss: z.string(), palette: z.string(),
    /** Luz ambiente: `nivel` é o quanto clareia longe das tochas; `cor` multiplica o chão, as paredes e os adereços. */
    ambient: z.object({ nivel: z.number().min(0).max(1), cor: hexColor }),
    /** Ar da Era e luz (docs/identidade-visual.md): sem o campo, vale `atmosphereDefault`. */
    atmosphere: atmosphereSchema.optional(),
    /**
     * Peça marcante da zona (proposta de salas, 3.3): carimbo com caracteres da legenda, posto numa sala comum de cada
     * mapa, perto do meio e fora da passagem entre as portas. `o` é a peça central (poço, trono) que a arte da F8 desenha.
     */
    landmark: z.array(z.string().min(1)).min(1).optional(),
    /**
     * Tamanho da peça `o` na luta, em casas: obstáculo redondo de raio `r`, com o centro `dy` abaixo do meio da casa
     * (negativo sobe: o encosto do trono fica acima dos pés). Obrigatório quando o carimbo tem `o`.
     */
    landmarkBlock: z.object({ r: z.number().positive().max(2), dy: z.number().min(-2).max(1) }).optional(),
    /** A peça só fica acima da passagem (o trono, de costas para a muralha do fundo). */
    landmarkAbove: z.boolean().optional(),
  })),
  /** Desenhos das salas especiais (proposta de salas, 3.2): fora do sorteio dos biomas; o ponto `v` marca o baú ou o altar. */
  specialPrefabs: z.record(z.string(), z.array(z.string())),
  /** Tom de cada Círculo (índice = Círculo − 1), por cima da atmosfera do bioma: os Círculos deixam de ser "o Pátio de novo". */
  circleAtmosphere: z.array(atmosphereSchema.partial()),
  /**
   * O Fervor do mapa esquenta a sala, em `seconds`: a cor do bioma anda um degrau para `color` (clara, para não escurecer o
   * chão) por nível, até `max`; junto cresce a brasa nas bordas (`edge`, somada, com `edge.alpha` no `max`).
   */
  fervorHeat: z.object({ color: hexColor, perLevel: z.number().min(0).max(1), max: z.number().positive().max(1), seconds: z.number().positive(), edge: z.object({ color: hexColor, alpha: z.number().min(0).max(1) }) }),
  /** Atmosfera dos biomas sem a sua (cripta, forja, trono, Ruptura até ganharem a própria). */
  atmosphereDefault: atmosphereSchema,
  /**
   * Peças que variam dentro do desenho (proposta de salas, 3.1; os moldes do Spelunky): cada caractere daqui, num desenho,
   * vira um caractere da legenda sorteado pelo peso. `each`: cada casa sorteia sozinha; sem ele, todas as casas daquele
   * caractere na sala sorteiam juntas (uma fileira de velas aparece ou some inteira).
   */
  variants: z.record(z.string().length(1), z.object({
    each: z.boolean().optional(),
    pick: z.array(z.tuple([z.string().length(1), z.number().positive()])).min(1),
  })),
});

export const MATERIAL_IDS = ['gold', 'ascension', 'reforge', 'polish', 'ash', 'shard', 'heart'] as const;
export type MaterialId = (typeof MATERIAL_IDS)[number];

/** Trocas do Mercador com taxa fixa (economy.json → trades); `shardHeart` usa events.rupture.heartCost. */
export const MATERIAL_TRADE_IDS = ['shardAsh', 'ascensionAsh', 'reforgeAsh', 'polishAsh'] as const;
export const TRADE_IDS = [...MATERIAL_TRADE_IDS, 'shardHeart', 'insignia'] as const;
export type TradeId = (typeof TRADE_IDS)[number];
const materialId = z.enum(['gold', 'ascension', 'reforge', 'polish', 'ash', 'shard', 'heart']);

export const economySchema = z.object({
  /** Por raridade [Comum, Encantado, Primoroso, Abrasado]. */
  sell: z.object({ rarityBase: z.array(z.number()).length(4), ilvlFactor: z.number(), temperFactor: z.number() }),
  /**
   * Desmanche rende `rarityBase × (1 + ilvl / ilvlDiv)`; Têmpera e Afinar custam a base da receita × `(1 + ilvl / costIlvlDiv)`.
   * O custo cresce ao menos tão rápido quanto a renda, senão a Cinza volta a empilhar aos milhares no fim do Ato.
   */
  ash: z.object({ rarityBase: z.array(z.number()).length(4), ilvlDiv: z.number().positive(), temperRefund: z.number(), costIlvlDiv: z.number().positive() })
    .refine((a) => a.costIlvlDiv <= a.ilvlDiv, 'o custo em Cinza (costIlvlDiv) tem de crescer com o nível do item ao menos tão rápido quanto o desmanche rende (ilvlDiv)'),
  recipes: z.object({
    ascension: z.object({ gold: z.number(), material: z.string() }),
    reforge: z.object({ gold: z.number(), material: z.string(), growth: z.number() }),
    polish: z.object({ gold: z.number(), material: z.string() }),
    temper: z.object({ ashPerLevel: z.number(), goldPerLevel: z.number() }),
    /** Afinar: sobe 1 tier do afixo escolhido. Ouro e Cinza por passo de tier (× quanto melhor o tier novo); Calor em faixa. */
    refine: z.object({ gold: z.number(), ashPerTier: z.number(), heat: z.tuple([z.number().int(), z.number().int()]) }),
    /** Grampo: prende 1 afixo na Reforja; a Reforja custa goldMult × o ouro e gasta Calor em faixa. */
    clamp: z.object({ goldMult: z.number(), heat: z.tuple([z.number().int(), z.number().int()]) }),
    /**
     * Avivar o Calor (nome provisório): devolve o Calor cheio por ouro = `gold` × nível do item × `growth` elevado às
     * vezes que o item já foi avivado (dobra no mesmo item). O gasto de ouro que cresce com a renda.
     */
    kindle: z.object({ gold: z.number().positive(), growth: z.number().min(1) }),
  }),
  ilvlCostFactor: z.number(),
  vendor: z.array(z.object({ id: z.enum(['polish', 'reforge', 'ascension']), price: z.number() })),
  /** Troca sem sorteio: `give` de `from` vira `get` de `to`, sempre. */
  trades: z.array(z.object({
    id: z.enum(MATERIAL_TRADE_IDS), from: materialId, give: z.number().int().min(1), to: materialId, get: z.number().int().min(1),
  })),
  /**
   * Prateleira de Insígnias (análise de 2026-12-11, parte E): uma oferta por família, que muda a cada mapa; a heroína leva
   * uma por mapa, por `price` de ouro.
   */
  insigniaShelf: z.object({ price: z.number().int().positive() }),
  /** N Insígnias iguais viram 1 à escolha. */
  insigniaTrade: z.object({ give: z.number().int().min(2) }),
  /**
   * Estoque por área: quantos itens (faixa), a cada quantos mapas jogados renova, chance de Primoroso (o resto é
   * Encantado), preço base por raridade [Comum, Encantado, Primoroso] e crescimento por nível do item (o mesmo do ouro
   * dos monstros, monsters.json → scaling.goldGrowth, para o gasto acompanhar a renda).
   */
  /**
   * Lista de compras (automação): guarda `insigniaKeep` de cada Insígnia (troca as repetidas acima de keep + N), as
   * Lascas até `shardReserve` e os materiais até `materialKeep` (o resto vira Cinza pelas trocas) e nunca gasta a fração
   * `keepGold` do ouro em compras do estoque.
   */
  shopList: z.object({
    insigniaKeep: z.number().int().min(0),
    shardReserve: z.number().int().min(0),
    materialKeep: z.object({ ascension: z.number().int().min(0), reforge: z.number().int().min(0), polish: z.number().int().min(0) }),
    keepGold: z.number().min(0).max(1),
    /** O Mercador Errante só vende Cinza para a lista quando ela está abaixo disto. */
    ashWant: z.number().int().min(0),
    /**
     * Regra "prateleira": leva a oferta da prateleira de Insígnias só se ela melhora uma skill da barra (encaixe vazio ou
     * no lugar da atual) em pelo menos isto na prévia (0,1 = +10% no alvo, na limpeza ou +0,1 de defesa).
     */
    shelfMinGain: z.number().min(0),
  }),
  /**
   * Aposta (decisão do usuário em 2026-12-10): item do espaço escolhido com a raridade sorteada por `rarities` (peso
   * por raridade; a tela mostra a chance de cada uma antes), preço `price` × o crescimento do estoque por nível da área,
   * no máximo `perArea` apostas por área a cada renovação do estoque. O Abrasado entra depois num bloco próprio
   * (`gamble.unique`, especificação 3.11), sorteado antes desta tabela.
   */
  gamble: z.object({
    price: z.number().positive(),
    perArea: z.number().int().min(1),
    rarities: z.array(z.object({ rarity: z.number().int().min(0), weight: z.number().min(0) })).min(1)
      .refine((rows) => rows.some((r) => r.rarity === 2 && r.weight > 0), 'a proteção contra azar garante Primoroso: a tabela precisa ter a raridade 2'),
    /**
     * Proteção contra azar do Primoroso (decisão do usuário em 2026-12-10, parte 11): onde o teto da área deixa sair
     * Primoroso, a aposta número `guaranteeAt` seguida sem ele é garantida. Contador `pity['gamble:exquisite']`, um só
     * para todas as áreas (o do Abrasado, `gamble:unique`, segue a mesma regra).
     */
    exquisite: z.object({ guaranteeAt: z.number().int().min(2) }),
    /** Abrasado na aposta (especificação 3.11): sorteado antes de `rarities`, com proteção contra azar própria. */
    unique: z.object({
      chance: z.number().min(0).max(0.2),
      /** Chance × min(max, 1 + perBet × apostas seguidas sem Abrasado que podiam dar um). */
      pity: z.object({ perBet: z.number().min(0), max: z.number().min(1) }),
      /** A aposta número N seguida sem Abrasado é garantida. */
      guaranteeAt: z.number().int().min(1),
      /** A linha do Abrasado só aparece depois do 1º Abrasado no Registro. */
      afterFirst: z.boolean(),
      /** Desta faixa para cima, o Abrasado só sai na aposta depois de achado (3 = só os do Arauto). */
      foundOnlyBand: z.number().int().min(1).max(4),
    }),
  }),
  /**
   * Crisol (recombinador da forja, esqueleto aprovado em docs/auditoria/2026-12-10-ui/prototipo-crisol): chance de cada
   * afixo marcado vir, pelo número de marcados (1 a 5, decrescente); Cinza por peça que entra (× o nível do item, como a
   * Têmpera); e o peso a mais, no sorteio do resto, dos afixos das famílias que as peças de entrada já tinham.
   */
  crucible: z.object({
    keepChance: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()])
      .refine((k) => k.every((v, i) => v > 0 && v <= 1 && (i === 0 || v <= k[i - 1]!)), 'chance de manter entre 0 e 1 e sem subir com mais marcados'),
    ashPerItem: z.number().positive(),
    familyBias: z.number().min(1),
  }),
  shop: z.object({
    size: z.tuple([z.number().int().min(1), z.number().int().min(1)]).refine(([a, b]) => a <= b, 'faixa invertida'),
    refreshMaps: z.number().int().min(1),
    exquisiteChance: z.number().min(0).max(1),
    price: z.array(z.number().min(0)).length(3),
    priceGrowth: z.number().min(1),
  }),
  drops: z.object({
    itemChance: z.number(),
    goldChance: z.number(),
    materials: z.object({ ascension: z.number(), reforge: z.number(), polish: z.number(), insignia: z.number() }),
    bossItems: range,
    bossRarityBonus: z.number(),
    rareRarityBonus: z.number(),
    pity: z.object({ perMap: z.number(), max: z.number() }),
  }),
});

const filterRule = z.object({
  minRarity: z.number().int().min(0).max(3).optional(),
  maxRarity: z.number().int().min(0).max(3).optional(),
  slots: z.array(slotId).optional(),
  tierAtMost: z.number().int().min(1).max(5).optional(),
  tierCount: z.number().int().min(1).optional(),
  stats: z.array(statKey).optional(),
  better: z.boolean().optional(),
  action: z.enum(['keep', 'sell', 'disenchant']),
});
export type FilterRule = z.infer<typeof filterRule>;
export const filterRuleSchema = filterRule;
export const filterConfigSchema = z.object({ rules: z.array(filterRule), fallback: z.enum(['keep', 'sell', 'disenchant']) });
export type FilterConfig = z.infer<typeof filterConfigSchema>;
export const filtersSchema = z.object({ presets: z.record(z.string(), filterConfigSchema) });

export const eventsSchema = z.object({
  rupture: z.object({
    chance: z.number(), circleChanceBonus: z.number(), triggerDistance: z.number(),
    radiusStart: z.number(), radiusPerKill: z.number(), radiusMax: z.number(),
    durationStart: z.number(), durationPerKill: z.number(), durationMax: z.number(),
    spawnInterval: z.number(), spawnCount: range, rareEvery: z.number().int(), maxAlive: z.number().int(),
    maxAlivePerCircle: z.number().int(),
    shardsPerKill: range, ringChance: z.number(), heartCost: z.number().int(),
    /** Covil no modo automático: mapas de espera depois de vencer (`everyMaps`) e depois de perder (`retryMaps`). */
    autoLair: z.object({ everyMaps: z.number().int().min(1), retryMaps: z.number().int().min(1) }),
  }),
  shrine: z.object({
    chance: z.number(), duration: z.number(), triggerDistance: z.number(),
    kinds: z.array(z.object({ id: z.string(), mods: statMods })),
  }),
  coffer: z.object({
    chance: z.number(), triggerDistance: z.number(), guards: range, items: range, rarityBonus: z.number(), goldMult: z.number(),
  }),
  /**
   * Mercador Errante: chance por mapa (depois que a Bancada abre), N ofertas; item Encantado ou Primoroso do nível do
   * mapa pelo preço do estoque × `priceMult`, ou saco de Cinza (`ashAmount`) a `ashPrice` de ouro por unidade × o
   * crescimento de preço do estoque por nível.
   */
  merchant: z.object({
    chance: z.number().min(0).max(1), triggerDistance: z.number().positive(), offers: z.number().int().min(1),
    exquisiteChance: z.number().min(0).max(1), priceMult: z.number().positive(),
    ashChance: z.number().min(0).max(1), ashAmount: z.tuple([z.number().int().min(1), z.number().int().min(1)]).refine(([a, b]) => a <= b, 'faixa invertida'), ashPrice: z.number().positive(),
    /** Por quantos mapas as ofertas ficam no Mercador depois de o herói chegar ao Errante (contando o mapa em que chegou). */
    offerMaps: z.number().int().min(1),
  }),
  /**
   * Salas especiais (proposta de salas, 3.2): o Cofre Selado vai para a sala `vaultPrefab` (câmara com grade, a chave é o
   * elite da sala) e o Santuário para o nicho `nichePrefab`; o ponto `v` do desenho diz onde fica o baú ou o altar.
   */
  special: z.object({
    vaultPrefab: z.string(),
    /** Elites que guardam a câmara do cofre (a "chave"): um grupo a mais perto do baú, fora dos mapas de aprendizado. */
    vaultKeepers: z.number().int().min(0).max(4),
    nichePrefab: z.string(),
    /** Emboscada: a sala fecha as portas e vem `waves` ondas, cada uma com um grupo elite; no fim, um baú. */
    ambush: z.object({
      chance: z.number().min(0).max(1), minLevel: z.number().int().min(1), prefab: z.string(),
      waves: z.number().int().min(1).max(6), waveSize: z.tuple([z.number().int().min(1), z.number().int().min(1)]).refine(([a, b]) => a <= b, 'faixa invertida'),
      items: z.number().int().min(1), rarityBonus: z.number().int().min(0), goldMult: z.number().min(0), triggerDistance: z.number().positive(),
    }),
    /**
     * Sala de enxame: um Elite Conjurador (`leader`) já cercado de `initial` crias (`brood`, monstros fracos) que conjura
     * mais `wave` a cada `interval` s (com `cast` s de aviso), até `maxAlive` vivas e `total` no mapa. Matá-lo encerra.
     */
    swarm: z.object({
      chance: z.number().min(0).max(1), minLevel: z.number().int().min(1), leader: z.string(), brood: z.string(),
      initial: z.number().int().min(1), wave: z.number().int().min(1), interval: z.number().positive(), cast: z.number().min(0),
      maxAlive: z.number().int().min(1).max(60), total: z.number().int().min(1).max(200), radius: z.number().positive(),
      x: z.number(), y: z.number(), items: z.number().int().min(1), rarityBonus: z.number().int().min(0), goldMult: z.number().min(0),
    }).refine((s) => s.initial <= s.maxAlive && s.initial <= s.total, 'enxame: initial acima do teto'),
    /** Tesouro do chefe: depois do chefe, um baú no altar, em frente ao portão do fundo da sala dele. */
    treasure: z.object({
      chance: z.number().min(0).max(1), items: z.number().int().min(1), rarityBonus: z.number().int().min(0), goldMult: z.number().min(0),
      triggerDistance: z.number().positive(), x: z.number(), y: z.number(),
    }),
  }),
  /**
   * Objetivo pequeno quando não dá para avançar (proposta de salas, 3.4; decisão do usuário): depois de `afterMaps` mapas
   * vencidos sem passar no que a próxima área pede, cada mapa traz um objetivo (`kinds`, por peso) que a heroína cumpre
   * sozinha. Cumprido, sorteia a recompensa (`rewards`, por peso, com as chances à vista): um material da lista, um
   * ponto na barra que dá `bar.amount` de `bar.kind` ao chegar a `bar.need`, ou um baú. Sem prazo e sem castigo.
   */
  goals: z.object({
    afterMaps: z.number().int().min(1),
    kinds: z.array(z.tuple([z.enum(['marked', 'vault', 'ambush']), z.number().positive()])).min(1),
    rewards: z.array(z.tuple([z.enum(['material', 'bar', 'chest']), z.number().positive()])).min(1),
    materials: z.array(z.tuple([materialId, z.number().int().min(1), z.number().positive()])).min(1),
    bar: z.object({ need: z.number().int().min(1), kind: materialId, amount: z.number().int().min(1) }),
    chest: z.object({ items: z.number().int().min(1), rarityBonus: z.number().int().min(0) }),
  }),
});

// ─────────────── primeira hora: passos guiados (docs/jornada-progressiva.md) ───────────────

/** Contadores de ações feitas à mão pelo jogador (a automação e os passos olham para eles). */
export const onboardingCounter = z.enum(['equip', 'attr', 'skill', 'craft', 'filter', 'socket', 'heart', 'trade']);
export type OnboardingCounter = z.infer<typeof onboardingCounter>;
export const onboardingSchema = z.object({
  /** Fração da bolsa que abre o Filtro. */
  bagFill: z.number().min(0).max(1),
  /** A automação libera depois de N ações à mão ("o que o jogador repete vira automação"). */
  /** Mapas seguidos sem comando do jogador até ligar as automações que faltam (com aviso). */
  idleAuto: z.object({ maps: z.number().int().min(1) }),
  /** Presente da 1ª vitória nas zonas com `firstClearInsignia`: esta Insígnia (de cadeia), encaixada sozinha na vaga vazia
   *  da skill principal. Sem o campo, o presente é a Insígnia que mais aumenta o DPS da principal, guardada. */
  insigniaGift: z.object({ insignia: z.string() }).optional(),
  /**
   * Mapas seguidos com a tarefa de uma automação pendente (Lascas para um Coração...) sem o jogador fazer, mesmo mexendo
   * em outras coisas: liga a automação dela, com aviso (o jogador ativo não ficava com Lascas aos milhares).
   */
  taskAuto: z.object({ maps: z.number().int().min(1) }),
  /**
   * Modo de jogo (docs/propostas/aviso-modo-de-jogo.md): `reminders` = sessões em que o lembrete aparece depois da
   * escolha; `autoSkipSteps` = passos do guia que "a heroína joga sozinha" dá por feitos (o que a automação já faz).
   */
  playStyle: z.object({ reminders: z.number().int().min(0), autoSkipSteps: z.array(z.string()) }),
  automation: z.object({
    autoEquip: z.array(z.object({ counter: onboardingCounter, min: z.number().int().min(0) })).min(1),
    // Alocar automaticamente gasta atributos E skills: só libera depois de o jogador fazer os dois à mão.
    autoAllocate: z.array(z.object({ counter: onboardingCounter, min: z.number().int().min(0) })).min(1),
    // Ordens de forja: no fim do mapa, Têmpera e Afinar nos equipados (guardando parte do ouro).
    autoForge: z.array(z.object({ counter: onboardingCounter, min: z.number().int().min(0) })).min(1),
    // Forja do Coração: mantém um Coração pronto quando há Lascas (o Covil automático usa).
    autoHeart: z.array(z.object({ counter: onboardingCounter, min: z.number().int().min(0) })).min(1),
    // Lista de compras: trocas e compras do Mercador no fim do mapa, pelas regras ligadas.
    autoShop: z.array(z.object({ counter: onboardingCounter, min: z.number().int().min(0) })).min(1),
  }),
  steps: z.array(z.object({
    id: z.string(),
    when: z.enum(['upgradeInBag', 'attrPoints', 'skillPoints', 'ascensionStone', 'bagFill', 'insigniaFits']),
    /** O passo só começa depois de vencer esta zona. */
    afterCleared: z.string().optional(),
    /** ...e a partir deste nível (espaça os passos: a Bancada não chega junto com as Skills). */
    minLevel: z.number().int().min(1).optional(),
    /** Janela que o passo abre (some do jogo até lá). */
    unlock: z.enum(['skills', 'bench', 'filter']).optional(),
    /** Janela que o passo aponta no menu. */
    target: z.enum(['inventory', 'character', 'skills', 'bench', 'filter']),
    done: z.object({ counter: onboardingCounter, min: z.number().int().min(1) }),
  })).min(1),
}).refine((o) => o.playStyle.autoSkipSteps.every((id) => o.steps.some((st) => st.id === id)), {
  message: 'playStyle.autoSkipSteps cita um passo que não existe em steps', path: ['playStyle', 'autoSkipSteps'],
});
export type OnboardingStep = z.infer<typeof onboardingSchema>['steps'][number];


// ─────────────── poções do cinto: tipos e gatilhos (a Cura é a poção base, em config.json → potion) ───────────────

/**
 * Condições que o código sabe avaliar para beber uma poção do cinto. Os gatilhos que o jogador escolhe ficam em dados
 * (`potions.json → triggers`, cada um aponta para uma condição); um gatilho novo (por exemplo, "ao pegar fogo", com o
 * Antídoto, na parte C) entra com uma condição aqui e o resto em dados. `ailing`: qualquer doença; `chilled`: lenta ou
 * congelada.
 */
export const POTION_CONDITIONS = ['lifeBelow', 'bossInRoom', 'furyFull', 'ailing', 'burning', 'chilled', 'bleeding'] as const;
export const potionCondition = z.enum(POTION_CONDITIONS);
export type PotionCondition = z.infer<typeof potionCondition>;

/** Poção do cinto: cargas, recarga, quanto tempo o efeito dura e o que ela faz (um ou mais efeitos). */
export const potionTypeSchema = z.object({
  id: z.string().min(1),
  charges: z.number().int().min(1),
  cooldown: z.number().min(0),
  duration: z.number().positive(),
  /** Cura esta fração da vida ao longo de `duration` (afetada pela cura de poção dos itens). */
  lifeOverTime: z.number().positive().optional(),
  /** Enche a Fúria até esta fração do máximo. */
  furyFill: z.number().min(0).max(1).optional(),
  /** Escudo que absorve dano até esta fração da vida, enquanto dura. */
  ward: z.number().positive().optional(),
  /** Mods enquanto dura. */
  mods: statMods.optional(),
  /** Antídoto: tira as doenças da heroína e protege delas enquanto dura. */
  cure: z.literal(true).optional(),
}).refine((p) => p.lifeOverTime !== undefined || p.furyFill !== undefined || p.ward !== undefined || p.mods !== undefined || p.cure !== undefined, {
  message: 'poção sem efeito',
});
export type PotionTypeDef = z.infer<typeof potionTypeSchema>;

export const potionsSchema = z.object({
  /** Vagas extras de poção por base de cinto (sem cinto, nenhuma). */
  beltSlots: z.record(z.string(), z.number().int().min(0).max(4)),
  /** Limites de vida que a janela de comportamento oferece para a condição de vida. */
  thresholds: z.array(z.number().min(0.1).max(0.9)).min(1),
  /** Gatilhos que o jogador escolhe, na ordem da janela. */
  triggers: z.array(z.object({ id: z.string().min(1), when: potionCondition })).min(1),
  /** Gatilho e limite de uma vaga nova (sem poção: o padrão continua o de antes). */
  slotDefault: z.object({ trigger: z.string(), at: z.number().min(0.1).max(0.9) }),
  types: z.array(potionTypeSchema).min(1),
});
export type PotionsData = z.infer<typeof potionsSchema>;

// ─────────────── Abrasados (docs/especificacao-unicos-gatilhos.md, 2.5) ───────────────

/** Modificador fixo: a faixa do percentil 0 ao 1 (o item guarda só o percentil). */
const uniqueMod = z.object({ stat: statKey, range, int: z.boolean().default(true) });

/**
 * Nível do despertar (como os marcos de skill). Chaves de `add`/`set`: "<id do gatilho>.<caminho>", por exemplo
 * "bellringer_arc.jumps" ou "penitent_toll.grant.fury"; conferidas em `src/sim/data.ts` (o caminho precisa existir
 * depois de aplicado e o gatilho continuar válido).
 */
const awakenStep = z.strictObject({
  at: z.number().int().min(1).max(3),
  add: z.record(z.string(), z.number()).optional(),
  set: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])).optional(),
  /** Gatilho novo a partir deste nível. */
  triggers: z.array(triggerSchema).optional(),
  mods: statMods.optional(),
  /** Multiplica a desvantagem (0,5 = pela metade; 0 = some). */
  drawbackMult: z.number().min(0).max(1).optional(),
});
export type AwakenStep = z.infer<typeof awakenStep>;

export const UNIQUE_RULES = ['noLeech'] as const;

export const uniqueDefSchema = z.object({
  id: z.string().min(1),
  slot: slotId,
  /** Bases por nível: o drop usa a de maior `dl` ≤ nível da área (a 1ª, se nenhuma couber). */
  bases: z.array(z.string()).min(1),
  minLevel: z.number().int().min(1),
  /** Faixa: 1 frequente, 2 incomum, 3 raríssima. */
  band: z.number().int().min(1).max(3),
  mods: z.array(uniqueMod).min(2).max(6),
  drawback: z.object({
    mods: z.partialRecord(statKey, z.number().max(0)),
    rules: z.array(z.enum(UNIQUE_RULES)).default([]),
  }),
  mechanic: z.array(triggerSchema).min(1).max(3),
  awaken: z.tuple([awakenStep, awakenStep, awakenStep]).refine((a) => a.every((s, i) => s.at === i + 1), 'despertar fora de ordem (1, 2, 3)'),
  /** Presets e skills que ele favorece (o bot equipa no preset listado; a dica cita as skills). */
  builds: z.array(z.string()).min(1),
});
export type UniqueDef = z.infer<typeof uniqueDefSchema>;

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
    /** Círculo mínimo (0 = qualquer conteúdo onde o chefe aparece, como o Covil). */
    minCircle: z.number().int().min(0),
    chance: z.number().min(0).max(1),
    pity: z.object({ perWin: z.number().min(0), max: z.number().min(1) }),
    /** Garantido na N-ésima vitória seguida sem Abrasado deste contador. */
    guaranteeAt: z.number().int().min(1),
    /**
     * Contador da proteção contra azar (`pity['u:<pityKey>']`; sem ele, o do chefe). Chefes com o mesmo contador
     * dividem a contagem: quem alterna de zona nos Círculos não espera o dobro pela garantia. A tabela continua a do chefe.
     */
    pityKey: z.string().min(1).optional(),
    uniques: z.array(z.string()).min(1),
  })),
  /** O 1º Abrasado, garantido na 1ª vitória do Círculo I com o Registro vazio, pelo preset do herói ("*" = os outros). */
  first: z.record(z.string(), z.string()).refine((r) => r['*'] !== undefined, 'falta o padrão "*"'),
  /** Círculo da 1ª vitória que dá o Abrasado garantido. */
  firstCircle: z.number().int().min(1),
  uniques: z.array(uniqueDefSchema).min(1),
});
export type UniquesData = z.infer<typeof uniquesSchema>;
