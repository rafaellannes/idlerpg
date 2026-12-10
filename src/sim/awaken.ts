/**
 * Despertar do Abrasado (docs/especificacao-unicos-gatilhos.md, 2.5 e 3.0): os níveis 1–3 mudam os números dos
 * gatilhos por chaves "<id do gatilho>.<caminho>" (`add` soma, `set` troca), acrescentam gatilhos, mods e encolhem a
 * desvantagem. Puro e sem `DATA`, para o carregamento dos dados (`src/sim/data.ts`) conferir as chaves com a mesma
 * função que o jogo usa.
 */
import { triggerSchema, type AwakenStep, type StatKey, type TriggerDef } from '../data/schemas';

export interface AwakenResult {
  triggers: TriggerDef[];
  /** Multiplicador da desvantagem (1 = inteira). */
  drawbackMult: number;
  mods: Partial<Record<StatKey, number>>;
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Separa "gatilho.caminho.do.campo" em id e caminho. */
function splitKey(key: string): { id: string; path: string[] } {
  const [id = '', ...path] = key.split('.');
  return { id, path };
}

/** Objeto pai do campo, criando os objetos do meio que faltam (ex.: `addAilment` num gatilho que não tinha). */
function parentOf(root: Obj, path: readonly string[], key: string): Obj {
  let cur: Obj = root;
  for (const p of path.slice(0, -1)) {
    const next = cur[p];
    if (next === undefined) cur[p] = {};
    else if (!isObj(next)) throw new Error(`Despertar: ${key} passa por um campo que não é objeto`);
    cur = cur[p] as Obj;
  }
  return cur;
}

/** Lê o campo pelo caminho (para conferir que a chave sobreviveu à validação). */
export function readPath(root: unknown, path: readonly string[]): unknown {
  let cur: unknown = root;
  for (const p of path) {
    if (!isObj(cur)) return undefined;
    cur = cur[p];
  }
  return cur;
}

/**
 * Gatilhos, mods e desvantagem no nível `level` (0 = sem despertar). Os passos valem em ordem e somam: o nível 2 tem o
 * que o nível 1 deu. Lança erro com a chave quando ela aponta para gatilho ou campo que não existe.
 */
export function applyAwaken(mechanic: readonly TriggerDef[], steps: readonly AwakenStep[], level: number): AwakenResult {
  const triggers: TriggerDef[] = mechanic.map((t) => structuredClone(t));
  const mods: Partial<Record<StatKey, number>> = {};
  let drawbackMult = 1;
  const find = (key: string): { t: Obj; path: string[] } => {
    const { id, path } = splitKey(key);
    const t = triggers.find((x) => x.id === id);
    if (!t || path.length === 0) throw new Error(`Despertar: chave ${key} sem gatilho ${id}`);
    return { t: t as unknown as Obj, path };
  };
  for (const step of steps) {
    if (step.at > level) continue;
    for (const t of step.triggers ?? []) triggers.push(structuredClone(t));
    for (const [key, v] of Object.entries(step.add ?? {})) {
      const { t, path } = find(key);
      const parent = parentOf(t, path, key);
      const leaf = path[path.length - 1]!;
      const cur = parent[leaf] ?? 0;
      if (typeof cur !== 'number') throw new Error(`Despertar: ${key} não é número`);
      parent[leaf] = Math.round((cur + v) * 1e6) / 1e6;
    }
    for (const [key, v] of Object.entries(step.set ?? {})) {
      const { t, path } = find(key);
      parentOf(t, path, key)[path[path.length - 1]!] = v;
    }
    for (const [k, v] of Object.entries(step.mods ?? {})) mods[k as StatKey] = (mods[k as StatKey] ?? 0) + (v ?? 0);
    if (step.drawbackMult !== undefined) drawbackMult = step.drawbackMult;
  }
  return { triggers, drawbackMult, mods };
}

/**
 * Confere o despertar de um Abrasado em todos os níveis: cada chave aponta para um gatilho e um campo que existem, o
 * gatilho continua válido (zod) e o campo não some na validação (um erro de digitação como "dmg.efff" seria descartado
 * em silêncio). Devolve a mensagem do primeiro problema, ou null.
 */
export function checkAwaken(uid: string, mechanic: readonly TriggerDef[], steps: readonly AwakenStep[]): string | null {
  for (let level = 1; level <= steps.length; level++) {
    let res: AwakenResult;
    try {
      res = applyAwaken(mechanic, steps, level);
    } catch (e) {
      return `Abrasado ${uid}: ${(e as Error).message}`;
    }
    for (const t of res.triggers) {
      const r = triggerSchema.safeParse(t);
      if (!r.success) return `Abrasado ${uid}, despertar ${level}: gatilho ${t.id} inválido (${r.error.message.slice(0, 200)})`;
    }
    for (const step of steps.slice(0, level)) {
      for (const key of [...Object.keys(step.add ?? {}), ...Object.keys(step.set ?? {})]) {
        const { id, path } = splitKey(key);
        const before = res.triggers.find((x) => x.id === id);
        const parsed = triggerSchema.parse(before);
        if (readPath(parsed, path) === undefined) return `Abrasado ${uid}: a chave ${key} não é um campo do gatilho`;
      }
    }
  }
  return null;
}
