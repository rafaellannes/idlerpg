import type { StateSnapshot } from '../../bridge/snapshots';
import type { FilterConfig, FilterRule } from '../../data/schemas';
import { t } from '../../i18n';
import { Button, Panel } from '../kit';
import { useAct } from '../runtime';

const ACTIONS = ['keep', 'sell', 'disenchant'] as const;

function ruleText(r: FilterRule): string {
  const parts: string[] = [];
  if (r.better) parts.push(t('filter.cond.better'));
  if (r.minRarity !== undefined) parts.push(t('filter.cond.minRarity', { r: t(`rarity.${r.minRarity}`) }));
  if (r.maxRarity !== undefined) parts.push(t('filter.cond.maxRarity', { r: t(`rarity.${r.maxRarity}`) }));
  if (r.tierAtMost !== undefined) parts.push(t('filter.cond.tier', { n: r.tierCount ?? 1, t: r.tierAtMost }));
  if (r.slots?.length) parts.push(t('filter.cond.slots', { s: r.slots.map((s) => t(`slot.${s}`)).join(', ') }));
  return parts.length ? parts.join(' · ') : t('filter.cond.any');
}

export function FilterPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const f = state.filter;
  const presets = [...f.presets, 'custom'];
  const setCustom = (custom: FilterConfig) => void act({ type: 'setFilter', preset: 'custom', custom });
  const custom = f.custom;
  const editRule = (i: number, patch: Partial<FilterRule>) => {
    const rules = custom.rules.map((r, j) => (j === i ? clean({ ...r, ...patch }) : r));
    setCustom({ ...custom, rules });
  };
  return (
    <div class="filter">
      <Panel title={t('filter.title')}>
        <p class="muted small">{t('filter.hint')} {t('filter.always')}</p>
        <div class="preset-list" role="radiogroup" aria-label={t('filter.title')}>
          {presets.map((p) => (
            <label key={p} class={`preset ${f.preset === p ? 'preset-on' : ''}`}>
              <input type="radio" name="filter-preset" checked={f.preset === p} onChange={() => void act({ type: 'setFilter', preset: p })} />
              <b>{t(`filter.preset.${p}`)}</b>
              <span class="muted small">{t(`filter.presetDesc.${p}`)}</span>
            </label>
          ))}
        </div>
      </Panel>

      <Panel title={t('filter.preset.custom')} actions={f.preset !== 'custom' ? <Button small onClick={() => setCustom(custom)}>{t('filter.editCopy')}</Button> : null}>
        <ol class="rules">
          {custom.rules.map((r, i) => (
            <li key={i} class="rule">
              <div class="rule-head"><b>{t('filter.rule', { n: i + 1 })}</b> <span class="muted small">{ruleText(r)}</span></div>
              <div class="rule-fields">
                <label>{t('filter.field.minRarity')}
                  <select class="input" value={r.minRarity ?? ''} onChange={(e) => editRule(i, { minRarity: optNum((e.target as HTMLSelectElement).value) })}>
                    <option value="">{t('filter.none')}</option>{[0, 1, 2].map((n) => <option key={n} value={n}>{t(`rarity.${n}`)}</option>)}
                  </select>
                </label>
                <label>{t('filter.field.maxRarity')}
                  <select class="input" value={r.maxRarity ?? ''} onChange={(e) => editRule(i, { maxRarity: optNum((e.target as HTMLSelectElement).value) })}>
                    <option value="">{t('filter.none')}</option>{[0, 1, 2].map((n) => <option key={n} value={n}>{t(`rarity.${n}`)}</option>)}
                  </select>
                </label>
                <label>{t('filter.field.tier')}
                  <select class="input" value={r.tierAtMost ?? ''} onChange={(e) => editRule(i, { tierAtMost: optNum((e.target as HTMLSelectElement).value) })}>
                    <option value="">{t('filter.none')}</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>T{n}</option>)}
                  </select>
                </label>
                <label>{t('filter.field.count')}
                  <input class="input" type="number" min={1} max={5} value={r.tierCount ?? 1} onChange={(e) => editRule(i, { tierCount: Math.max(1, Math.min(5, Number((e.target as HTMLInputElement).value) || 1)) })} />
                </label>
                <label class="check"><input type="checkbox" checked={!!r.better} onChange={(e) => editRule(i, { better: (e.target as HTMLInputElement).checked || undefined })} /> {t('filter.field.better')}</label>
                <label>{t('filter.field.action')}
                  <select class="input" value={r.action} onChange={(e) => editRule(i, { action: (e.target as HTMLSelectElement).value as FilterRule['action'] })}>
                    {ACTIONS.map((a) => <option key={a} value={a}>{t(`filter.action.${a}`)}</option>)}
                  </select>
                </label>
                <Button small danger onClick={() => setCustom({ ...custom, rules: custom.rules.filter((_, j) => j !== i) })}>{t('filter.remove')}</Button>
              </div>
            </li>
          ))}
        </ol>
        <div class="row wrap gap">
          <Button small onClick={() => setCustom({ ...custom, rules: [...custom.rules, { minRarity: 1, action: 'keep' }] })}>{t('filter.addRule')}</Button>
          <label>{t('filter.fallback')}
            <select class="input" value={custom.fallback} onChange={(e) => setCustom({ ...custom, fallback: (e.target as HTMLSelectElement).value as FilterConfig['fallback'] })}>
              {ACTIONS.map((a) => <option key={a} value={a}>{t(`filter.action.${a}`)}</option>)}
            </select>
          </label>
        </div>
      </Panel>
    </div>
  );
}

function optNum(v: string): number | undefined {
  return v === '' ? undefined : Number(v);
}

/** Remove chaves undefined (o schema zod do worker não aceita undefined explícito em todos os campos). */
function clean(r: FilterRule): FilterRule {
  const out: FilterRule = { action: r.action };
  if (r.minRarity !== undefined) out.minRarity = r.minRarity;
  if (r.maxRarity !== undefined) out.maxRarity = r.maxRarity;
  if (r.tierAtMost !== undefined) { out.tierAtMost = r.tierAtMost; out.tierCount = r.tierCount ?? 1; }
  if (r.slots?.length) out.slots = r.slots;
  if (r.stats?.length) out.stats = r.stats;
  if (r.better) out.better = true;
  return out;
}
