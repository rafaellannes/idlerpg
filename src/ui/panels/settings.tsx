import { useState } from 'preact/hooks';
import type { StateSnapshot } from '../../bridge/snapshots';
import { lang, setLang, t, type Lang } from '../../i18n';
import { Button, Choice, Panel, Slider, Toggle } from '../kit';
import { prefs, setPrefs } from '../prefs';
import { askConfirm, useAct, useRuntime } from '../runtime';
import { Heroes } from './heroes';

const EQUIP_CRITERIA = ['balanced', 'dps', 'ehp'] as const;
/** Regras da lista de compras, na ordem da tela. */
const SHOP_RULES = ['stock', 'insignias', 'shards', 'materials'] as const;
const LANGS: readonly Lang[] = ['pt-BR', 'en'];
/** Nome de cada idioma escrito nele mesmo (não passa pela tradução). */
const LANG_NAME: Record<Lang, string> = { 'pt-BR': 'Português (BR)', en: 'English (parcial)' };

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
        <div class="field">
          <span>{t('settings.equip')}</span>
          <Choice label={t('settings.equip')} value={state.settings.equipCriterion} options={EQUIP_CRITERIA} text={(k) => t(`settings.equip.${k}`)}
            onChange={(k) => void act({ type: 'setSettings', settings: { equipCriterion: k } })} />
        </div>
        {(Object.keys(state.automation) as (keyof StateSnapshot['automation'])[]).map((key) => {
          const a = state.automation[key];
          return (
            <Toggle key={key} label={t(`settings.${key}`)} checked={state.settings[key] && a.unlocked} disabled={!a.unlocked}
              hint={a.unlocked ? null : t(`settings.lockedHint.${key}`, { have: a.have, need: a.need })}
              onChange={(on) => void act({ type: 'setSettings', settings: { [key]: on } })} />
          );
        })}
        {state.automation.autoShop.unlocked ? (
          <div class="regras-lista" role="group" aria-label={t('settings.shopList')}>
            <span class="small">{t('settings.shopList')}</span>
            {SHOP_RULES.map((rule) => (
              <Toggle key={rule} label={t(`settings.shopList.${rule}`, state.shopListLimits)} checked={state.settings.shopList[rule]}
                onChange={(on) => void act({ type: 'setSettings', settings: { shopList: { ...state.settings.shopList, [rule]: on } } })} />
            ))}
          </div>
        ) : null}
      </Panel>

      <Panel title={`${t('settings.textScale')} · ${t('settings.volume')}`}>
        <div class="row wrap gap" role="radiogroup" aria-label={t('settings.textScale')}>
          {([1, 2, 3] as const).map((n) => (
            <Button key={n} small primary={p.textScale === n} onClick={() => setPrefs({ textScale: n })}>{t(`settings.textScale.${n}`)}</Button>
          ))}
        </div>
        <Toggle label={t('settings.reduceFx')} checked={p.reduceFx} onChange={(on) => setPrefs({ reduceFx: on })} />
        <Toggle label={t('settings.singleKey')} hint={t(p.singleKey ? 'settings.singleKey.on' : 'settings.singleKey.off')} checked={p.singleKey}
          onChange={(on) => setPrefs({ singleKey: on })} />
        <div class="row wrap gap" role="radiogroup" aria-label={t('settings.damageNumbers')}>
          <span class="small">{t('settings.damageNumbers')}:</span>
          {(['all', 'crit', 'off'] as const).map((m) => (
            <Button key={m} small primary={p.damageNumbers === m} onClick={() => setPrefs({ damageNumbers: m })}>{t(`settings.damageNumbers.${m}`)}</Button>
          ))}
        </div>
        {(['master', 'sfx', 'loot'] as const).map((k) => (
          <div key={k} class="field">
            <span>{t(`settings.vol.${k}`)} {Math.round(p.volumes[k] * 100)}%</span>
            <Slider label={t(`settings.vol.${k}`)} value={Math.round(p.volumes[k] * 100)} min={0} max={100} text={`${Math.round(p.volumes[k] * 100)}%`} onChange={(v) => vol(k, v)} />
          </div>
        ))}
        <Toggle label={t('settings.muted')} checked={p.volumes.muted} onChange={(on) => setPrefs({ volumes: { ...p.volumes, muted: on } })} />
        <div class="field">
          <span>{t('settings.language')}</span>
          <Choice label={t('settings.language')} value={lang.value} options={LANGS} text={(k) => LANG_NAME[k]} onChange={setLang} />
        </div>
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

      <Heroes state={state} />

      <Panel>
        <p class="muted small">{t('settings.shortcuts')}</p>
        <p class="muted small">{t('settings.credits')}</p>
      </Panel>
    </div>
  );
}
