import { z } from 'zod';
import { filterConfigSchema, skillKind } from '../data/schemas';

/** Esquema do estado persistente (fonte única dos tipos do save). O mapa em andamento não é salvo. */

export const EQUIP_SLOTS = ['weapon', 'shield', 'helm', 'chest', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2'] as const;
export const equipSlot = z.enum(EQUIP_SLOTS);
export type EquipSlot = z.infer<typeof equipSlot>;

export const affixRollSchema = z.object({
  id: z.string(),
  tier: z.number().int().min(1).max(5),
  roll: z.number().min(0).max(1),
});
export type AffixRoll = z.infer<typeof affixRollSchema>;

/** 0 Comum, 1 Encantado, 2 Primoroso, 3 Abrasado (o único com mecânica própria, src/data/uniques.json). */
export const raritySchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
export type Rarity = z.infer<typeof raritySchema>;

export const itemSchema = z.object({
  id: z.string(),
  baseId: z.string(),
  rarity: raritySchema,
  ilvl: z.number().int().min(1),
  seed: z.number().int(),
  actions: z.number().int().min(0),
  origin: z.object({ src: z.string(), tick: z.number() }),
  era: z.number().int(),
  tradable: z.boolean(),
  implicits: z.array(affixRollSchema),
  affixes: z.array(affixRollSchema),
  temper: z.number().int().min(0).max(5),
  reforgeCount: z.number().int().min(0),
  ashInvested: z.number().min(0),
  locked: z.boolean(),
  name: z.tuple([z.number().int(), z.number().int()]).nullable(),
  /** Calor: orçamento das ações dirigidas (Afinar, Grampo). Nasce cheio e só diminui. */
  heat: z.number().int().min(0),
  heatMax: z.number().int().min(0),
  /** Afixo preso pelo Grampo para a próxima Reforja (id do afixo), ou null. */
  clamp: z.string().nullable(),
  /** Vezes que o Calor do item foi avivado com ouro (o preço dobra a cada uma). */
  kindled: z.number().int().min(0),
  /** Abrasado: qual (uniques.json) e quantos abates com ele equipado (o nível do despertar sai da tabela atual). */
  unique: z.object({ id: z.string(), kills: z.number().int().min(0) }).nullable(),
});
export type Item = z.infer<typeof itemSchema>;

/** Registro de Abrasados (fora da Era): quantos achou, quando foi o 1º, o melhor nível de item e o maior despertar. */
export const uniqueLogEntrySchema = z.object({
  found: z.number().int().min(1),
  firstTick: z.number().int().min(0),
  bestLevel: z.number().int().min(1),
  maxKills: z.number().int().min(0),
});
export type UniqueLogEntry = z.infer<typeof uniqueLogEntrySchema>;

const attrsSchema = z.object({ str: z.number().int(), dex: z.number().int(), int: z.number().int(), vit: z.number().int() });
export type Attrs = z.infer<typeof attrsSchema>;
export type AttrKey = keyof Attrs;

/**
 * Vaga de poção do cinto: o tipo (null = vazia) e o gatilho, pelos ids de `potions.json` (um id que os dados não têm
 * mais deixa a vaga parada, sem quebrar o save). `at` é o limite de vida da condição de vida.
 */
export const potionSlotSchema = z.object({
  type: z.string().nullable(),
  trigger: z.string(),
  at: z.number().min(0.1).max(0.9),
});
export type PotionSlotConfig = z.infer<typeof potionSlotSchema>;

export const aiSchema = z.object({
  order: z.array(z.number().int().min(0).max(3)).length(4),
  /** Limite de vida da Cura (a poção base). */
  potionAt: z.number().min(0).max(0.9),
  mode: z.enum(['aggressive', 'cautious']),
  /** Vagas do cinto, em ordem (só valem as que o cinto equipado abre). */
  potions: z.array(potionSlotSchema).max(4),
});
export type AiConfig = z.infer<typeof aiSchema>;

const mapSampleSchema = z.object({ ticks: z.number(), kills: z.number(), xp: z.number(), gold: z.number(), died: z.boolean() });
export type MapSample = z.infer<typeof mapSampleSchema>;

export const characterSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(24),
  classId: z.string(),
  level: z.number().int().min(1),
  xp: z.number().min(0),
  attrs: attrsSchema,
  attrPoints: z.number().int().min(0),
  skillPoints: z.number().int().min(0),
  /** Pontos de Talento livres (árvore da classe), separados dos ranks de skill (F11, decisão D1). */
  talentPoints: z.number().int().min(0),
  tree: z.record(z.string(), z.number().int().min(0)),
  loadout: z.array(z.string().nullable()).length(4),
  /** Vagas de skill já abertas (classes.json → slotUnlock); as skills de cada uma têm o rank 1 de graça. */
  slotsOpen: z.array(skillKind),
  insignias: z.record(z.string(), z.tuple([z.string().nullable(), z.string().nullable()])),
  /** Escolha em cada marco de skill: skill → rank do marco → opção. */
  branches: z.record(z.string(), z.record(z.string(), z.string())),
  ai: aiSchema,
  equipment: z.partialRecord(equipSlot, itemSchema),
  inventory: z.array(itemSchema),
  progress: z.object({
    cleared: z.array(z.string()), bosses: z.array(z.string()), circles: z.boolean(),
    /** Mapas concluídos por zona da campanha (o chefe do Pátio só aparece no 3º). */
    zoneMaps: z.record(z.string(), z.number().int().min(0)),
    /** Mapas concluídos por Círculo (chave: o número): liga a segunda regra dele. */
    circleMaps: z.record(z.string(), z.number().int().min(0)),
  }),
  mapChoice: z.object({ zone: z.string(), circle: z.number().int().min(0) }),
  autoMode: z.enum(['repeat', 'advance']),
  /** Preset de build usado pela "sugestão" / alocação automática de pontos. */
  preset: z.string(),
  /** Mapas concluídos seguidos e mortes seguidas no conteúdo atual (avançar / recuar automático). */
  streak: z.number().int().min(0),
  fails: z.number().int().min(0),
  /** Venceu esta zona da campanha pela 1ª vez sem cumprir os checks da próxima: avança no 1º mapa em que passarem. */
  awaitChecks: z.string().optional(),
  /** Itens vendidos por falta de espaço desde que a bolsa encheu (a bolsa mostra a conta; zera quando há espaço). */
  bagSold: z.number().int().min(0),
  /** Mapas até o Covil automático poder voltar (depois de vencer ou de perder nele). */
  lairWait: z.number().int().min(0),
  /**
   * Fervor do mapa por Círculo (chave: número do Círculo). `auto`: o modo avançar sobe e desce sozinho pelos checks
   * (escolher à mão desliga); `best`: recorde de Fervor vencido por Círculo (telemetria); `wait`: mapas limpos até o
   * automático poder subir de novo.
   */
  /**
   * Objetivo pequeno (proposta de salas, 3.4): mapas vencidos seguidos sem poder avançar (`stuck`) e a barra que dá uma
   * Pedra de Ascensão (`bar`, de 0 a `events.goals.bar.need`).
   */
  goals: z.object({ stuck: z.number().int().min(0), bar: z.number().int().min(0) }),
  fervor: z.object({
    auto: z.boolean(),
    level: z.record(z.string(), z.number().int().min(0)),
    best: z.record(z.string(), z.number().int().min(0)),
    wait: z.number().int().min(0),
  }),
  stats: z.object({ kills: z.number(), deaths: z.number(), maps: z.number(), createdTick: z.number() }),
  recentMaps: z.array(mapSampleSchema),
});
export type Character = z.infer<typeof characterSchema>;

export const ledgerEventSchema = z.object({ t: z.number(), k: z.string(), d: z.number(), r: z.string() });
export type LedgerEvent = z.infer<typeof ledgerEventSchema>;
export const ledgerSummarySchema = z.object({ day: z.number().int(), k: z.string(), gained: z.number(), spent: z.number() });
export type LedgerSummary = z.infer<typeof ledgerSummarySchema>;

/** Uma linha da Lixeira: uma peça vendida ou desmanchada, ou um lote inteiro (Desfazer devolve todas; save v19). */
export const trashEntrySchema = z.object({
  items: z.array(itemSchema).min(1),
  action: z.enum(['sell', 'disenchant']),
  got: z.object({ kind: z.string(), amount: z.number() }),
  tick: z.number(),
});
export type TrashEntry = z.infer<typeof trashEntrySchema>;

export const settingsSchema = z.object({
  equipCriterion: z.enum(['dps', 'ehp', 'balanced']),
  ruptureChoice: z.enum(['enter', 'ignore']),
  autoEquip: z.boolean(),
  autoAllocate: z.boolean(),
  /** Ordens de forja (Têmpera e Afinar nos equipados no fim do mapa). */
  autoForge: z.boolean(),
  /** Forja do Coração: mantém um Coração pronto quando há Lascas. */
  autoHeart: z.boolean(),
  /** Lista de compras: trocas e compras do Mercador no fim do mapa. */
  autoShop: z.boolean(),
  /** Regras da lista de compras que o jogador liga e desliga. */
  shopList: z.object({ stock: z.boolean(), insignias: z.boolean(), shards: z.boolean(), materials: z.boolean(), shelf: z.boolean() }),
});
export type GameSettings = z.infer<typeof settingsSchema>;

/** Oferta do Mercador Errante: um item (Encantado ou Primoroso do nível do mapa) ou um saco de Cinza Arcana. */
export const merchantOfferSchema = z.object({
  index: z.number().int().min(0),
  kind: z.enum(['item', 'ash']),
  item: itemSchema.nullable(),
  /** Cinza Arcana no saco (0 nas ofertas de item). */
  amount: z.number().int().min(0),
  price: z.number().int().min(1),
  bought: z.boolean(),
});
export type MerchantOffer = z.infer<typeof merchantOfferSchema>;

export const gameStateSchema = z.object({
  seed: z.number().int(),
  tick: z.number().int().min(0),
  mapCounter: z.number().int().min(0),
  idCounter: z.number().int().min(0),
  /** `burst`: recorde de estouro da Era (mortes em 1 s) e o tick do 1º estouro de 20+ (`null`: ainda não). */
  era: z.object({
    id: z.number().int(), startTick: z.number(),
    burst: z.object({ record: z.number().int().min(0), first20Tick: z.number().nullable() }),
  }),
  wallet: z.record(z.string(), z.number().min(0)),
  chest: z.array(z.array(itemSchema)),
  characters: z.array(characterSchema),
  active: z.string(),
  legend: z.object({ level: z.number().int().min(0), xp: z.number().min(0), points: z.number().int().min(0) }),
  campaignDone: z.boolean(),
  freeResetUsed: z.boolean(),
  filter: z.object({ preset: z.string(), custom: filterConfigSchema }),
  settings: settingsSchema,
  ledger: z.object({ events: z.array(ledgerEventSchema), summaries: z.array(ledgerSummarySchema) }),
  trash: z.array(trashEntrySchema),
  pity: z.record(z.string(), z.number().min(0)),
  /** Registro de Abrasados por id (não some numa Era nova, como a Crônica). */
  uniqueLog: z.record(z.string(), uniqueLogEntrySchema),
  seenTips: z.array(z.string()),
  /** Primeira hora (docs/jornada-progressiva.md): ações à mão, passos feitos, janelas e automações liberadas. */
  onboarding: z.object({
    counters: z.record(z.string(), z.number().int().min(0)),
    done: z.array(z.string()),
    unlocked: z.array(z.string()),
    /** "Já conheço ARPG": tudo liberado de uma vez. */
    skipped: z.boolean(),
    /** Mapas seguidos sem nenhum comando do jogador (liga as automações que faltam, onboarding.json → idleAuto). */
    idleMaps: z.number().int().min(0),
    /** Mapas seguidos com a tarefa de cada automação travada pendente (onboarding.json → taskAuto). */
    pending: z.record(z.string(), z.number().int().min(0)),
    /**
     * Modo de jogo da conta, perguntado ao criar o primeiro herói: `null` = ainda não perguntado (a pergunta está na tela),
     * `undecided` = "Decidir depois" (joga como "Eu cuido").
     */
    playStyle: z.enum(['auto', 'manual', 'undecided']).nullable(),
    /** Lembrete do modo: sessões em que já apareceu e "Não mostrar de novo". */
    playNotice: z.object({ shown: z.number().int().min(0), never: z.boolean() }),
  }),
  pendingLair: z.boolean(),
  /** Estoque do Mercador (src/sim/shop.ts): mapas desde a última renovação, renovação atual e índices comprados por área. */
  shop: z.object({
    maps: z.number().int().min(0),
    gen: z.number().int().min(0),
    bought: z.record(z.string(), z.array(z.number().int().min(0))),
    /** Apostas feitas por área na renovação atual (o limite volta quando o estoque renova). */
    gambles: z.record(z.string(), z.number().int().min(0)),
    /** Mapas jogados quando a heroína levou a Insígnia da prateleira (-1: nunca); ela vende uma por mapa. */
    shelfAt: z.number().int().min(-1),
  }),
  /**
   * Ofertas do Mercador Errante depois de o herói chegar até ele: ficam no Mercador por `mapsLeft` mapas (contando o
   * atual), mesmo depois de o mapa acabar (decisão de 2026-12-10: não punir quem não estava olhando). null sem Errante.
   */
  wanderer: z.object({ offers: z.array(merchantOfferSchema), mapsLeft: z.number().int().min(0) }).nullable(),
});
export type GameStateData = z.infer<typeof gameStateSchema>;
