import { DATA } from './data';
import type { SkillKind } from '../data/schemas';
import type { Character } from './state';

/**
 * Vagas de skill (docs/DECISOES.md, 2026-12-10, "Variedade de skills"): cada vaga abre num marco da campanha
 * (`classes.json → slotUnlock`, como os prêmios de chefe do Path of Exile) e, ao abrir, as skills dela chegam no rank 1
 * de graça. Trocar a skill da vaga é sempre livre; os pontos só sobem ranks.
 */

/** O que a regra de abertura precisa do herói (a migração do save monta isto a partir do JSON). */
export type SlotView = Pick<Character, 'classId' | 'level' | 'progress' | 'mapChoice'>;

function classSkills(classId: string) {
  const cls = DATA.classById.get(classId) ?? DATA.classes.classes[0];
  if (!cls) throw new Error('Sem classe');
  return cls;
}

/**
 * A condição da vaga vale agora? Sem regra = aberta desde o começo; com várias condições, basta uma. Quem pulou ou
 * venceu a campanha tem todas abertas.
 */
export function slotOpenNow(c: SlotView, kind: SkillKind): boolean {
  if (c.progress.circles) return true;
  const rule = classSkills(c.classId).slotUnlock[kind];
  if (!rule) return true;
  if (rule.level !== undefined && c.level >= rule.level) return true;
  if (rule.cleared !== undefined && c.progress.cleared.includes(rule.cleared)) return true;
  if (rule.reached !== undefined && (c.mapChoice.zone === rule.reached || c.progress.cleared.includes(rule.reached))) return true;
  if (rule.zoneMaps && (c.progress.zoneMaps[rule.zoneMaps.zone] ?? 0) >= rule.zoneMaps.maps) return true;
  return false;
}

/** Rank que a skill tem de graça: 1 se a vaga dela já abriu. */
export function freeRank(c: Pick<Character, 'classId' | 'slotsOpen'>, skillId: string): number {
  const def = classSkills(c.classId).skills.find((s) => s.id === skillId);
  return def && c.slotsOpen.includes(def.kind) ? 1 : 0;
}

/** Pontos gastos na árvore da classe (skills e talentos); o rank grátis das vagas abertas não conta. */
export function pointsSpent(c: Pick<Character, 'classId' | 'slotsOpen' | 'tree'>): number {
  let n = 0;
  for (const [id, r] of Object.entries(c.tree)) n += Math.max(0, r - freeRank(c, id));
  return n;
}

/** Dá o rank grátis a todas as skills das vagas abertas (herói novo, reset da árvore, vaga que acabou de abrir). */
export function grantFreeRanks(c: Pick<Character, 'classId' | 'slotsOpen' | 'tree'>): void {
  for (const s of classSkills(c.classId).skills) if (c.slotsOpen.includes(s.kind)) c.tree[s.id] = Math.max(1, c.tree[s.id] ?? 0);
}

/**
 * Abre as vagas cuja condição já vale. A skill do preset (ou a primeira da vaga) entra na barra se a vaga estiver vazia.
 * Devolve as vagas que abriram agora, na ordem da barra (para o aviso).
 */
export function openSlots(c: Character, presetLoadout: readonly (string | null)[] | null): SkillKind[] {
  const cls = classSkills(c.classId);
  const opened: SkillKind[] = [];
  for (const kind of cls.slotKinds) {
    if (c.slotsOpen.includes(kind) || !slotOpenNow(c, kind)) continue;
    c.slotsOpen.push(kind);
    opened.push(kind);
    const slot = cls.slotKinds.indexOf(kind);
    if (!c.loadout[slot]) {
      const want = presetLoadout?.[slot];
      c.loadout[slot] = (cls.skills.find((s) => s.kind === kind && s.id === want) ?? cls.skills.find((s) => s.kind === kind))?.id ?? null;
    }
  }
  if (opened.length) {
    c.slotsOpen.sort((a, b) => cls.slotKinds.indexOf(a) - cls.slotKinds.indexOf(b));
    grantFreeRanks(c);
  }
  return opened;
}
