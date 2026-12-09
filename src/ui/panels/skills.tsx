import { useState } from 'preact/hooks';
import type { StateSnapshot, TreeEntryView } from '../../bridge/snapshots';
import { fmt, has, names, t } from '../../i18n';
import { Button, Panel } from '../kit';
import { signedPct } from '../format';
import { useAct } from '../runtime';

export function SkillsPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const tree = state.tree;
  const c = state.char;
  const [hover, setHover] = useState<TreeEntryView | null>(null);
  if (!tree || !c) return null;
  const byTier = tree.tiers.map((need, tier) => ({ tier, need, entries: tree.entries.filter((e) => e.tier === tier) }));
  const ai = c.ai;
  const moveOrder = (idx: number, delta: number) => {
    const order = [...ai.order];
    const j = idx + delta;
    if (j < 0 || j >= order.length) return;
    [order[idx], order[j]] = [order[j]!, order[idx]!];
    void act({ type: 'setAi', ai: { ...ai, order } });
  };

  return (
    <div class="skills-panel">
      <Panel title={t('skills.loadout')}>
        <ol class="loadout">
          {tree.loadout.map((sid, slot) => {
            const kind = tree.slotKinds[slot] ?? 'main';
            const options = tree.entries.filter((e) => e.isSkill && e.kind === kind);
            const pair = sid ? tree.insignias[sid] ?? [null, null] : [null, null];
            const def = options.find((o) => o.id === sid);
            return (
              <li key={slot} class="loadout-slot">
                <div class="row gap">
                  <b>{t(`skills.slot.${kind}`)}</b>
                  <select class="input" value={sid ?? ''} onChange={(e) => {
                    const v = (e.target as HTMLSelectElement).value;
                    void act({ type: 'setLoadout', slot, skillId: v || null });
                  }} aria-label={t(`skills.slot.${kind}`)}>
                    {kind !== 'main' ? <option value="">{t('skills.notEquipped')}</option> : null}
                    {options.map((o) => <option key={o.id} value={o.id} disabled={o.rank <= 0}>{names.skill(o.id)} {o.rank > 0 ? `(${o.rank})` : `— ${t('skills.notLearned')}`}</option>)}
                  </select>
                </div>
                {sid && def && !def.tags.includes('aura') ? (
                  <div class="insignias">
                    <span class="muted small">{t('skills.insignias')}:</span>
                    {[0, 1].map((i) => (
                      <select key={i} class="input" value={pair[i] ?? ''} aria-label={`${t('skills.insignias')} ${i + 1}`} onChange={(e) => {
                        const v = (e.target as HTMLSelectElement).value;
                        void act({ type: 'setInsignia', skillId: sid, index: i, insigniaId: v || null });
                      }}>
                        <option value="">{t('skills.insigniaEmpty')}</option>
                        {pair[i] ? <option value={pair[i]!}>{names.ins(pair[i]!)}</option> : null}
                        {tree.bag.filter((b) => b.count > 0 && b.fits.includes(sid) && b.id !== pair[i]).map((b) => (
                          <option key={b.id} value={b.id}>{names.ins(b.id)} ×{b.count}</option>
                        ))}
                      </select>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </Panel>

      <Panel title={`${t('skills.title')} · ${t('skills.points', { n: tree.points })}`}
        actions={tree.points > 0 || tree.attrPoints > 0 ? <Button small primary onClick={() => void act({ type: 'suggest' })}>{t('act.suggest')}</Button> : null}>
        <p class="muted small">{t('skills.spent', { n: tree.spent })} · {t('skills.rankCap', { n: tree.rankCap })}</p>
        {byTier.map(({ tier, need, entries }) => (
          <div key={tier} class={`tree-tier ${tree.spent < need ? 'tier-locked' : ''}`}>
            <h3>{t('skills.tier', { n: tier + 1, need })}</h3>
            <div class="tree-grid">
              {entries.map((e) => (
                <button key={e.id} type="button" class={`node ${e.isSkill ? 'node-skill' : ''} ${e.rank > 0 ? 'node-on' : ''} ${e.available ? 'node-available' : ''}`}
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
        <NodeInfo entry={hover} />
        <Button small onClick={() => void act({ type: 'resetTree' })}>
          {t('skills.resetTree')} · {tree.freeReset ? t('skills.resetFree') : t('skills.resetCost', { v: fmt(tree.resetCost) })}
        </Button>
      </Panel>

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
        <label class="field">
          {t('skills.potionAt', { v: Math.round(ai.potionAt * 100) })}
          <input type="range" min={0} max={90} step={5} value={Math.round(ai.potionAt * 100)}
            onChange={(e) => void act({ type: 'setAi', ai: { ...ai, potionAt: Number((e.target as HTMLInputElement).value) / 100 } })} />
        </label>
        <label class="field">
          {t('skills.mode')}
          <select class="input" value={ai.mode} onChange={(e) => void act({ type: 'setAi', ai: { ...ai, mode: (e.target as HTMLSelectElement).value === 'cautious' ? 'cautious' : 'aggressive' } })}>
            <option value="aggressive">{t('skills.mode.aggressive')}</option>
            <option value="cautious">{t('skills.mode.cautious')}</option>
          </select>
        </label>
        <label class="field">
          {t('skills.preset')}
          <select class="input" value={tree.preset} onChange={(e) => void act({ type: 'setPreset', presetId: (e.target as HTMLSelectElement).value })}>
            {tree.presets.map((p) => <option key={p} value={p}>{t(`preset.${p}`)}</option>)}
          </select>
        </label>
        <label class={`check ${state.automation.autoAllocate.unlocked ? '' : 'check-travado'}`}>
          <input type="checkbox" checked={state.settings.autoAllocate && state.automation.autoAllocate.unlocked} disabled={!state.automation.autoAllocate.unlocked}
            onChange={(e) => void act({ type: 'setSettings', settings: { autoAllocate: (e.target as HTMLInputElement).checked } })} />
          {t('skills.autoAllocate')}
          {state.automation.autoAllocate.unlocked ? null : <span class="muted small"> · {t('settings.lockedHint.autoAllocate', { have: state.automation.autoAllocate.have, need: state.automation.autoAllocate.need })}</span>}
        </label>
      </Panel>

      {tree.bag.length ? (
        <Panel title={t('skills.bag')}>
          <ul class="bag">
            {tree.bag.map((b) => (
              <li key={b.id}><b>{names.ins(b.id)}</b> ×{b.count} <span class="muted small">{t(`insDesc.${b.id}`)}</span></li>
            ))}
          </ul>
        </Panel>
      ) : <Panel title={t('skills.bag')}><p class="muted">{t('skills.noInsignias')}</p></Panel>}
    </div>
  );
}

function NodeInfo({ entry }: { entry: TreeEntryView | null }) {
  if (!entry) return <div class="node-info muted small">&nbsp;</div>;
  const desc = has(`skillDesc.${entry.id}`) ? t(`skillDesc.${entry.id}`) : '';
  return (
    <div class="node-info">
      <b>{names.entry(entry.id)}</b> — {t('skills.rank', { r: entry.rank, max: entry.max })}
      {desc ? <div>{desc}</div> : null}
      {entry.isSkill ? (
        <div class="muted small">
          {t('skills.rank5')}: {t(`skillRank.${entry.id}.5`)} · {t('skills.rank10')}: {t(`skillRank.${entry.id}.10`)}
        </div>
      ) : null}
      {entry.preview ? <div class="small">{t('skills.preview', { dps: signedPct(entry.preview.dps), ehp: signedPct(entry.preview.ehp) })}</div> : null}
      {entry.err ? <div class="neg small">{t(entry.err)}</div> : null}
    </div>
  );
}
