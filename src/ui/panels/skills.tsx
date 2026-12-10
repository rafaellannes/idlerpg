/**
 * Talentos (a árvore da classe; "Árvore da Brasa" fica para a árvore depois do nível 100) e IA do herói, as abas que
 * sobraram da antiga janela de Skills, no item Talentos do trilho até ganharem a tela delas. A aba Skills virou a tela
 * própria (src/ui/panels/skillScreen.tsx), que usa daqui o texto dos números (paramText) e o glifo dos marcos (glyphOf).
 * Nada de menu do navegador: escolher é clicar num ícone ou numa opção. Tudo que é regra vem pronto do worker.
 */
import { useState } from 'preact/hooks';
import type { StateSnapshot, TreeEntryView } from '../../bridge/snapshots';
import { fmt, names, t } from '../../i18n';
import { Button, Choice, Panel } from '../kit';
import type { AiConfig, PotionSlotConfig } from '../../sim/state';
import { attrHintText, signedPct } from '../format';
import { glyphIcon, talentIcon } from '../icons';
import { useAct } from '../runtime';

type Tab = 'tree' | 'ai';

/** Chaves que os dados guardam em fração e o texto mostra em %. */
const PCT_KEYS = new Set([
  'critMore', 'bleed', 'ignite', 'shock', 'chill', 'vuln', 'bossMore', 'comboMore', 'empowerMore', 'effMore', 'projSpeedMore',
  'convertFire', 'convertCold', 'convertLight', 'cryWeak', 'durationMore', 'reflect', 'pulseEff', 'stunChance', 'executeBelow', 'fissure',
  'areaMore', 'speedMore', 'cdMore', 'executeMore', 'convert_pct', 'more_phys', 'more_fire', 'more_cold', 'more_light',
  'lifeCost', 'minLifeFrac', 'healPerStack',
]);

/** Números do texto: frações viram %, o resto vai com até 2 casas. */
export function paramText(params: Record<string, number>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    const n = PCT_KEYS.has(k) ? Math.round(v * 1000) / 10 : Math.round(v * 100) / 100;
    out[k] = String(Math.abs(n)).replace('.', ',');
  }
  return out;
}

/**
 * Talentos e IA do herói, como eram na janela de Skills, até ganharem a tela deles (Talentos é a próxima da fila; a IA
 * vai para o cinto e para os ícones de uso). A aba Skills virou a tela própria (src/ui/panels/skillScreen.tsx).
 */
export function SkillsPanel({ state }: { state: StateSnapshot }) {
  const tree = state.tree;
  const [tab, setTab] = useState<Tab>('tree');
  if (!tree) return null;
  const tabs: Tab[] = ['tree', 'ai'];
  return (
    <div class="sk">
      <div class="sk-abas" role="tablist">
        {tabs.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} class={`sk-aba ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
            {t(`skills.tab.${k}`)}
          </button>
        ))}
      </div>
      {tab === 'tree' ? <PassiveTab state={state} /> : <AiTab state={state} />}
    </div>
  );
}

// ─────────────────────────────── glifo do efeito (marcos da tela de Skills) ───────────────────────────────

/** Glifo e cor do marco pelo efeito (só desenho; os números vêm dos dados). */
export function glyphOf(params: Record<string, number>): { icon: string; el: string } {
  const has = (...k: string[]) => k.some((x) => params[x]);
  if (has('convertFire', 'ignite')) return { icon: 'fire', el: 'fogo' };
  if (has('convertCold', 'chill')) return { icon: 'cold', el: 'gelo' };
  if (has('convertLight', 'shock')) return { icon: 'light', el: 'raio' };
  if (has('bleed', 'leech')) return { icon: 'blood', el: 'sangue' };
  if (has('targets', 'projectileEvery', 'projectiles')) return { icon: 'targets', el: 'ferro' };
  if (has('critMore')) return { icon: 'crit', el: 'ferro' };
  if (has('bossMore', 'executeBelow')) return { icon: 'boss', el: 'ferro' };
  if (has('stunChance', 'stunAll', 'vuln')) return { icon: 'stun', el: 'ferro' };
  if (has('auraBlock', 'auraDtr', 'auraThornsPerRank', 'reflect', 'cryWeak')) return { icon: 'shield', el: 'ferro' };
  if (has('durationMore', 'durationMult', 'frenzy', 'undying', 'fissureDur')) return { icon: 'time', el: 'ferro' };
  if (has('pulses', 'projSpeedMore', 'speedMore')) return { icon: 'speed', el: 'ferro' };
  if (has('furyGrant', 'empowerHits')) return { icon: 'fury', el: 'ferro' };
  if (has('radius', 'width', 'length', 'splash', 'waves', 'tornado', 'pulseEvery', 'fissure')) return { icon: 'area', el: 'ferro' };
  return { icon: 'power', el: 'ferro' };
}

/** Como a IA usa a skill e quanto custa: explica as vagas de Área, Buff/Aura e Suprema. */
// ─────────────────────────────── aba Talentos (árvore da classe) ───────────────────────────────

const BRANCHES = ['blood', 'iron', 'fury'] as const;
type Branch = (typeof BRANCHES)[number];

/** Glifo do talento pelo primeiro efeito (só desenho; o efeito em si vem dos dados). */
const TALENT_GLYPH: Record<string, string> = {
  lifeInc: 'blood', lifeLeech: 'blood', lifeRegenPct: 'blood', lifeOnKill: 'blood', bleedChance: 'blood', ailingDamageInc: 'blood',
  armorInc: 'shield', resAll: 'shield', block: 'shield', damageTakenRed: 'shield', thorns: 'shield',
  physInc: 'power', attackSpeedInc: 'speed', critChanceInc: 'crit', critMulti: 'crit',
  furyOnHit: 'fury', furyMax: 'fury', furyDamageInc: 'fury',
};

/**
 * Talentos da classe: três ramos (Sangue, Ferro, Fúria) lado a lado, em faixas que abrem com os pontos gastos.
 * Notáveis são medalhões redondos maiores; o quadro ao lado diz o efeito por ponto e o que falta para liberar.
 */
function PassiveTab({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tree = state.tree!;
  const nodes = tree.entries.filter((e) => !e.isSkill && e.branch);
  const [focus, setFocus] = useState<string | null>(null);
  const shown = nodes.find((e) => e.id === focus) ?? nodes.find((e) => e.available && tree.points > 0) ?? nodes[0];
  const deepest = (b: Branch) => Math.max(-1, ...nodes.filter((e) => e.branch === b && e.rank > 0).map((e) => e.tier));
  const pick = (e: TreeEntryView) => {
    setFocus(e.id);
    if (e.available && tree.points > 0) void act({ type: 'allocNode', nodeId: e.id });
  };
  return (
    <Panel title={`${t('skills.tab.tree')} · ${t('skills.points', { n: tree.points })}`}>
      <div class="tal-topo">
        <span class="muted small">{t('skills.spent', { n: tree.spent })}</span>
        <Button small onClick={() => void act({ type: 'resetTree' })}>
          {t('skills.resetTree')} · {tree.freeReset ? t('skills.resetFree') : t('skills.resetCost', { v: fmt(tree.resetCost) })}
        </Button>
      </div>
      <div class="tal-corpo">
        <div class="tal-ramos">
          {BRANCHES.map((b) => (
            <section key={b} class={`tal-ramo ramo-${b}`} aria-labelledby={`ramo-${b}`}>
              <h3 id={`ramo-${b}`}>{t(`tree.branch.${b}`)}</h3>
              <p class="tal-tema">{t(`tree.theme.${b}`)}</p>
              {tree.tiers.map((need, tier) => {
                const row = nodes.filter((e) => e.branch === b && e.tier === tier);
                const locked = tree.spent < need;
                return (
                  <div key={tier} class={`tal-fileira ${locked ? 'trancada' : ''} ${deepest(b) >= tier ? 'acesa' : ''}`}>
                    {locked && b === 'blood' ? <span class="tal-tranca">{t('tree.locked', { need })}</span> : null}
                    {row.map((e) => {
                      const icon = talentIcon(e.id) ?? glyphIcon(TALENT_GLYPH[e.mods[0]?.stat ?? ''] ?? 'power');
                      return (
                        <button key={e.id} type="button"
                          class={`tal-no ${e.notable ? 'notavel' : ''} ${e.rank > 0 ? 'on' : ''} ${e.available && tree.points > 0 ? 'livre' : ''} ${shown?.id === e.id ? 'foco' : ''}`}
                          aria-label={`${names.entry(e.id)}${e.notable ? ` (${t('tree.notable')})` : ''} ${e.rank}/${e.max}`}
                          aria-disabled={!e.available || tree.points <= 0}
                          onMouseEnter={() => setFocus(e.id)} onFocus={() => setFocus(e.id)} onClick={() => pick(e)}>
                          {icon ? <img src={icon} alt="" /> : <i class="sk-losango" aria-hidden="true" />}
                          <span class="tal-rank num" aria-hidden="true">{e.rank}/{e.max}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        {shown ? <TalentInfo e={shown} tree={tree} all={nodes} /> : null}
      </div>
    </Panel>
  );
}

function TalentInfo({ e, tree, all }: { e: TreeEntryView; tree: NonNullable<StateSnapshot['tree']>; all: TreeEntryView[] }) {
  const missing = Object.entries(e.req ?? {}).filter(([id, n]) => (all.find((x) => x.id === id)?.rank ?? 0) < n);
  const need = tree.tiers[e.tier] ?? 0;
  const effect = attrHintText(e.mods);
  return (
    <aside class={`tal-dica ${e.rank > 0 ? 'aceso' : ''} ramo-${e.branch ?? 'blood'}`} aria-live="polite">
      <b>{names.entry(e.id)}</b>
      <span class="sk-dica-estado">
        {t(`tree.branch.${e.branch ?? 'blood'}`)}{e.notable ? ` · ${t('tree.notableTag')}` : ''} · {e.rank}/{e.max}
      </span>
      <p>{e.max > 1 ? t('tree.perPoint', { v: effect }) : t('tree.effect', { v: effect })}</p>
      {e.trig ? <p class="small">{t(`trig.${e.trig.id}`, e.trig.params)}</p> : null}
      {tree.spent < need ? <p class="tal-falta">{t('tree.needTier', { need, spent: tree.spent })}</p> : null}
      {missing.map(([id, n]) => <p key={id} class="tal-falta">{t('tree.needReq', { n, name: names.entry(id) })}</p>)}
      {e.rank >= e.max ? <p class="tal-ok">{t('tree.maxed')}</p> : null}
      {e.preview && e.available ? <p class="muted small">{t('skills.preview', { dps: signedPct(e.preview.dps), ehp: signedPct(e.preview.ehp) })}</p> : null}
    </aside>
  );
}

// ─────────────────────────────── aba IA ───────────────────────────────

function AiTab({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tree = state.tree!;
  const c = state.char;
  if (!c) return null;
  const ai = c.ai;
  const moveOrder = (idx: number, delta: number) => {
    const order = [...ai.order];
    const j = idx + delta;
    if (j < 0 || j >= order.length) return;
    [order[idx], order[j]] = [order[j]!, order[idx]!];
    void act({ type: 'setAi', ai: { ...ai, order } });
  };
  return (
    <Panel title={t('skills.ai')}>
      <p class="muted small">{t('skills.aiOrder')}</p>
      <ol class="ai-order">
        {ai.order.map((slot, idx) => (
          <li key={slot} class="row gap">
            <span>{tree.loadout[slot] ? names.skill(tree.loadout[slot]!) : t(`skills.slot.${tree.slotKinds[slot] ?? 'main'}`)}</span>
            <Button small disabled={idx === 0} onClick={() => moveOrder(idx, -1)} title={t('skills.up')}>▲</Button>
            <Button small disabled={idx === ai.order.length - 1} onClick={() => moveOrder(idx, 1)} title={t('skills.down')}>▼</Button>
          </li>
        ))}
      </ol>
      <PotionSettings state={state} ai={ai} set={(next) => void act({ type: 'setAi', ai: next })} />
      <div class="sk-escolha" role="group" aria-label={t('skills.mode')}>
        <span>{t('skills.mode')}</span>
        {(['aggressive', 'cautious'] as const).map((m) => (
          <Button key={m} small primary={ai.mode === m} onClick={() => void act({ type: 'setAi', ai: { ...ai, mode: m } })}>{t(`skills.mode.${m}`)}</Button>
        ))}
      </div>
      <div class="sk-escolha" role="group" aria-label={t('skills.preset')}>
        <span>{t('skills.preset')}</span>
        {tree.presets.map((p) => (
          <Button key={p} small primary={tree.preset === p} onClick={() => void act({ type: 'setPreset', presetId: p })}>{t(`preset.${p}`)}</Button>
        ))}
      </div>
      <div class="sk-escolha" role="group" aria-label={t('skills.autoAllocate')}>
        <span>{t('skills.autoAllocate')}</span>
        {state.automation.autoAllocate.unlocked ? (
          [true, false].map((on) => (
            <Button key={String(on)} small primary={state.settings.autoAllocate === on} onClick={() => void act({ type: 'setSettings', settings: { autoAllocate: on } })}>{t(on ? 'ui.on' : 'ui.off')}</Button>
          ))
        ) : <span class="muted small">{t('settings.lockedHint.autoAllocate', { have: state.automation.autoAllocate.have, need: state.automation.autoAllocate.need })}</span>}
      </div>
    </Panel>
  );
}

/** Porcentagem inteira de uma fração (0,45 → "45"), chave das opções de limite de vida. */
function pctKey(v: number): string {
  return String(Math.round(v * 100));
}

/**
 * Poções: a Cura (vaga fixa, bebe abaixo do limite de vida) e as vagas que o cinto abre, cada uma com tipo, gatilho e,
 * no gatilho "vida", o limite. Números e opções vêm do worker (`state.potions`); a tela só manda `setAi`.
 */
function PotionSettings({ state, ai, set }: { state: StateSnapshot; ai: AiConfig; set: (ai: AiConfig) => void }) {
  const pv = state.potions;
  if (!pv) return null;
  const blank: PotionSlotConfig = { type: null, ...pv.slotDefault };
  const levels = (at: number): string[] => [...new Set([...pv.thresholds.map(pctKey), pctKey(at)])].toSorted((a, b) => Number(a) - Number(b));
  const setSlot = (i: number, slot: PotionSlotConfig) => {
    const potions = Array.from({ length: Math.max(ai.potions.length, i + 1) }, (_, k) => (k === i ? slot : ai.potions[k] ?? blank));
    set({ ...ai, potions });
  };
  return (
    <div class="ai-pocoes">
      <h3>{t('skills.potions')}</h3>
      <div class="sk-escolha">
        <span>{t('skills.potion.heal', { n: pv.heal.charges, pct: pv.heal.pct })}</span>
        <Choice label={t('skills.potion.healAt')} value={pctKey(ai.potionAt)} options={levels(ai.potionAt)} text={(v) => `${v}%`}
          onChange={(v) => set({ ...ai, potionAt: Number(v) / 100 })} />
      </div>
      {pv.slots === 0 ? <p class="muted small">{t('skills.potion.noBelt')}</p> : null}
      {Array.from({ length: pv.slots }, (_, i) => {
        const s = ai.potions[i] ?? blank;
        const info = pv.types.find((p) => p.id === s.type);
        const type = info ? s.type : null;
        const usesLife = pv.triggers.find((g) => g.id === s.trigger)?.life ?? false;
        const n = i + 1;
        return (
          <div key={i} class="ai-vaga">
            <div class="sk-escolha">
              <span>{t('skills.potion.slot', { n })}</span>
              <Choice label={t('skills.potion.slot', { n })} value={type ?? 'none'} options={['none', ...pv.types.map((p) => p.id)]}
                text={(k) => t(`potion.${k}`)} onChange={(k) => setSlot(i, { ...s, type: k === 'none' ? null : k })} />
            </div>
            {type && info ? (
              <>
                <p class="muted small">{t(`potion.desc.${type}`, { ...info.params, n: info.charges })}</p>
                <div class="sk-escolha">
                  <span>{t('skills.potion.when')}</span>
                  <Choice label={t('skills.potion.whenSlot', { n })} value={s.trigger} options={pv.triggers.map((g) => g.id)}
                    text={(k) => t(`potion.trigger.${k}`)} onChange={(k) => setSlot(i, { ...s, trigger: k })} />
                </div>
                {usesLife ? (
                  <div class="sk-escolha">
                    <span>{t('skills.potion.at')}</span>
                    <Choice label={t('skills.potion.atSlot', { n })} value={pctKey(s.at)} options={levels(s.at)} text={(v) => `${v}%`}
                      onChange={(v) => setSlot(i, { ...s, at: Number(v) / 100 })} />
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
