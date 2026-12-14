import { z } from 'zod';
import { TRADE_IDS, filterConfigSchema, slotId } from '../data/schemas';
import { aiSchema, equipSlot, settingsSchema } from '../sim/state';

/** Comandos UI → worker. O worker valida com zod antes de aplicar. */
export const commandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('equip'), itemId: z.string(), slot: equipSlot.optional() }),
  z.object({ type: z.literal('unequip'), slot: equipSlot }),
  z.object({ type: z.literal('equipUpgrades') }),
  /** Laboratório de teste (só no modo de desenvolvimento ou de teste): níveis, materiais, item Primoroso. */
  z.object({ type: z.literal('lab'), what: z.enum(['levels', 'materials', 'item']) }),
  z.object({ type: z.literal('sell'), itemId: z.string(), confirm: z.boolean().optional() }),
  z.object({ type: z.literal('disenchant'), itemId: z.string(), confirm: z.boolean().optional() }),
  z.object({ type: z.literal('disenchantAll'), rarityMax: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('sellAll'), rarityMax: z.number().int().min(0).max(2) }),
  z.object({ type: z.literal('lock'), itemId: z.string(), locked: z.boolean() }),
  z.object({ type: z.literal('toChest'), itemId: z.string(), tab: z.number().int().min(0) }),
  z.object({ type: z.literal('fromChest'), itemId: z.string() }),
  /** `affixId`: afixo escolhido (Afinar). */
  z.object({ type: z.literal('craft'), recipe: z.enum(['ascension', 'reforge', 'polish', 'temper', 'refine', 'kindle']), itemId: z.string(), affixId: z.string().optional(), confirm: z.boolean().optional() }),
  /** Grampo: prende (ou solta, com null) 1 afixo do item para a próxima Reforja. Prender é grátis; a Reforja cobra. */
  z.object({ type: z.literal('setClamp'), itemId: z.string(), affixId: z.string().nullable() }),
  z.object({ type: z.literal('benchSelect'), itemId: z.string().nullable() }),
  /**
   * Comparar a peça da bolsa com a vestida, lado a lado: o worker monta a comparação (`compare` no snapshot) só para a
   * peça pedida; `slot` escolhe o espaço (os dois anéis); `itemId: null` fecha. Não muda o jogo.
   */
  z.object({ type: z.literal('compareItem'), itemId: z.string().nullable(), slot: equipSlot.optional() }),
  /** Crisol: guarda a seleção (base, até 2 doadoras e os afixos marcados) para a prévia do worker; não muda o jogo. */
  z.object({ type: z.literal('crucibleSet'), baseId: z.string().nullable(), donorIds: z.array(z.string()).max(2),
    keep: z.array(z.object({ itemId: z.string(), affixId: z.string() })).max(5) }),
  /** Crisol: funde a base com 1 ou 2 doadoras, com os afixos marcados (validado no worker; pede confirmação se preciso). */
  z.object({ type: z.literal('recombine'), baseId: z.string(), donorIds: z.array(z.string()).min(1).max(2),
    keep: z.array(z.object({ itemId: z.string(), affixId: z.string() })).max(5), confirm: z.boolean().optional() }),
  z.object({ type: z.literal('allocAttr'), attr: z.enum(['str', 'dex', 'int', 'vit']), n: z.number().int().min(1).max(500) }),
  z.object({ type: z.literal('resetAttrs') }),
  z.object({ type: z.literal('allocNode'), nodeId: z.string() }),
  /**
   * Redistribuir da árvore: `talents` devolve só os pontos de Talento (Votos incluídos; ranks e Insígnias ficam), `skills`
   * só os ranks de skill (Insígnias voltam para a sacola), sem `part` os dois. Pontos separados desde a F11.
   */
  z.object({ type: z.literal('resetTree'), part: z.enum(['talents', 'skills']).optional() }),
  /** Respec de uma skill: devolve 1 rank (até o rank grátis da vaga), sem custo. */
  z.object({ type: z.literal('refundSkill'), skillId: z.string() }),
  /** Devolve 1 ponto de um talento, sem custo, se nenhum nó comprado depender dele (anel do ramo ou requisito). */
  z.object({ type: z.literal('refundTalent'), nodeId: z.string() }),
  z.object({ type: z.literal('setLoadout'), slot: z.number().int().min(0).max(3), skillId: z.string().nullable() }),
  z.object({ type: z.literal('chooseBranch'), skillId: z.string(), at: z.number().int(), optionId: z.string() }),
  z.object({ type: z.literal('setInsignia'), skillId: z.string(), index: z.number().int().min(0).max(1), insigniaId: z.string().nullable(), confirm: z.boolean().optional() }),
  z.object({ type: z.literal('setAi'), ai: aiSchema }),
  z.object({ type: z.literal('setFilter'), preset: z.string(), custom: filterConfigSchema.optional() }),
  z.object({ type: z.literal('undoTrash'), index: z.number().int().min(0) }),
  /**
   * Marcar várias peças na bolsa (a marca mora no worker, a prévia vem no snapshot): `itemIds` troca o conjunto marcado;
   * `toggle` alterna uma peça (o clique: a UI não manda a lista, que pode estar velha); `rule` soma o atalho ("Todos os
   * Comuns", "Tudo pior que o equipado"). O worker tira as travadas e os ids que sumiram.
   */
  z.object({ type: z.literal('bagMark'), itemIds: z.array(z.string()).max(200).optional(), toggle: z.string().optional(), rule: z.enum(['common', 'worse']).optional() }),
  /**
   * Vende ou desmonta as marcadas, num lote só (uma linha na Lixeira). Com Primoroso, Abrasado, temperada ou peça melhor
   * que a equipada no meio, pede confirmação; `only: 'safe'` leva só as outras e deixa essas marcadas.
   */
  z.object({ type: z.literal('bagBatch'), action: z.enum(['sell', 'disenchant']), only: z.literal('safe').optional(), confirm: z.boolean().optional() }),
  z.object({ type: z.literal('selectMap'), zone: z.string(), circle: z.number().int().min(0) }),
  z.object({ type: z.literal('setAutoMode'), mode: z.enum(['repeat', 'advance']) }),
  /** Fervor do mapa no Círculo `circle` (0 ao máximo dos dados; o worker confere o máximo). Desliga o automático do Fervor. */
  z.object({ type: z.literal('setFervor'), circle: z.number().int().min(1), level: z.number().int().min(0) }),
  /** Automático do Fervor (no modo avançar, sobe até onde a build passa nos checks e desce pelo recuo). */
  z.object({ type: z.literal('setFervorAuto'), on: z.boolean() }),
  z.object({ type: z.literal('setSettings'), settings: settingsSchema.partial() }),
  z.object({ type: z.literal('forgeHeart') }),
  /** Estoque do Mercador: comprar o item `index` da área (Pátio, Salão, Círculos); `shopView` só troca a área na tela. */
  z.object({ type: z.literal('shopBuy'), area: z.string(), index: z.number().int().min(0) }),
  z.object({ type: z.literal('shopView'), area: z.string() }),
  /** Mercador Errante do mapa em andamento: comprar a oferta `index` (depois de o herói chegar até ele). */
  z.object({ type: z.literal('merchantBuy'), index: z.number().int().min(0) }),
  /** Aposta no Mercador: item do espaço `slot` da área `area`, raridade sorteada (só à mão). */
  z.object({ type: z.literal('gamble'), area: z.string(), slot: slotId }),
  z.object({ type: z.literal('enterLair') }),
  z.object({ type: z.literal('buy'), id: z.enum(['polish', 'reforge', 'ascension']) }),
  /** Leva a oferta `index` da prateleira de Insígnias (uma por mapa). */
  z.object({ type: z.literal('buyShelf'), index: z.number().int().min(0) }),
  /** Troca com taxa fixa no Mercador, `times` vezes. Insígnias: `from` (dá N iguais) e `to` (recebe 1). */
  z.object({
    type: z.literal('trade'), id: z.enum(TRADE_IDS), times: z.number().int().min(1).max(100000),
    from: z.string().optional(), to: z.string().optional(),
  }),
  z.object({ type: z.literal('createChar'), name: z.string().min(1).max(24), skipCampaign: z.boolean() }),
  z.object({ type: z.literal('selectChar'), id: z.string() }),
  z.object({ type: z.literal('deleteChar'), id: z.string() }),
  z.object({ type: z.literal('dismissDeath') }),
  z.object({ type: z.literal('setPreset'), presetId: z.string() }),
  /** Sugestão do preset; `only: 'attrs'` (tela de Atributos) não mexe nos pontos de skill. */
  z.object({ type: z.literal('suggest'), only: z.literal('attrs').optional() }),
  z.object({ type: z.literal('markTip'), id: z.string() }),
  z.object({ type: z.literal('skipOnboarding') }),
  /** "Como você quer jogar?" (pergunta ou Opções); `undecided` = "Decidir depois", só na pergunta. */
  z.object({ type: z.literal('playStyle'), mode: z.enum(['auto', 'manual', 'undecided']) }),
  /** Lembrete do modo: `never` = "Não mostrar de novo" (Opções religa); `dismiss` fecha o desta sessão. */
  z.object({ type: z.literal('playStyleNotice'), never: z.boolean(), dismiss: z.boolean() }),
]);
export type Command = z.infer<typeof commandSchema>;

export interface CommandResult {
  ok: boolean;
  err?: string;
  /** Parâmetros do texto de `err`; cada valor é outra chave de texto, que a UI traduz. */
  errParams?: Record<string, string>;
  needsConfirm?: boolean;
}
