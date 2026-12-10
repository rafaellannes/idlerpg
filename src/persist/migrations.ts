import { DATA } from '../sim/data';
import { heatFor } from '../sim/items';
import { gameStateSchema, type GameStateData } from '../sim/state';

/** Versão atual do save. Ao mudar o formato: incremente e adicione a migração `versão anterior → nova`. */
export const SAVE_VERSION = 8;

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
};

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
