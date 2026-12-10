/**
 * Janela de Skills (docs/analise-sistemas.md 3.1, referências em docs/revisao-telas.md): abas Skills, Árvore da Brasa
 * e IA. Na aba Skills: as 4 vagas como cartões com ícone, as 8 skills da classe por tipo, e a skill escolhida com a
 * trilha de marcos (2, 4, 5, 6, 8, 10; escolha entre 2 no 4 e no 8) e os encaixes de Insígnia com o efeito e o ganho.
 * Nada de menu do navegador: escolher é clicar num ícone ou numa opção. Tudo que é regra vem pronto do worker.
 */
import { useState } from 'preact/hooks';
import type { SkillView, StateSnapshot, TreeEntryView } from '../../bridge/snapshots';
import { fmt, names, t } from '../../i18n';
import { Button, Panel } from '../kit';
import { signedPct } from '../format';
import { glyphIcon, skillIcon } from '../icons';
import { useAct } from '../runtime';

type Tab = 'skills' | 'tree' | 'ai';
const KINDS = ['main', 'area', 'buff', 'ultimate'] as const;

/** Chaves que os dados guardam em fração e o texto mostra em %. */
const PCT_KEYS = new Set([
  'critMore', 'bleed', 'ignite', 'shock', 'chill', 'vuln', 'bossMore', 'comboMore', 'empowerMore', 'effMore', 'projSpeedMore',
  'convertFire', 'convertCold', 'convertLight', 'cryWeak', 'durationMore', 'reflect', 'pulseEff', 'stunChance', 'executeBelow', 'fissure',
  'areaMore', 'speedMore', 'cdMore', 'executeMore', 'convert_pct', 'more_phys', 'more_fire', 'more_cold', 'more_light',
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

export function SkillsPanel({ state }: { state: StateSnapshot }) {
  const tree = state.tree;
  const [tab, setTab] = useState<Tab>('skills');
  if (!tree) return null;
  const tabs: Tab[] = ['skills', 'tree', 'ai'];
  return (
    <div class="sk">
      <div class="sk-abas" role="tablist">
        {tabs.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} class={`sk-aba ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
            {t(`skills.tab.${k}`)}
          </button>
        ))}
      </div>
      {tab === 'skills' ? <SkillsTab state={state} /> : tab === 'tree' ? <PassiveTab state={state} /> : <AiTab state={state} />}
    </div>
  );
}

// ─────────────────────────────── aba Skills ───────────────────────────────

function SkillsTab({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tree = state.tree!;
  const skills = tree.skills;
  const [selId, setSel] = useState<string>(tree.loadout[0] ?? skills[0]?.id ?? '');
  const sel = skills.find((s) => s.id === selId) ?? skills[0];
  if (!sel) return null;
  return (
    <div class="sk-skills">
      <section class="sk-vagas" aria-label={t('skills.loadout')}>
        {tree.loadout.map((sid, slot) => {
          const kind = KINDS[slot] ?? 'main';
          const s = sid ? skills.find((x) => x.id === sid) : null;
          const label = s ? `${t(`skills.slot.${kind}`)}: ${names.skill(s.id)}, ${t('skills.rankShort', { r: s.rankWithItems })}` : `${t(`skills.slot.${kind}`)}: ${t('skills.emptySlot')}`;
          return (
            <button key={slot} type="button" class={`sk-vaga ${s ? '' : 'vazia'} ${s && s.id === sel.id ? 'on' : ''}`} aria-label={label}
              onClick={() => setSel(s?.id ?? skills.find((x) => x.kind === kind)?.id ?? sel.id)}>
              <span class="sk-icone">{s && skillIcon(s.id) ? <img src={skillIcon(s.id)} alt="" /> : null}{s ? <b class="num">{s.rankWithItems}</b> : null}</span>
              <span class="sk-vaga-tipo">{t(`skills.slot.${kind}`)}</span>
              <span class="sk-vaga-nome">{s ? names.skill(s.id) : t('skills.emptySlot')}</span>
              {s ? <span class="sk-gemas" aria-hidden="true">{s.insignias.map((g, i) => <i key={i} class={g ? 'cheia' : ''} />)}</span> : null}
            </button>
          );
        })}
        <div class="sk-pontos">
          <b class="num">{tree.points}</b> {t('skills.pointsShort')}
          {tree.points > 0 ? <Button small primary onClick={() => void act({ type: 'suggest' })}>{t('act.suggest')}</Button> : null}
        </div>
      </section>

      <div class="sk-corpo">
        <section class="sk-classe" aria-label={t('skills.classSkills')}>
          {KINDS.map((kind) => (
            <div key={kind} class="sk-grupo">
              <h3>{t(`skills.slot.${kind}`)}</h3>
              <p class="sk-grupo-uso small">{t(`skills.slotHint.${kind}`)}</p>
              <div class="sk-linha">
                {skills.filter((s) => s.kind === kind).map((s) => <SkillTile key={s.id} s={s} on={s.id === sel.id} pick={() => setSel(s.id)} />)}
              </div>
            </div>
          ))}
          <p class="muted small">{t('skills.rankCap', { n: tree.rankCap })}</p>
        </section>
        <SkillDetail s={sel} slotKinds={tree.slotKinds} />
      </div>
    </div>
  );
}

function SkillTile({ s, on, pick }: { s: SkillView; on: boolean; pick: () => void }) {
  const act = useAct();
  return (
    <div class={`sk-tile ${on ? 'on' : ''} ${s.rank > 0 ? 'aprendida' : ''}`}>
      <button type="button" class="sk-tile-ic" onClick={pick} aria-label={names.skill(s.id)} title={s.err ? t(s.err) : undefined}>
        {skillIcon(s.id) ? <img src={skillIcon(s.id)} alt="" /> : null}
        <b class="num">{s.rank}/{s.cap}</b>
      </button>
      {s.canRankUp ? (
        <button type="button" class="sk-mais" aria-label={t('skills.rankUp', { skill: names.skill(s.id) })} onClick={() => void act({ type: 'allocNode', nodeId: s.id })}>+</button>
      ) : null}
    </div>
  );
}

function SkillDetail({ s, slotKinds }: { s: SkillView; slotKinds: string[] }) {
  const act = useAct();
  const slot = slotKinds.indexOf(s.kind);
  return (
    <section class="sk-detalhe" aria-label={names.skill(s.id)}>
      <header class="sk-cab">
        <span class="sk-icone grande">{skillIcon(s.id) ? <img src={skillIcon(s.id)} alt="" /> : null}</span>
        <div>
          <h3>{names.skill(s.id)}</h3>
          <p class="muted small">
            {t(`skills.slot.${s.kind}`)} · {t('skills.rankOf', { r: s.rank, cap: s.cap })}
            {s.rankWithItems > s.rank ? ` · ${t('skills.rankItems', { n: s.rankWithItems - s.rank })}` : ''}
            {s.dps > 0 ? ` · ${t('skills.dps', { v: fmt(s.dps) })}` : ''}
          </p>
          <p>{t(`skill.${s.id}.desc`)}</p>
          <p class="sk-uso small">{useText(s)}</p>
        </div>
        <div class="sk-acoes">
          {s.canRankUp ? <Button small primary onClick={() => void act({ type: 'allocNode', nodeId: s.id })}>{t('skills.rankUpShort')}</Button> : null}
          {s.rank > 0 && s.slot === null && slot >= 0 ? (
            <Button small onClick={() => void act({ type: 'setLoadout', slot, skillId: s.id })}>{t('skills.equipIn', { slot: t(`skills.slot.${s.kind}`) })}</Button>
          ) : null}
          {s.rank <= 0 ? <span class="muted small">{s.err ? t(s.err) : t('skills.notLearned')}</span> : null}
        </div>
      </header>

      <SkillTree s={s} />

      <Insignias s={s} />
    </section>
  );
}

/** Um nó da árvore: marco fixo ou uma das opções de um marco de escolha. */
interface TreeNode { at: number; id: string; params: Record<string, number>; reached: boolean; chosen: boolean; choice: boolean }

/**
 * Árvore da skill (referência: árvores por skill do Last Epoch e do Hero Siege): o ícone da skill à esquerda, os marcos
 * como medalhões com o glifo do efeito ligados por uma linha de ferro que acende até o rank atual, e os marcos de
 * escolha abertos em dois ramos. Os detalhes do marco em foco ficam no quadro ao lado (o próximo a alcançar, se nenhum).
 */
function SkillTree({ s }: { s: SkillView }) {
  const act = useAct();
  const [focus, setFocus] = useState<string | null>(null);
  const nodes: TreeNode[] = s.milestones.flatMap((m): TreeNode[] => m.options
    ? m.options.map((o) => ({ at: m.at, id: o.id, params: o.params, reached: m.reached, chosen: o.chosen, choice: true }))
    : [{ at: m.at, id: m.id ?? `r${m.at}`, params: m.params, reached: m.reached, chosen: true, choice: false }]);
  const next = nodes.find((n) => !n.reached && n.chosen) ?? nodes[nodes.length - 1]!;
  const shown = nodes.find((n) => n.id === focus) ?? next;
  return (
    <div class="sk-arvore">
      <div class="sk-galhos" role="list" aria-label={t('skills.milestones')}>
        <span class="sk-raiz">{skillIcon(s.id) ? <img src={skillIcon(s.id)} alt="" /> : null}</span>
        {s.milestones.map((m) => (
          <div key={m.at} role="listitem" class={`sk-coluna ${m.reached ? 'aceso' : ''} ${m.options ? 'bifurca' : ''}`}>
            <span class="sk-ligacao" aria-hidden="true" />
            <div class="sk-medalhoes">
              {(m.options ?? [null]).map((o, k) => {
                const id = o ? o.id : m.id ?? `r${m.at}`;
                const params = o ? o.params : m.params;
                const chosen = o ? o.chosen : true;
                const g = glyphOf(params);
                return (
                  <button key={k} type="button" class={`sk-medalhao el-${g.el} ${chosen ? 'escolhido' : 'outro'}`}
                    aria-label={`${t(`branch.${id}`)} (${t('skills.atRank', { n: m.at })})`} aria-pressed={o ? chosen : undefined}
                    onMouseEnter={() => setFocus(id)} onFocus={() => setFocus(id)}
                    onClick={() => { setFocus(id); if (o && !chosen) void act({ type: 'chooseBranch', skillId: s.id, at: m.at, optionId: o.id }); }}>
                    {glyphIcon(g.icon) ? <img src={glyphIcon(g.icon)} alt="" /> : <i class="sk-losango" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <span class="sk-marco-rank num">{m.at}</span>
          </div>
        ))}
      </div>
      <div class={`sk-dica ${shown.reached ? 'aceso' : ''}`} aria-live="polite">
        <b>{t(`branch.${shown.id}`)}</b>
        <span class="sk-dica-estado">
          {shown.reached ? t('skills.reached', { n: shown.at }) : t('skills.needRank', { n: shown.at })}
          {shown.choice ? ` · ${t(shown.chosen ? 'skills.chosen' : 'skills.otherOption')}` : ''}
        </span>
        <p>{t(`branch.${shown.id}.desc`, paramText(shown.params))}</p>
      </div>
    </div>
  );
}

/** Glifo e cor do marco pelo efeito (só desenho; os números vêm dos dados). */
function glyphOf(params: Record<string, number>): { icon: string; el: string } {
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
function useText(s: SkillView): string {
  const u = s.use;
  if (u.aura) return t('skills.when.aura');
  const parts = [t(`skills.when.${s.kind}`, { n: u.minEnemies })];
  if (u.duration > 0) parts.push(t('skills.use.duration', { s: fmt(u.duration) }));
  if (u.cooldown > 0) parts.push(t('skills.use.cooldown', { s: fmt(u.cooldown) }));
  if (u.mana > 0) parts.push(t('skills.use.mana', { n: u.mana }));
  if (u.furyCost > 0) parts.push(t('skills.use.fury', { n: u.furyCost, min: u.furyMin }));
  return parts.join(' · ');
}

function Insignias({ s }: { s: SkillView }) {
  const act = useAct();
  const free = s.insignias[0] === null ? 0 : s.insignias[1] === null ? 1 : 0;
  return (
    <div class="sk-insignias">
      <h4>{t('skills.insignias')}</h4>
      <div class="sk-encaixes">
        {s.insignias.map((id, i) => (
          <div key={i} class={`sk-encaixe ${id ? 'cheio' : ''}`}>
            <i class="sk-losango el-insignia" aria-hidden="true" />
            {id ? (
              <>
                <b>{names.ins(id)}</b>
                <small>{t(`ins.${id}.desc`, paramText(insParams(s, id)))}</small>
                <button type="button" class="sk-tirar" onClick={() => void act({ type: 'setInsignia', skillId: s.id, index: i, insigniaId: null })}>{t('skills.unsocket')}</button>
              </>
            ) : <small class="muted">{t('skills.emptySocket')}</small>}
          </div>
        ))}
      </div>
      {s.insigniaOptions.length ? (
        <ul class="sk-guardadas" aria-label={t('skills.bag')}>
          {s.insigniaOptions.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => void act({ type: 'setInsignia', skillId: s.id, index: free, insigniaId: o.id })}>
                <b>{names.ins(o.id)}</b> <span class="muted small">×{o.count}</span>
                <small>{t(`ins.${o.id}.desc`, paramText(o.params))}</small>
                {o.gain !== 0 ? <span class={`num ${o.gain > 0 ? 'pos' : 'neg'}`}>{t('skills.gainDps', { v: signedPct(o.gain) })}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : <p class="muted small">{t('skills.noInsigniasFor')}</p>}
    </div>
  );
}

/** Números de uma Insígnia já encaixada: vêm na lista de opções quando há outra igual guardada; senão, só o nome. */
function insParams(s: SkillView, id: string): Record<string, number> {
  return s.insigniaOptions.find((o) => o.id === id)?.params ?? s.socketedParams[id] ?? {};
}

// ─────────────────────────────── aba Árvore da Brasa ───────────────────────────────

function PassiveTab({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tree = state.tree!;
  const [hover, setHover] = useState<TreeEntryView | null>(null);
  const nodes = tree.entries.filter((e) => !e.isSkill);
  const byTier = tree.tiers.map((need, tier) => ({ tier, need, entries: nodes.filter((e) => e.tier === tier) })).filter((g) => g.entries.length);
  return (
    <Panel title={`${t('skills.tab.tree')} · ${t('skills.points', { n: tree.points })}`}>
      <p class="muted small">{t('skills.spent', { n: tree.spent })}</p>
      {byTier.map(({ tier, need, entries }) => (
        <div key={tier} class={`tree-tier ${tree.spent < need ? 'tier-locked' : ''}`}>
          <h3>{t('skills.tier', { n: tier + 1, need })}</h3>
          <div class="tree-grid">
            {entries.map((e) => (
              <button key={e.id} type="button" class={`node ${e.rank > 0 ? 'node-on' : ''} ${e.available ? 'node-available' : ''}`}
                disabled={!e.available} onClick={() => void act({ type: 'allocNode', nodeId: e.id })}
                onMouseEnter={() => setHover(e)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(e)} onBlur={() => setHover(null)}
                title={e.err ? t(e.err) : undefined}>
                <span class="node-name">{names.entry(e.id)}</span>
                <span class="node-rank">{e.rank}/{e.max}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div class="node-info small">
        {hover ? <><b>{names.entry(hover.id)}</b> {hover.preview ? t('skills.preview', { dps: signedPct(hover.preview.dps), ehp: signedPct(hover.preview.ehp) }) : ''}</> : ' '}
      </div>
      <Button small onClick={() => void act({ type: 'resetTree' })}>
        {t('skills.resetTree')} · {tree.freeReset ? t('skills.resetFree') : t('skills.resetCost', { v: fmt(tree.resetCost) })}
      </Button>
    </Panel>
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
  const potion = Math.round(ai.potionAt * 100);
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
      <div class="sk-escolha" role="group" aria-label={t('skills.potionAt', { v: potion })}>
        <span>{t('skills.potionAt', { v: potion })}</span>
        {[30, 50, 70].map((v) => (
          <Button key={v} small primary={potion === v} onClick={() => void act({ type: 'setAi', ai: { ...ai, potionAt: v / 100 } })}>{v}%</Button>
        ))}
      </div>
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
