/**
 * Primeira hora guiada (docs/jornada-progressiva.md): um sistema por vez, ensinado fazendo.
 * - Passos (src/data/onboarding.json): começam por um gatilho do jogo, apontam uma janela e terminam quando o jogador
 *   faz a ação à mão. Alguns abrem a janela que ensinam (Skills, Bancada, Filtro), em vez de ela abrir por zona.
 * - Automação conquistada: "Equipar melhorias" e "Alocar pontos" automáticos liberam depois de N ações à mão.
 * Regras puras sobre o estado; o Game chama `bump` nas ações e `refreshOnboarding` depois delas e no fim do mapa.
 */
import { DATA } from './data';
import type { OnboardingCounter, OnboardingStep } from '../data/schemas';
import type { Character, GameStateData } from './state';

/** Automações conquistadas: liberam depois de N ações à mão (onboarding.json → automation). */
export const AUTOMATIONS = ['autoEquip', 'autoAllocate', 'autoForge', 'autoHeart', 'autoShop'] as const;
export type Automation = (typeof AUTOMATIONS)[number];
/**
 * Automações com uma tarefa que o jogo vê pendente (Lascas para um Coração): ligam sozinhas, com aviso, depois de
 * N mapas seguidos com a tarefa parada (onboarding.json → taskAuto), mesmo que o jogador mexa em outras coisas.
 */
export const TASK_AUTOMATIONS: readonly Automation[] = ['autoHeart', 'autoShop'];

/** O que o resto do jogo precisa saber (o Game implementa). */
export interface OnboardingHost {
  readonly s: GameStateData;
  hasUpgradeInBag(c: Character): boolean;
  hasFittingInsignia(c: Character): boolean;
  balance(kind: string): number;
  /** A automação tem trabalho a fazer agora (só as de TASK_AUTOMATIONS). */
  taskPending(key: Automation): boolean;
  toast(key: string, kind: 'info' | 'good' | 'warn' | 'tip', params?: Record<string, string | number>): void;
}

/** Qualquer comando do jogador zera a contagem de mapas parados. */
export function noteCommand(s: GameStateData): void {
  s.onboarding.idleMaps = 0;
}

export function bump(s: GameStateData, counter: OnboardingCounter, n = 1): void {
  s.onboarding.counters[counter] = (s.onboarding.counters[counter] ?? 0) + n;
}

/** Quanto falta para liberar a automação (soma das exigências, cada uma contada até o seu mínimo). */
export function automationProgress(s: GameStateData, key: Automation): { have: number; need: number } {
  let have = 0;
  let need = 0;
  for (const r of DATA.onboarding.automation[key]) {
    have += Math.min(r.min, s.onboarding.counters[r.counter] ?? 0);
    need += r.min;
  }
  return { have, need };
}

export function automationUnlocked(s: GameStateData, key: Automation): boolean {
  return s.onboarding.skipped || s.onboarding.unlocked.includes(key);
}

/** Janelas abertas pela primeira hora (somam com as que as zonas abrem). */
export function onboardingTabs(s: GameStateData): string[] {
  const tabs = DATA.onboarding.steps.flatMap((st) => (st.unlock ? [st.unlock] : []));
  return s.onboarding.skipped ? tabs : tabs.filter((t) => s.onboarding.unlocked.includes(t));
}

function triggered(h: OnboardingHost, c: Character, st: OnboardingStep): boolean {
  if (st.afterCleared && !c.progress.cleared.includes(st.afterCleared)) return false;
  if (st.minLevel && c.level < st.minLevel) return false;
  switch (st.when) {
    case 'upgradeInBag': return h.hasUpgradeInBag(c);
    case 'attrPoints': return c.attrPoints > 0;
    case 'skillPoints': return c.skillPoints > 0 || c.talentPoints > 0;
    case 'ascensionStone': return h.balance('ascension') > 0;
    case 'bagFill': return c.inventory.length >= Math.ceil(DATA.config.inventorySize * DATA.onboarding.bagFill);
    case 'insigniaFits': return h.hasFittingInsignia(c);
  }
}

function finished(s: GameStateData, st: OnboardingStep): boolean {
  return (s.onboarding.counters[st.done.counter] ?? 0) >= st.done.min;
}

/**
 * Atualiza a primeira hora: libera automações pelas contagens, abre janelas cujo passo começou e marca passos feitos.
 * Avisa cada liberação uma vez. Idempotente.
 */
export function refreshOnboarding(h: OnboardingHost, c: Character): void {
  const o = h.s.onboarding;
  if (o.skipped) return;
  for (const key of AUTOMATIONS) {
    if (!o.unlocked.includes(key) && automationProgress(h.s, key).have >= automationProgress(h.s, key).need) {
      o.unlocked.push(key);
      h.s.settings[key] = true;
      h.toast(`onb.auto.${key}`, 'good');
    }
  }
  for (const st of DATA.onboarding.steps) {
    if (o.done.includes(st.id)) continue;
    const started = triggered(h, c, st) || (st.unlock !== undefined && o.unlocked.includes(st.unlock));
    if (started && st.unlock && !o.unlocked.includes(st.unlock)) {
      o.unlocked.push(st.unlock);
      h.toast('toast.unlock', 'good', { tab: st.unlock });
    }
    // Feito quando a ação à mão chegou ao mínimo, mesmo que o gatilho já tenha passado (pontos gastos).
    if ((started || st.unlock === undefined) && finished(h.s, st)) o.done.push(st.id);
  }
}

/** Passo a mostrar agora: o primeiro não feito que já começou. */
export function activeStep(h: OnboardingHost, c: Character): OnboardingStep | null {
  const o = h.s.onboarding;
  if (o.skipped) return null;
  for (const st of DATA.onboarding.steps) {
    if (o.done.includes(st.id) || finished(h.s, st)) continue;
    if (triggered(h, c, st)) return st;
  }
  return null;
}

/**
 * Jogador parado (auditoria P7.2, decisão do usuário em 2026-12-10): depois de N mapas seguidos sem nenhum comando
 * (vencidos ou perdidos), liga as automações que ele ainda não liberou, com um aviso que fica até ele fechar.
 * As que ele já liberou ficam como ele deixou (desligou à mão = continua desligada).
 */
export function noteIdleMap(h: OnboardingHost): void {
  const o = h.s.onboarding;
  if (o.skipped) return;
  o.idleMaps++;
  const need = DATA.onboarding.idleAuto.maps;
  if (o.idleMaps < need) return;
  // quem nem respondeu "Como você quer jogar?" e deixou correr: a heroína joga sozinha (a pergunta sai da tela)
  if (o.playStyle === null) o.playStyle = 'auto';
  const missing = AUTOMATIONS.filter((k) => !o.unlocked.includes(k));
  if (missing.length === 0) return;
  for (const key of missing) {
    o.unlocked.push(key);
    h.s.settings[key] = true;
  }
  h.toast('tip.idleAuto', 'tip', { n: need });
}

/**
 * Tarefa parada (auditoria de diversão, D3: quem joga ativo mas nunca forja ficava com Lascas aos milhares): no fim de
 * cada mapa, cada automação travada de TASK_AUTOMATIONS com trabalho pendente soma 1; sem trabalho, a conta zera. Na
 * N-ésima seguida, liga a automação com um aviso. Quem liberou e desligou à mão não é religado.
 */
export function noteTaskMaps(h: OnboardingHost): void {
  const o = h.s.onboarding;
  if (o.skipped) return;
  for (const key of TASK_AUTOMATIONS) {
    if (o.unlocked.includes(key) || !h.taskPending(key)) {
      delete o.pending[key];
      continue;
    }
    const n = (o.pending[key] ?? 0) + 1;
    if (n < DATA.onboarding.taskAuto.maps) {
      o.pending[key] = n;
      continue;
    }
    delete o.pending[key];
    o.unlocked.push(key);
    h.s.settings[key] = true;
    h.toast(`onb.task.${key}`, 'tip', { n });
  }
}

export type PlayStyle = 'auto' | 'manual' | 'undecided';

/**
 * "Como você quer jogar?" (docs/propostas/aviso-modo-de-jogo.md), na pergunta ou em Opções → Automações.
 * - `auto`: libera e liga as 5 automações; na primeira resposta, os passos do guia que a automação já faz contam como
 *   feitos (onboarding.json → playStyle.autoSkipSteps). As janelas continuam abrindo pelo gatilho.
 * - `manual`: desliga todas (as liberadas continuam liberadas); é a jornada conquistada de sempre.
 * - `undecided` ("Decidir depois"): só na pergunta; joga como `manual`, sem mexer em nada.
 * Devolve falso se o pedido não vale (`undecided` depois de já ter respondido).
 */
export function choosePlayStyle(s: GameStateData, mode: PlayStyle): boolean {
  const o = s.onboarding;
  const first = o.playStyle === null;
  if (mode === 'undecided' && !first) return false;
  o.playStyle = mode;
  if (mode === 'auto') {
    for (const key of AUTOMATIONS) {
      if (!o.unlocked.includes(key)) o.unlocked.push(key);
      s.settings[key] = true;
    }
    if (first) for (const id of DATA.onboarding.playStyle.autoSkipSteps) if (!o.done.includes(id)) o.done.push(id);
  }
  if (mode === 'manual') for (const key of AUTOMATIONS) s.settings[key] = false;
  return true;
}

/** A pergunta está na tela: herói ativo, conta nunca perguntada e sem "Já conheço ARPG". */
export function playStyleAsk(s: GameStateData, hasChar: boolean): boolean {
  return hasChar && s.onboarding.playStyle === null && !s.onboarding.skipped;
}

/** Como as chaves estão agora: todas ligadas = sozinha, nenhuma = eu cuido, o resto = do seu jeito. */
export function playStyleNow(s: GameStateData): { current: 'auto' | 'manual' | 'mixed'; on: number; total: number } {
  const on = AUTOMATIONS.filter((k) => automationUnlocked(s, k) && s.settings[k]).length;
  const total = AUTOMATIONS.length;
  return { current: on === total ? 'auto' : on === 0 ? 'manual' : 'mixed', on, total };
}

/**
 * Começo de sessão (o jogo abriu com o save): o lembrete do modo aparece se a conta já escolheu, não pediu "Não mostrar
 * de novo" e ainda não o viu em `playStyle.reminders` sessões. Conta a sessão. O herói novo mostra o lembrete sem contar.
 */
export function sessionReminder(s: GameStateData): boolean {
  const o = s.onboarding;
  if (o.playStyle === null || o.playNotice.never || o.playNotice.shown >= DATA.onboarding.playStyle.reminders) return false;
  o.playNotice.shown++;
  return true;
}

/** "Já conheço ARPG": tudo liberado, automações como o padrão antigo (ligadas). */
export function skipOnboarding(s: GameStateData): void {
  s.onboarding.skipped = true;
  s.onboarding.unlocked = [...new Set([...s.onboarding.unlocked, ...onboardingTabs({ ...s, onboarding: { ...s.onboarding, skipped: true } }), ...AUTOMATIONS])];
  for (const key of AUTOMATIONS) s.settings[key] = true;
}
