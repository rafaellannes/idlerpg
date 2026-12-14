import { DATA } from '../sim/data';
import { baseImplicits, heatFor } from '../sim/items';
import { Rng, hash32 } from '../sim/rng';
import { pointsSpent, slotOpenNow, type SlotView } from '../sim/slots';
import type { SkillKind } from '../data/schemas';
import { gameStateSchema, type GameStateData } from '../sim/state';

/** Versão atual do save. Ao mudar o formato: incremente e adicione a migração `versão anterior → nova`. */
export const SAVE_VERSION = 23;

export interface SaveFile {
  version: number;
  savedAt: number;
  lastSeen: number;
  state: GameStateData;
}

type Json = Record<string, unknown>;
export type Migration = (state: Json) => Json;

/** Tudo que a primeira hora libera aos poucos (para saves de quem já jogou antes dela existir). */
const ONBOARDING_ALL = ['skills', 'bench', 'filter', 'autoEquip', 'autoAllocate'];

/** migrations[n] leva um save da versão n para n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // 1 → 2: primeira hora guiada (docs/jornada-progressiva.md). Quem já jogava continua com tudo liberado e com as
  // automações como estavam; cada herói ganha a contagem de mapas por zona (o chefe do Pátio só vem no 3º mapa).
  1: (state) => ({
    ...state,
    onboarding: { counters: {}, done: [], unlocked: ONBOARDING_ALL, skipped: true },
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
      const c = ch as Json;
      return { ...c, progress: { ...(c.progress as Json), zoneMaps: {} } };
    }),
  }),
  // 2 → 3: 1 ponto de atributo por nível valendo 5× (antes 5 pontos pequenos). Os pontos gastos no sistema antigo não
  // têm equivalente exato, então voltam: atributos ao início da classe e pontos livres = (nível − 1) × pontos por nível.
  2: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
      const c = ch as Json;
      const cls = DATA.classes.classes.find((k) => k.id === c.classId) ?? DATA.classes.classes[0]!;
      const level = typeof c.level === 'number' ? c.level : 1;
      return { ...c, attrs: { ...cls.startAttrs }, attrPoints: Math.max(0, level - 1) * DATA.config.attrPointsPerLevel };
    }),
  }),
  // 3 → 4: escolhas nos marcos das skills (sem escolha vale a primeira opção).
  3: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => ({ ...(ch as Json), branches: {} })),
  }),
  // 4 → 5: espera dos checks depois da 1ª vitória (`awaitChecks`, opcional). Save antigo não estava esperando nada.
  4: (state) => state,
  // 5 → 6: Calor do item (orçamento do Afinar e do Grampo). Item antigo ganha o Calor pela mesma fórmula de quem nasce
  // agora (semente, raridade e nível do item), cheio e sem Grampo.
  5: (state) => {
    const heated = (it: unknown): unknown => {
      if (!it || typeof it !== 'object') return it;
      const o = it as Json;
      const heat = heatFor(Number(o.seed ?? 0), (Number(o.rarity ?? 0) as 0 | 1 | 2), Number(o.ilvl ?? 1));
      return { ...o, heat, heatMax: heat, clamp: null };
    };
    const list = (v: unknown) => (Array.isArray(v) ? v.map(heated) : v);
    return {
      ...state,
      chest: Array.isArray(state.chest) ? state.chest.map(list) : state.chest,
      trash: Array.isArray(state.trash) ? state.trash.map((e) => ({ ...(e as Json), item: heated((e as Json).item) })) : state.trash,
      characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
        const c = ch as Json;
        const eq = (c.equipment ?? {}) as Json;
        return { ...c, inventory: list(c.inventory), equipment: Object.fromEntries(Object.entries(eq).map(([k, v]) => [k, heated(v)])) };
      }),
    };
  },
  // 6 → 7: ordens de forja (automação nova). Começa desligada; libera pela contagem de forjas como as outras.
  6: (state) => ({ ...state, settings: { ...(state.settings as Json), autoForge: false } }),
  // v7 → v8: contagem de mapas sem comando (automação para quem não mexe).
  7: (state) => ({ ...state, onboarding: { ...(state.onboarding as Json), idleMaps: 0 } }),
  // v8 → v9: vagas de skill por marco, com o rank 1 grátis (docs/DECISOES.md, "Variedade de skills"). Abre o que o
  // progresso já abriria (e toda vaga em que o herói já tinha skill), dá o rank 1 às skills dessas vagas e devolve os
  // pontos que tinham pago esse rank. Antes, só o Golpe Cortante vinha de graça.
  8: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => migrateSlots(ch as Json)),
  }),
  // v9 → v10 (frente F1, economia e lojinha): conta de itens vendidos com a bolsa cheia, espera do Covil automático,
  // forja do Coração e lista de compras (ligadas para quem pulou a primeira hora, como as outras), regras da lista,
  // contagem das tarefas pendentes, estoque do Mercador e quantas vezes cada item foi avivado.
  9: (state) => {
    const onb = (state.onboarding ?? {}) as Json;
    // Avivar o Calor: todo item começa sem ter sido avivado.
    const kindled = (it: unknown): unknown => (it && typeof it === 'object' ? { ...(it as Json), kindled: 0 } : it);
    const list = (v: unknown) => (Array.isArray(v) ? v.map(kindled) : v);
    return {
      ...state,
      chest: Array.isArray(state.chest) ? state.chest.map(list) : state.chest,
      trash: Array.isArray(state.trash) ? state.trash.map((e) => ({ ...(e as Json), item: kindled((e as Json).item) })) : state.trash,
      settings: {
        ...(state.settings as Json), autoHeart: onb.skipped === true, autoShop: onb.skipped === true,
        shopList: { stock: true, insignias: true, shards: true, materials: true },
      },
      onboarding: { ...onb, pending: {} },
      shop: { maps: 0, gen: 0, bought: {}, gambles: {} },
      characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
        const c = ch as Json;
        const eq = (c.equipment ?? {}) as Json;
        return {
          ...c, bagSold: 0, lairWait: 0, inventory: list(c.inventory),
          equipment: Object.fromEntries(Object.entries(eq).map(([k, v]) => [k, kindled(v)])),
        };
      }),
    };
  },
  // v10 → v11 (frente F4, poções): tipos de poção nas vagas do cinto (docs/DECISOES.md, "Poções"). Save antigo começa com as vagas vazias:
  // só a Cura, como antes.
  10: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
      const c = ch as Json;
      return { ...c, ai: { ...(c.ai as Json), potions: [] } };
    }),
  }),
  /** 11 → 12: Fervor do mapa (F6), começando em 0 em todo Círculo, com o automático ligado e sem recorde. */
  11: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => ({
      ...(ch as Json), fervor: { auto: true, level: {}, best: {}, wait: 0 },
    })),
  }),
  // v12 → v13 (frente F5, Abrasados): todo item ganha `unique: null` (nenhum item antigo é Abrasado) e o Registro de
  // Abrasados começa vazio. A proteção contra azar dos chefes e da aposta usa o `pity` que já existe.
  12: (state) => {
    const plain = (it: unknown): unknown => (it && typeof it === 'object' ? { ...(it as Json), unique: null } : it);
    const list = (v: unknown) => (Array.isArray(v) ? v.map(plain) : v);
    return {
      ...state,
      uniqueLog: {},
      chest: Array.isArray(state.chest) ? state.chest.map(list) : state.chest,
      trash: Array.isArray(state.trash) ? state.trash.map((e) => ({ ...(e as Json), item: plain((e as Json).item) })) : state.trash,
      characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
        const c = ch as Json;
        const eq = (c.equipment ?? {}) as Json;
        return { ...c, inventory: list(c.inventory), equipment: Object.fromEntries(Object.entries(eq).map(([k, v]) => [k, plain(v)])) };
      }),
    };
  },
  // v13 → v14 (frente F5, implícito por base): o implícito deixa de ser sorteado de um pool por espaço (55% das armas
  // nasciam com resistência) e passa a ser a identidade da base (items.json → fixedImplicits). Item antigo ganha o
  // implícito da base dele, com o percentil sorteado pela semente do item; o Abrasado continua sem implícito.
  13: (state) => {
    const rebased = (it: unknown): unknown => {
      if (!it || typeof it !== 'object') return it;
      const o = it as Json;
      const base = DATA.baseById.get(String(o.baseId));
      if (!base || o.unique) return o;
      return { ...o, implicits: baseImplicits(base, new Rng(hash32(Number(o.seed ?? 0), 0x696d706c))) };
    };
    const list = (v: unknown) => (Array.isArray(v) ? v.map(rebased) : v);
    return {
      ...state,
      chest: Array.isArray(state.chest) ? state.chest.map(list) : state.chest,
      trash: Array.isArray(state.trash) ? state.trash.map((e) => ({ ...(e as Json), item: rebased((e as Json).item) })) : state.trash,
      characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
        const c = ch as Json;
        const eq = (c.equipment ?? {}) as Json;
        return { ...c, inventory: list(c.inventory), equipment: Object.fromEntries(Object.entries(eq).map(([k, v]) => [k, rebased(v)])) };
      }),
    };
  },
  /** 14 → 15: recorde de estouro da Era (F4, para a F3 celebrar o estouro em massa), zerado. */
  14: (state) => ({ ...state, era: { ...((state.era ?? {}) as Json), burst: { record: 0, first20Tick: null } } }),
  /** 15 → 16 (F10b, Mercador Errante): as ofertas do Errante ficam salvas por alguns mapas; save antigo começa sem Errante. */
  15: (state) => ({ ...state, wanderer: null }),
  // v16 → v17 (frente F6, salas): objetivo pequeno quando não dá para avançar; contagem e barra começam em 0.
  16: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => ({ ...(ch as Json), goals: { stuck: 0, bar: 0 } })),
  }),
  // v17 → v18 (frente F11, árvore nova): pontos de Talento separados dos ranks de skill e 66 nós novos. Os nós antigos
  // saem da árvore (os ids que ficaram mudaram de sentido ou de custo); os ranks de skill ficam. O herói recebe os pontos
  // de Talento do nível e do Renome; os pontos de skill que tinham ido para nós voltam a ser de skill (o Renome deixa de
  // ser ponto de skill, então sai da conta).
  17: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => migrateTalents(ch as Json)),
  }),
  /** 18 → 19 (F1, prateleira de Insígnias): nada comprado ainda neste mapa. */
  18: (state) => ({ ...state, shop: { ...((state.shop ?? {}) as Json), shelfAt: -1 } }),
  // v19 → v20 (F10, marcar várias peças): cada linha da Lixeira guarda uma lista de peças (o lote vendido ou desmanchado
  // de uma vez vira uma linha, e Desfazer devolve todas). A linha antiga, de uma peça, vira uma lista de uma.
  19: (state) => ({
    ...state,
    trash: Array.isArray(state.trash)
      ? state.trash.map((e) => {
        const { item, ...rest } = e as Json;
        return Array.isArray(rest.items) ? rest : { ...rest, items: [item] };
      })
      : state.trash,
  }),
  // v20 → v21 (F10b): regra "prateleira" da lista de compras (leva a Insígnia que melhora uma skill da barra), ligada
  // como as outras regras.
  20: (state) => {
    const settings = (state.settings ?? {}) as Json;
    return { ...state, settings: { ...settings, shopList: { ...((settings.shopList ?? {}) as Json), shelf: true } } };
  },
  // 21 → 22: contador de mapas por Círculo (a segunda regra), começando do zero.
  21: (state) => ({
    ...state,
    characters: (Array.isArray(state.characters) ? state.characters : []).map((ch) => {
      const c = ch as Json;
      return { ...c, progress: { ...(c.progress as Json), circleMaps: {} } };
    }),
  }),
  // Modo de jogo (aviso "Como você quer jogar?"): quem já tem herói não é perguntado; joga como escolheu ("Eu cuido")
  22: (state) => {
    const o = (state.onboarding ?? {}) as Json;
    const has = Array.isArray(state.characters) && state.characters.length > 0;
    return { ...state, onboarding: { ...o, playStyle: has ? 'manual' : null, playNotice: { shown: 0, never: false } } };
  },
};

function migrateTalents(c: Json): Json {
  const cls = DATA.classes.classes.find((k) => k.id === c.classId) ?? DATA.classes.classes[0]!;
  const skillIds = new Set(cls.skills.map((s) => s.id));
  const tree: Record<string, number> = {};
  let nodeSpent = 0;
  for (const [k, v] of Object.entries((c.tree ?? {}) as Json)) {
    if (typeof v !== 'number') continue;
    if (skillIds.has(k)) tree[k] = v;
    else nodeSpent += v;
  }
  const level = typeof c.level === 'number' ? c.level : 1;
  const bosses = Array.isArray((c.progress as Json | undefined)?.bosses) ? ((c.progress as Json).bosses as unknown[]).length : 0;
  const points = typeof c.skillPoints === 'number' ? c.skillPoints : 0;
  return {
    ...c, tree,
    skillPoints: Math.max(0, points + nodeSpent - bosses),
    talentPoints: Math.max(0, level - 1) * DATA.config.talentPointsPerLevel + bosses,
  };
}

/** Rank que vinha de graça na versão 8 (`startSkills` da classe, que saiu dos dados). */
const V8_START: Record<string, number> = { cleave: 1 };

function migrateSlots(c: Json): Json {
  const cls = DATA.classes.classes.find((k) => k.id === c.classId) ?? DATA.classes.classes[0]!;
  const tree: Record<string, number> = {};
  for (const [k, v] of Object.entries((c.tree ?? {}) as Json)) if (typeof v === 'number') tree[k] = v;
  const p = (c.progress ?? {}) as Json;
  const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const zoneMaps: Record<string, number> = {};
  for (const [k, v] of Object.entries((p.zoneMaps ?? {}) as Json)) if (typeof v === 'number') zoneMaps[k] = v;
  const view: SlotView = {
    classId: cls.id,
    level: typeof c.level === 'number' ? c.level : 1,
    progress: { cleared: list(p.cleared), bosses: list(p.bosses), circles: p.circles === true, zoneMaps, circleMaps: {} },
    mapChoice: { zone: typeof (c.mapChoice as Json | undefined)?.zone === 'string' ? String((c.mapChoice as Json).zone) : 'z1', circle: 0 },
  };
  const oldSpent = Object.entries(tree).reduce((n, [id, r]) => n + r - (V8_START[id] ?? 0), 0);
  const slotsOpen: SkillKind[] = cls.slotKinds.filter((kind) => slotOpenNow(view, kind) || cls.skills.some((s) => s.kind === kind && (tree[s.id] ?? 0) > 0));
  for (const s of cls.skills) if (slotsOpen.includes(s.kind)) tree[s.id] = Math.max(1, tree[s.id] ?? 0);
  const after = { classId: cls.id, slotsOpen, tree };
  const refund = Math.max(0, oldSpent - pointsSpent(after));
  const points = typeof c.skillPoints === 'number' ? c.skillPoints : 0;
  return { ...c, tree, slotsOpen, skillPoints: points + refund };
}

export class SaveError extends Error {}

/** Aplica migrações em sequência e valida com zod. Lança SaveError se o save for inválido. */
export function migrateSave(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS, target = SAVE_VERSION): SaveFile {
  if (!raw || typeof raw !== 'object') throw new SaveError('save vazio');
  const file = raw as { version?: unknown; savedAt?: unknown; lastSeen?: unknown; state?: unknown };
  let version = typeof file.version === 'number' ? file.version : 0;
  if (version > target) throw new SaveError(`save de versão futura (${version})`);
  let state = (file.state ?? {}) as Json;
  while (version < target) {
    const m = migrations[version];
    if (!m) throw new SaveError(`sem migração da versão ${version}`);
    state = m(structuredClone(state));
    version++;
  }
  const parsed = gameStateSchema.safeParse(state);
  if (!parsed.success) throw new SaveError(`save inválido: ${parsed.error.message.slice(0, 300)}`);
  return {
    version,
    savedAt: typeof file.savedAt === 'number' ? file.savedAt : 0,
    lastSeen: typeof file.lastSeen === 'number' ? file.lastSeen : 0,
    state: parsed.data,
  };
}

export function makeSaveFile(state: GameStateData, now: number): SaveFile {
  return { version: SAVE_VERSION, savedAt: now, lastSeen: now, state };
}
