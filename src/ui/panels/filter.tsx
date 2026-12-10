import type { StateSnapshot } from '../../bridge/snapshots';
import type { FilterConfig, FilterRule } from '../../data/schemas';
import { t } from '../../i18n';
import { Button, Choice, Panel, Stepper, Toggle } from '../kit';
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
            <button key={p} type="button" role="radio" aria-checked={f.preset === p} class={`preset ${f.preset === p ? 'preset-on' : ''}`}
              onClick={() => void act({ type: 'setFilter', preset: p })}>
              <b>{t(`filter.preset.${p}`)}</b>
              <span class="muted small">{t(`filter.presetDesc.${p}`)}</span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel title={t('filter.preset.custom')} actions={f.preset !== 'custom' ? <Button small onClick={() => setCustom(custom)}>{t('filter.editCopy')}</Button> : null}>
        <ol class="rules">
          {custom.rules.map((r, i) => (
            <li key={i} class="rule">
              <div class="rule-head"><b>{t('filter.rule', { n: i + 1 })}</b> <span class="muted small">{ruleText(r)}</span></div>
              <div class="rule-fields">
                <div class="rule-field"><span>{t('filter.field.minRarity')}</span>
                  <Choice label={t('filter.field.minRarity')} value={optKey(r.minRarity)} options={RARITY_KEYS} text={rarityText} onChange={(k) => editRule(i, { minRarity: optNum(k) })} />
                </div>
                <div class="rule-field"><span>{t('filter.field.maxRarity')}</span>
                  <Choice label={t('filter.field.maxRarity')} value={optKey(r.maxRarity)} options={RARITY_KEYS} text={rarityText} onChange={(k) => editRule(i, { maxRarity: optNum(k) })} />
                </div>
                <div class="rule-field"><span>{t('filter.field.tier')}</span>
                  <Choice label={t('filter.field.tier')} value={optKey(r.tierAtMost)} options={TIER_KEYS} text={(k) => (k === '' ? t('filter.none') : `T${k}`)} onChange={(k) => editRule(i, { tierAtMost: optNum(k) })} />
                </div>
                <div class="rule-field"><span>{t('filter.field.count')}</span>
                  <Stepper label={t('filter.field.count')} value={r.tierCount ?? 1} min={1} max={5} onChange={(v) => editRule(i, { tierCount: v })} />
                </div>
                <Toggle label={t('filter.field.better')} checked={!!r.better} onChange={(on) => editRule(i, { better: on || undefined })} />
                <div class="rule-field"><span>{t('filter.field.action')}</span>
                  <Choice label={t('filter.field.action')} value={r.action} options={ACTIONS} text={(a) => t(`filter.action.${a}`)} onChange={(a) => editRule(i, { action: a })} />
                </div>
                <Button small danger onClick={() => setCustom({ ...custom, rules: custom.rules.filter((_, j) => j !== i) })}>{t('filter.remove')}</Button>
              </div>
            </li>
          ))}
        </ol>
        <div class="row wrap gap">
          <Button small onClick={() => setCustom({ ...custom, rules: [...custom.rules, { minRarity: 1, action: 'keep' }] })}>{t('filter.addRule')}</Button>
          <div class="rule-field"><span>{t('filter.fallback')}</span>
            <Choice label={t('filter.fallback')} value={custom.fallback} options={ACTIONS} text={(a) => t(`filter.action.${a}`)} onChange={(a) => setCustom({ ...custom, fallback: a })} />
          </div>
        </div>
      </Panel>
    </div>
  );
}

function optNum(v: string): number | undefined {
  return v === '' ? undefined : Number(v);
}

/** Valor opcional como chave da escolha ('' = nenhum). */
function optKey(v: number | undefined): string {
  return v === undefined ? '' : String(v);
}

const RARITY_KEYS = ['', '0', '1', '2'] as const;
const TIER_KEYS = ['', '1', '2', '3', '4', '5'] as const;

function rarityText(k: string): string {
  return k === '' ? t('filter.none') : t(`rarity.${k}`);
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
