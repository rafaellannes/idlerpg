import { useState } from 'preact/hooks';
import type { StateSnapshot } from '../../bridge/snapshots';
import { lang, setLang, t, type Lang } from '../../i18n';
import { Button, Panel } from '../kit';
import { prefs, setPrefs } from '../prefs';
import { askConfirm, useAct, useRuntime } from '../runtime';

export function SettingsPanel({ state }: { state: StateSnapshot }) {
  const act = useAct();
  const { client } = useRuntime();
  const p = prefs.value;
  const [copied, setCopied] = useState(false);
  const saved = client.lastSaved.value;
  const vol = (key: 'master' | 'sfx' | 'loot', v: number) => setPrefs({ volumes: { ...p.volumes, [key]: v / 100 } });
  return (
    <div class="settings">
      {client.lab ? (
        <Panel title={t('lab.title')} class="lab">
          <p class="muted small">{t('lab.desc')}</p>
          <div class="row wrap gap">
            <Button primary onClick={() => void act({ type: 'lab', what: 'levels' })}>{t('lab.levels')}</Button>
            <Button onClick={() => void act({ type: 'lab', what: 'materials' })}>{t('lab.materials')}</Button>
            <Button onClick={() => void act({ type: 'lab', what: 'item' })}>{t('lab.item')}</Button>
          </div>
        </Panel>
      ) : null}
      <Panel title={t('settings.title')}>
        <label class="field">
          {t('settings.equip')}
          <select class="input" value={state.settings.equipCriterion}
            onChange={(e) => void act({ type: 'setSettings', settings: { equipCriterion: (e.target as HTMLSelectElement).value as 'dps' | 'ehp' | 'balanced' } })}>
            {(['balanced', 'dps', 'ehp'] as const).map((k) => <option key={k} value={k}>{t(`settings.equip.${k}`)}</option>)}
          </select>
        </label>
        <label class={`check ${state.automation.autoEquip.unlocked ? '' : 'check-travado'}`}>
          <input type="checkbox" checked={state.settings.autoEquip && state.automation.autoEquip.unlocked} disabled={!state.automation.autoEquip.unlocked}
            onChange={(e) => void act({ type: 'setSettings', settings: { autoEquip: (e.target as HTMLInputElement).checked } })} />
          {t('settings.autoEquip')}
          {state.automation.autoEquip.unlocked ? null : <span class="muted small"> · {t('settings.lockedHint.autoEquip', { have: state.automation.autoEquip.have, need: state.automation.autoEquip.need })}</span>}
        </label>
        <label class={`check ${state.automation.autoAllocate.unlocked ? '' : 'check-travado'}`}>
          <input type="checkbox" checked={state.settings.autoAllocate && state.automation.autoAllocate.unlocked} disabled={!state.automation.autoAllocate.unlocked}
            onChange={(e) => void act({ type: 'setSettings', settings: { autoAllocate: (e.target as HTMLInputElement).checked } })} />
          {t('settings.autoAllocate')}
          {state.automation.autoAllocate.unlocked ? null : <span class="muted small"> · {t('settings.lockedHint.autoAllocate', { have: state.automation.autoAllocate.have, need: state.automation.autoAllocate.need })}</span>}
        </label>
        <label class={`check ${state.automation.autoForge.unlocked ? '' : 'check-travado'}`}>
          <input type="checkbox" checked={state.settings.autoForge && state.automation.autoForge.unlocked} disabled={!state.automation.autoForge.unlocked}
            onChange={(e) => void act({ type: 'setSettings', settings: { autoForge: (e.target as HTMLInputElement).checked } })} />
          {t('settings.autoForge')}
          {state.automation.autoForge.unlocked ? null : <span class="muted small"> · {t('settings.lockedHint.autoForge', { have: state.automation.autoForge.have, need: state.automation.autoForge.need })}</span>}
        </label>
      </Panel>

      <Panel title={`${t('settings.textScale')} · ${t('settings.volume')}`}>
        <div class="row wrap gap" role="radiogroup" aria-label={t('settings.textScale')}>
          {([1, 2, 3] as const).map((n) => (
            <Button key={n} small primary={p.textScale === n} onClick={() => setPrefs({ textScale: n })}>{t(`settings.textScale.${n}`)}</Button>
          ))}
        </div>
        <label class="check">
          <input type="checkbox" checked={p.reduceFx} onChange={(e) => setPrefs({ reduceFx: (e.target as HTMLInputElement).checked })} />
          {t('settings.reduceFx')}
        </label>
        <div class="row wrap gap" role="radiogroup" aria-label={t('settings.damageNumbers')}>
          <span class="small">{t('settings.damageNumbers')}:</span>
          {(['all', 'crit', 'off'] as const).map((m) => (
            <Button key={m} small primary={p.damageNumbers === m} onClick={() => setPrefs({ damageNumbers: m })}>{t(`settings.damageNumbers.${m}`)}</Button>
          ))}
        </div>
        {(['master', 'sfx', 'loot'] as const).map((k) => (
          <label key={k} class="field">
            {t(`settings.vol.${k}`)} {Math.round(p.volumes[k] * 100)}%
            <input type="range" min={0} max={100} value={Math.round(p.volumes[k] * 100)} onInput={(e) => vol(k, Number((e.target as HTMLInputElement).value))} />
          </label>
        ))}
        <label class="check">
          <input type="checkbox" checked={p.volumes.muted} onChange={(e) => setPrefs({ volumes: { ...p.volumes, muted: (e.target as HTMLInputElement).checked } })} />
          {t('settings.muted')}
        </label>
        <label class="field">
          {t('settings.language')}
          <select class="input" value={lang.value} onChange={(e) => setLang((e.target as HTMLSelectElement).value as Lang)}>
            <option value="pt-BR">Português (BR)</option>
            <option value="en">English (parcial)</option>
          </select>
        </label>
      </Panel>

      <Panel title={t('settings.save')}>
        <p class="small">{saved ? t('settings.lastSaved', { t: new Date(saved).toLocaleTimeString('pt-BR') }) : '—'}</p>
        <div class="row wrap gap">
          <Button onClick={() => client.save()}>{t('settings.save')}</Button>
          <Button danger onClick={() => askConfirm(t('settings.wipeConfirm'), () => client.wipe())}>{t('settings.wipe')}</Button>
        </div>
      </Panel>

      <Panel title={t('settings.errors')}>
        {client.errors.value.length ? (
          <pre class="errors">{client.errors.value.join('\n')}</pre>
        ) : <p class="muted">{t('settings.noErrors')}</p>}
        <Button small onClick={async () => {
          const text = await client.report();
          try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sem clipboard */ }
        }}>{copied ? t('ui.copied') : t('settings.export')}</Button>
      </Panel>

      <Panel>
        <p class="muted small">{t('settings.shortcuts')}</p>
        <p class="muted small">{t('settings.credits')}</p>
      </Panel>
    </div>
  );
}
