import type { Atmosphere, DmgType, FilterConfig, InsigniaFamily, SlotId, StatKey, TradeId } from '../data/schemas';
import type { InsigniaGain } from '../sim/insigniaPreview';
import type { FrameFx, RunPhase } from '../sim/combat';
import type { EventView } from '../sim/events/types';
import type { CheckResult, DeathSummary, MapReport, Need, Toast } from '../sim/game';
import type { Automation } from '../sim/onboarding';
import type { EhpInfo } from '../sim/stats';
import type { FervorEffect } from '../sim/map';
import type { PotionsView } from '../sim/potionsView';
import type { AiConfig, AttrKey, EquipSlot, GameSettings } from '../sim/state';
import type { OriginPart } from '../sim/origin';
import type { VowWarning, WhatIf } from '../sim/treeWhatIf';
import type { EleType, Gain, Veto } from '../sim/compare';
import type { VowDef } from '../data/schemas';

/** Snapshot leve, todo tick (10/s; 1/s com a aba oculta). Arrays planos para não alocar objetos por monstro. */
export interface FrameSnapshot {
  tick: number;
  roomKey: string;
  room: RoomView | null;
  phase: RunPhase;
  phaseFrac: number;
  hero: {
    x: number; y: number; face: number; hp: number; maxHp: number; mana: number; maxMana: number;
    fury: number; furyMax: number; cast: string | null; castFrac: number; moving: boolean; hurt: boolean;
    potions: number; potionsMax: number; buffs: { id: string; frac: number }[];
    /** Nível atual: a arena diz quantos níveis subiram ("+1") sobre a cabeça. */
    level?: number;
    /** Aura equipada (sempre ligada): a arena desenha um aro nos pés da heroína. */
    aura: string | null;
    /** Altura do Salto (0 no chão, 1 no alto do arco): a arena levanta a heroína e deixa a sombra no chão. */
    air: number;
    /** Progresso 0..1 do voo do Salto (null no chão): escolhe o quadro do golpe de salto da heroína. */
    leapFrac: number | null;
    /** Guarda do Revide armada (o próximo golpe recebido é revidado): a arena acende a silhueta de aço. */
    guard: boolean;
    /**
     * Votos feitos (ids dos nós: vow_blood_pact, vow_fuse, vow_bastion, vow_steady_hand, vow_banked_ember): a arena
     * desenha a marca de cada um na heroína. Opcional até a simulação da árvore nova (F11) mandar.
     */
    vows?: string[];
    /** Teto de brasas da Pira Adormecida (0 ou ausente sem o Voto). */
    bankMax?: number;
  };
  /** Brasas guardadas pela Pira: pares x, y (estado, não evento: a arena as desenha enquanto existirem). */
  bank?: number[];
  /** id, kind, tier, x, y, hpFrac, flags (1 stun, 2 windup, 4 flash, 8 chill, 16 aggro), size, event */
  mons: number[];
  /** x, y, vx, vy, arte (0 lâmina espectral, 1 redemoinho, 2 corte voador), elemento (0-3) */
  proj: number[];
  /** x, y, dmgType(0-3) */
  mproj: number[];
  /** x, y, r, frac(0..1), dmgType, fromHero */
  tele: number[];
  /** x, y, x2, y2, w (as brasas de gatilho vêm como círculo: x2 = x, y2 = y, w = raio) */
  ground: number[];
  /** Poças que machucam a heroína (fogo de chefe e de regra de Círculo): x, y, r, dmgType. */
  haz: number[];
  /** Invocações de gatilho: x, y, tipo (índice em triggers.json → summons), fração do tempo que falta. */
  summons: number[];
  events: EventView[];
  fx: FrameFx[];
  cds: number[];
  /** Segundos de recarga que faltam e por que cada vaga não pode ser usada agora (null = pronta). */
  cdSec: number[];
  block: ('cd' | 'mana' | 'fury' | null)[];
  map: {
    /** Calor da sala pelo Fervor do mapa (0 = só a cor do bioma). */
    heat: number;
    content: string; zone: string; circle: number; level: number; room: number; rooms: number; kills: number; seconds: number; boss: { kind: string; frac: number } | null;
    /** Inimigos vivos e o total que entrou na sala atual. */
    foes: { left: number; total: number };
    /** Onda de reforço atual da sala e quantas há (1 de 1 = sem ondas). */
    wave: { n: number; of: number };
    /** O raro vivo mais perto, com os afixos (barra dourada no alto). */
    rare: { kind: string; mods: string[]; frac: number } | null;
    /** O mapa termina num chefe? (no Pátio, só a partir do 3º mapa) */
    bossRoom: boolean;
    /** O que há em cada sala (rota do mapa): chefe, quantos raros e os eventos (cofre, santuário, Ruptura). */
    plan: RoomPlanView[];
    /** Objetivo pequeno do mapa (quando a heroína não consegue avançar), com as chances da recompensa à vista. */
    goal: GoalView | null };
}

/**
 * Objetivo pequeno (proposta de salas, 3.4): tipo, sala, se foi cumprido e a recompensa sorteada ao cumprir, com a
 * chance de cada uma (contrato ético: chance à vista) e a barra da Pedra de Ascensão.
 */
export interface GoalView {
  kind: 'marked' | 'vault' | 'ambush';
  room: number;
  done: boolean;
  rewards: { kind: 'material' | 'bar' | 'chest'; chance: number }[];
  materials: { kind: string; amount: number; chance: number }[];
  bar: { have: number; need: number; kind: string; amount: number };
  chestItems: number;
}

export interface RoomPlanView { boss: boolean; rares: number; events: string[] }

/** Enviado só quando a sala muda. `kinds` traduz o índice de tipo de monstro dos arrays de frame. */
export interface RoomView {
  biome: string; palette: string; tiles: string[]; ambient: number; seed: number; kinds: string[];
  /** Cor do bioma sobre o chão, e o calor do Fervor: a tinta para a qual ela anda e a brasa das bordas. */
  ambientColor: string; heat: { color: string; seconds: number; max: number; edge: { color: string; alpha: number } };
  /** Ar da Era e luz do bioma (rooms.json → atmosphere, ou o padrão). */
  atmosphere: Atmosphere;
}

export interface AffixView { id: string; stat: StatKey; tier: number; value: number; min: number; max: number; fixed: boolean }

/**
 * Uma linha da comparação lado a lado: o mesmo atributo na peça vestida e na da bolsa (implícito com implícito, afixo com
 * afixo), e a diferença (bolsa − vestida). `base`: número da base (dano médio por golpe, armadura, bloqueio, vida).
 */
export interface CompareRow { kind: 'base' | 'affix'; stat: string; fixed: boolean; worn: number | null; bag: number | null; diff: number }

/** Uma skill da barra antes → depois: rank, DPS contra os monstros da zona e contra o chefe (null: skill sem dano). */
export interface CompareSkillRow { id: string; rank: [number, number]; zone: [number, number] | null; boss: [number, number] | null }

/**
 * A peça da bolsa num espaço (os anéis têm dois). `verdict`: melhor para a build; `warn` parece melhor (a ficha sobe ou
 * algo ganha) mas a build perde; `worse`; `same`. `auto`: o que "Equipar melhorias" (e a troca automática) faz com ela
 * aqui: veste (`equip`), veste noutro espaço (`elsewhere`), deixa na bolsa por veto (`keep`), veste outra peça melhor
 * neste espaço (`other`), não a veste porque as outras trocas da lista já cobrem o ganho (`later`), não tira a vestida
 * travada (`locked`) nem o Abrasado vestido (`brand`), nunca veste um Abrasado (`unique`) ou não é melhoria (`none`).
 * `autoSlot`: o espaço do texto (onde ela vai, ou onde vai a outra peça).
 */
export interface CompareSlotView {
  slot: EquipSlot;
  worn: ItemView | null;
  verdict: 'better' | 'warn' | 'worse' | 'same';
  auto: 'equip' | 'elsewhere' | 'keep' | 'other' | 'later' | 'locked' | 'brand' | 'unique' | 'none';
  autoSlot: EquipSlot | null;
  vetoes: Veto[];
  gains: Gain[];
  rows: CompareRow[];
  skills: CompareSkillRow[];
  life: [number, number];
  /** A Defesa da ficha (vida efetiva média) e a vida efetiva contra o dano da zona, com a recuperação de uma luta. */
  defense: [number, number];
  zoneDefense: [number, number];
  /** Vida recuperada por segundo de luta (regeneração, roubo de vida, vida por abate). */
  recovery: [number, number];
  /** Resistência efetiva aqui, com o que a zona pede (null: não pede). */
  res: { type: EleType; from: number; to: number; need: number | null }[];
  /** Os três números da ficha (Dano, Vida, Defesa) em diferença absoluta, para a prévia à direita. */
  delta: { dps: number; life: number; ehp: number };
}

/** A comparação lado a lado da peça pedida (`compareItem`): um espaço escolhido e todos em que ela cabe. */
export interface CompareView {
  itemId: string;
  item: ItemView;
  slot: EquipSlot;
  slots: CompareSlotView[];
  /** A zona da conta: as famílias, o chefe e os tipos de dano que ela bate (do mais forte ao mais fraco). */
  zone: { id: string; families: string[]; boss: string | null; dmgTypes: DmgType[] };
  /** A troca automática está ligada (senão o texto fala de "Equipar melhorias"). */
  autoOn: boolean;
}

export interface ItemView {
  id: string;
  baseId: string;
  slot: SlotId;
  rarity: 0 | 1 | 2 | 3;
  ilvl: number;
  temper: number;
  name: [number, number] | null;
  locked: boolean;
  implicits: AffixView[];
  affixes: AffixView[];
  base: { dmg?: [number, number]; aps?: number; crit?: number; armor?: number; block?: number; life?: number };
  sell: number;
  ash: number;
  bestTier: number;
  reforgeCount: number;
  /** Calor (orçamento do Afinar e do Grampo) e o afixo preso pelo Grampo. */
  heat: number;
  heatMax: number;
  clamp: string | null;
  /**
   * A peça no espaço em que ela fica: `better` (seta verde: ganha e nada veta), `warn` (gema de alerta: a ficha sobe, mas
   * a build perde e a troca automática não a veste), `dps` e `ehp` da conta da build, `delta` dos três números da ficha.
   */
  cmp: { dps: number; ehp: number; better: boolean; warn: boolean; slot: EquipSlot; delta: { dps: number; life: number; ehp: number } } | null;
  /** Abrasado: tudo pronto do worker (a tela só traduz e desenha). */
  unique: UniqueView | null;
}

/** Linha de texto pronta: chave do i18n e os números dos dados (`tier` é um id de tier, traduzido por `tier.<id>`). */
export interface TextLine { key: string; params: Record<string, number | string> }

export interface UniqueView {
  id: string;
  /** Nível do despertar (0–3), abates com o item equipado e os abates do próximo nível (null no 3). */
  level: number;
  kills: number;
  prev: number;
  next: number | null;
  /** Mecânica no nível atual: uma linha por gatilho (`trig.<id>`), mais extras (ex.: a cura do Cilício desperto). */
  mech: TextLine[];
  /** Desvantagem no nível atual: mods negativos (já × o despertar) e regras (`unique.rule.<id>`). */
  drawback: { stat: StatKey; value: number }[];
  rules: string[];
}

/** Linhas da ficha de Atributos que mostram a origem do número. */
export type OriginLine = 'crit' | 'critMulti' | 'aps' | 'weapon' | 'armor' | 'evade' | 'block' | 'regen' | 'move' | 'itemFind' | 'goldFind' | 'cdr'
  | 'resFire' | 'resCold' | 'resLight';

export interface StatsView {
  dps: number;
  ehp: EhpInfo;
  life: number;
  mana: number;
  lifeRegen: number;
  manaRegen: number;
  leech: number;
  armor: number;
  armorReduction: number;
  evade: number;
  block: number;
  res: { fire: number; cold: number; light: number };
  resEff: { fire: number; cold: number; light: number };
  resPenalty: number;
  critChance: number;
  critMulti: number;
  aps: number;
  weapon: { min: number; max: number };
  moveSpeed: number;
  itemFind: number;
  goldFind: number;
  cdr: number;
  furyMax: number;
  attrs: { str: number; dex: number; int: number; vit: number };
  baseAttrs: { str: number; dex: number; int: number; vit: number };
  /** O que 1 ponto de cada atributo dá (dos dados), para a ficha descrever o próximo ponto. */
  attrPerPoint: Record<'str' | 'dex' | 'int' | 'vit', { stat: StatKey; v: number }[]>;
  breakdown: { added: Record<DmgType, number>; physInc: number; eleInc: number; damageInc: number; attackSpeedInc: number; critChanceInc: number };
  /** Tela de Atributos: os três números depois de +1 ponto em cada atributo (diferenças absolutas, como `cmp.delta`). */
  attrPreview: Record<AttrKey, { dps: number; life: number; ehp: number }>;
  /** Pontos seus (distribuídos e os iniciais da classe) e os que vêm de itens e talentos, por atributo. */
  attrSplit: Record<AttrKey, { own: number; bonus: number }>;
  /** De onde vem cada número da ficha: cada fonte (itens, talentos, auras, atributos) com o modificador e o valor. */
  origin: Record<OriginLine, OriginPart[]>;
  /** Valores de base dos números da ficha (arma equipada, ou desarmado; classe; dados). */
  bases: { crit: number; aps: number; critMulti: number; regen: number; move: number };
  /** Penalidade de resistência do conteúdo atual e de onde ela vem (área e Círculo). */
  resZone: { zone: string; circle: number; penalty: number };
  /** Tetos dos dados (resistência, esquiva, bloqueio, crítico, recarga, achado de itens). */
  caps: { res: number; evade: number; block: number; crit: number; cdr: number; itemFind: number };
}

export interface TreeEntryView {
  id: string;
  isSkill: boolean;
  kind: string | null;
  tier: number;
  rank: number;
  max: number;
  available: boolean;
  err: string | null;
  tags: string[];
  preview: { dps: number; ehp: number } | null;
  req: Record<string, number> | null;
  /** Talento: ramo, se é notável e o efeito por rank (stat e valor). Skills: null, false e []. */
  branch: 'blood' | 'iron' | 'fury' | null;
  notable: boolean;
  mods: { stat: StatKey; v: number }[];
  /** Talento com gatilho: o id (texto em `trig.<id>`) e os números dele. */
  trig?: { id: string; params: Record<string, number> } | null;
  /**
   * Árvore nova (F11), só nos talentos. `sub`: sub-ramo; `pos`: [coluna, linha] para desenhar; `reqAny`: basta um.
   * `state`: aceso (tem ponto), comprável (abre e há ponto de Talento) ou travado, com `lock` = motivo (`err.*`) e números.
   * `whatIf`: a ficha com 1 ponto a mais (Voto comprado: o que ele faz hoje). `vow`: as regras do Voto para o texto.
   * `trigs`: todos os gatilhos do nó (o `trig` acima é só o 1º, da tela antiga).
   */
  sub?: string;
  /** Tipo do talento: comum, notável ou Voto. */
  nodeKind?: 'small' | 'notable' | 'vow';
  /** Dá para devolver 1 ponto agora (`refundTalent`, sem custo); senão o motivo (`err.*`). */
  canRefund?: boolean;
  refundErr?: string | null;
  /** O "−" bloqueado: o texto (`tree.refund.*`) com quem depende do ponto (`node`, um id de talento) e os números. */
  refundLock?: { key: string; params: Record<string, string | number> } | null;
  /**
   * Os três números da tela (diferenças absolutas, como `rankPreview` das skills): com 1 ponto a mais (só no nó
   * comprável) e com 1 ponto a menos (só quando o "−" pode tirar). A vida efetiva é a da ficha, sem o sustento.
   */
  buyPreview?: { dps: number; life: number; ehp: number } | null;
  refundPreview?: { dps: number; life: number; ehp: number } | null;
  pos?: [number, number];
  reqAny?: string[] | null;
  state?: 'lit' | 'buyable' | 'locked';
  lock?: { key: string; params: Record<string, string | number> } | null;
  whatIf?: WhatIf | null;
  vow?: VowDef | null;
  /** Números do texto `vow.<id>.desc`. */
  vowParams?: Record<string, number> | null;
  trigs?: { id: string; params: Record<string, number> }[];
}

/** Marco de rank de uma skill: fixo (com nome) ou escolha entre 2. `params` são os números dos dados. */
export interface MilestoneView {
  at: number;
  reached: boolean;
  id: string | null;
  params: Record<string, number>;
  options: { id: string; chosen: boolean; params: Record<string, number> }[] | null;
}

/** Uma skill da classe na janela de Skills (o worker calcula tudo; a tela só desenha). */
export interface SkillView {
  id: string;
  kind: 'main' | 'area' | 'buff' | 'ultimate';
  /** Rank pelos pontos e rank que vale (com "+rank" dos itens). */
  rank: number;
  rankWithItems: number;
  cap: number;
  /** Vaga em que está equipada (0–3) ou null. */
  slot: number | null;
  canRankUp: boolean;
  /** Dá para devolver 1 rank agora (respec grátis, até o rank grátis da vaga). */
  canRefund: boolean;
  err: string | null;
  /** Números do texto de `err` (vaga fechada: quando abre). */
  errParams: Record<string, string | number> | null;
  /** DPS da skill agora (0 para buff e aura). */
  dps: number;
  milestones: MilestoneView[];
  insignias: [string | null, string | null];
  /**
   * Todas as Insígnias contra esta skill: a família, por que não cabe (chave `ins.no.*`; null = cabe), os números da
   * descrição (`params`, para a carta descrever também a que não cabe) e do que depende (a chance atual da skill; `warn` é
   * a chave do aviso quando ela é 0).
   */
  insigniaRules: {
    id: string; family: InsigniaFamily; reason: string | null; params: Record<string, number>;
    need: { kind: 'shock' | 'crit'; chance: number; warn: string | null } | null;
  }[];
  /**
   * Insígnias guardadas que cabem na skill, com o ganho ao encaixar no 1º encaixe livre (`single` e `clear` relativos,
   * `defense` em fração), o encaixe em que entra (`index`, o mesmo que o comando usaria) e, se for um segundo elemento, o
   * que sai (`swaps`).
   */
  insigniaOptions: { id: string; count: number; gain: InsigniaGain; index: number; swaps: string | null; params: Record<string, number>; preview: { dps: number; life: number; ehp: number } }[];
  /** Números das Insígnias encaixadas, para descrever o efeito. */
  socketedParams: Record<string, Record<string, number>>;
  /** Como a IA usa a skill e quanto custa (para explicar Área, Buff/Aura e Suprema). */
  use: { aura: boolean; cooldown: number; mana: number; furyCost: number; furyMin: number; minEnemies: number; duration: number };
  /** Tela de Skills: os três números depois de +1 rank (null sem ponto ou sem poder subir); diferenças absolutas. */
  rankPreview: { dps: number; life: number; ehp: number } | null;
  /** Os três números se esta skill entrar na vaga dela (null se já está na barra ou não foi aprendida). */
  swapPreview: { dps: number; life: number; ehp: number } | null;
}

export interface TreeView {
  skills: SkillView[];
  /** Pontos livres somados (skill + Talento): a tela antiga de Talentos confere este número; a nova usa os dois abaixo. */
  points: number;
  /** Pontos de skill (ranks) e de Talento (árvore) livres: separados desde a F11. */
  skillPoints: number;
  talentPoints: number;
  /** Pontos de Talento gastos em cada ramo, o anel atual e quantos faltam para o próximo (null: todos abertos). */
  /** `vowIn`: pontos que faltam no ramo para o anel dos Votos (0: aberto). */
  branches: { id: 'blood' | 'iron' | 'fury'; spent: number; ring: number; nextRing: number | null; need: number; vowIn: number }[];
  /** Votos que se anulam com a build (antes e depois da compra): texto em `key`, fontes afetadas em `ids`. */
  vowWarnings: VowWarning[];
  /** Pontos de Talento gastos, a soma dos efeitos por estatística dos nós comprados e os notáveis e Votos feitos. */
  talentSpent: number;
  /** `off`: a soma existe mas não vale (Mão Firme comprada apaga o crítico dos nós). */
  statTotals: { stat: StatKey; v: number; off?: boolean }[];
  /** Pontos de skill gastos em ranks (sem o rank grátis das vagas): o que o Redistribuir da tela de Skills devolve. */
  skillSpent: number;
  taken: { notables: string[]; vows: string[] };
  attrPoints: number;
  spent: number;
  tiers: number[];
  rankCap: number;
  entries: TreeEntryView[];
  loadout: (string | null)[];
  slotKinds: string[];
  insignias: Record<string, [string | null, string | null]>;
  bag: { id: string; count: number; fits: string[] }[];
  presets: string[];
  preset: string;
  resetCost: number;
  freeReset: boolean;
  /** Tela de Atributos: quantos pontos livres a sugestão põe em cada atributo, e os três números com eles. */
  attrSuggest: Record<AttrKey, number>;
  attrSuggestPreview: { dps: number; life: number; ehp: number };
  /** Pontos de atributo distribuídos (o que Redistribuir devolve). */
  attrSpent: number;
  /** Nível em que o rank máximo das skills sobe (null no teto da classe), para a marca trancada dizer quando abre. */
  rankCapNext: number | null;
  /**
   * Para onde levar o jogador com pontos livres: ponto de skill com alguma skill que sobe ('skills'); senão ponto de
   * Talento com algum talento aberto ('talents'); senão nenhum. Desde a F11 os pontos são separados: o ponto de skill que
   * espera o teto de rank fica parado (não vai para os Talentos), e a tela manda gastar os de Talento enquanto isso.
   */
  pointSink: 'skills' | 'talents' | null;
}

/** Tabela de Abrasados do chefe no conteúdo: chance por vitória agora (com a proteção), garantia e quais podem sair. */
export interface UniqueOdds { chance: number; guaranteeIn: number; ids: string[] }

/** Check de resistência (fogo, frio, raio). */
export type ResCheckKey = 'resFire' | 'resCold' | 'resLight';

/**
 * Destino nos Mapas. `checks`: nos Círculos, com o Fervor escolhido para aquele Círculo (o que vale no próximo mapa).
 * `worst`: a resistência com menos folga (have − need) entre os checks, a que a tela mostra ao lado de vida e dano.
 */
export interface ZoneCard {
  zone: string; level: number; state: 'locked' | 'open' | 'cleared' | 'soon'; boss: string; biome: string; checks: CheckResult[]; bonus: boolean;
  unique: UniqueOdds | null;
  worst: ResCheckKey | null;
}

/**
 * Tela do Filtro: o filtro em uso (`active`, as regras que a tela mostra e edita), os últimos itens que caíram com o
 * destino e quem decidiu pelo filtro em uso (`by`: índice da regra, -1 a regra de fora, 'better' a regra fixa,
 * 'unique' o Abrasado), e o que esse filtro renderia por hora com esses itens (zero com menos de um minuto de amostra).
 */
export interface FilterView {
  preset: string;
  custom: FilterConfig;
  presets: string[];
  active: FilterConfig;
  recent: { item: ItemView; better: boolean; action: 'keep' | 'sell' | 'disenchant'; by: number | 'better' | 'unique'; tier: number | null; tierCount: number; value: number }[];
  perHour: { keep: number; gold: number; ash: number; minutes: number };
  /** Condições sem efeito de cada regra (raridade que uma regra de cima já pega, "melhor", a regra toda). */
  dead: { rarity: { r: number; why: number | 'noAffix' }[]; better: boolean; all: boolean }[];
}

export interface MapsView {
  campaign: ZoneCard[];
  circlesUnlocked: boolean;
  /** Os Círculos ficam fora desta versão (limite de zonas). */
  circlesSoon: boolean;
  /**
   * `checks` e `worst`: o Círculo sem Fervor, na primeira zona (a build aguenta o Círculo?). `rule`: regra do Círculo
   * (`rule.<id>` e `rule.<id>.desc` com `ruleParams`), mostrada antes de entrar (achado D1).
   */
  circles: {
    n: number; level: number; resPenalty: number; quant: number; rarity: number; zones: ZoneCard[]; checks: CheckResult[]; worst: ResCheckKey | null;
    rule: string | null; ruleParams: Record<string, number>;
    /** Segunda regra do Círculo; `mapsLeft` 0: já vale. */
    late: { rule: string; ruleParams: Record<string, number>; mapsLeft: number } | null;
  }[];
  /** O que a zona com bônus dá a mais (fração de monstros e de raridade). */
  bonusGain: { quant: number; rarity: number };
  choice: { zone: string; circle: number };
  autoMode: 'repeat' | 'advance';
  /** Mortes seguidas no mesmo destino até o modo avançar recuar (Fervor, depois Círculo); no repetir ela fica. */
  fallbackAfter: number;
  /** `auto`: o modo avançar entra sozinho no Covil (quando passa nos checks); `wait`: mapas até ele poder voltar. */
  lair: { shards: number; hearts: number; cost: number; pending: boolean; level: number; checks: CheckResult[]; auto: boolean; wait: number; unique: UniqueOdds | null };
  bonusZone: string;
  bonusMinutesLeft: number;
  current: { key: string; level: number; checks: CheckResult[] } | null;
  fervor: FervorView;
}

/** Fervor do mapa (nome provisório): tudo pronto do worker; a tela só desenha e manda `setFervor` / `setFervorAuto`. */
export interface FervorView {
  /** Os Círculos estão abertos (o Fervor só vale neles). */
  unlocked: boolean;
  /** Automático do Fervor ligado e se ele age agora (só no modo avançar). */
  auto: boolean;
  autoActive: boolean;
  max: number;
  /** Círculo escolhido (0 fora dos Círculos) e o Fervor dele para o próximo mapa. */
  circle: number;
  level: number;
  /** Fervor do mapa em andamento (null fora dos Círculos). */
  running: number | null;
  /** O mais alto em que a build passa nos checks do Círculo escolhido. */
  target: number;
  /** Até onde o automático sobe: `below` pontos abaixo de `target` (a opção segura; quem escolhe à mão vai além). */
  autoCap: number;
  /** Margem do automático: quantos pontos abaixo do limite dos checks ele para (dados: `fervor.auto.below`). */
  below: number;
  /** Mapas limpos até o automático poder subir de novo. */
  wait: number;
  /** Por Círculo: Fervor escolhido, recorde vencido, limite dos checks e até onde o automático sobe. */
  byCircle: { n: number; level: number; best: number; target: number; autoCap: number }[];
  /** O que cada nível dá (0 ao máximo), com os checks no Círculo escolhido (vazio fora dos Círculos). */
  points: { effect: FervorEffect; checks: CheckResult[]; ok: boolean }[];
}

/** Crisol: tudo pronto do worker (a tela não calcula chance, custo nem sorteados). */
export interface CrucibleView {
  sel: { baseId: string | null; donorIds: string[]; keep: { itemId: string; affixId: string }[] };
  /** Peças da bolsa e do equipado: entram ou não, com o motivo (i18n) pela seleção atual (tipo da base; doadora travada). */
  eligible: { itemId: string; equipped: boolean; ok: boolean; reason: string | null }[];
  /** Afixos das peças no Crisol, por peça: `kept` marcado; `blocked` (i18n) quando marcar agora seria recusado. */
  affixes: { itemId: string; affixId: string; stat: StatKey; tier: number; value: number; min: number; max: number; kept: boolean; blocked: string | null }[];
  preview: {
    ok: boolean; reason: string | null; needsConfirm: boolean;
    /** Chance de cada marcado vir e de todos virem. */
    perAffix: number; all: number;
    /** Afixos sorteados se todos os marcados vierem (min) e se nenhum vier (max); o teto de marcados da raridade da base. */
    rolledMin: number; rolledMax: number; keepMax: number;
    costs: { kind: string; amount: number; have: number }[];
    /** De onde vem o resto, por família de afixo (soma 1; i18n `family.<id>`), pela mesma conta do sorteio. */
    families: { family: string; chance: number }[];
  } | null;
  /**
   * Última fusão: o item novo, o destino de cada afixo (veio, novo, caiu), a diferença absoluta quando a base está equipada
   * e `top`: a fusão deu T1 (um afixo T1 que a base não tinha assim, a mesma regra do `top` da Bancada).
   */
  last: { item: ItemView; fate: { affixId: string; outcome: 'kept' | 'new' | 'lost' }[]; delta: { dps: number; life: number; ehp: number } | null; n: number; top: boolean } | null;
}

export interface BenchView {
  item: ItemView;
  /** O item está equipado (o ganho do antes → depois vale para o personagem). */
  equipped: boolean;
  /** Custo de cada receita com quanto o jogador tem de cada material. */
  recipes: { id: string; ok: boolean; reason: string | null; costs: { kind: string; amount: number; have: number }[]; needsConfirm: boolean }[];
  preview: { bestTier: number; tiers: { tier: number; chance: number }[]; pool: { id: string; stat: StatKey; chance: number }[] };
  /**
   * Têmpera: stats base agora e no próximo nível (null se já está no máximo) e, com o item equipado, os três números da
   * Tela do Herói depois dela (diferenças absolutas, como `cmp.delta`). A Têmpera é a única ferramenta sem sorteio: as
   * outras só mostram o resultado depois, em `last.delta`.
   */
  temper: { before: ItemView['base']; after: ItemView['base']; delta: { dps: number; life: number; ehp: number } | null } | null;
  /** Polimento: chance de cada afixo (implícitos e afixos) sair com valor maior. */
  polish: { id: string; improve: number }[];
  /** Ascensão: raridade depois (igual se já é Primoroso) e quantos afixos entram. */
  ascension: { rarityTo: 0 | 1 | 2; adds: number } | null;
  /** Reforja: quantos afixos saem e a faixa de quantos entram. */
  reforge: { lose: number; min: number; max: number } | null;
  /** Afinar em cada afixo: pode ou não (motivo), custo com quanto tem e o tier novo. */
  refine: { affixId: string; ok: boolean; reason: string | null; costs: { kind: string; amount: number; have: number }[]; toTier: number }[];
  /** Quantos afixos cabem na raridade do item (a carta mostra os espaços livres). */
  maxAffixes: number;
  /** Faixa de Calor gasta: Afinar e Reforja com Grampo. */
  heatCost: { refine: [number, number]; clamp: [number, number] };
  /**
   * Última forja neste item: como era antes, o ganho (fração) de DPS e vida efetiva e as diferenças absolutas dos três
   * números (`delta`); os ganhos são null se não está equipado. `n` conta as forjas (a tela anima a cada uma).
   * `reveal`: os afixos (implícitos inclusive) que entraram ou mudaram, na ordem da carta, com o tier, se é o melhor tier
   * (`top`, o T1 que ganha flash próprio) e como eram antes (`was`, null se entrou agora); `gone`: os que saíram.
   */
  last: {
    recipe: string; before: ItemView; dps: number | null; ehp: number | null; delta: { dps: number; life: number; ehp: number } | null; n: number;
    reveal: { affixId: string; tier: number; top: boolean; was: AffixView | null }[];
    gone: AffixView[];
  } | null;
}

/** Herói da lista da Era (abertura e Opções). `zone`/`circle`: o mapa escolhido dele (Círculo 0 = campanha). */
export interface CharSummary { id: string; name: string; classId: string; level: number; active: boolean; zone: string; circle: number }

export interface StateSnapshot {
  rev: number;
  tick: number;
  /** Recorde de estouro da Era (mortes em 1 s) e se o 1º estouro de 20+ já aconteceu (a arena celebra contra este número). */
  burst: { record: number; first20: boolean };
  characters: CharSummary[];
  canSkipCampaign: boolean;
  maxCharacters: number;
  char: null | {
    id: string; name: string; classId: string; level: number; xp: number; xpNext: number;
    ai: AiConfig; autoMode: 'repeat' | 'advance';
    kills: number; deaths: number; maps: number;
    /** Itens vendidos por falta de espaço desde que a bolsa encheu (0 quando há espaço). */
    bagSold: number;
  };
  legend: { level: number; xp: number; next: number; points: number };
  wallet: Record<string, number>;
  inventory: ItemView[];
  inventorySize: number;
  equipment: Partial<Record<EquipSlot, ItemView>>;
  chest: ItemView[][];
  chestTabSize: number;
  stats: StatsView | null;
  tree: TreeView | null;
  maps: MapsView | null;
  tabs: string[];
  /**
   * Objetivo na tela: o principal (próxima zona ou Círculo) alternando a cada mapa com metas curtas (Covil, Insígnia,
   * forja) quando há o que fazer. `missing`: o que falta nos checks (e o nível); `bar`: progresso numérico.
   */
  objective: {
    key: string;
    params: Record<string, string | number>;
    missing: Need[];
    bar: { have: number; need: number } | null;
    short: boolean;
    /** Quando checks seguram o herói: o que dá para fazer agora (equipar, pontos, forja, espaço vazio, resistência, jogar). */
    hint: { key: string; params: Record<string, string | number> } | null;
    /**
     * Junto da dica: o caminho da Bancada (ferramenta, peça e quanto o jogador tem do material; `tool` null = não há
     * material) e o do Mercador (a peça à venda que mais soma no que falta e cabe no ouro). Cada um null se fechado.
     */
    paths: {
      bench: { tool: 'reforge' | 'temper' | 'ascension'; itemId: string; slot: EquipSlot; have: number } | { tool: null } | null;
      shop: { src: 'stock' | 'wanderer'; area: string; index: number; price: number; stat: 'life' | 'dps'; gain: number; item: ItemView } | null;
      /** O caminho que o celular mostra (um botão só). */
      best: 'bench' | 'shop' | null;
    } | null;
  };
  filter: FilterView;
  settings: GameSettings;
  /** Lixeira, a mais nova primeiro. Cada linha é uma peça ou um lote inteiro (`items`), com o total que rendeu. */
  trash: { index: number; items: ItemView[]; action: 'sell' | 'disenchant'; got: { kind: string; amount: number } }[];
  /**
   * Peças marcadas na bolsa (null: nenhuma). `gold` e `ash` são o que o lote rende vendido ou desmontado; `risky`, as que
   * pedem confirmação e por quê; `safe`, o lote sem elas ("Vender só as outras").
   */
  bagMarked: BagMarkedView | null;
  bench: BenchView | null;
  /** Comparação lado a lado da peça da bolsa pedida com `compareItem` (null sem pedido ou quando ela sai da bolsa). */
  compare: CompareView | null;
  /** Crisol (recombinador): seleção, peças que entram, afixos para manter, prévia e o resultado da última fusão. */
  crucible: CrucibleView;
  vendor: { id: 'polish' | 'reforge' | 'ascension'; price: number }[];
  /**
   * Trocas com taxa fixa no Mercador: `give` de `from` vira `get` de `to`; `max` = quantas dá para fazer agora.
   * Insígnias: `give` iguais viram 1 à escolha (`owned` com quantas trocas cada uma permite; `all` = as que dá para receber).
   */
  /**
   * Mercador Errante do mapa em andamento, depois de o herói chegar até ele (null antes e fora dele): 3 ofertas com
   * preço à vista; item (com comparação) ou saco de Cinza. As ofertas acabam com o mapa.
   */
  merchant: {
    offers: { index: number; kind: 'item' | 'ash'; item: ItemView | null; amount: number; price: number; bought: boolean }[];
    /** Mapas que as ofertas ainda ficam, contando o atual ("some em N mapas"). */
    mapsLeft: number;
    /** Ofertas ainda à venda (a marca acesa no botão do Mercador). */
    left: number;
  } | null;
  /** Estoque do Mercador: áreas com estoque, a mostrada, os itens (com preço e se já foi comprado) e mapas até renovar. */
  shop: {
    areas: { key: string; level: number }[]; area: string; items: { index: number; price: number; bought: boolean; item: ItemView }[]; refreshIn: number;
    /** Prateleira de Insígnias: uma oferta por família, o preço e se a deste mapa já foi levada. */
    /**
     * Prateleira de Insígnias (uma por mapa): uma oferta de cada família, com os números da descrição (`params`) e as skills
     * da barra em que cabe (`fits`, ids na ordem da barra); `sold` = a desta rodada já foi levada.
     */
    shelf: { offers: { id: string; family: 'force' | 'element' | 'trigger'; params: Record<string, number>; fits: string[] }[]; price: number; sold: boolean };
    /**
     * Aposta na área mostrada: preço, apostas que restam até renovar, a chance de cada raridade (soma 1; a mesma do
     * sorteio) e os espaços que dá para escolher.
     */
    /** `exquisiteIn`: apostas até o Primoroso garantido pela proteção contra azar (1 = esta), null onde ele não sai. */
    gamble: {
      price: number; left: number; max: number; chances: { rarity: number; chance: number }[]; slots: SlotId[]; exquisiteIn: number | null;
      /** A proteção contra azar garante Primoroso na aposta de número `exquisiteAt` sem Primoroso (os gomos da tela). */
      exquisiteAt: number;
      /** A peça da última aposta (em qualquer área) e um contador: a tela gira e revela a peça quando `n` muda. */
      last: { item: ItemView; n: number } | null;
      /** Tabela por espaço (com a linha do Abrasado quando o espaço pode dar um) e em até quantas apostas ele sai garantido (0 = não dá). */
      bySlot: Partial<Record<SlotId, { chances: { rarity: number; chance: number }[]; uniqueGuaranteeIn: number }>>;
    } | null;
  };
  trades: {
    rates: { id: TradeId; from: string; give: number; to: string; get: number; have: number; max: number }[];
    /** Troca de Insígnias iguais: quantas dar, as guardadas (com quantas trocas cabem) e todas, com a família (o metal do medalhão). */
    insignia: { give: number; owned: { id: string; count: number; max: number }[]; all: { id: string; family: InsigniaFamily }[] };
  };
  toasts: Toast[];
  death: DeathSummary | null;
  /** Poções: vagas do cinto e os números de cada tipo (janela de comportamento). */
  potions: PotionsView | null;
  report: MapReport | null;
  telemetry: { killsPerHour: number; xpPerHour: number; goldPerHour: number; avgMapSeconds: number; deathRate: number; samples: number };
  /** Quantos espaços "Equipar melhorias" vai trocar (não quantos itens têm seta de melhor). */
  upgrades: number;
  /** A automação de equipar está ligada: ela veste o plano no fim do mapa (o botão vira "Veste no fim do mapa"). */
  upgradesAuto: boolean;
  /** O que o botão vai equipar, por espaço, com o ganho de cada troca (o mesmo cálculo do comando). */
  upgradePlan: { slot: EquipSlot; itemId: string; dps: number; ehp: number }[];
  /** Selo no menu de janelas: algo a fazer naquela janela (vem do worker; a UI só desenha). */
  attention: Partial<Record<'character' | 'skills' | 'talents' | 'inventory', 'dot' | 'good' | 'warn'>>;
  /** Passo guiado da primeira hora: o que fazer agora e que janela apontar (null quando não há). */
  guide: { id: string; target: 'inventory' | 'character' | 'skills' | 'talents' | 'bench' | 'filter'; first: boolean } | null;
  /**
   * Desmanche em lote no Mercador: até a raridade `rarityMax` (0 = só Comuns, 1 = Encantados também), quantas peças e a Cinza
   * que rendem, e quantas travadas da faixa ficam na bolsa.
   */
  disenchantBatch: { rarityMax: 0 | 1; count: number; ash: number; locked: number }[];
  /** Limites da lista de compras (economy.json → shopList), para o texto das regras não ficar com número velho. */
  shopListLimits: { insigniaKeep: number; shardReserve: number; ascension: number; reforge: number; polish: number; spendPct: number; shelfPrice: number; shelfGain: number };
  /** Automações conquistadas: travada até N ações à mão. */
  automation: Record<Automation, { unlocked: boolean; have: number; need: number }>;
  /**
   * Modo de jogo: o escolhido (`null` = nunca perguntado), se a pergunta está na tela (`ask`), se o lembrete está
   * (`reminder`), "Não mostrar de novo" (`never`) e como as chaves estão agora (`current`, `on` de `total`).
   */
  playStyle: {
    mode: 'auto' | 'manual' | 'undecided' | null; ask: boolean; reminder: boolean; never: boolean;
    current: 'auto' | 'manual' | 'mixed'; on: number; total: number;
  };
  seenTips: string[];
}

/** Mensagens worker → UI. */
export type WorkerMessage =
  | { type: 'ready'; testMode: boolean }
  | { type: 'frame'; frame: FrameSnapshot }
  | { type: 'state'; state: StateSnapshot }
  /** O avanço manual do modo de teste terminou (depois do quadro e do estado). */
  | { type: 'advanced'; id: number }
  | { type: 'cmdResult'; id: number; result: { ok: boolean; err?: string; errParams?: Record<string, string>; needsConfirm?: boolean } }
  | { type: 'saved'; at: number }
  | { type: 'saveFailed'; message: string }
  /**
   * Save com problema ao abrir: `unreadable` (nada abriu; começa do zero) ou `backupUsed` (abriu a cópia anterior).
   * As cópias ilegíveis já estão na quarentena; `text` é o conteúdo delas para o jogador baixar.
   */
  | { type: 'saveNotice'; kind: 'unreadable' | 'backupUsed' | 'restorable'; detail: string; text: string; copies?: { key: string; savedAt: number; name: string; level: number }[] }
  | { type: 'report'; text: string }
  | { type: 'error'; message: string };

/** Mensagens UI → worker. */
export type UiMessage =
  | { type: 'init'; testMode: boolean; seed: number; lab: boolean }
  | { type: 'cmd'; id: number; cmd: unknown }
  | { type: 'visibility'; hidden: boolean }
  /** Restaurar uma cópia da quarentena, ou deixar de oferecer (arquivar) as listadas. */
  | { type: 'restoreSave'; key: string }
  | { type: 'archiveSaves'; keys: string[] }
  | { type: 'save' }
  | { type: 'wipe' }
  | { type: 'report' }
  | { type: 'advance'; id: number; ticks: number };

export type BagRisk = 'exquisite' | 'unique' | 'better' | 'tempered';
export interface BagMarkedView {
  ids: string[];
  gold: number;
  ash: number;
  risky: { id: string; why: BagRisk[] }[];
  safe: { count: number; gold: number; ash: number };
}
